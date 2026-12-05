/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayISO } from '../lib/date';
import { VeltrixStore } from './AppStore';

beforeEach(() => {
  localStorage.clear();
});

function projectPayload() {
  return {
    code: 'PRJ-900',
    name: 'Persistence test project',
    description: 'Round trip',
    client: 'Test client',
    owner: 'Test owner',
    status: 'active' as const,
    priority: 'high' as const,
    startDate: todayISO(),
    endDate: addDays(todayISO(), 60),
    budget: 50_000,
    progress: 15,
    tags: ['test'],
  };
}

describe('local-first persistence', () => {
  it('persists a new project and reloads it in a fresh store', () => {
    const store = new VeltrixStore();
    const project = store.addProject(projectPayload());
    expect(store.getState().projects.find((item) => item.id === project.id)?.name).toBe(
      'Persistence test project',
    );

    const reloaded = new VeltrixStore();
    expect(reloaded.getState().projects.some((item) => item.id === project.id)).toBe(true);
  });

  it('persists transactions and recalculates the ledger', () => {
    const store = new VeltrixStore();
    const initialCount = store.getState().transactions.length;
    const project = store.addProject(projectPayload());
    const created = store.addTransaction({
      projectId: project.id,
      type: 'expense',
      category: 'Contractors',
      amount: 1250.5,
      date: todayISO(),
      description: 'Persistence transaction',
      status: 'cleared',
      reference: 'TEST-1',
    });
    expect(store.getState().transactions).toHaveLength(initialCount + 1);

    const reloaded = new VeltrixStore();
    const persisted = reloaded
      .getState()
      .transactions.find((item) => item.id === created.id);
    expect(persisted?.amount).toBe(1250.5);
    expect(persisted?.projectId).toBe(project.id);
  });

  it('stores dataset rows separately and reloads them', () => {
    const store = new VeltrixStore();
    const dataset = store.addDataset({
      name: 'Persistence dataset',
      description: '',
      source: 'import',
      fileName: 'test.csv',
      fileType: 'CSV',
      projectId: null,
      columns: [
        { key: 'c0', label: 'Name', type: 'string' },
        { key: 'c1', label: 'Amount', type: 'number' },
      ],
      rows: [
        { c0: 'Alpha', c1: 10 },
        { c0: 'Beta', c1: 20 },
      ],
    });

    const reloaded = new VeltrixStore();
    const rows = reloaded.getDatasetRows(dataset.id);
    expect(rows).toHaveLength(2);
    expect(rows[1].c1).toBe(20);
  });

  it('round-trips a workspace backup', () => {
    const source = new VeltrixStore();
    const project = source.addProject(projectPayload());
    const backup = source.exportBackup();

    const target = new VeltrixStore();
    const result = target.importBackup(backup);
    expect(result.ok).toBe(true);
    expect(target.getState().projects.some((item) => item.id === project.id)).toBe(true);
  });

  it('rejects an invalid backup instead of corrupting the workspace', () => {
    const store = new VeltrixStore();
    const before = store.getState().projects.length;
    const result = store.importBackup('{"app":"other"}');
    expect(result.ok).toBe(false);
    expect(store.getState().projects).toHaveLength(before);
  });
});
