import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  clearAllStorage,
  loadDatasetRows,
  loadState,
  replaceAllData,
  saveDatasetRows,
  saveState,
  storageUsageBytes,
  deleteDatasetRows,
  SCHEMA_VERSION,
  isAppState,
} from '../lib/storage';
import { createSeedData } from '../lib/seed';
import { clamp, uid } from '../lib/utils';
import { todayISO } from '../lib/date';
import { toast } from '../lib/toast';
import type {
  Activity,
  ActivityKind,
  AppState,
  Dataset,
  DatasetRow,
  Decision,
  DecisionInput,
  DecisionOption,
  ImportedDatasetInput,
  Project,
  ProjectInput,
  Task,
  TaskInput,
  Transaction,
  TransactionInput,
  Workspace,
} from '../lib/types';

const MAX_ACTIVITY = 150;

function nowISO(): string {
  return new Date().toISOString();
}

function pushActivity(
  state: AppState,
  kind: ActivityKind,
  message: string,
  entityId: string | null = null,
): Activity[] {
  const entry: Activity = {
    id: uid('act'),
    at: nowISO(),
    kind,
    message,
    entityId,
  };
  return [entry, ...state.activities].slice(0, MAX_ACTIVITY);
}

function sanitizeProject(input: ProjectInput): ProjectInput {
  return {
    ...input,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    description: input.description.trim(),
    client: input.client.trim(),
    owner: input.owner.trim(),
    budget: Math.max(0, Number(input.budget) || 0),
    progress: clamp(Number(input.progress) || 0, 0, 100),
    tags: input.tags.map((tag) => tag.trim()).filter(Boolean),
  };
}

function freshState(): AppState {
  return {
    version: SCHEMA_VERSION,
    workspace: {
      name: 'My Workspace',
      currency: 'USD',
      locale: 'en-US',
      fiscalYearStartMonth: 1,
      createdAt: nowISO(),
    },
    projects: [],
    tasks: [],
    transactions: [],
    decisions: [],
    datasets: [],
    activities: [
      {
        id: uid('act'),
        at: nowISO(),
        kind: 'system',
        message: 'Workspace created',
        entityId: null,
      },
    ],
  };
}

export class VeltrixStore {
  private state: AppState;
  private listeners = new Set<() => void>();
  private rowsCache = new Map<string, DatasetRow[]>();

  constructor() {
    const loaded = loadState();
    if (loaded) {
      this.state = loaded;
    } else {
      const seed = createSeedData();
      this.state = seed.state;
      saveState(seed.state);
      for (const [id, rows] of Object.entries(seed.datasetRows)) {
        saveDatasetRows(id, rows);
        this.rowsCache.set(id, rows);
      }
    }
  }

  getState = (): AppState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  private commit(next: AppState, activity?: { kind: ActivityKind; message: string; entityId?: string | null }): void {
    this.state = next;
    if (activity) {
      this.state = {
        ...this.state,
        activities: pushActivity(this.state, activity.kind, activity.message, activity.entityId ?? null),
      };
    }
    saveState(this.state);
    this.emit();
  }

  // ---- Workspace ---------------------------------------------------------

  updateWorkspace(patch: Partial<Workspace>): void {
    const name = patch.name?.trim();
    this.commit(
      {
        ...this.state,
        workspace: {
          ...this.state.workspace,
          ...patch,
          name: name && name.length > 0 ? name : this.state.workspace.name,
        },
      },
      { kind: 'system', message: 'Workspace settings updated' },
    );
  }

  logActivity(kind: ActivityKind, message: string, entityId: string | null = null): void {
    this.commit(this.state, { kind, message, entityId });
  }

  // ---- Projects ----------------------------------------------------------

