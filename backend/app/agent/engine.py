from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, TypedDict

import httpx
from langgraph.graph import END, StateGraph


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class AgentState(TypedDict, total=False):
    run_id: str
    submission: dict[str, Any]
    gemini_api_key: str | None
    tavily_api_key: str | None
    mode: str  # "live_gemini" | "demo"
    problem_brief: dict[str, Any]
    research_sources: list[dict[str, Any]]
    validation_result: dict[str, Any]
    opportunity_assessment: dict[str, Any]
    project_blueprint: dict[str, Any]
    skill_gap_analysis: dict[str, Any]
    node_logs: list[dict[str, Any]]
    emit: Callable[[dict[str, Any]], Awaitable[None]] | None


async def _call_gemini_json(api_key: str, prompt: str) -> dict[str, Any] | None:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
        },
    }
    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                return None
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
            if not text:
                return None
            return json.loads(text)
    except Exception:
        return None


def _infer_theme(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ["clinic", "health", "patient", "doctor", "medical", "hospital"]):
        return "Healthcare & Accessibility"
    if any(k in lower for k in ["school", "student", "campus", "learn", "teacher", "exam"]):
        return "Education & Campus Life"
    if any(k in lower for k in ["shop", "repair", "store", "vendor", "merchant", "invoice"]):
        return "Local Commerce & Micro-SMB Ops"
    if any(k in lower for k in ["farm", "crop", "water", "climate", "waste", "food"]):
        return "Sustainability & Climate"
    if any(k in lower for k in ["transit", "bus", "traffic", "parking", "commute"]):
        return "Civic & Urban Mobility"
    return "Community & Workflow Automation"


def _extract_keywords(title: str, description: str) -> str:
    words = re.findall(r"[A-Za-z]{4,}", f"{title} {description}")
    stop = {
        "with", "that", "this", "from", "they", "their", "have", "often", "about",
        "through", "without", "many", "some", "where", "when", "which", "would",
        "could", "should", "there", "these", "those", "into", "more", "most",
    }
    filtered = [w for w in words if w.lower() not in stop]
    seen: list[str] = []
    for w in filtered:
        lw = w.lower()
        if lw not in [s.lower() for s in seen]:
            seen.append(w)
        if len(seen) >= 5:
            break
    return " ".join(seen) or title


async def _search_web_sources(query: str, tavily_key: str | None) -> list[dict[str, Any]]:
    sources: list[dict[str, Any]] = []
    now = _now_iso()

    # 1. Optional Tavily Search if key is provided
    if tavily_key:
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                r = await client.post(
                    "https://api.tavily.com/search",
                    json={"api_key": tavily_key, "query": query, "max_results": 4},
                )
                if r.status_code == 200:
                    for item in r.json().get("results", []):
                        sources.append(
                            {
                                "title": item.get("title", "Web Result"),
                                "url": item.get("url", "https://tavily.com"),
                                "snippet": (item.get("content", "") or "")[:240],
                                "source_type": "web",
                                "retrieved_at": now,
                            }
                        )
        except Exception:
            pass

    if len(sources) >= 3:
        return sources[:4]

    # 2. Free Wikipedia OpenSearch API
    try:
        async with httpx.AsyncClient(timeout=8.0, headers={"User-Agent": "CatalystFlow/1.0"}) as client:
            r = await client.get(
                "https://en.wikipedia.org/w/api.php",
                params={
                    "action": "opensearch",
                    "search": query,
                    "limit": 2,
                    "namespace": 0,
                    "format": "json",
                },
            )
            if r.status_code == 200:
                payload = r.json()
                if isinstance(payload, list) and len(payload) >= 4:
                    titles, descs, urls = payload[1], payload[2], payload[3]
                    for t, d, u in zip(titles, descs, urls):
                        sources.append(
                            {
                                "title": f"{t} — Wikipedia",
                                "url": u,
                                "snippet": d or f"Reference overview for {t}.",
                                "source_type": "wikipedia",
                                "retrieved_at": now,
                            }
                        )
    except Exception:
        pass

    # 3. Free GitHub Public Repo Search API (great for checking existing OSS tools)
    try:
        async with httpx.AsyncClient(timeout=8.0, headers={"User-Agent": "CatalystFlow/1.0"}) as client:
            r = await client.get(
                "https://api.github.com/search/repositories",
                params={"q": query, "sort": "stars", "per_page": 2},
            )
            if r.status_code == 200:
                for repo in r.json().get("items", []):
                    sources.append(
                        {
                            "title": f"GitHub: {repo.get('full_name')}",
                            "url": repo.get("html_url", "https://github.com"),
                            "snippet": (repo.get("description") or "Open-source repository")[:220],
                            "source_type": "github",
                            "retrieved_at": now,
                        }
                    )
    except Exception:
        pass

    # 4. Graceful fallback if offline
    if not sources:
        sources = [
            {
                "title": "Existing SaaS & Manual Spreadsheet Workflows",
                "url": "https://en.wikipedia.org/wiki/Workflow_management_system",
                "snippet": "Conventional workflow tools often require desktop onboarding and paid seats, leaving micro-users on ad-hoc chat and spreadsheets.",
                "source_type": "curated_fallback",
                "retrieved_at": now,
            },
            {
                "title": "Open-Source Lightweight Issue & Request Trackers",
                "url": "https://github.com/topics/issue-tracker",
                "snippet": "Developer-centric issue trackers exist on GitHub, but lack domain-specific mobile intake for non-technical users.",
                "source_type": "curated_fallback",
                "retrieved_at": now,
            },
        ]
    return sources[:5]


