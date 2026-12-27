from __future__ import annotations

import asyncio
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from .agent.engine import run_agent_workflow
from .database import get_connection, init_db
from .models import (
    ActionApprovalRequest,
    BriefUpdate,
    ProblemSubmissionCreate,
    RuntimeConfigUpdate,
    TaskStatusUpdate,
)

load_dotenv()

app = FastAPI(title="CatalystFlow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Runtime overrides (kept in memory for current server session)
RUNTIME_CONFIG: dict[str, str | None] = {
    "gemini_api_key": os.getenv("GEMINI_API_KEY") or None,
    "tavily_api_key": os.getenv("TAVILY_API_KEY") or None,
    "github_token": os.getenv("GITHUB_TOKEN") or None,
    "github_default_repo": os.getenv("GITHUB_DEFAULT_REPO") or None,
}

# Active SSE queues per run_id
RUN_QUEUES: dict[str, list[asyncio.Queue[dict[str, Any]]]] = {}


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


@app.on_event("startup")
def on_startup() -> None:
    init_db()


def _serialize_run(row: Any) -> dict[str, Any]:
    return {
        "id": row["id"],
        "submission_id": row["submission_id"],
        "status": row["status"],
        "current_node": row["current_node"],
        "mode": row["mode"],
        "node_logs": json.loads(row["node_logs"] or "[]"),
        "problem_brief": json.loads(row["problem_brief"]) if row["problem_brief"] else None,
        "research_sources": json.loads(row["research_sources"] or "[]"),
        "validation_result": json.loads(row["validation_result"]) if row["validation_result"] else None,
        "opportunity_assessment": json.loads(row["opportunity_assessment"]) if row["opportunity_assessment"] else None,
        "project_blueprint": json.loads(row["project_blueprint"]) if row["project_blueprint"] else None,
        "skill_gap_analysis": json.loads(row["skill_gap_analysis"]) if row["skill_gap_analysis"] else None,
        "action_results": json.loads(row["action_results"] or "[]"),
        "error_message": row["error_message"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "CatalystFlow Agent API",
        "gemini_configured": bool(RUNTIME_CONFIG.get("gemini_api_key")),
        "github_configured": bool(RUNTIME_CONFIG.get("github_token")),
    }


@app.get("/api/settings")
def get_settings() -> dict[str, Any]:
    return {
        "gemini_configured": bool(RUNTIME_CONFIG.get("gemini_api_key")),
        "tavily_configured": bool(RUNTIME_CONFIG.get("tavily_api_key")),
        "github_configured": bool(RUNTIME_CONFIG.get("github_token")),
        "github_default_repo": RUNTIME_CONFIG.get("github_default_repo") or "",
    }


@app.post("/api/settings")
def update_settings(payload: RuntimeConfigUpdate) -> dict[str, Any]:
    if payload.gemini_api_key is not None:
        RUNTIME_CONFIG["gemini_api_key"] = payload.gemini_api_key.strip() or None
    if payload.tavily_api_key is not None:
        RUNTIME_CONFIG["tavily_api_key"] = payload.tavily_api_key.strip() or None
    if payload.github_token is not None:
        RUNTIME_CONFIG["github_token"] = payload.github_token.strip() or None
    if payload.github_default_repo is not None:
        RUNTIME_CONFIG["github_default_repo"] = payload.github_default_repo.strip() or None
    return get_settings()


@app.get("/api/submissions")
def list_submissions() -> list[dict[str, Any]]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT s.*, r.id AS run_id, r.status AS run_status, r.mode AS run_mode,
                   r.opportunity_assessment, r.project_blueprint, r.problem_brief
            FROM submissions s
            LEFT JOIN agent_runs r ON r.submission_id = s.id
            ORDER BY s.created_at DESC
            """
        ).fetchall()
        items = []
        for row in rows:
            opp = json.loads(row["opportunity_assessment"]) if row["opportunity_assessment"] else None
            bp = json.loads(row["project_blueprint"]) if row["project_blueprint"] else None
            brief = json.loads(row["problem_brief"]) if row["problem_brief"] else None
            items.append(
                {
                    "id": row["id"],
                    "title": row["title"],
                    "description": row["description"],
                    "affected_users": row["affected_users"],
                    "location_context": row["location_context"],
                    "constraints": row["constraints"],
                    "team_skills": json.loads(row["team_skills"] or "[]"),
                    "created_at": row["created_at"],
                    "run_id": row["run_id"],
                    "run_status": row["run_status"],
                    "run_mode": row["run_mode"],
                    "overall_score": opp.get("overall_score") if opp else None,
                    "project_name": bp.get("project_name") if bp else None,
                    "theme_category": brief.get("theme_category") if brief else None,
                }
            )
        return items
    finally:
        conn.close()


async def _broadcast(run_id: str, event: dict[str, Any]) -> None:
    for q in RUN_QUEUES.get(run_id, []):
        await q.put(event)


async def _execute_run_task(
    run_id: str,
    submission: dict[str, Any],
    gemini_key_override: str | None,
) -> None:
    async def emit(event: dict[str, Any]) -> None:
        await _broadcast(run_id, event)

    gemini_key = gemini_key_override or RUNTIME_CONFIG.get("gemini_api_key")
    tavily_key = RUNTIME_CONFIG.get("tavily_api_key")
    mode = "live_gemini" if gemini_key else "demo"

    try:
        result = await run_agent_workflow(
            run_id=run_id,
            submission=submission,
            gemini_api_key=gemini_key,
            tavily_api_key=tavily_key,
            emit=emit,
        )
        conn = get_connection()
        try:
            conn.execute(
                """
                UPDATE agent_runs
                SET status = ?, current_node = ?, mode = ?, node_logs = ?,
                    problem_brief = ?, research_sources = ?, validation_result = ?,
                    opportunity_assessment = ?, project_blueprint = ?, skill_gap_analysis = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    "awaiting_approval",
                    "act",
                    mode,
                    json.dumps(result.get("node_logs", [])),
                    json.dumps(result.get("problem_brief")),
                    json.dumps(result.get("research_sources", [])),
                    json.dumps(result.get("validation_result")),
                    json.dumps(result.get("opportunity_assessment")),
                    json.dumps(result.get("project_blueprint")),
                    json.dumps(result.get("skill_gap_analysis")),
                    _now_iso(),
                    run_id,
                ),
            )
            conn.commit()
        finally:
            conn.close()

        await _broadcast(run_id, {"type": "workflow_ready", "run_id": run_id})
    except Exception as exc:
        conn = get_connection()
        try:
            conn.execute(
                "UPDATE agent_runs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?",
                ("error", str(exc), _now_iso(), run_id),
            )
            conn.commit()
        finally:
            conn.close()
        await _broadcast(run_id, {"type": "error", "message": str(exc)})


