import { useEffect, type ReactNode } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Layout } from './components/layout';
import { Toaster } from './components/Toaster';
import { onStorageError } from './lib/storage';
import { toast } from './lib/toast';
import CommandCenter from './pages/CommandCenter';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Finance from './pages/Finance';
import ProjectIntelligence from './pages/ProjectIntelligence';
import DecisionLab from './pages/DecisionLab';
import DataIntelligence from './pages/DataIntelligence';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Axiom from './pages/Axiom';

function NotFound(): ReactNode {
  return (
    <div className="panel flex flex-col items-center px-6 py-16 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-ink-800 text-mist-400">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <h1 className="text-lg font-semibold text-mist-50">This view does not exist</h1>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-mist-400">
        The link may be outdated. Head back to the command center to keep working.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-volt-500/30 bg-volt-500/10 px-3.5 py-2 text-xs font-medium text-volt-200 transition hover:bg-volt-500/20"
      >
        Go to the command center
      </Link>
    </div>
  );
}

export default function App(): ReactNode {
  useEffect(
    () =>
      onStorageError((message) =>
        toast({ title: 'Local storage warning', description: message, tone: 'error', duration: 7000 }),
      ),
    [],
  );

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<CommandCenter />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectDetail />} />
          <Route path="/finance" element={<Finance />} />
          <Route path="/intelligence" element={<ProjectIntelligence />} />
          <Route path="/decisions" element={<DecisionLab />} />
          <Route path="/data" element={<DataIntelligence />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/axiom" element={<Axiom />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  );
}
