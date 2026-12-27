import { Activity, Compass, Layers, PlusCircle, Sparkles } from 'lucide-react';
import type { RuntimeSettings } from '../types';

export type AppView = 'landing' | 'intake' | 'workspace' | 'radar';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  settings: RuntimeSettings | null;
}

export function Navbar({ currentView, onNavigate, settings }: NavbarProps) {
  const navItems: { id: AppView; label: string; icon: typeof Layers }[] = [
    { id: 'landing', label: 'Overview', icon: Sparkles },
    { id: 'intake', label: 'Submit Problem', icon: PlusCircle },
    { id: 'workspace', label: 'Agent Workspace', icon: Layers },
    { id: 'radar', label: 'Blindspot Radar', icon: Compass },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <button
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-500 shadow-lg shadow-indigo-500/25">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">CatalystFlow</span>
              <span className="hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300 sm:inline-block">
                Agent OS
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-400 sm:block">
              Overlooked Problems → Buildable Solutions
            </p>
          </div>
        </button>

        <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium sm:flex ${
              settings?.gemini_configured
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                settings?.gemini_configured ? 'bg-emerald-400 animate-pulse' : 'bg-indigo-400'
              }`}
            />
            {settings?.gemini_configured ? 'Gemini 2.0 Flash' : 'LangGraph Engine'}
          </div>
        </div>
      </div>
    </header>
  );
}