async def _emit(state: AgentState, event_type: str, payload: dict[str, Any]) -> None:
    cb = state.get("emit")
    if cb:
        await cb({"type": event_type, **payload})


async def understand_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "understand", "label": "Input & Context"})

    sub = state["submission"]
    api_key = state.get("gemini_api_key")
    brief: dict[str, Any] | None = None

    if api_key:
        prompt = f"""
You are the Input & Context Extraction node of CatalystFlow.
Analyze this problem submission and return ONLY valid JSON with keys:
- problem_statement (string, 1-2 crisp sentences)
- affected_users (array of 2-4 strings)
- core_pain_points (array of 3-4 strings)
- context_and_constraints (array of 2-4 strings)
- desired_outcome (string)
- theme_category (string, 2-4 words)

Title: {sub['title']}
Description: {sub['description']}
Affected Users: {sub.get('affected_users', '')}
Location/Context: {sub.get('location_context', '')}
Constraints: {sub.get('constraints', '')}
"""
        brief = await _call_gemini_json(api_key, prompt)

    if not brief:
        users = [u.strip() for u in sub.get("affected_users", "").split(",") if u.strip()]
        if not users:
            users = ["Primary end-users", "Operations / coordinators"]
        constraints = [c.strip() for c in sub.get("constraints", "").split(",") if c.strip()]
        if sub.get("location_context"):
            constraints.insert(0, f"Context: {sub['location_context']}")
        if not constraints:
            constraints = ["Low-friction onboarding", "Minimal operational overhead"]

        brief = {
            "problem_statement": sub["description"].strip(),
            "affected_users": users,
            "core_pain_points": [
                f"Fragmented coordination around {sub['title'].lower()}",
                "Manual follow-ups lead to missed deadlines or dropped requests",
                "Lack of a lightweight, shared source of truth for status",
            ],
            "context_and_constraints": constraints,
            "desired_outcome": f"A focused, low-friction workflow that resolves {sub['title'].lower()} with measurable tracking.",
            "theme_category": _infer_theme(f"{sub['title']} {sub['description']}"),
        }

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "understand",
        "label": "Input & Context",
        "status": "completed",
        "summary": f"Extracted {len(brief['affected_users'])} user groups & {len(brief['core_pain_points'])} pain points.",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"problem_brief": brief}})
    return {"problem_brief": brief, "node_logs": logs}


async def research_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "research", "label": "Web Research"})

    sub = state["submission"]
    query = _extract_keywords(sub["title"], sub["description"])
    sources = await _search_web_sources(query, state.get("tavily_api_key"))

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "research",
        "label": "Web Research",
        "status": "completed",
        "summary": f"Retrieved {len(sources)} verifiable sources for '{query}'.",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"research_sources": sources}})
    return {"research_sources": sources, "node_logs": logs}


