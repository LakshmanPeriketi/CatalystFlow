# CatalystFlow — AI-Powered Innovation Agent

> **Turn overlooked problems into validated, buildable solutions.**  
> Built for **AI Agent Hackathon 2026** (Open Innovation Track).

---

## 1. Problem Statement
Many aspiring innovators, students, and hackathon teams notice real-world problems—especially in underserved local communities—but struggle to turn them into feasible, well-scoped projects. Existing tools handle isolated steps (chatbots for brainstorming, search engines for research, spreadsheets for tasks), leaving creators to stitch the entire journey together manually.

## 2. Solution: CatalystFlow
**CatalystFlow** is a stateful, human-in-the-loop AI agent that guides creators through the complete early innovation lifecycle inside one unified workspace:

1. **Understand (`understand`)**: Extracts affected users, core pain points, constraints, desired outcome, and theme into an inline-editable **Problem Brief**.
2. **Research (`research`)**: Queries public sources (Tavily Web Search if configured, plus Wikipedia OpenSearch and GitHub Public Repository Search) and records clickable URLs with retrieval timestamps.
3. **Validate (`validate`)**: Compares existing tools against user constraints, surfaces capability gaps, and explicitly labels unverified assumptions as **Hypotheses to Validate**.
4. **Evaluate (`evaluate`)**: Scores the opportunity transparently (1–10) across 5 criteria (*User Impact, Urgency, Feasibility, Reach, Differentiation*) with rationale and confidence levels.
5. **Project Architect (`plan`)**: Generates an MVP scope, layered architecture, milestones, risks & mitigations, success metrics, and actionable tasks (with one-click **Export Blueprint `.md`**).
6. **Skill Gap Analyzer (`skills`)**: Compares project stack requirements against your team's skills and recommends targeted learning resources.
7. **Action Checkpoint (`act`)**: Pauses at a **Human-in-the-Loop Approval Gate** before creating GitHub issues via the GitHub REST API (or saving to the local workspace backlog).

Additional capabilities:
- **Live Pipeline Streaming**: Server-Sent Events (`/api/runs/{run_id}/stream`) stream each node's execution state in real time.
- **Innovation Blindspot Radar**: Aggregates submitted problem themes, average opportunity scores, and surfaced gaps across all runs.

---

## 3. Technical Architecture

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons | Problem Intake Studio, Live Agent Workspace, Task Tracker & Blindspot Radar |
| **Backend API** | Python, FastAPI, Uvicorn, SSE | REST endpoints, real-time workflow streaming, GitHub API integration |
| **Agent Orchestration** | LangGraph (`StateGraph`) | Stateful 7-node workflow with human-in-the-loop approval checkpoint |
| **LLM & Search** | Google Gemini 2.0 Flash, Tavily / Wikipedia / GitHub APIs | Structured extraction, validation, scoring, and verifiable source retrieval |
| **Database** | SQLite (`backend/catalystflow.db`) | Persistent submissions, agent runs, edited briefs, tasks, and action logs |

---

## 4. Running Locally

### 1. Configure Environment Variables (Optional)
Copy `backend/.env.example` to `backend/.env` and add any optional keys:
```env
GEMINI_API_KEY=          # Optional: enables live Gemini 2.0 Flash reasoning
TAVILY_API_KEY=          # Optional: enhances web search (uses Wikipedia & GitHub if empty)
GITHUB_TOKEN=            # Optional: GitHub PAT (Issues read/write) for live issue creation
GITHUB_DEFAULT_REPO=     # Optional: default owner/repo for GitHub issues
```

### 2. Start the Backend (Port `8090`)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8090
```

### 3. Start the Frontend (Port `5180`)
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5180`** in your browser (`vite.config.ts` proxies `/api` to `http://127.0.0.1:8090`).

---

## 5. Deployment (Render + Vercel)

### Backend on Render
- Included [render.yaml](render.yaml) configures the FastAPI service (`rootDir: backend`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- Connect `LakshmanPeriketi/CatalystFlow` on [Render](https://render.com) (New → Blueprint or Web Service) and add your optional environment variables (`GEMINI_API_KEY`, `TAVILY_API_KEY`, `GITHUB_TOKEN`, `GITHUB_DEFAULT_REPO`).

### Frontend on Vercel
- Import `LakshmanPeriketi/CatalystFlow` on [Vercel](https://vercel.com) with **Root Directory** set to `frontend` and **Framework Preset** set to `Vite` ([frontend/vercel.json](frontend/vercel.json) handles SPA routing).
- Add the environment variable:
  - `VITE_API_URL` = `https://<your-render-backend>.onrender.com` *(no trailing slash)*
- Deploy to get your public submission URL.
