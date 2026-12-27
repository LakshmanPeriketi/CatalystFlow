import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { API_ORIGIN, api } from '../api';
import type {
  AgentRun,
  ProblemBrief,
  RuntimeSettings,
  SubmissionSummary,
  TaskItem,
} from '../types';

interface WorkspaceViewProps {
  activeRunId: string | null;
  onSelectRun: (runId: string) => void;
  onNewProblem: () => void;
  settings: RuntimeSettings | null;
}

type WorkspaceTab = 'brief' | 'validation' | 'blueprint' | 'skills' | 'actions';

const PIPELINE_NODES = [
  { id: 'understand', label: 'Understand' },
  { id: 'research', label: 'Research' },
  { id: 'validate', label: 'Validate' },
  { id: 'evaluate', label: 'Evaluate' },
  { id: 'plan', label: 'Architect' },
  { id: 'skills', label: 'Skills' },
  { id: 'act', label: 'Approve' },
];

export function WorkspaceView({
  activeRunId,
  onSelectRun,
  onNewProblem,
  settings,
}: WorkspaceViewProps) {
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);
  const [run, setRun] = useState<AgentRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<WorkspaceTab>('brief');
  const [liveNode, setLiveNode] = useState<string | null>(null);

  // Brief editing
  const [editingBrief, setEditingBrief] = useState(false);
  const [briefDraft, setBriefDraft] = useState<ProblemBrief | null>(null);
  const [savingBrief, setSavingBrief] = useState(false);

  // Action approval
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [simulateGithub, setSimulateGithub] = useState(true);
  const [githubRepo, setGithubRepo] = useState(settings?.github_default_repo || '');
  const [githubToken, setGithubToken] = useState('');
  const [approving, setApproving] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadSubmissions = async () => {
    const list = await api.listSubmissions();
    setSubmissions(list);
    if (!activeRunId && list.length > 0 && list[0].run_id) {
      onSelectRun(list[0].run_id);
    }
  };

  useEffect(() => {
    loadSubmissions();
  }, []);

  useEffect(() => {
    if (!activeRunId) {
      setLoading(false);
      return;
    }

    let es: EventSource | null = null;
    setLoading(true);
    setActionMsg(null);
    setEditingBrief(false);

    const fetchRun = async () => {
      try {
        const data = await api.getRun(activeRunId);
        setRun(data);
        setBriefDraft(data.problem_brief);
        if (data.project_blueprint?.tasks) {
          setSelectedTaskIds(
            data.project_blueprint.tasks
              .filter((t) => !t.github_issue_url)
              .map((t) => t.id)
          );
        }
        setLoading(false);

        if (data.status === 'running') {
          es = new EventSource(`${API_ORIGIN}/api/runs/${activeRunId}/stream`);
          es.onmessage = async (evt) => {
            try {
              const payload = JSON.parse(evt.data);
              if (payload.type === 'node_start') {
                setLiveNode(payload.node);
              } else if (payload.type === 'node_complete') {
                const updated = await api.getRun(activeRunId);
                setRun(updated);
              } else if (payload.type === 'workflow_ready' || payload.type === 'awaiting_approval') {
                setLiveNode(null);
                const updated = await api.getRun(activeRunId);
                setRun(updated);
                setBriefDraft(updated.problem_brief);
                if (updated.project_blueprint?.tasks) {
                  setSelectedTaskIds(
                    updated.project_blueprint.tasks
                      .filter((t) => !t.github_issue_url)
                      .map((t) => t.id)
                  );
                }
                loadSubmissions();
                if (payload.type === 'workflow_ready') {
                  es?.close();
                }
              }
            } catch {
              // ignore parse errors on heartbeat
            }
          };
        }
      } catch {
        setLoading(false);
      }
    };

    fetchRun();
    return () => {
      es?.close();
    };
  }, [activeRunId]);

  const nodeStatusMap = useMemo(() => {
    const map: Record<string, string> = {};
    run?.node_logs.forEach((l) => {
      map[l.node] = l.status;
    });
    if (liveNode && run?.status === 'running') {
      map[liveNode] = 'running';
    }
    return map;
  }, [run, liveNode]);

  const handleSaveBrief = async () => {
    if (!run || !briefDraft) return;
    setSavingBrief(true);
    try {
      await api.updateBrief(run.id, briefDraft);
      setRun({ ...run, problem_brief: briefDraft });
      setEditingBrief(false);
    } finally {
      setSavingBrief(false);
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: TaskItem['status']) => {
    if (!run) return;
    await api.updateTaskStatus(run.id, taskId, status);
    const updated = await api.getRun(run.id);
    setRun(updated);
  };

  const handleApproveActions = async () => {
    if (!run || selectedTaskIds.length === 0) return;
    setApproving(true);
    setActionMsg(null);
    try {
      const res = await api.approveActions(run.id, {
        task_ids: selectedTaskIds,
        github_repo: githubRepo.trim() || undefined,
        github_token: githubToken.trim() || undefined,
        simulate: simulateGithub,
      });
      const updated = await api.getRun(run.id);
      setRun(updated);
      setSelectedTaskIds(
        updated.project_blueprint?.tasks
          .filter((t) => !t.github_issue_url)
          .map((t) => t.id) || []
      );
      setActionMsg(
        `Created ${res.created_issues.length} ${
          res.mode === 'github_live' ? 'GitHub' : 'workspace backlog'
        } issue(s)!`
      );
      loadSubmissions();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Failed to execute actions.');
    } finally {
      setApproving(false);
    }
  };

  const exportMarkdown = () => {
    if (!run || !run.project_blueprint || !run.problem_brief) return;
    const bp = run.project_blueprint;
    const md = [
      `# ${bp.project_name}`,
      `> ${bp.tagline}`,
      '',
      `## Problem Statement`,
      run.problem_brief.problem_statement,
      '',
      `## MVP Features`,
      ...bp.mvp_features.map((f) => `- ${f}`),
      '',
      `## Architecture`,
      ...bp.architecture.map((a) => `- **${a.layer}** (${a.technology}): ${a.purpose}`),
      '',
      `## Milestones & Tasks`,
      ...bp.tasks.map((t) => `- [${t.status === 'done' ? 'x' : ' '}] **${t.title}** (${t.priority}) — ${t.description}`),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bp.project_name.toLowerCase().replace(/\s+/g, '-')}-blueprint.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 lg:w-72">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Innovation Runs
            </h2>
            <button
              onClick={onNewProblem}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/20 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-600/30"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="space-y-2">
            {submissions.map((s) => {
              const active = s.run_id === activeRunId;
              return (
                <button
                  key={s.id}
                  onClick={() => onSelectRun(s.run_id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-indigo-500/60 bg-indigo-500/10'
                      : 'border-slate-800/80 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-2 text-xs font-semibold text-slate-100">
                      {s.project_name || s.title}
                    </span>
                    {typeof s.overall_score === 'number' && (
                      <span className="shrink-0 rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                        {s.overall_score}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">{s.theme_category || 'Analyzing...'}</span>
                    <span
                      className={`capitalize ${
                        s.run_status === 'completed'
                          ? 'text-emerald-400'
                          : s.run_status === 'awaiting_approval'
                          ? 'text-amber-400'
                          : 'text-indigo-400'
                      }`}
                    >
                      {s.run_status?.replace('_', ' ')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 space-y-6">
        {loading || !run ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 text-sm text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-400" />
            Loading agent workspace...
          </div>
        ) : (
          <>
            {/* Header + Pipeline Stepper */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                      {run.problem_brief?.theme_category || 'Processing'}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                      {run.mode === 'live_gemini' ? 'Gemini 2.0 Flash' : 'LangGraph Engine'}
                    </span>
                  </div>
                  <h1 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                    {run.submission?.title}
                  </h1>
                </div>

                {run.project_blueprint && (
                  <button
                    onClick={exportMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Blueprint (.md)
                  </button>
                )}
              </div>

              {/* 7-Node Pipeline Stepper */}
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {PIPELINE_NODES.map((node) => {
                  const st = nodeStatusMap[node.id] || 'pending';
                  return (
                    <div
                      key={node.id}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        st === 'completed'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                          : st === 'running'
                          ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200 animate-pulse'
                          : st === 'awaiting_approval'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-slate-800 bg-slate-950/50 text-slate-500'
                      }`}
                    >
                      {st === 'completed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : st === 'running' ? (
                        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-indigo-400" />
                      ) : st === 'awaiting_approval' ? (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-slate-700" />
                      )}
                      <span className="truncate">{node.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Workspace Sub-Tabs */}
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900/50 p-1.5">
              {(
                [
                  { id: 'brief', label: 'Problem Brief & Research', icon: Search },
                  { id: 'validation', label: 'Validation & Score', icon: ShieldCheck },
                  { id: 'blueprint', label: 'Project Blueprint', icon: Layers },
                  { id: 'skills', label: 'Skills & Tasks', icon: BookOpen },
                  { id: 'actions', label: 'Action Checkpoint', icon: GitBranch },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Brief & Research */}
            {tab === 'brief' && (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Problem Brief */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">Structured Problem Brief</h2>
                    {run.problem_brief && !editingBrief && (
                      <button
                        onClick={() => {
                          setBriefDraft(run.problem_brief);
                          setEditingBrief(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        <Edit3 className="h-3 w-3" /> Edit Brief
                      </button>
                    )}
                    {editingBrief && (
                      <button
                        onClick={handleSaveBrief}
                        disabled={savingBrief}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        <Save className="h-3 w-3" /> {savingBrief ? 'Saving...' : 'Save'}
                      </button>
                    )}
                  </div>

                  {run.problem_brief ? (
                    <div className="space-y-4 text-sm">
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Problem Statement
                        </div>
                        {editingBrief && briefDraft ? (
                          <textarea
                            rows={3}
                            value={briefDraft.problem_statement}
                            onChange={(e) =>
                              setBriefDraft({ ...briefDraft, problem_statement: e.target.value })
                            }
                            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-sm text-white"
                          />
                        ) : (
                          <p className="mt-1 leading-relaxed text-slate-200">
                            {run.problem_brief.problem_statement}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Affected Users
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {run.problem_brief.affected_users.map((u, i) => (
                            <span
                              key={i}
                              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200"
                            >
                              {u}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Core Pain Points
                        </div>
                        <ul className="mt-1.5 space-y-1.5 text-slate-300">
                          {run.problem_brief.core_pain_points.map((p, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Constraints
                        </div>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                          {run.problem_brief.context_and_constraints.map((c, i) => (
                            <li key={i}>• {c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">Extracting problem brief...</p>
                  )}
                </div>

                {/* Research Sources */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <h2 className="text-base font-semibold text-white">
                    Retrieved Research Sources
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Every claim is linked to retrieved sources with retrieval timestamps.
                  </p>

                  <div className="mt-4 space-y-3">
                    {run.research_sources.length > 0 ? (
                      run.research_sources.map((src, idx) => (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 transition hover:border-indigo-500/50"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-medium text-indigo-300">{src.title}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {src.snippet}
                          </p>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 uppercase">
                              {src.source_type.replace('_', ' ')}
                            </span>
                            <span>Retrieved: {src.retrieved_at}</span>
                          </div>
                        </a>
                      ))
                    ) : (
                      <p className="text-sm text-slate-400">Searching public sources...</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Validation & Opportunity */}
            {tab === 'validation' && (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Validation */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <h2 className="text-base font-semibold text-white">
                    Existing Solutions &amp; Gap Validation
                  </h2>

                  {run.validation_result ? (
                    <div className="mt-4 space-y-5">
                      <div className="space-y-3">
                        {run.validation_result.existing_solutions.map((sol, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                          >
                            <div className="font-medium text-slate-200">{sol.name}</div>
                            <p className="mt-1 text-xs text-slate-400">{sol.what_it_does}</p>
                            <p className="mt-1.5 text-xs text-amber-300">
                              <strong>Gap:</strong> {sol.limitation_for_user}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                          Hypotheses to Validate with Users
                        </div>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                          {run.validation_result.hypotheses_to_validate.map((h, i) => (
                            <li
                              key={i}
                              className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2"
                            >
                              {h}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-400">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <span>{run.validation_result.validation_caveat}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">Running validation...</p>
                  )}
                </div>

                {/* Opportunity Assessment */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-white">Opportunity Assessment</h2>
                    {run.opportunity_assessment && (
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono text-sm font-bold text-emerald-300">
                          {run.opportunity_assessment.overall_score} / 10
                        </span>
                        <span className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300">
                          {run.opportunity_assessment.confidence} Confidence
                        </span>
                      </div>
                    )}
                  </div>

                  {run.opportunity_assessment ? (
                    <div className="mt-5 space-y-4">
                      {run.opportunity_assessment.criteria.map((c) => (
                        <div key={c.name}>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-200">{c.name}</span>
                            <span className="font-mono text-indigo-300">{c.score}/10</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                              style={{ width: `${c.score * 10}%` }}
                            />
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{c.rationale}</p>
                        </div>
                      ))}

                      <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-200">
                        <strong>Recommendation:</strong> {run.opportunity_assessment.recommendation}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-slate-400">Scoring opportunity...</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Project Blueprint */}
            {tab === 'blueprint' && run.project_blueprint && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-white">
                        {run.project_blueprint.project_name}
                      </h2>
                      <p className="text-sm text-slate-400">{run.project_blueprint.tagline}</p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6 md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
                        MVP Scope
                      </h3>
                      <ul className="mt-2.5 space-y-2 text-sm text-slate-200">
                        {run.project_blueprint.mvp_features.map((f, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Zap className="mt-1 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                        Proposed Architecture
                      </h3>
                      <div className="mt-2.5 space-y-2">
                        {run.project_blueprint.architecture.map((a, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-white">{a.layer}</span>
                              <span className="font-mono text-cyan-300">{a.technology}</span>
                            </div>
                            <p className="mt-1 text-slate-400">{a.purpose}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6 border-t border-slate-800 pt-6 md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                        Risks &amp; Mitigations
                      </h3>
                      <div className="mt-2.5 space-y-2">
                        {run.project_blueprint.risks.map((r, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-xs"
                          >
                            <div className="flex items-center gap-1.5 font-medium text-amber-300">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {r.risk}
                            </div>
                            <p className="mt-1 text-slate-400">Mitigation: {r.mitigation}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        Success Metrics
                      </h3>
                      <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
                        {run.project_blueprint.success_metrics.map((m, i) => (
                          <li key={i} className="flex items-center gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            {m}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Skills & Tasks */}
            {tab === 'skills' && (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Skill Gap */}
                {run.skill_gap_analysis && (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-white">Skill Gap Analyzer</h2>
                      <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-indigo-300">
                        Readiness: {run.skill_gap_analysis.readiness_score}%
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {run.skill_gap_analysis.required_capabilities.map((cap, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                        >
                          <div>
                            <div className="font-medium text-slate-200">{cap.skill}</div>
                            <a
                              href={cap.resource_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:underline"
                            >
                              {cap.learning_resource} <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              cap.team_status === 'covered'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : cap.team_status === 'partial'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {cap.team_status}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-300">
                      <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-indigo-400" />
                      {run.skill_gap_analysis.recommended_next_step}
                    </div>
                  </div>
                )}

                {/* Task Execution Board */}
                {run.project_blueprint && (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                    <h2 className="text-base font-semibold text-white">MVP Task Tracker</h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Update task progress or push tasks to GitHub from the Action Checkpoint tab.
                    </p>

                    <div className="mt-4 space-y-2.5">
                      {run.project_blueprint.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-200">
                              {task.title}
                            </span>
                            <select
                              value={task.status}
                              onChange={(e) =>
                                handleTaskStatusChange(
                                  task.id,
                                  e.target.value as TaskItem['status']
                                )
                              }
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200"
                            >
                              <option value="todo">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="done">Done</option>
                              <option value="blocked">Blocked</option>
                            </select>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">{task.description}</p>
                          {task.github_issue_url && (
                            <a
                              href={task.github_issue_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline"
                            >
                              <GitBranch className="h-3 w-3" />
                              Issue #{task.github_issue_number}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: Action Checkpoint (HITL) */}
            {tab === 'actions' && run.project_blueprint && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
                      <ShieldCheck className="h-4 w-4" />
                      Human-in-the-Loop Approval Gate
                    </div>
                    <h2 className="mt-1 text-lg font-bold text-white">
                      Approve External Tool Actions (GitHub Issues)
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      CatalystFlow never creates external records without your explicit confirmation.
                    </p>
                  </div>
                </div>

                {actionMsg && (
                  <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                    {actionMsg}
                  </div>
                )}

                <div className="mt-5 grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Select MVP Tasks to Export
                    </h3>
                    <div className="space-y-2">
                      {run.project_blueprint.tasks.map((task) => {
                        const alreadyCreated = Boolean(task.github_issue_url);
                        const checked = selectedTaskIds.includes(task.id);
                        return (
                          <label
                            key={task.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                              alreadyCreated
                                ? 'border-emerald-500/20 bg-emerald-500/5 opacity-75'
                                : checked
                                ? 'border-indigo-500/50 bg-indigo-500/10'
                                : 'border-slate-800 bg-slate-950/60'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={alreadyCreated}
                              checked={checked || alreadyCreated}
                              onChange={() => {
                                setSelectedTaskIds((prev) =>
                                  prev.includes(task.id)
                                    ? prev.filter((id) => id !== task.id)
                                    : [...prev, task.id]
                                );
                              }}
                              className="mt-0.5 rounded border-slate-600"
                            />
                            <div className="flex-1">
                              <div className="font-medium text-slate-200">{task.title}</div>
                              {alreadyCreated && (
                                <span className="mt-1 inline-block text-[11px] text-emerald-400">
                                  Already created as Issue #{task.github_issue_number}
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                    <h3 className="text-sm font-semibold text-white">Execution Target</h3>

                    <div className="space-y-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                        <input
                          type="radio"
                          name="execTarget"
                          checked={!simulateGithub}
                          onChange={() => setSimulateGithub(false)}
                        />
                        <span>Push to GitHub Repository Issues (GitHub API)</span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                        <input
                          type="radio"
                          name="execTarget"
                          checked={simulateGithub}
                          onChange={() => setSimulateGithub(true)}
                        />
                        <span>Save to Local Project Backlog (Workspace Only)</span>
                      </label>
                    </div>

                    {!simulateGithub && (
                      <div className="space-y-3 pt-2">
                        <div>
                          <label className="mb-1 block text-xs text-slate-400">
                            Target Repository (owner/repo)
                          </label>
                          <input
                            type="text"
                            value={githubRepo}
                            onChange={(e) => setGithubRepo(e.target.value)}
                            placeholder="username/my-hackathon-repo"
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs text-slate-400">
                            GitHub Personal Access Token (optional, overrides backend/.env)
                          </label>
                          <input
                            type="password"
                            value={githubToken}
                            onChange={(e) => setGithubToken(e.target.value)}
                            placeholder="ghp_..."
                            className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      onClick={handleApproveActions}
                      disabled={approving || selectedTaskIds.length === 0}
                      className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {approving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Executing Approved Actions...
                        </>
                      ) : (
                        <>
                          <GitBranch className="h-4 w-4" />
                          Approve &amp; Create {selectedTaskIds.length} Issue(s)
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
