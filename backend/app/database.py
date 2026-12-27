from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent.parent / "catalystflow.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS submissions (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                affected_users TEXT DEFAULT '',
                location_context TEXT DEFAULT '',
                constraints TEXT DEFAULT '',
                evidence_links TEXT DEFAULT '[]',
                team_skills TEXT DEFAULT '[]',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS agent_runs (
                id TEXT PRIMARY KEY,
                submission_id TEXT NOT NULL,
                status TEXT NOT NULL,
                current_node TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'demo',
                node_logs TEXT DEFAULT '[]',
                problem_brief TEXT,
                research_sources TEXT DEFAULT '[]',
                validation_result TEXT,
                opportunity_assessment TEXT,
                project_blueprint TEXT,
                skill_gap_analysis TEXT,
                action_results TEXT DEFAULT '[]',
                error_message TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (submission_id) REFERENCES submissions(id)
            );
            """
        )
        conn.commit()
        _seed_initial_data(conn)
    finally:
        conn.close()


def _seed_initial_data(conn: sqlite3.Connection) -> None:
    count = conn.execute("SELECT COUNT(*) FROM submissions").fetchone()[0]
    if count > 0:
        return

    seed_submissions = [
        {
            "id": "sub-repair-shop",
            "title": "Missed Follow-ups in Neighbourhood Repair Shops",
            "description": (
                "Small neighbourhood repair shops (appliances, bikes, electronics) receive customer "
                "requests through phone calls, walk-ins, and WhatsApp messages. They often lose track "
                "of requests, promised repair dates, spare-part updates, and customer follow-ups."
            ),
            "affected_users": "Independent repair shop owners, technicians, and local customers",
            "location_context": "Tier-2/Tier-3 urban neighbourhoods & local markets",
            "constraints": "Zero IT staff, low monthly budget (<$10/mo), mobile-first, multilingual users",
            "evidence_links": json.dumps([]),
            "team_skills": json.dumps(["React", "Python", "Tailwind CSS"]),
            "created_at": "2026-12-26T10:00:00Z",
            "run": {
                "id": "run-repair-shop",
                "status": "completed",
                "current_node": "act",
                "mode": "demo",
                "node_logs": json.dumps([
                    {"node": "understand", "label": "Input & Context", "status": "completed", "summary": "Extracted 2 user groups, 3 core pain points, and mobile/budget constraints.", "timestamp": "2026-12-26T10:00:02Z", "duration_ms": 620},
                    {"node": "research", "label": "Web Research", "status": "completed", "summary": "Retrieved 3 existing lightweight CRM & ticketing references.", "timestamp": "2026-12-26T10:00:04Z", "duration_ms": 1450},
                    {"node": "validate", "label": "Solution Validation", "status": "completed", "summary": "Identified affordability & multilingual intake gaps (marked as hypotheses).", "timestamp": "2026-12-26T10:00:06Z", "duration_ms": 840},
                    {"node": "evaluate", "label": "Opportunity Assessment", "status": "completed", "summary": "Scored 8.4/10 overall with High impact & feasibility.", "timestamp": "2026-12-26T10:00:07Z", "duration_ms": 710},
                    {"node": "plan", "label": "Project Architect", "status": "completed", "summary": "Generated MVP blueprint with 3 milestones and 5 actionable tasks.", "timestamp": "2026-12-26T10:00:09Z", "duration_ms": 980},
                    {"node": "skills", "label": "Skill Gap Analyzer", "status": "completed", "summary": "Team readiness 75%; flagged WhatsApp webhook & reminder scheduling.", "timestamp": "2026-12-26T10:00:10Z", "duration_ms": 540},
                    {"node": "act", "label": "Action Checkpoint", "status": "completed", "summary": "Approved and created 2 simulated GitHub issues for Milestone 1.", "timestamp": "2026-12-26T10:01:12Z", "duration_ms": 320}
                ]),
                "problem_brief": json.dumps({
                    "problem_statement": "Small neighbourhood repair shops lack a unified, low-friction system to capture customer repair requests across calls and messaging apps, resulting in missed promised dates and poor follow-up.",
                    "affected_users": ["Independent repair shop owners", "Shop technicians", "Local walk-in & repeat customers"],
                    "core_pain_points": [
                        "Fragmented request intake across phone calls, walk-ins, and messaging apps",
                        "No shared status tracker for promised dates or spare-part delays",
                        "Manual follow-ups are forgotten during busy shop hours"
                    ],
                    "context_and_constraints": [
                        "No dedicated IT staff; owner operates from a smartphone",
                        "Ultra-low budget sensitivity (< $10/month)",
                        "Multilingual & voice-note heavy customer communication"
                    ],
                    "desired_outcome": "A mobile-first unified repair intake and automated status/reminder workflow that cuts missed follow-ups.",
                    "theme_category": "Local Commerce & Micro-SMB Ops"
                }),
                "research_sources": json.dumps([
                    {
                        "title": "RepairShopr — Repair Shop POS & Ticketing Software",
                        "url": "https://www.repairshopr.com/",
                        "snippet": "Full-featured repair shop ticketing, invoicing, and CRM starting around $139/month for solo shops.",
                        "source_type": "curated_fallback",
                        "retrieved_at": "2026-12-26T10:00:04Z"
                    },
                    {
                        "title": "Trello — Visual Kanban Boards for Small Teams",
                        "url": "https://trello.com/",
                        "snippet": "General-purpose task boards; lacks native customer SMS/WhatsApp status updates or repair-ticket intake.",
                        "source_type": "curated_fallback",
                        "retrieved_at": "2026-12-26T10:00:04Z"
                    },
                    {
                        "title": "WhatsApp Business App — Quick Replies & Labels",
                        "url": "https://business.whatsapp.com/",
                        "snippet": "Widely used by local shops for chat, but lacks structured repair due-date tracking and automated escalation.",
                        "source_type": "curated_fallback",
                        "retrieved_at": "2026-12-26T10:00:04Z"
                    }
                ]),
                "validation_result": json.dumps({
                    "existing_solutions": [
                        {
                            "name": "RepairShopr / RepairDesk",
                            "what_it_does": "Comprehensive POS, inventory, and repair ticketing SaaS.",
                            "limitation_for_user": "Priced for Western multi-tech stores ($99–$139+/mo) and too complex for 1–3 person neighbourhood shops.",
                            "source_url": "https://www.repairshopr.com/"
                        },
                        {
                            "name": "WhatsApp Business + Paper Notebook",
                            "what_it_does": "Chat labels and manual paper logs for intake.",
                            "limitation_for_user": "No automated due-date reminders, search across old chats is slow, and technicians lack a shared queue.",
                            "source_url": "https://business.whatsapp.com/"
                        }
                    ],
                    "identified_gaps": [
                        "Lack of sub-10-second mobile ticket capture from voice/text messages",
                        "No zero-training status link customers can check without installing an app"
                    ],
                    "hypotheses_to_validate": [
                        "Hypothesis: Shop owners will adopt a 1-tap ticket + automated reminder tool if setup takes under 5 minutes.",
                        "Hypothesis: Sending customers a read-only status link reduces 'is it ready?' phone interruptions by 40%+."
                    ],
                    "validation_caveat": "Based on public SaaS pricing and feature pages; direct interviews with 5–10 local shop owners are needed to validate willingness to pay."
                }),
                "opportunity_assessment": json.dumps({
                    "overall_score": 8.4,
                    "confidence": "High",
                    "criteria": [
                        {"name": "User Impact", "score": 9, "rationale": "Directly prevents lost revenue and customer frustration for micro-businesses."},
                        {"name": "Urgency", "score": 8, "rationale": "Missed follow-ups happen daily in high-volume walk-in shops."},
                        {"name": "Feasibility", "score": 9, "rationale": "Can be built as a lightweight PWA + FastAPI backend in 48 hours."},
                        {"name": "Reach", "score": 9, "rationale": "Millions of independent repair shops globally operate on paper + chat."},
                        {"name": "Differentiation", "score": 7, "rationale": "Focuses on ultra-lightweight, multilingual voice/chat-to-ticket rather than heavy POS."}
                    ],
                    "key_assumptions": [
                        "Shop owners already use a smartphone daily",
                        "Customers are comfortable receiving an SMS/WhatsApp status link"
                    ],
                    "recommendation": "Strong Proceed — Build a focused 3-screen MVP (Quick Intake, Active Queue, Customer Status Link) and test with 3 local shops."
                }),
                "project_blueprint": json.dumps({
                    "project_name": "FixTrack Lite",
                    "tagline": "10-second repair intake & automated customer follow-ups for local shops",
                    "mvp_features": [
                        "Unified 10-second repair ticket intake (item, issue, promised date, phone)",
                        "Today's Due & Overdue smart queue for technicians",
                        "One-click shareable customer status page (no login required)",
                        "Automated reminder drafts for parts-arrived and ready-for-pickup"
                    ],
                    "architecture": [
                        {"layer": "Frontend PWA", "technology": "React + Tailwind CSS", "purpose": "Mobile-first shop queue and 10-second ticket creation"},
                        {"layer": "Backend API", "technology": "FastAPI + SQLite", "purpose": "Ticket state machine, status links, and reminder scheduler"},
                        {"layer": "AI Intake Helper", "technology": "Gemini Flash / Structured Extraction", "purpose": "Converts pasted chat/voice transcripts into structured repair tickets"}
                    ],
                    "milestones": [
                        {"id": "m1", "title": "Core Intake & Queue", "target_window": "Day 1", "deliverables": ["Ticket CRUD API", "Mobile intake form", "Due-date queue"], "status": "completed"},
                        {"id": "m2", "title": "AI Chat-to-Ticket & Status Link", "target_window": "Day 2 AM", "deliverables": ["Transcript parser", "Public status URL"], "status": "in_progress"},
                        {"id": "m3", "title": "Reminders & Pilot Test", "target_window": "Day 2 PM", "deliverables": ["Reminder queue", "Live deployment"], "status": "pending"}
                    ],
                    "tasks": [
                        {"id": "t1", "milestone_id": "m1", "title": "Design SQLite schema for repair tickets & status history", "description": "Create tickets table with promised_date, customer_phone, status, and public_token.", "priority": "High", "status": "done", "github_issue_url": "https://github.com/catalystflow-demo/fixtrack-lite/issues/1", "github_issue_number": 1},
                        {"id": "t2", "milestone_id": "m1", "title": "Build 10-second mobile intake drawer", "description": "Minimal form with quick presets for common repair items and promised date chips.", "priority": "High", "status": "done", "github_issue_url": "https://github.com/catalystflow-demo/fixtrack-lite/issues/2", "github_issue_number": 2},
                        {"id": "t3", "milestone_id": "m2", "title": "Implement AI chat-paste to ticket extractor", "description": "Extract customer name, device, and issue from raw WhatsApp/SMS text.", "priority": "High", "status": "in_progress", "github_issue_url": None, "github_issue_number": None},
                        {"id": "t4", "milestone_id": "m2", "title": "Create public read-only customer status page", "description": "Tokenized URL showing live repair stage and pickup readiness.", "priority": "Medium", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                        {"id": "t5", "milestone_id": "m3", "title": "Add overdue follow-up alert banner", "description": "Highlight tickets within 2 hours of promised pickup time.", "priority": "Medium", "status": "todo", "github_issue_url": None, "github_issue_number": None}
                    ],
                    "risks": [
                        {"risk": "Shop owners revert to paper during rush hours", "mitigation": "Keep ticket creation under 3 taps and support voice-note paste."},
                        {"risk": "WhatsApp Business API approval takes days", "mitigation": "Use wa.me deep-links with pre-filled messages for the MVP."}
                    ],
                    "success_metrics": [
                        "Time to log a new repair request < 15 seconds",
                        "Overdue tickets without customer notification reduced to < 5%"
                    ]
                }),
                "skill_gap_analysis": json.dumps({
                    "team_skills_provided": ["React", "Python", "Tailwind CSS"],
                    "required_capabilities": [
                        {"skill": "React + Tailwind Mobile UI", "required_level": "Intermediate", "team_status": "covered", "learning_resource": "Tailwind Responsive Design Patterns", "resource_url": "https://tailwindcss.com/docs/responsive-design"},
                        {"skill": "FastAPI + SQLite", "required_level": "Intermediate", "team_status": "covered", "learning_resource": "FastAPI SQL Databases Guide", "resource_url": "https://fastapi.tiangolo.com/tutorial/sql-databases/"},
                        {"skill": "PWA Offline Caching", "required_level": "Beginner", "team_status": "missing", "learning_resource": "Vite PWA Plugin Quickstart", "resource_url": "https://vite-pwa-org.netlify.app/guide/"},
                        {"skill": "wa.me Deep-Link Messaging", "required_level": "Beginner", "team_status": "partial", "learning_resource": "WhatsApp Click-to-Chat Docs", "resource_url": "https://faq.whatsapp.com/5913398998672934"}
                    ],
                    "readiness_score": 75,
                    "recommended_next_step": "Spend 20 minutes configuring Vite PWA manifest so shop owners can pin the app to their home screen."
                }),
                "action_results": json.dumps([
                    {"task_id": "t1", "status": "simulated", "issue_number": 1, "url": "https://github.com/catalystflow-demo/fixtrack-lite/issues/1", "title": "Design SQLite schema for repair tickets & status history"},
                    {"task_id": "t2", "status": "simulated", "issue_number": 2, "url": "https://github.com/catalystflow-demo/fixtrack-lite/issues/2", "title": "Build 10-second mobile intake drawer"}
                ]),
            },
        },
        {
            "id": "sub-campus-surplus",
            "title": "Campus Dining & Event Food Surplus Redistribution",
            "description": (
                "University events and campus cafeterias frequently end up with safe, untouched surplus food "
                "after conferences and meal hours, while students on tight budgets miss out because notifications "
                "are buried in email lists or happen too late."
            ),
            "affected_users": "Campus event organizers, dining staff, and food-insecure students",
            "location_context": "University campuses & student housing",
            "constraints": "Strict food-safety time windows (< 2 hours), zero spam, opt-in alerts",
            "evidence_links": json.dumps([]),
            "team_skills": json.dumps(["React", "FastAPI", "PostgreSQL"]),
            "created_at": "2026-12-26T11:30:00Z",
            "run": {
                "id": "run-campus-surplus",
                "status": "awaiting_approval",
                "current_node": "act",
                "mode": "demo",
                "node_logs": json.dumps([
                    {"node": "understand", "label": "Input & Context", "status": "completed", "summary": "Extracted campus stakeholders & 2-hour food safety window.", "timestamp": "2026-12-26T11:30:02Z", "duration_ms": 580},
                    {"node": "research", "label": "Web Research", "status": "completed", "summary": "Retrieved 2 campus food recovery references.", "timestamp": "2026-12-26T11:30:04Z", "duration_ms": 1120},
                    {"node": "validate", "label": "Solution Validation", "status": "completed", "summary": "Flagged real-time claim-count gap to prevent wasted trips.", "timestamp": "2026-12-26T11:30:05Z", "duration_ms": 790},
                    {"node": "evaluate", "label": "Opportunity Assessment", "status": "completed", "summary": "Scored 8.0/10 overall.", "timestamp": "2026-12-26T11:30:06Z", "duration_ms": 650},
                    {"node": "plan", "label": "Project Architect", "status": "completed", "summary": "Created 3-milestone MVP blueprint.", "timestamp": "2026-12-26T11:30:08Z", "duration_ms": 910},
                    {"node": "skills", "label": "Skill Gap Analyzer", "status": "completed", "summary": "Team readiness 85%.", "timestamp": "2026-12-26T11:30:09Z", "duration_ms": 490},
                    {"node": "act", "label": "Action Checkpoint", "status": "awaiting_approval", "summary": "Ready to create 4 GitHub issues pending human approval.", "timestamp": "2026-12-26T11:30:10Z", "duration_ms": 120}
                ]),
                "problem_brief": json.dumps({
                    "problem_statement": "Campus events discard edible surplus food because organizers lack a fast, safety-compliant way to notify nearby students with live portion counts.",
                    "affected_users": ["Event organizers", "Campus dining coordinators", "Students"],
                    "core_pain_points": [
                        "Email blasts are too slow for 90-minute food safety windows",
                        "Students walk to venues only to find food already gone",
                        "Organizers fear liability without clear pickup cutoffs"
                    ],
                    "context_and_constraints": [
                        "2-hour maximum pickup window",
                        "Real-time portion countdown required",
                        "Campus-verified opt-in only"
                    ],
                    "desired_outcome": "Instant geo-filtered surplus alerts with live claim counters and automatic expiry.",
                    "theme_category": "Sustainability & Campus Communities"
                }),
                "research_sources": json.dumps([
                    {
                        "title": "Food Recovery Network — Campus Chapters",
                        "url": "https://www.foodrecoverynetwork.org/",
                        "snippet": "Student-led chapters recovering dining hall surplus; relies on scheduled volunteer shifts rather than ad-hoc event alerts.",
                        "source_type": "curated_fallback",
                        "retrieved_at": "2026-12-26T11:30:04Z"
                    }
                ]),
                "validation_result": json.dumps({
                    "existing_solutions": [
                        {
                            "name": "GroupMe / Slack Channels",
                            "what_it_does": "Ad-hoc chat posts announcing leftover pizza.",
                            "limitation_for_user": "No live portion counter, no expiry timer, and high notification fatigue.",
                            "source_url": None
                        }
                    ],
                    "identified_gaps": [
                        "Live portion reservation so students don't arrive to empty trays",
                        "Auto-expiring listings tied to food-safety timestamps"
                    ],
                    "hypotheses_to_validate": [
                        "Hypothesis: A 30-second organizer post flow will double event participation vs email."
                    ],
                    "validation_caveat": "Requires validation with campus dining services regarding food-safety disclaimer wording."
                }),
                "opportunity_assessment": json.dumps({
                    "overall_score": 8.0,
                    "confidence": "Medium",
                    "criteria": [
                        {"name": "User Impact", "score": 9, "rationale": "Reduces food waste while supporting student budgets."},
                        {"name": "Urgency", "score": 8, "rationale": "Time-critical 1–2 hour window."},
                        {"name": "Feasibility", "score": 8, "rationale": "Straightforward real-time feed + countdown."},
                        {"name": "Reach", "score": 7, "rationale": "Applicable across hundreds of campuses."},
                        {"name": "Differentiation", "score": 8, "rationale": "Live portion locking + auto-expiry."}
                    ],
                    "key_assumptions": ["Campus student orgs are willing to post surplus for 30 seconds post-event"],
                    "recommendation": "Proceed — Focus on ultra-fast organizer posting and live portion decrement."
                }),
                "project_blueprint": json.dumps({
                    "project_name": "PlatePing",
                    "tagline": "Real-time, auto-expiring campus surplus food alerts",
                    "mvp_features": [
                        "30-second surplus drop form with portion count & expiry timer",
                        "1-tap 'Claim Portion' button that decrements available count",
                        "Auto-archive when timer hits 0 or portions reach 0"
                    ],
                    "architecture": [
                        {"layer": "Frontend", "technology": "React + Tailwind", "purpose": "Live surplus feed and organizer drop form"},
                        {"layer": "Backend", "technology": "FastAPI + SQLite", "purpose": "Atomic portion claim locking and expiry"}
                    ],
                    "milestones": [
                        {"id": "m1", "title": "Drop & Claim API", "target_window": "Day 1", "deliverables": ["Atomic claim endpoint", "Expiry filter"], "status": "pending"}
                    ],
                    "tasks": [
                        {"id": "t1", "milestone_id": "m1", "title": "Build atomic portion claim endpoint", "description": "Prevent race conditions when multiple students claim the last portion.", "priority": "High", "status": "todo", "github_issue_url": None, "github_issue_number": None},
                        {"id": "t2", "milestone_id": "m1", "title": "Add countdown timer & auto-expire badge", "description": "Show minutes remaining until food-safety cutoff.", "priority": "Medium", "status": "todo", "github_issue_url": None, "github_issue_number": None}
                    ],
                    "risks": [{"risk": "Food safety liability concerns", "mitigation": "Include standard campus Good Samaritan & allergen checklist."}],
                    "success_metrics": ["Claimed portions picked up before expiry > 85%"]
                }),
                "skill_gap_analysis": json.dumps({
                    "team_skills_provided": ["React", "FastAPI", "PostgreSQL"],
                    "required_capabilities": [
                        {"skill": "Atomic DB Transactions", "required_level": "Intermediate", "team_status": "covered", "learning_resource": "SQLite / Postgres Locking", "resource_url": "https://www.postgresql.org/docs/current/explicit-locking.html"}
                    ],
                    "readiness_score": 85,
                    "recommended_next_step": "Build the organizer drop form first and test with one student club."
                }),
                "action_results": json.dumps([]),
            },
        },
    ]

    for sub in seed_submissions:
        conn.execute(
            """
            INSERT INTO submissions (id, title, description, affected_users, location_context, constraints, evidence_links, team_skills, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                sub["id"],
                sub["title"],
                sub["description"],
                sub["affected_users"],
                sub["location_context"],
                sub["constraints"],
                sub["evidence_links"],
                sub["team_skills"],
                sub["created_at"],
            ),
        )
        run = sub["run"]
        conn.execute(
            """
            INSERT INTO agent_runs (
                id, submission_id, status, current_node, mode, node_logs,
                problem_brief, research_sources, validation_result,
                opportunity_assessment, project_blueprint, skill_gap_analysis,
                action_results, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run["id"],
                sub["id"],
                run["status"],
                run["current_node"],
                run["mode"],
                run["node_logs"],
                run["problem_brief"],
                run["research_sources"],
                run["validation_result"],
                run["opportunity_assessment"],
                run["project_blueprint"],
                run["skill_gap_analysis"],
                run["action_results"],
                sub["created_at"],
                sub["created_at"],
            ),
        )
    conn.commit()
