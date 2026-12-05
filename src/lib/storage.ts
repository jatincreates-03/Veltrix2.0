import type { AppState, DatasetRow } from './types';

export const SCHEMA_VERSION = 1;

const STATE_KEY = 'veltrix.state.v1';
const DATASET_PREFIX = 'veltrix.dataset.v1.';
const STORAGE_ERROR_EVENT = 'veltrix:storage-error';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isProject(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.code === 'string' &&
    typeof value.name === 'string' &&
    typeof value.startDate === 'string' &&
    typeof value.endDate === 'string' &&
    typeof value.status === 'string' &&
    typeof value.budget === 'number' &&
    Number.isFinite(value.budget) &&
    typeof value.progress === 'number'
  );
}

function isTask(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.projectId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.status === 'string' &&
    typeof value.estimateHours === 'number'
  );
}

function isTransaction(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    (value.projectId === null || typeof value.projectId === 'string') &&
    (value.type === 'income' || value.type === 'expense') &&
    typeof value.amount === 'number' &&
    Number.isFinite(value.amount) &&
    typeof value.date === 'string' &&
    typeof value.category === 'string' &&
    typeof value.status === 'string'
  );
}

function isCriterion(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    typeof value.weight === 'number'
  );
}

function isDecisionOption(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    isRecord(value.scores) &&
    Object.values(value.scores).every((score) => typeof score === 'number')
  );
}

function isDecision(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    Array.isArray(value.criteria) &&
    value.criteria.every(isCriterion) &&
    Array.isArray(value.options) &&
    value.options.every(isDecisionOption) &&
    typeof value.status === 'string'
  );
}

function isDataset(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.rowCount === 'number' &&
    Array.isArray(value.columns) &&
    value.columns.every(
      (column) =>
        isRecord(column) &&
        typeof column.key === 'string' &&
        typeof column.label === 'string' &&
        typeof column.type === 'string',
    )
  );
}

function isActivity(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.at === 'string' &&
    typeof value.kind === 'string' &&
    typeof value.message === 'string'
  );
}

export function isAppState(value: unknown): value is AppState {
  if (!isRecord(value)) return false;
  const { version, workspace, projects, tasks, transactions, decisions, datasets, activities } =
    value;
  if (typeof version !== 'number' || !isRecord(workspace)) return false;
  if (
    typeof workspace.name !== 'string' ||
    typeof workspace.currency !== 'string' ||
    typeof workspace.locale !== 'string'
  ) {
    return false;
  }
  return (
    Array.isArray(projects) &&
    projects.every(isProject) &&
    Array.isArray(tasks) &&
    tasks.every(isTask) &&
    Array.isArray(transactions) &&
    transactions.every(isTransaction) &&
    Array.isArray(decisions) &&
    decisions.every(isDecision) &&
    Array.isArray(datasets) &&
    datasets.every(isDataset) &&
    Array.isArray(activities) &&
    activities.every(isActivity)
  );
}

function emitStorageError(message: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: { message } }));
  }
}

export function onStorageError(handler: (message: string) => void): () => void {
  const listener = (event: Event) => {
    const detail = (event as CustomEvent<{ message?: string }>).detail;
    handler(detail?.message ?? 'Local storage is unavailable.');
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(STORAGE_ERROR_EVENT, listener);
  }
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(STORAGE_ERROR_EVENT, listener);
    }
  };
}

export function loadState(): AppState | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isAppState(parsed)) return null;
    // Migrate the original demo workspace name without touching real user names.
    if (parsed.workspace.name === 'Northwind Capital Partners') {
      const renamed: AppState = { ...parsed, workspace: { ...parsed.workspace, name: 'Jatin' } };
      saveState(renamed);
      return renamed;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch {
    emitStorageError(
      'Could not save to local storage. The browser quota may be full — export a backup and remove large datasets.',
    );
    return false;
  }
}

export function loadDatasetRows(datasetId: string): DatasetRow[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${DATASET_PREFIX}${datasetId}`);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DatasetRow[]) : [];
  } catch {
    return [];
  }
}

export function saveDatasetRows(datasetId: string, rows: DatasetRow[]): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(`${DATASET_PREFIX}${datasetId}`, JSON.stringify(rows));
    return true;
  } catch {
    emitStorageError(
      'Could not save this dataset — it may exceed the browser storage budget. Try a smaller file or remove older datasets.',
    );
    return false;
  }
}

export function deleteDatasetRows(datasetId: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(`${DATASET_PREFIX}${datasetId}`);
  } catch {
    // Ignore removal failures; the dataset metadata is removed regardless.
  }
}

export function listStoredKeys(): string[] {
  if (typeof localStorage === 'undefined') return [];
  const keys: string[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && key.startsWith('veltrix.')) keys.push(key);
  }
  return keys;
}

export function clearAllStorage(): void {
  for (const key of listStoredKeys()) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Continue clearing remaining keys.
    }
  }
}

export function storageUsageBytes(): number {
  let total = 0;
  for (const key of listStoredKeys()) {
    const value = localStorage.getItem(key);
    if (value) total += (key.length + value.length) * 2;
  }
  return total;
}

export function replaceAllData(state: AppState, datasetRows: Record<string, DatasetRow[]>): void {
  clearAllStorage();
  saveState(state);
  for (const [id, rows] of Object.entries(datasetRows)) {
    saveDatasetRows(id, rows);
  }
}

export { STORAGE_ERROR_EVENT };