async def validate_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "validate", "label": "Solution Validation"})

    api_key = state.get("gemini_api_key")
    brief = state["problem_brief"]
    sources = state["research_sources"]
    validation: dict[str, Any] | None = None

    if api_key:
        prompt = f"""
You are the Solution Validation node of CatalystFlow.
Never claim an idea is 100% unique. Clearly distinguish observed facts from hypotheses.
Return ONLY valid JSON with keys:
- existing_solutions: array of objects {{name, what_it_does, limitation_for_user, source_url}}
- identified_gaps: array of 2-3 strings
- hypotheses_to_validate: array of 2-3 strings prefixed with "Hypothesis: "
- validation_caveat: string explaining what still needs user interviews

Problem Brief: {json.dumps(brief)}
Sources: {json.dumps(sources)}
"""
        validation = await _call_gemini_json(api_key, prompt)

    if not validation:
        src_url = sources[0]["url"] if sources else None
        validation = {
            "existing_solutions": [
                {
                    "name": "Generic Chat + Spreadsheets",
                    "what_it_does": "Ad-hoc messaging combined with manual tracking sheets.",
                    "limitation_for_user": "Breaks down under volume; no automated reminders or structured status transitions.",
                    "source_url": src_url,
                },
                {
                    "name": "Enterprise SaaS Suites",
                    "what_it_does": "Full-featured management platforms with multi-role dashboards.",
                    "limitation_for_user": "Over-engineered and costly for constrained, frontline users.",
                    "source_url": sources[1]["url"] if len(sources) > 1 else None,
                },
            ],
            "identified_gaps": [
                "No ultra-fast (<15s) mobile intake tailored to this workflow",
                "Missing automated follow-up & transparent status link for end-users",
            ],
            "hypotheses_to_validate": [
                f"Hypothesis: Target users ({brief['affected_users'][0]}) will adopt a 2-step intake flow if it replaces manual follow-ups.",
                "Hypothesis: Automated status updates will reduce inbound status-check interruptions by >35%.",
            ],
            "validation_caveat": "Derived from public sources and problem framing; direct interviews with 5+ target users are recommended before scaling.",
        }

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "validate",
        "label": "Solution Validation",
        "status": "completed",
        "summary": f"Compared {len(validation['existing_solutions'])} alternatives & flagged {len(validation['hypotheses_to_validate'])} hypotheses.",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"validation_result": validation}})
    return {"validation_result": validation, "node_logs": logs}


async def evaluate_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "evaluate", "label": "Opportunity Assessment"})

    api_key = state.get("gemini_api_key")
    brief = state["problem_brief"]
    validation = state["validation_result"]
    assessment: dict[str, Any] | None = None

    if api_key:
        prompt = f"""
You are the Opportunity Assessment node of CatalystFlow.
Score the opportunity transparently (1-10) across: User Impact, Urgency, Feasibility, Reach, Differentiation.
Return ONLY valid JSON with keys:
- overall_score (float 1-10)
- confidence ("High" | "Medium" | "Low")
- criteria: array of {{name, score (int 1-10), rationale}}
- key_assumptions: array of 2-3 strings
- recommendation: string

Problem Brief: {json.dumps(brief)}
Validation: {json.dumps(validation)}
"""
        assessment = await _call_gemini_json(api_key, prompt)

    if not assessment:
        criteria = [
            {"name": "User Impact", "score": 9, "rationale": "Addresses a daily recurring bottleneck for underserved users."},
            {"name": "Urgency", "score": 8, "rationale": "Delayed follow-ups directly cause lost trust or missed outcomes."},
            {"name": "Feasibility", "score": 8, "rationale": "Core workflow is achievable with a focused web app + API in 48 hours."},
            {"name": "Reach", "score": 8, "rationale": "Applicable across many similar local/community contexts."},
            {"name": "Differentiation", "score": 7, "rationale": "Prioritizes zero-training UX over bloated enterprise features."},
        ]
        avg = round(sum(c["score"] for c in criteria) / len(criteria), 1)
        assessment = {
            "overall_score": avg,
            "confidence": "Medium",
            "criteria": criteria,
            "key_assumptions": [
                "Users have basic smartphone or browser access",
                "A focused 3-screen MVP delivers immediate value without full ERP integration",
            ],
            "recommendation": "Proceed to MVP — Build the intake + tracking loop first and validate with 3 real users.",
        }

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "evaluate",
        "label": "Opportunity Assessment",
        "status": "completed",
        "summary": f"Scored {assessment['overall_score']}/10 ({assessment['confidence']} confidence).",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"opportunity_assessment": assessment}})
    return {"opportunity_assessment": assessment, "node_logs": logs}