  addProject(input: ProjectInput): Project {
    const timestamp = nowISO();
    const project: Project = {
      ...sanitizeProject(input),
      id: uid('prj'),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.commit(
      { ...this.state, projects: [project, ...this.state.projects] },
      { kind: 'project', message: `Project ${project.code} created`, entityId: project.id },
    );
    return project;
  }

  updateProject(id: string, patch: Partial<ProjectInput>): void {
    const existing = this.state.projects.find((project) => project.id === id);
    if (!existing) return;
    const merged = sanitizeProject({ ...existing, ...patch });
    this.commit(
      {
        ...this.state,
        projects: this.state.projects.map((project) =>
          project.id === id ? { ...project, ...merged, updatedAt: nowISO() } : project,
        ),
      },
      { kind: 'project', message: `Project ${merged.code} updated`, entityId: id },
    );
  }

  deleteProject(id: string): void {
    const project = this.state.projects.find((item) => item.id === id);
    if (!project) return;
    this.commit(
      {
        ...this.state,
        projects: this.state.projects.filter((item) => item.id !== id),
        tasks: this.state.tasks.filter((task) => task.projectId !== id),
        transactions: this.state.transactions.map((transaction) =>
          transaction.projectId === id ? { ...transaction, projectId: null } : transaction,
        ),
        datasets: this.state.datasets.map((dataset) =>
          dataset.projectId === id ? { ...dataset, projectId: null } : dataset,
        ),
      },
      {
        kind: 'project',
        message: `Project ${project.code} deleted; linked transactions unassigned`,
        entityId: null,
      },
    );
  }

  // ---- Tasks -------------------------------------------------------------

  addTask(input: TaskInput): Task {
    const timestamp = nowISO();
    const task: Task = {
      ...input,
      title: input.title.trim(),
      estimateHours: Math.max(0, Number(input.estimateHours) || 0),
      id: uid('tsk'),
      createdAt: timestamp,
      completedAt: input.status === 'done' ? timestamp : null,
    };
    const project = this.state.projects.find((item) => item.id === task.projectId);
    this.commit(
      { ...this.state, tasks: [task, ...this.state.tasks] },
      {
        kind: 'task',
        message: `Task "${task.title}" added${project ? ` to ${project.name}` : ''}`,
        entityId: task.projectId,
      },
    );
    return task;
  }

  updateTask(id: string, patch: Partial<TaskInput>): void {
    const existing = this.state.tasks.find((task) => task.id === id);
    if (!existing) return;
    const nextStatus = patch.status ?? existing.status;
    const completedAt =
      nextStatus === 'done'
        ? existing.completedAt ?? nowISO()
        : null;
    this.commit(
      {
        ...this.state,
        tasks: this.state.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                ...patch,
                title: patch.title !== undefined ? patch.title.trim() : task.title,
                completedAt,
              }
            : task,
        ),
      },
      {
        kind: 'task',
        message:
          existing.status !== nextStatus
            ? `Task "${existing.title}" moved to ${nextStatus.replace('_', ' ')}`
            : `Task "${existing.title}" updated`,
        entityId: existing.projectId,
      },
    );
  }

  setTaskStatus(id: string, status: Task['status']): void {
    this.updateTask(id, { status });
  }

  deleteTask(id: string): void {
    const task = this.state.tasks.find((item) => item.id === id);
    if (!task) return;
    this.commit(
      { ...this.state, tasks: this.state.tasks.filter((item) => item.id !== id) },
      { kind: 'task', message: `Task "${task.title}" deleted`, entityId: task.projectId },
    );
  }

  // ---- Transactions ------------------------------------------------------

  addTransaction(input: TransactionInput): Transaction {
    const transaction: Transaction = {
      ...input,
      amount: Math.abs(Number(input.amount) || 0),
      description: input.description.trim() || `${input.type} entry`,
      reference: input.reference.trim(),
      date: input.date || todayISO(),
      id: uid('txn'),
      createdAt: nowISO(),
    };
    const project = transaction.projectId
      ? this.state.projects.find((item) => item.id === transaction.projectId)
      : null;
    this.commit(
      { ...this.state, transactions: [transaction, ...this.state.transactions] },
      {
        kind: 'finance',
        message: `${transaction.type === 'income' ? 'Income' : 'Expense'} recorded${project ? ` for ${project.name}` : ''}`,
        entityId: transaction.projectId,
      },
    );
    return transaction;
  }

  updateTransaction(id: string, patch: Partial<TransactionInput>): void {
    const existing = this.state.transactions.find((transaction) => transaction.id === id);
    if (!existing) return;
    this.commit(
      {
        ...this.state,
        transactions: this.state.transactions.map((transaction) =>
          transaction.id === id
            ? {
                ...transaction,
                ...patch,
                amount:
                  patch.amount !== undefined ? Math.abs(Number(patch.amount) || 0) : transaction.amount,
              }
            : transaction,
        ),
      },
      { kind: 'finance', message: 'Transaction updated', entityId: existing.projectId },
    );
  }

  deleteTransaction(id: string): void {
    const existing = this.state.transactions.find((transaction) => transaction.id === id);
    if (!existing) return;
    this.commit(
      { ...this.state, transactions: this.state.transactions.filter((transaction) => transaction.id !== id) },
      { kind: 'finance', message: `Transaction "${existing.description}" deleted`, entityId: null },
    );
  }

  importTransactions(inputs: TransactionInput[]): number {
    if (inputs.length === 0) return 0;
    const timestamp = nowISO();
    const imported: Transaction[] = inputs.map((input) => ({
      ...input,
      id: uid('txn'),
      amount: Math.abs(Number(input.amount) || 0),
      createdAt: timestamp,
    }));
    this.commit(
      { ...this.state, transactions: [...imported, ...this.state.transactions] },
      { kind: 'finance', message: `${imported.length} transactions imported` },
    );
    return imported.length;
  }

  // ---- Datasets ----------------------------------------------------------

  addDataset(input: ImportedDatasetInput): Dataset {
    const dataset: Dataset = {
      id: uid('ds'),
      name: input.name.trim() || 'Untitled dataset',
      description: input.description.trim(),
      source: input.source ?? 'import',
      fileName: input.fileName,
      fileType: input.fileType,
      projectId: input.projectId,
      columns: input.columns,
      rowCount: input.rows.length,
      createdAt: nowISO(),
    };
    const saved = saveDatasetRows(dataset.id, input.rows);
    if (!saved) {
      throw new Error('Dataset could not be stored. The browser storage quota may be exceeded.');
    }
    this.rowsCache.set(dataset.id, input.rows);
    this.commit(
      { ...this.state, datasets: [dataset, ...this.state.datasets] },
      {
        kind: 'data',
        message: `Dataset "${dataset.name}" imported (${dataset.rowCount} rows)`,
        entityId: dataset.id,
      },
    );
    return dataset;
  }

  updateDataset(
    id: string,
    patch: Partial<Pick<Dataset, 'name' | 'description' | 'projectId'>>,
  ): void {
    this.commit(
      {
        ...this.state,
        datasets: this.state.datasets.map((dataset) =>
          dataset.id === id
            ? {
                ...dataset,
                ...patch,
                name: patch.name !== undefined ? patch.name.trim() || dataset.name : dataset.name,
              }
            : dataset,
        ),
      },
      { kind: 'data', message: 'Dataset updated', entityId: id },
    );
  }

  deleteDataset(id: string): void {
    const dataset = this.state.datasets.find((item) => item.id === id);
    if (!dataset) return;
    deleteDatasetRows(id);
    this.rowsCache.delete(id);
    this.commit(
      { ...this.state, datasets: this.state.datasets.filter((item) => item.id !== id) },
      { kind: 'data', message: `Dataset "${dataset.name}" deleted` },
    );
  }

  getDatasetRows(id: string): DatasetRow[] {
    const cached = this.rowsCache.get(id);
    if (cached) return cached;
    const rows = loadDatasetRows(id);
    this.rowsCache.set(id, rows);
    return rows;
  }

  // ---- Decisions ---------------------------------------------------------

  addDecision(input: DecisionInput): Decision {
    const timestamp = nowISO();
    const criteria = input.criteria.map((criterion) => ({
      id: uid('crit'),
      label: criterion.label.trim() || 'Criterion',
      weight: clamp(Number(criterion.weight) || 1, 1, 10),
    }));
    const options: DecisionOption[] = input.options.map((option) => ({
      id: uid('opt'),
      label: option.label.trim() || 'Option',
      scores: Object.fromEntries(
        criteria.map((criterion, index) => [
          criterion.id,
          clamp(option.scores[index] ?? 5, 1, 10),
        ]),
      ),
    }));
    const decision: Decision = {
      id: uid('dec'),
      title: input.title.trim() || 'Untitled decision',
      question: input.question.trim(),
      criteria,
      options,
      status: 'draft',
      chosenOptionId: null,
      notes: input.notes.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.commit(
      { ...this.state, decisions: [decision, ...this.state.decisions] },
      { kind: 'decision', message: `Decision "${decision.title}" created`, entityId: decision.id },
    );
    return decision;
  }

  private updateDecision(
    id: string,
    updater: (decision: Decision) => Decision,
    message: string,
  ): void {
    this.commit(
      {
        ...this.state,
        decisions: this.state.decisions.map((decision) =>
          decision.id === id ? { ...updater(decision), updatedAt: nowISO() } : decision,
        ),
      },
      { kind: 'decision', message, entityId: id },
    );
  }

  updateDecisionNotes(id: string, notes: string): void {
    this.updateDecision(id, (decision) => ({ ...decision, notes }), 'Decision notes updated');
  }

  updateDecisionTitle(id: string, title: string, question: string): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        title: title.trim() || decision.title,
        question: question.trim(),
      }),
      'Decision details updated',
    );
  }

  addCriterion(id: string, label: string, weight: number): void {
    this.updateDecision(
      id,
      (decision) => {
        const criterion = {
          id: uid('crit'),
          label: label.trim() || `Criterion ${decision.criteria.length + 1}`,
          weight: clamp(Number(weight) || 3, 1, 10),
        };
        return {
          ...decision,
          criteria: [...decision.criteria, criterion],
          options: decision.options.map((option) => ({
            ...option,
            scores: { ...option.scores, [criterion.id]: 5 },
          })),
        };
      },
      'Decision criterion added',
    );
  }

  updateCriterion(id: string, criterionId: string, patch: { label?: string; weight?: number }): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        criteria: decision.criteria.map((criterion) =>
          criterion.id === criterionId
            ? {
                ...criterion,
                label: patch.label !== undefined ? patch.label : criterion.label,
                weight:
                  patch.weight !== undefined
                    ? clamp(Number(patch.weight) || 1, 1, 10)
                    : criterion.weight,
              }
            : criterion,
        ),
      }),
      'Decision criterion updated',
    );
  }

  removeCriterion(id: string, criterionId: string): void {
    this.updateDecision(
      id,
      (decision) => {
        if (decision.criteria.length <= 1) return decision;
        return {
          ...decision,
          criteria: decision.criteria.filter((criterion) => criterion.id !== criterionId),
          options: decision.options.map((option) => {
            const scores = { ...option.scores };
            delete scores[criterionId];
            return { ...option, scores };
          }),
        };
      },
      'Decision criterion removed',
    );
  }

  addOption(id: string, label: string): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        options: [
          ...decision.options,
          {
            id: uid('opt'),
            label: label.trim() || `Option ${decision.options.length + 1}`,
            scores: Object.fromEntries(decision.criteria.map((criterion) => [criterion.id, 5])),
          },
        ],
      }),
      'Decision option added',
    );
  }

  updateOptionLabel(id: string, optionId: string, label: string): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        options: decision.options.map((option) =>
          option.id === optionId ? { ...option, label: label.trim() || option.label } : option,
        ),
      }),
      'Decision option renamed',
    );
  }

  removeOption(id: string, optionId: string): void {
    this.updateDecision(
      id,
      (decision) => {
        if (decision.options.length <= 1) return decision;
        return {
          ...decision,
          options: decision.options.filter((option) => option.id !== optionId),
          chosenOptionId:
            decision.chosenOptionId === optionId ? null : decision.chosenOptionId,
          status: decision.chosenOptionId === optionId ? 'draft' : decision.status,
        };
      },
      'Decision option removed',
    );
  }

  setOptionScore(id: string, optionId: string, criterionId: string, score: number): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        options: decision.options.map((option) =>
          option.id === optionId
            ? {
                ...option,
                scores: {
                  ...option.scores,
                  [criterionId]: clamp(Number(score) || 1, 1, 10),
                },
              }
            : option,
        ),
      }),
      'Decision score updated',
    );
  }

  setDecisionChoice(id: string, optionId: string | null): void {
    this.updateDecision(
      id,
      (decision) => ({
        ...decision,
        chosenOptionId: optionId,
        status: optionId ? 'decided' : 'draft',
      }),
      optionId ? 'Decision recorded' : 'Decision reopened',
    );
  }

  deleteDecision(id: string): void {
    const decision = this.state.decisions.find((item) => item.id === id);
    if (!decision) return;
    this.commit(
      { ...this.state, decisions: this.state.decisions.filter((item) => item.id !== id) },
      { kind: 'decision', message: `Decision "${decision.title}" deleted` },
    );
  }

  // ---- Data management ---------------------------------------------------

  exportBackup(): string {
    const datasets = this.state.datasets.map((dataset) => ({
      id: dataset.id,
      rows: this.getDatasetRows(dataset.id),
    }));
    return JSON.stringify(
      {
        app: 'veltrix',
        version: SCHEMA_VERSION,
        exportedAt: nowISO(),
        state: this.state,
        datasets,
      },
      null,
      2,
    );
  }

  importBackup(text: string): { ok: true } | { ok: false; error: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, error: 'The backup file is not valid JSON.' };
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'The backup file is not a VELTRIX backup.' };
    }
    const candidate = parsed as {
      app?: string;
      version?: number;
      state?: unknown;
      datasets?: Array<{ id: string; rows: unknown }>;
    };
    if (candidate.app !== 'veltrix') {
      return { ok: false, error: 'This file was not exported by VELTRIX.' };
    }
    if (typeof candidate.version !== 'number' || candidate.version > SCHEMA_VERSION) {
      return { ok: false, error: 'This backup was created by a newer version of VELTRIX.' };
    }
    if (!isAppState(candidate.state)) {
      return { ok: false, error: 'The backup workspace data is incomplete or corrupted.' };
    }
    const rowsById: Record<string, DatasetRow[]> = {};
    if (Array.isArray(candidate.datasets)) {
      for (const dataset of candidate.datasets) {
        if (dataset && typeof dataset.id === 'string' && Array.isArray(dataset.rows)) {
          rowsById[dataset.id] = dataset.rows as DatasetRow[];
        }
      }
    }
    for (const dataset of candidate.state.datasets) {
      if (!rowsById[dataset.id]) rowsById[dataset.id] = [];
    }
    clearAllStorage();
    replaceAllData(candidate.state, rowsById);
    this.rowsCache.clear();
    for (const [id, rows] of Object.entries(rowsById)) {
      this.rowsCache.set(id, rows);
    }
    this.state = candidate.state;
    this.emit();
    return { ok: true };
  }

  resetWorkspace(): void {
    clearAllStorage();
    this.rowsCache.clear();
    this.state = freshState();
    saveState(this.state);
    this.emit();
    toast({ title: 'Workspace reset', description: 'All local data was cleared.', tone: 'warning' });
  }

  restoreDemoData(): void {
    const seed = createSeedData();
    clearAllStorage();
    this.rowsCache.clear();
    for (const [id, rows] of Object.entries(seed.datasetRows)) {
      this.rowsCache.set(id, rows);
    }
    replaceAllData(seed.state, seed.datasetRows);
    this.state = seed.state;
    this.emit();
    toast({ title: 'Demo workspace restored', description: 'Sample projects, finance and decisions are back.', tone: 'success' });
  }

  storageUsage(): number {
    return storageUsageBytes();
  }
}

let storeInstance: VeltrixStore | null = null;

export function getStore(): VeltrixStore {
  if (!storeInstance) storeInstance = new VeltrixStore();
  return storeInstance;
}

const StoreContext = createContext<VeltrixStore | null>(null);

export function StoreProvider({ children }: { children: ReactNode }): ReactElement {
  const [store] = useState(() => getStore());
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): VeltrixStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}

export function useAppState(): AppState {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
