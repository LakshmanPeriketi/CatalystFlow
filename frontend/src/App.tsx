import { useEffect, useState } from 'react';
import { api } from './api';
import { IntakeView } from './components/IntakeView';
import { LandingView } from './components/LandingView';
import { type AppView, Navbar } from './components/Navbar';
import { RadarView } from './components/RadarView';
import { WorkspaceView } from './components/WorkspaceView';
import type { RuntimeSettings } from './types';

export function App() {
  const [view, setView] = useState<AppView>('landing');
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [settings, setSettings] = useState<RuntimeSettings | null>(null);

  useEffect(() => {
    api.getSettings().then(setSettings).catch(() => {});
  }, []);

  const handleRunStarted = (runId: string) => {
    setActiveRunId(runId);
    setView('workspace');
  };

  const handleOpenSample = () => {
    setActiveRunId('run-repair-shop');
    setView('workspace');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        currentView={view}
        onNavigate={setView}
        settings={settings}
      />

      {view === 'landing' && (
        <LandingView onNavigate={setView} onOpenSample={handleOpenSample} />
      )}

      {view === 'intake' && <IntakeView onRunStarted={handleRunStarted} />}

      {view === 'workspace' && (
        <WorkspaceView
          activeRunId={activeRunId}
          onSelectRun={setActiveRunId}
          onNewProblem={() => setView('intake')}
          settings={settings}
        />
      )}

      {view === 'radar' && <RadarView />}
    </div>
  );
}

export default App;