async def plan_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "plan", "label": "Project Architect"})

    api_key = state.get("gemini_api_key")
    sub = state["submission"]
    brief = state["problem_brief"]
    blueprint: dict[str, Any] | None = None

    if api_key:
        prompt = f"""
You are the Project Architect node of CatalystFlow.
Create a realistic, buildable MVP blueprint for a 2-day hackathon.
Return ONLY valid JSON with keys:
- project_name (string, concise)
- tagline (string)
- mvp_features (array of 3-4 strings)
- architecture (array of {{layer, technology, purpose}})
- milestones (array of {{id: "m1".."m3", title, target_window, deliverables: [str], status: "pending"}})
- tasks (array of 4-5 {{id: "t1".."t5", milestone_id: "m1".."m3", title, description, priority: "High"|"Medium"|"Low", status: "todo", github_issue_url: null, github_issue_number: null}})
- risks (array of 2 {{risk, mitigation}})
- success_metrics (array of 2-3 strings)

Submission Title: {sub['title']}
Problem Brief: {json.dumps(brief)}
"""
        blueprint = await _call_gemini_json(api_key, prompt)

    if not blueprint:
        short_name = "".join(w.capitalize() for w in re.findall(r"[A-Za-z]+", sub["title"])[:2]) or "Impact"
        blueprint = {
            "project_name": f"{short_name}Pulse",
            "tagline": f"Lightweight intake, tracking, and automated follow-ups for {brief['theme_category'].lower()}",
            "mvp_features": [
                "Fast 15-second structured request intake form",
                "Prioritized action queue with due-time & overdue alerts",
                "Shareable read-only status link for end-users",
                "AI-assisted summary & next-action recommendations",
            ],
            "architecture": [
                {"layer": "Frontend", "technology": "React + Tailwind CSS", "purpose": "Responsive intake & live status workspace"},
                {"layer": "Backend API", "technology": "Python + FastAPI", "purpose": "REST endpoints, workflow state, and notifications"},
                {"layer": "Database", "technology": "SQLite / PostgreSQL", "purpose": "Persistent records, audit logs, and status history"},
                {"layer": "AI Layer", "technology": "Gemini Flash + Structured JSON", "purpose": "Extract structured fields from messy human input"},
            ],
            "milestones": [
                {"id": "m1", "title": "Core Data & Intake Flow", "target_window": "Day 1", "deliverables": ["Database schema", "Intake API", "Mobile-friendly form"], "status": "pending"},
                {"id": "m2", "title": "Smart Queue & Status Tracking", "target_window": "Day 2 AM", "deliverables": ["Prioritized queue", "Public status link"], "status": "pending"},
                {"id": "m3", "title": "Automated Alerts & Demo", "target_window": "Day 2 PM", "deliverables": ["Reminder triggers", "Deployed demo"], "status": "pending"},
            ],
            "tasks": [
                {"id": "t1", "milestone_id": "m1", "title": "Define SQLite schema for requests and status events", "description": "Store request metadata, timestamps, owner, and status transitions.", "priority": "High", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                {"id": "t2", "milestone_id": "m1", "title": "Build quick-entry intake UI with validation", "description": "Minimize required fields so frontline users can log items in under 15 seconds.", "priority": "High", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                {"id": "t3", "milestone_id": "m2", "title": "Implement prioritized action queue & overdue filter", "description": "Surface urgent and approaching-deadline items at the top.", "priority": "High", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                {"id": "t4", "milestone_id": "m2", "title": "Create token-based read-only status view", "description": "Allow affected users to check live progress without creating an account.", "priority": "Medium", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                {"id": "t5", "milestone_id": "m3", "title": "Add reminder notification & demo seed data", "description": "Trigger follow-up drafts and pre-load a realistic walkthrough.", "priority": "Medium", "status": "todo", "github_issue_url": None, "github_issue_number": None},
            ],
            "risks": [
                {"risk": "Users abandon tools that take too many clicks", "mitigation": "Enforce a 3-field minimum intake and sensible defaults."},
                {"risk": "External API rate limits during live demo", "mitigation": "Include deterministic fallback & cached sample data."},
            ],
            "success_metrics": [
                "Time to log a new item < 15 seconds",
                "Missed follow-ups reduced by > 50% in pilot test",
            ],
        }

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "plan",
        "label": "Project Architect",
        "status": "completed",
        "summary": f"Designed '{blueprint['project_name']}' with {len(blueprint['milestones'])} milestones & {len(blueprint['tasks'])} tasks.",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"project_blueprint": blueprint}})
    return {"project_blueprint": blueprint, "node_logs": logs}


async def skills_node(state: AgentState) -> AgentState:
    t0 = time.perf_counter()
    await _emit(state, "node_start", {"node": "skills", "label": "Skill Gap Analyzer"})

    team_skills = state["submission"].get("team_skills") or ["React", "Python"]
    lower_skills = {s.lower() for s in team_skills}

    capabilities = [
        {
            "skill": "React & Tailwind CSS",
            "required_level": "Intermediate",
            "team_status": "covered" if any(k in lower_skills for k in ["react", "tailwind", "typescript", "frontend"]) else "missing",
            "learning_resource": "Tailwind CSS Utility-First Fundamentals",
            "resource_url": "https://tailwindcss.com/docs/utility-first",
        },
        {
            "skill": "FastAPI & REST Endpoints",
            "required_level": "Intermediate",
            "team_status": "covered" if any(k in lower_skills for k in ["python", "fastapi", "backend"]) else "partial",
            "learning_resource": "FastAPI Official First Steps",
            "resource_url": "https://fastapi.tiangolo.com/tutorial/first-steps/",
        },
        {
            "skill": "SQLite / Relational Modeling",
            "required_level": "Beginner",
            "team_status": "covered" if any(k in lower_skills for k in ["sql", "sqlite", "postgres", "postgresql", "python"]) else "partial",
            "learning_resource": "SQLite in Python Standard Library",
            "resource_url": "https://docs.python.org/3/library/sqlite3.html",
        },
        {
            "skill": "Structured LLM Extraction",
            "required_level": "Beginner",
            "team_status": "covered" if any(k in lower_skills for k in ["ai", "llm", "gemini", "langchain", "langgraph"]) else "missing",
            "learning_resource": "Gemini API Structured JSON Output",
            "resource_url": "https://ai.google.dev/gemini-api/docs/structured-output",
        },
    ]

    covered = sum(1 for c in capabilities if c["team_status"] == "covered")
    partial = sum(1 for c in capabilities if c["team_status"] == "partial")
    readiness = int(((covered + 0.5 * partial) / len(capabilities)) * 100)

    missing_items = [c["skill"] for c in capabilities if c["team_status"] != "covered"]
    next_step = (
        f"Focus on {missing_items[0]} first using the linked quickstart guide."
        if missing_items
        else "Team covers all core stack requirements—start Milestone 1 immediately!"
    )

    skill_gap = {
        "team_skills_provided": team_skills,
        "required_capabilities": capabilities,
        "readiness_score": readiness,
        "recommended_next_step": next_step,
    }

    elapsed = int((time.perf_counter() - t0) * 1000)
    log = {
        "node": "skills",
        "label": "Skill Gap Analyzer",
        "status": "completed",
        "summary": f"Team readiness {readiness}% across {len(capabilities)} core capabilities.",
        "timestamp": _now_iso(),
        "duration_ms": elapsed,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "node_complete", {"log": log, "data": {"skill_gap_analysis": skill_gap}})
    return {"skill_gap_analysis": skill_gap, "node_logs": logs}


async def act_checkpoint_node(state: AgentState) -> AgentState:
    await _emit(state, "node_start", {"node": "act", "label": "Action Checkpoint"})
    tasks = state["project_blueprint"].get("tasks", [])
    log = {
        "node": "act",
        "label": "Action Checkpoint",
        "status": "awaiting_approval",
        "summary": f"Prepared {len(tasks)} MVP tasks for GitHub issue creation. Awaiting human approval.",
        "timestamp": _now_iso(),
        "duration_ms": 50,
    }
    logs = [*state.get("node_logs", []), log]
    await _emit(state, "awaiting_approval", {"log": log})
    return {"node_logs": logs}


def build_catalyst_graph():
    graph = StateGraph(AgentState)
    graph.add_node("understand", understand_node)
    graph.add_node("research", research_node)
    graph.add_node("validate", validate_node)
    graph.add_node("evaluate", evaluate_node)
    graph.add_node("plan", plan_node)
    graph.add_node("skills", skills_node)
    graph.add_node("act", act_checkpoint_node)

    graph.set_entry_point("understand")
    graph.add_edge("understand", "research")
    graph.add_edge("research", "validate")
    graph.add_edge("validate", "evaluate")
    graph.add_edge("evaluate", "plan")
    graph.add_edge("plan", "skills")
    graph.add_edge("skills", "act")
    graph.add_edge("act", END)
    return graph.compile()


CATALYST_GRAPH = build_catalyst_graph()


async def run_agent_workflow(
    run_id: str,
    submission: dict[str, Any],
    gemini_api_key: str | None = None,
    tavily_api_key: str | None = None,
    emit: Callable[[dict[str, Any]], Awaitable[None]] | None = None,
) -> AgentState:
    resolved_gemini = gemini_api_key or os.getenv("GEMINI_API_KEY") or None
    resolved_tavily = tavily_api_key or os.getenv("TAVILY_API_KEY") or None
    mode = "live_gemini" if resolved_gemini else "demo"

    initial_state: AgentState = {
        "run_id": run_id,
        "submission": submission,
        "gemini_api_key": resolved_gemini,
        "tavily_api_key": resolved_tavily,
        "mode": mode,
        "node_logs": [],
        "emit": emit,
    }
    return await CATALYST_GRAPH.ainvoke(initial_state)