@app.post("/api/submissions")
async def create_submission(payload: ProblemSubmissionCreate) -> dict[str, Any]:
    sub_id = f"sub-{uuid.uuid4().hex[:8]}"
    run_id = f"run-{uuid.uuid4().hex[:8]}"
    now = _now_iso()
    mode = "live_gemini" if (payload.gemini_api_key or RUNTIME_CONFIG.get("gemini_api_key")) else "demo"

    conn = get_connection()
    try:
        conn.execute(
            """
            INSERT INTO submissions (id, title, description, affected_users, location_context, constraints, evidence_links, team_skills, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sub_id,
                payload.title,
                payload.description,
                payload.affected_users,
                payload.location_context,
                payload.constraints,
                json.dumps(payload.evidence_links),
                json.dumps(payload.team_skills),
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO agent_runs (id, submission_id, status, current_node, mode, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (run_id, sub_id, "running", "understand", mode, now, now),
        )
        conn.commit()
    finally:
        conn.close()

    sub_dict = payload.model_dump()
    sub_dict["id"] = sub_id
    asyncio.create_task(_execute_run_task(run_id, sub_dict, payload.gemini_api_key))
    return {"submission_id": sub_id, "run_id": run_id, "mode": mode}


@app.get("/api/runs/{run_id}")
def get_run(run_id: str) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM agent_runs WHERE id = ?", (run_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Agent run not found")
        sub = conn.execute("SELECT * FROM submissions WHERE id = ?", (row["submission_id"],)).fetchone()
        data = _serialize_run(row)
        data["submission"] = {
            "id": sub["id"],
            "title": sub["title"],
            "description": sub["description"],
            "affected_users": sub["affected_users"],
            "location_context": sub["location_context"],
            "constraints": sub["constraints"],
            "team_skills": json.loads(sub["team_skills"] or "[]"),
            "created_at": sub["created_at"],
        } if sub else None
        return data
    finally:
        conn.close()


@app.get("/api/runs/{run_id}/stream")
async def stream_run(run_id: str) -> StreamingResponse:
    queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
    RUN_QUEUES.setdefault(run_id, []).append(queue)

    async def event_generator():
        try:
            yield f"data: {json.dumps({'type': 'connected', 'run_id': run_id})}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {json.dumps(event)}\n\n"
                    if event.get("type") in {"workflow_ready", "error"}:
                        break
                except asyncio.TimeoutError:
                    yield f"data: {json.dumps({'type': 'heartbeat'})}\n\n"
        finally:
            if run_id in RUN_QUEUES and queue in RUN_QUEUES[run_id]:
                RUN_QUEUES[run_id].remove(queue)

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.put("/api/runs/{run_id}/brief")
def update_brief(run_id: str, payload: BriefUpdate) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT id FROM agent_runs WHERE id = ?", (run_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Agent run not found")
        conn.execute(
            "UPDATE agent_runs SET problem_brief = ?, updated_at = ? WHERE id = ?",
            (json.dumps(payload.model_dump()), _now_iso(), run_id),
        )
        conn.commit()
        return {"status": "updated", "problem_brief": payload.model_dump()}
    finally:
        conn.close()


@app.patch("/api/runs/{run_id}/tasks/{task_id}")
def update_task_status(run_id: str, task_id: str, payload: TaskStatusUpdate) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT project_blueprint FROM agent_runs WHERE id = ?", (run_id,)).fetchone()
        if not row or not row["project_blueprint"]:
            raise HTTPException(status_code=404, detail="Project blueprint not found")
        bp = json.loads(row["project_blueprint"])
        updated = False
        for task in bp.get("tasks", []):
            if task["id"] == task_id:
                task["status"] = payload.status
                updated = True
                break
        if not updated:
            raise HTTPException(status_code=404, detail="Task not found")
        conn.execute(
            "UPDATE agent_runs SET project_blueprint = ?, updated_at = ? WHERE id = ?",
            (json.dumps(bp), _now_iso(), run_id),
        )
        conn.commit()
        return {"status": "updated", "project_blueprint": bp}
    finally:
        conn.close()


@app.post("/api/runs/{run_id}/approve-actions")
async def approve_actions(run_id: str, payload: ActionApprovalRequest) -> dict[str, Any]:
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM agent_runs WHERE id = ?", (run_id,)).fetchone()
        if not row or not row["project_blueprint"]:
            raise HTTPException(status_code=404, detail="Agent run or blueprint not found")
        bp = json.loads(row["project_blueprint"])
        node_logs = json.loads(row["node_logs"] or "[]")
        existing_actions = json.loads(row["action_results"] or "[]")
    finally:
        conn.close()

    token = payload.github_token or RUNTIME_CONFIG.get("github_token")
    repo = payload.github_repo or RUNTIME_CONFIG.get("github_default_repo")
    use_real_github = (not payload.simulate) and bool(token) and bool(repo)

    results: list[dict[str, Any]] = []
    selected_tasks = [t for t in bp.get("tasks", []) if t["id"] in payload.task_ids]
    if not selected_tasks:
        raise HTTPException(status_code=400, detail="No matching tasks selected")

    if use_real_github:
        async with httpx.AsyncClient(timeout=15.0) as client:
            for task in selected_tasks:
                r = await client.post(
                    f"https://api.github.com/repos/{repo}/issues",
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Accept": "application/vnd.github+json",
                        "User-Agent": "CatalystFlow-Agent",
                    },
                    json={
                        "title": f"[{bp['project_name']}] {task['title']}",
                        "body": f"{task['description']}\n\n**Priority:** {task['priority']}\n**Milestone:** {task['milestone_id']}\n\n_Generated & approved via CatalystFlow AI Agent_",
                        "labels": ["catalystflow", task["priority"].lower()],
                    },
                )
                if r.status_code in (200, 201):
                    issue = r.json()
                    task["github_issue_url"] = issue["html_url"]
                    task["github_issue_number"] = issue["number"]
                    results.append(
                        {
                            "task_id": task["id"],
                            "status": "created_github",
                            "issue_number": issue["number"],
                            "url": issue["html_url"],
                            "title": task["title"],
                        }
                    )
                else:
                    raise HTTPException(
                        status_code=400,
                        detail=f"GitHub API error ({r.status_code}): {r.text[:200]}",
                    )
    else:
        slug = bp["project_name"].lower().replace(" ", "-")
        base_num = len(existing_actions) + 1
        for idx, task in enumerate(selected_tasks):
            num = base_num + idx
            url = f"https://github.com/catalystflow-demo/{slug}/issues/{num}"
            task["github_issue_url"] = url
            task["github_issue_number"] = num
            results.append(
                {
                    "task_id": task["id"],
                    "status": "simulated",
                    "issue_number": num,
                    "url": url,
                    "title": task["title"],
                }
            )

    # Update action checkpoint log
    node_logs = [l for l in node_logs if l.get("node") != "act"]
    node_logs.append(
        {
            "node": "act",
            "label": "Action Checkpoint",
            "status": "completed",
            "summary": f"Human approved & created {len(results)} {'GitHub' if use_real_github else 'simulated GitHub'} issues.",
            "timestamp": _now_iso(),
            "duration_ms": 280,
        }
    )
    all_actions = existing_actions + results

    conn = get_connection()
    try:
        conn.execute(
            """
            UPDATE agent_runs
            SET status = ?, project_blueprint = ?, node_logs = ?, action_results = ?, updated_at = ?
            WHERE id = ?
            """,
            ("completed", json.dumps(bp), json.dumps(node_logs), json.dumps(all_actions), _now_iso(), run_id),
        )
        conn.commit()
    finally:
        conn.close()

    return {
        "status": "completed",
        "mode": "github_live" if use_real_github else "simulated",
        "created_issues": results,
        "project_blueprint": bp,
        "node_logs": node_logs,
    }


@app.get("/api/insights")
def get_blindspot_insights() -> dict[str, Any]:
    conn = get_connection()
    try:
        rows = conn.execute(
            """
            SELECT s.id, s.title, r.problem_brief, r.opportunity_assessment, r.validation_result, r.status
            FROM submissions s
            JOIN agent_runs r ON r.submission_id = s.id
            ORDER BY s.created_at DESC
            """
        ).fetchall()

        themes: dict[str, dict[str, Any]] = {}
        scores: list[float] = []
        recent_gaps: list[dict[str, str]] = []

        for row in rows:
            brief = json.loads(row["problem_brief"]) if row["problem_brief"] else {}
            opp = json.loads(row["opportunity_assessment"]) if row["opportunity_assessment"] else {}
            val = json.loads(row["validation_result"]) if row["validation_result"] else {}

            theme = brief.get("theme_category", "General Innovation")
            score = opp.get("overall_score")
            if isinstance(score, (int, float)):
                scores.append(float(score))

            bucket = themes.setdefault(theme, {"theme": theme, "count": 0, "scores": []})
            bucket["count"] += 1
            if isinstance(score, (int, float)):
                bucket["scores"].append(float(score))

            for gap in (val.get("identified_gaps") or [])[:1]:
                recent_gaps.append({"problem": row["title"], "theme": theme, "gap": gap})

        theme_list = [
            {
                "theme": t["theme"],
                "count": t["count"],
                "avg_score": round(sum(t["scores"]) / len(t["scores"]), 1) if t["scores"] else 0,
            }
            for t in themes.values()
        ]
        theme_list.sort(key=lambda x: x["count"], reverse=True)

        return {
            "total_problems": len(rows),
            "avg_opportunity_score": round(sum(scores) / len(scores), 1) if scores else 0,
            "themes": theme_list,
            "underserved_gaps": recent_gaps[:6],
        }
    finally:
        conn.close()
