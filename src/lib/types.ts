export type ID = string;
export type ISODate = string;
export type ISOTimestamp = string;

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'pending' | 'cleared' | 'reconciled';
export type DecisionStatus = 'draft' | 'decided';
export type ActivityKind = 'project' | 'task' | 'finance' | 'decision' | 'data' | 'report' | 'system';
export type DatasetSource = 'import' | 'manual';
export type DatasetColumnType = 'string' | 'number' | 'date' | 'boolean';

export interface Workspace {
  name: string;
  currency: string;
  locale: string;
  fiscalYearStartMonth: number;
  createdAt: ISOTimestamp;
}

export interface Project {
  id: ID;
  code: string;
  name: string;
  description: string;
  client: string;
  owner: string;
  status: ProjectStatus;
  priority: Priority;
  startDate: ISODate;
  endDate: ISODate;
  budget: number;
  progress: number;
  tags: string[];
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface Task {
  id: ID;
  projectId: ID;
  title: string;
  status: TaskStatus;
  assignee: string;
  dueDate: ISODate | null;
  estimateHours: number;
  priority: Priority;
  tags: string[];
  createdAt: ISOTimestamp;
  completedAt: ISOTimestamp | null;
}

export interface Transaction {
  id: ID;
  projectId: ID | null;
  type: TransactionType;
  category: string;
  amount: number;
  date: ISODate;
  description: string;
  status: TransactionStatus;
  reference: string;
  createdAt: ISOTimestamp;
}

export interface DecisionCriterion {
  id: ID;
  label: string;
  weight: number;
}

export interface DecisionOption {
  id: ID;
  label: string;
  /** criterionId -> score 1..10 */
  scores: Record<string, number>;
}

export interface Decision {
  id: ID;
  title: string;
  question: string;
  criteria: DecisionCriterion[];
  options: DecisionOption[];
  status: DecisionStatus;
  chosenOptionId: ID | null;
  notes: string;
  createdAt: ISOTimestamp;
  updatedAt: ISOTimestamp;
}

export interface DatasetColumn {
  key: string;
  label: string;
  type: DatasetColumnType;
}

export type DatasetCell = string | number | boolean | null;
export type DatasetRow = Record<string, DatasetCell>;

export interface Dataset {
  id: ID;
  name: string;
  description: string;
  source: DatasetSource;
  fileName: string | null;
  fileType: string;
  projectId: ID | null;
  columns: DatasetColumn[];
  rowCount: number;
  createdAt: ISOTimestamp;
}

export interface Activity {
  id: ID;
  at: ISOTimestamp;
  kind: ActivityKind;
  message: string;
  entityId: ID | null;
}

export interface AppState {
  version: number;
  workspace: Workspace;
  projects: Project[];
  tasks: Task[];
  transactions: Transaction[];
  decisions: Decision[];
  datasets: Dataset[];
  activities: Activity[];
}

export type ProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt'>;
export type TaskInput = Omit<Task, 'id' | 'createdAt' | 'completedAt'>;
export type TransactionInput = Omit<Transaction, 'id' | 'createdAt'>;

export interface DecisionInput {
  title: string;
  question: string;
  criteria: Array<{ label: string; weight: number }>;
  options: Array<{ label: string; scores: number[] }>;
  notes: string;
}

export interface ImportedDatasetInput {
  name: string;
  description: string;
  source?: DatasetSource;
  fileName: string | null;
  fileType: string;
  projectId: ID | null;
  columns: DatasetColumn[];
  rows: DatasetRow[];
}
