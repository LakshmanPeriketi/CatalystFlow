# CatalystFlow — AI-Powered Innovation Agent

> **Turn overlooked problems into validated, buildable solutions.**
> Built for **AI Agent Hackathon 2026** (Open Innovation Track).

## 1. Problem Statement
Many aspiring innovators, students, and hackathon teams notice real-world problems—especially in underserved local communities—but struggle to turn them into feasible, well-scoped projects. Existing tools handle isolated steps (chatbots for brainstorming, spreadsheets for tasks, search engines for research), forcing users to stitch the entire journey together manually.

## 2. Solution: CatalystFlow
**CatalystFlow** is a stateful, human-in-the-loop AI agent that guides creators through the complete early innovation lifecycle:
1. **Input & Context (`understand`)**: Extracts affected users, pain points, constraints, and desired outcomes into an editable Problem Brief.
2. **Web Research (`research`)**: Queries public sources (Tavily, Wikipedia, GitHub Repositories) and stores clickable URLs with retrieval timestamps.
3. **Solution Validation (`validate`)**: Compares existing tools against user constraints, surfaces capability gaps, and explicitly labels unverified assumptions as **Hypotheses to Validate**.
4. **Opportunity Assessment (`evaluate`)**: Scores the idea transparently across 5 criteria (*User Impact, Urgency, Feasibility, Reach, Differentiation*).
5. **Project Architect (`plan`)**: Generates an MVP scope, layered architecture, milestones, risks, success metrics, and actionable tasks (exportable as Markdown).
6. **Skill Gap Analyzer (`skills`)**: Maps required capabilities against the team's skills and recommends targeted learning resources.
7. **Action Checkpoint (`act`)**: Pauses for **explicit human approval** before creating GitHub issues (supports both Live GitHub REST API and safe Simulated Demo Mode).

## 3. Technical Architecture
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS v4 + Lucide Icons
- **Backend**: Python + FastAPI + Server-Sent Events (SSE) for real-time node streaming
- **Agent Orchestration**: LangGraph (`StateGraph`) stateful multi-node workflow
- **LLM & Research**: Google Gemini 2.0 Flash (optional `GEMINI_API_KEY`) with a built-in **Smart Demo Mode** fallback so the full workflow runs out of the box
- **Database**: SQLite (`catalystflow.db`) pre-seeded with realistic scenarios

## 4. Running Locally

### Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Use the **Config** button in the top-right to optionally add a `GEMINI_API_KEY`, `TAVILY_API_KEY`, or `GITHUB_TOKEN` at runtime.
