/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { StoreProvider, getStore } from './store/AppStore';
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

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  root.unmount();
  container.remove();
  document.body.innerHTML = '';
});

async function mount(element: ReactElement): Promise<string> {
  root.render(
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>{element}</StoreProvider>
    </HashRouter>,
  );
  await new Promise((resolve) => setTimeout(resolve, 120));
  return container.textContent ?? '';
}

describe('VELTRIX runtime smoke test', () => {
  it('mounts the app shell with seeded workspace data', async () => {
    const text = await mount(<App />);
    expect(text).toContain('VELTRIX');
    expect(text).toContain('Command center');
    expect(text).toContain('Portfolio budget');
  });

  it('mounts the command center', async () => {
    const text = await mount(<CommandCenter />);
    expect(text).toContain('Portfolio budget');
    expect(text).toContain('AXIOM signals');
  });

  it('mounts the project portfolio and workspace', async () => {
    const projects = await mount(<Projects />);
    expect(projects).toContain('New project');
    expect(projects).toContain('Metro Line Extension');

    const detail = await mount(<ProjectDetail />);
    expect(detail).toContain('Project not found');
  });

  it('mounts finance, intelligence and decisions', async () => {
    const finance = await mount(<Finance />);
    expect(finance).toContain('Ledger');
    expect(finance).toContain('Cash flow');

    const intelligence = await mount(<ProjectIntelligence />);
    expect(intelligence).toContain('Compare projects');

    const decisions = await mount(<DecisionLab />);
    expect(decisions).toContain('Decision Lab');
    expect(decisions).toContain('Weighted scoring matrix');
  });

  it('mounts data, reports and settings', async () => {
    const data = await mount(<DataIntelligence />);
    expect(data).toContain('Data Intelligence');

    const reports = await mount(<Reports />);
    expect(reports).toContain('Report setup');

    const settings = await mount(<Settings />);
    expect(settings).toContain('Workspace profile');
  });

  it('mounts the AXIOM assistant and its prompt surface', async () => {
    const axiom = await mount(<Axiom />);
    expect(axiom).toContain('Local portfolio assistant');
    expect(axiom).toContain('Local engine');
    expect(axiom).toContain('What needs my attention right now?');
  });

  it('deep-links into a real project workspace', async () => {
    await mount(<App />);
    const project = getStore().getState().projects[0];
    window.location.hash = `#/projects/${project.id}?tab=tasks`;
    const text = await mount(<App />);
    expect(text).toContain(project.name);
    expect(text).toContain('Add task');
  });
});
