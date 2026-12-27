import { useEffect, useState } from 'react';
import { BarChart3, Compass, Layers, Sparkles, TrendingUp } from 'lucide-react';
import { api } from '../api';
import type { InsightsData } from '../types';

export function RadarView() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getInsights()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-400">
        Loading Innovation Blindspot Radar...
      </div>
    );
  }

  if (!data) return null;

  const maxCount = Math.max(...data.themes.map((t) => t.count), 1);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-400">
          <Compass className="h-3.5 w-3.5" />
          Innovation Blindspot Radar
        </div>
        <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
          Underserved Themes &amp; Emerging Gaps
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Aggregated view across all analyzed problem submissions to spotlight high-impact blindspots.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Problems Analyzed</span>
            <Layers className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">{data.total_problems}</div>
          <p className="mt-1 text-xs text-slate-500">End-to-end agent runs stored</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Avg Opportunity Score</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">
            {data.avg_opportunity_score}
            <span className="text-base font-normal text-slate-500"> / 10</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Across impact, urgency &amp; feasibility</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Active Problem Themes</span>
            <BarChart3 className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 text-3xl font-bold text-white">{data.themes.length}</div>
          <p className="mt-1 text-xs text-slate-500">Distinct underserved domains</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Theme Clusters */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
          <h2 className="text-base font-semibold text-white">Problem Theme Clusters</h2>
          <p className="mt-1 text-xs text-slate-400">
            Frequency and average opportunity score by domain.
          </p>

          <div className="mt-5 space-y-4">
            {data.themes.map((t) => (
              <div key={t.theme}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200">{t.theme}</span>
                  <span className="text-xs text-slate-400">
                    {t.count} {t.count === 1 ? 'problem' : 'problems'} • Avg {t.avg_score}/10
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                    style={{ width: `${Math.round((t.count / maxCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Underserved Gaps */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
          <h2 className="text-base font-semibold text-white">Surfaced Capability Gaps</h2>
          <p className="mt-1 text-xs text-slate-400">
            Key gaps identified by the Validation node across recent submissions.
          </p>

          <div className="mt-5 space-y-3">
            {data.underserved_gaps.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5"
              >
                <div className="flex items-center gap-2 text-[11px] font-medium text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  {item.theme}
                </div>
                <p className="mt-1 text-sm font-medium text-slate-200">{item.gap}</p>
                <p className="mt-1 text-xs text-slate-500">From: {item.problem}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
