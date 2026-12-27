import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Cpu,
  GitBranch,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import type { AppView } from './Navbar';

interface LandingViewProps {
  onNavigate: (view: AppView) => void;
  onOpenSample: () => void;
}

export function LandingView({ onNavigate, onOpenSample }: LandingViewProps) {
  const pillars = [
    {
      title: 'Learn',
      desc: 'Detects team skill gaps against the generated architecture and recommends targeted resources.',
      icon: BookOpen,
      color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      title: 'Build',
      desc: 'Turns raw problem statements into an MVP scope, milestones, tasks, and GitHub issues.',
      icon: Layers,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: 'Connect',
      desc: 'Structures problem briefs and skill needs so mentors and collaborators can plug in fast.',
      icon: Users,
      color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    },
    {
      title: 'Innovate',
      desc: 'Surfaces underserved problem themes and validates gaps with cited public sources.',
      icon: Compass,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  const pipeline = [
    { step: '01', name: 'Understand', desc: 'Extract users, pain points & constraints', icon: Sparkles },
    { step: '02', name: 'Research', desc: 'Query live web, Wikipedia & GitHub', icon: Search },
    { step: '03', name: 'Validate', desc: 'Compare alternatives & label hypotheses', icon: ShieldCheck },
    { step: '04', name: 'Evaluate', desc: 'Score impact, urgency & feasibility', icon: Zap },
    { step: '05', name: 'Architect', desc: 'Generate MVP, milestones & tasks', icon: Cpu },
    { step: '06', name: 'Approve & Act', desc: 'Human-approved GitHub issue creation', icon: GitBranch },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-b from-slate-900/90 via-slate-900/60 to-slate-950 p-8 sm:p-12 lg:p-16">
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative max-w-3xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI Agent Hackathon 2026 • Open Innovation Track
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Turn overlooked problems into{' '}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">
              validated, buildable solutions.
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            <strong className="text-white">CatalystFlow</strong> is a stateful, human-in-the-loop AI agent
            that takes an early real-world problem, researches existing tools, validates gaps with
            citations, scores feasibility, architects an MVP blueprint, and creates approved GitHub
            issues—all in one guided workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              onClick={() => onNavigate('intake')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500"
            >
              Start with a Problem
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              onClick={onOpenSample}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              Explore Sample: Repair Shops
            </button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              LangGraph Stateful Orchestration
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Verifiable Source Citations
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Human-Approved GitHub Actions
            </span>
          </div>
        </div>
      </section>

      {/* 4 Pillars */}
      <section className="mt-12">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">Four Connected Outcomes</h2>
            <p className="mt-1 text-sm text-slate-400">
              Designed to move creators from an unvalidated observation to measurable execution.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5 transition hover:border-slate-700"
              >
                <div className={`mb-4 inline-flex rounded-xl border p-2.5 ${p.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-white">{p.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Agent Pipeline */}
      <section className="mt-12 rounded-3xl border border-slate-800/80 bg-slate-900/40 p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-white sm:text-2xl">Inside the Agentic Workflow</h2>
          <p className="mt-1 text-sm text-slate-400">
            Not a generic wrapper—CatalystFlow maintains workflow state, retrieves external evidence,
            labels hypotheses transparently, and pauses for human approval before acting.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {pipeline.map((node) => {
            const Icon = node.icon;
            return (
              <div
                key={node.step}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-indigo-400">{node.step}</span>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-white">{node.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{node.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
