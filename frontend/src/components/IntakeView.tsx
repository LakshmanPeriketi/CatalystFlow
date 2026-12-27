import { useState } from 'react';
import { ArrowRight, Loader2, Plus, Sparkles, Wand2, X } from 'lucide-react';
import { api } from '../api';

interface IntakeViewProps {
  onRunStarted: (runId: string) => void;
}

const PRESETS = [
  {
    label: 'Rural Clinic Follow-ups',
    title: 'Missed Medication & Follow-up Visits in Rural Primary Clinics',
    description:
      'Patients visiting small rural clinics often receive handwritten paper prescriptions and verbal follow-up dates. Due to literacy barriers, lost slips, and lack of automated reminders, chronic care patients miss follow-ups and return only when symptoms worsen.',
    affected_users: 'Rural patients, community health workers, clinic doctors',
    location_context: 'Rural & semi-urban primary health centers',
    constraints: 'Low-end Android phones, intermittent 3G, multilingual voice/SMS preferred',
    team_skills: ['React', 'Python', 'FastAPI', 'SQLite'],
  },
  {
    label: 'Freelancer Scope Creep',
    title: 'Client Scope Creep & Informal Change Requests for Solo Designers',
    description:
      'Independent designers and developers receive client feedback scattered across email, WhatsApp, and calls. Unbilled scope additions slip in without written sign-off, causing payment disputes and delayed deliveries.',
    affected_users: 'Freelance designers, solo developers, small agency clients',
    location_context: 'Remote / global freelance workflows',
    constraints: 'Must require zero login for clients to approve scope changes',
    team_skills: ['React', 'Tailwind CSS', 'TypeScript', 'Python'],
  },
  {
    label: 'Local Cold-Chain Spoilage',
    title: 'Early Spoilage Alerts for Small Dairy & Produce Cooperatives',
    description:
      'Small agricultural cooperatives lack affordable monitoring for milk chillers and produce cold rooms. Overnight power fluctuations go unnoticed until morning, spoiling entire batches.',
    affected_users: 'Smallholder farmers, cooperative managers, local transporters',
    location_context: 'Rural collection centers',
    constraints: 'Low-cost sensors, SMS/WhatsApp alerts, offline resilience',
    team_skills: ['Python', 'FastAPI', 'React', 'IoT'],
  },
];

const COMMON_SKILLS = [
  'React',
  'TypeScript',
  'Tailwind CSS',
  'Python',
  'FastAPI',
  'SQLite',
  'PostgreSQL',
  'Gemini AI',
  'LangGraph',
  'Docker',
];

export function IntakeView({ onRunStarted }: IntakeViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [affectedUsers, setAffectedUsers] = useState('');
  const [locationContext, setLocationContext] = useState('');
  const [constraints, setConstraints] = useState('');
  const [teamSkills, setTeamSkills] = useState<string[]>(['React', 'Python', 'Tailwind CSS']);
  const [customSkill, setCustomSkill] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setAffectedUsers(preset.affected_users);
    setLocationContext(preset.location_context);
    setConstraints(preset.constraints);
    setTeamSkills(preset.team_skills);
    setError(null);
  };

  const toggleSkill = (skill: string) => {
    setTeamSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (trimmed && !teamSkills.includes(trimmed)) {
      setTeamSkills((prev) => [...prev, trimmed]);
      setCustomSkill('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || description.trim().length < 15) {
      setError('Please enter a problem title and a detailed description (at least 15 characters).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.createSubmission({
        title: title.trim(),
        description: description.trim(),
        affected_users: affectedUsers.trim(),
        location_context: locationContext.trim(),
        constraints: constraints.trim(),
        team_skills: teamSkills,
      });
      onRunStarted(res.run_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start agent workflow.');
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            Problem Intake Studio
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Describe an Overlooked Problem
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            CatalystFlow will extract the brief, research existing solutions, assess feasibility,
            and architect an actionable MVP blueprint.
          </p>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="mb-6 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-slate-300">
          <Wand2 className="h-3.5 w-3.5 text-indigo-400" />
          Quick-fill a realistic problem scenario:
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="rounded-lg border border-slate-700/80 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:text-indigo-200"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8"
      >
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-200">
            Problem Title <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Missed follow-ups in neighbourhood repair shops"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-200">
            Problem Description <span className="text-rose-400">*</span>
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain who faces this problem, how they currently cope, and why existing tools fall short..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Affected Users
            </label>
            <input
              type="text"
              value={affectedUsers}
              onChange={(e) => setAffectedUsers(e.target.value)}
              placeholder="e.g., Shop owners, technicians, customers"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-200">
              Location / Context
            </label>
            <input
              type="text"
              value={locationContext}
              onChange={(e) => setLocationContext(e.target.value)}
              placeholder="e.g., Urban neighbourhoods, rural clinics"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-200">
            Constraints & Real-World Limits
          </label>
          <input
            type="text"
            value={constraints}
            onChange={(e) => setConstraints(e.target.value)}
            placeholder="e.g., Low budget (<$10/mo), mobile-first, multilingual, offline support"
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-200">
            Your Team&apos;s Current Skills{' '}
            <span className="text-xs font-normal text-slate-400">
              (used by the Skill Gap Analyzer)
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {COMMON_SKILLS.map((skill) => {
              const selected = teamSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/20 text-indigo-200'
                      : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
            {teamSkills
              .filter((s) => !COMMON_SKILLS.includes(s))
              .map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-500 bg-indigo-500/20 px-3 py-1.5 text-xs font-medium text-indigo-200"
                >
                  {skill}
                  <X className="h-3 w-3" />
                </button>
              ))}
          </div>

          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={customSkill}
              onChange={(e) => setCustomSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomSkill();
                }
              }}
              placeholder="Add custom skill (e.g., Flutter, Next.js)..."
              className="w-64 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={addCustomSkill}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-800 pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Launching Agent Workflow...
              </>
            ) : (
              <>
                Run CatalystFlow Agent
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
