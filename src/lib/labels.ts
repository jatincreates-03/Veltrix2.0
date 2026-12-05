import type {
  DecisionStatus,
  Priority,
  ProjectStatus,
  TaskStatus,
  TransactionStatus,
  TransactionType,
} from './types';

export type Tone = 'neutral' | 'volt' | 'mint' | 'amber' | 'coral' | 'sky';

export const projectStatusLabel: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const projectStatusTone: Record<ProjectStatus, Tone> = {
  planning: 'sky',
  active: 'mint',
  on_hold: 'amber',
  completed: 'neutral',
  cancelled: 'coral',
};

export const priorityLabel: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const priorityTone: Record<Priority, Tone> = {
  low: 'neutral',
  medium: 'sky',
  high: 'amber',
  critical: 'coral',
};

export const taskStatusLabel: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  review: 'In review',
  done: 'Done',
};

export const taskStatusTone: Record<TaskStatus, Tone> = {
  todo: 'neutral',
  in_progress: 'volt',
  review: 'sky',
  done: 'mint',
};

export const transactionStatusLabel: Record<TransactionStatus, string> = {
  pending: 'Pending',
  cleared: 'Cleared',
  reconciled: 'Reconciled',
};

export const transactionStatusTone: Record<TransactionStatus, Tone> = {
  pending: 'amber',
  cleared: 'sky',
  reconciled: 'mint',
};

export const transactionTypeLabel: Record<TransactionType, string> = {
  income: 'Income',
  expense: 'Expense',
};

export const decisionStatusLabel: Record<DecisionStatus, string> = {
  draft: 'In progress',
  decided: 'Decided',
};

export const decisionStatusTone: Record<DecisionStatus, Tone> = {
  draft: 'sky',
  decided: 'mint',
};

export const PROJECT_STATUSES: ProjectStatus[] = [
  'planning',
  'active',
  'on_hold',
  'completed',
  'cancelled',
];

export const TASK_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];

export const TRANSACTION_STATUSES: TransactionStatus[] = ['pending', 'cleared', 'reconciled'];

export const EXPENSE_CATEGORIES = [
  'Contractors',
  'Equipment',
  'Marketing',
  'Materials',
  'Office',
  'Payroll',
  'Software',
  'Travel',
  'Utilities',
  'Other',
];

export const INCOME_CATEGORIES = [
  'Milestone',
  'Retainer',
  'License',
  'Subsidy',
  'Other revenue',
];

export const DEFAULT_CURRENCY = 'USD';
export const CURRENCIES: Array<{ code: string; label: string }> = [
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'GBP', label: 'British Pound (GBP)' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)' },
  { code: 'AUD', label: 'Australian Dollar (AUD)' },
  { code: 'SGD', label: 'Singapore Dollar (SGD)' },
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'JPY', label: 'Japanese Yen (JPY)' },
];

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
