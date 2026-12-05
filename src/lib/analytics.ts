import {
  addDays,
  daysBetween,
  formatShortDate,
  monthKeysBack,
  todayISO,
} from './date';
import { round, clamp } from './utils';
import { monthlyCashflow, projectIncome, projectSpend } from './finance';
import type {
  AppState,
  Project,
  Task,
  Transaction,
} from './types';

export type HealthLabel = 'healthy' | 'at_risk' | 'critical' | 'planning' | 'completed' | 'cancelled';

export interface HealthBreakdown {
  score: number;
  label: HealthLabel;
  scheduleScore: number;
  budgetScore: number;
  taskScore: number;
  drivers: string[];
}

export interface TaskStats {
  total: number;
  done: number;
  open: number;
  overdue: number;
  completionPct: number;
  estimateHours: number;
  remainingHours: number;
}

export interface ProjectMetrics {
  expense: number;
  income: number;
  net: number;
  budgetUsedPct: number;
  budgetRemaining: number;
  expectedSpend: number;
  spendVariance: number;
  forecastAtCompletion: number;
  forecastVariance: number;
  timeProgressPct: number;
  scheduleDelta: number;
  tasks: TaskStats;
  health: HealthBreakdown;
}

export function taskStats(tasks: Task[], at: string = todayISO()): TaskStats {
  const done = tasks.filter((task) => task.status === 'done').length;
  const open = tasks.length - done;
  const overdue = tasks.filter(
    (task) => task.status !== 'done' && task.dueDate !== null && task.dueDate < at,
  ).length;
  return {
    total: tasks.length,
    done,
    open,
    overdue,
    completionPct: tasks.length > 0 ? (done / tasks.length) * 100 : 0,
    estimateHours: tasks.reduce((total, task) => total + task.estimateHours, 0),
    remainingHours: tasks
      .filter((task) => task.status !== 'done')
      .reduce((total, task) => total + task.estimateHours, 0),
  };
}

export function healthLabelTone(label: HealthLabel): 'mint' | 'amber' | 'coral' | 'sky' | 'neutral' {
  switch (label) {
    case 'healthy':
      return 'mint';
    case 'at_risk':
      return 'amber';
    case 'critical':
      return 'coral';
    case 'planning':
      return 'sky';
    default:
      return 'neutral';
  }
}

export function healthLabelText(label: HealthLabel): string {
  switch (label) {
    case 'healthy':
      return 'Healthy';
    case 'at_risk':
      return 'At risk';
    case 'critical':
      return 'Critical';
    case 'planning':
      return 'Planning';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

function computeHealth(
  project: Project,
  tasks: Task[],
  expense: number,
  at: string,
): HealthBreakdown {
  if (project.status === 'completed') {
    return {
      score: 100,
      label: 'completed',
      scheduleScore: 100,
      budgetScore: 100,
      taskScore: 100,
      drivers: ['Project delivered'],
    };
  }
  if (project.status === 'cancelled') {
    return {
      score: 0,
      label: 'cancelled',
      scheduleScore: 0,
      budgetScore: 0,
      taskScore: 0,
      drivers: ['Project cancelled'],
    };
  }
  if (project.status === 'planning') {
    return {
      score: 100,
      label: 'planning',
      scheduleScore: 100,
      budgetScore: 100,
      taskScore: 100,
      drivers: ['Not yet started'],
    };
  }

  const timeProgress = timeProgressPct(project.startDate, project.endDate, at);
  const progress = clamp(project.progress, 0, 100);
  const scheduleDelta = progress - timeProgress;
  const scheduleScore = clamp(100 + scheduleDelta * 1.7, 0, 100);

  const expectedSpend = (project.budget * progress) / 100;
  const spendVariance = expense - expectedSpend;
  const budgetScore =
    project.budget > 0 ? clamp(100 - (spendVariance / project.budget) * 280, 0, 100) : 100;

  const stats = taskStats(tasks, at);
  const taskScore = clamp(100 - stats.overdue * 14 - Math.min(stats.open, 10) * 0.5, 0, 100);

  const score = round(0.4 * scheduleScore + 0.35 * budgetScore + 0.25 * taskScore);
  const drivers: string[] = [];
  drivers.push(
    `${formatPct(progress)} complete vs ${formatPct(timeProgress)} elapsed`,
  );
  if (spendVariance > 0) {
    drivers.push(`Spend running above plan`);
  } else if (spendVariance < 0) {
    drivers.push(`Spend below planned curve`);
  }
  if (stats.overdue > 0) {
    drivers.push(
      `${stats.overdue} overdue task${stats.overdue === 1 ? '' : 's'}`,
    );
  }
  if (project.status === 'on_hold') {
    drivers.push('Project on hold');
  }

  let label: HealthLabel = score >= 78 ? 'healthy' : score >= 52 ? 'at_risk' : 'critical';
  if (project.status === 'on_hold' && label === 'healthy') label = 'at_risk';

  return {
    score,
    label,
    scheduleScore: round(scheduleScore),
    budgetScore: round(budgetScore),
    taskScore: round(taskScore),
    drivers: drivers.slice(0, 3),
  };
}

function formatPct(value: number): string {
  return `${round(value)}%`;
}

export function timeProgressPct(start: string, end: string, at: string): number {
  const total = daysBetween(start, end);
  if (total <= 0) return at >= end ? 100 : 0;
  const elapsed = daysBetween(start, at);
  return clamp((elapsed / total) * 100, 0, 100);
}

export function metricsForProject(
  project: Project,
  projectTasks: Task[],
  projectTransactions: Transaction[],
  at: string = todayISO(),
): ProjectMetrics {
  const expense = projectSpend(projectTransactions, project.id);
  const income = projectIncome(projectTransactions, project.id);
  const progress = clamp(project.progress, 0, 100);
  const expectedSpend = (project.budget * progress) / 100;
  const forecastAtCompletion =
    project.status === 'completed'
      ? expense
      : expense > 0 && progress > 4
        ? Math.min(expense / (progress / 100), project.budget * 3)
        : 0;
  const tasks = taskStats(projectTasks, at);
  const health = computeHealth(project, projectTasks, expense, at);
  return {
    expense,
    income,
    net: income - expense,
    budgetUsedPct: project.budget > 0 ? (expense / project.budget) * 100 : 0,
    budgetRemaining: project.budget - expense,
    expectedSpend,
    spendVariance: expense - expectedSpend,
    forecastAtCompletion,
    forecastVariance: forecastAtCompletion - project.budget,
    timeProgressPct: timeProgressPct(project.startDate, project.endDate, at),
    scheduleDelta: progress - timeProgressPct(project.startDate, project.endDate, at),
    tasks,
    health,
  };
}

export function projectMetrics(state: AppState, projectId: string): ProjectMetrics | null {
  const project = state.projects.find((item) => item.id === projectId);
  if (!project) return null;
  return metricsForProject(
    project,
    state.tasks.filter((task) => task.projectId === projectId),
    state.transactions.filter((transaction) => transaction.projectId === projectId),
  );
}

export interface PortfolioSummary {
  projectCount: number;
  activeCount: number;
  planningCount: number;
  onHoldCount: number;
  completedCount: number;
  atRiskCount: number;
  totalBudget: number;
  totalSpend: number;
  totalIncome: number;
  net: number;
  forecastAtCompletion: number;
  forecastVariance: number;
  averageProgress: number;
  overallHealthScore: number;
  overallHealthLabel: HealthLabel;
  openTasks: number;
  overdueTasks: number;
  openDecisions: number;
  datasetCount: number;
}

export function portfolioSummary(state: AppState): PortfolioSummary {
  const active = state.projects.filter((project) => project.status === 'active');
  const countableProjects = state.projects.filter(
    (project) => project.status !== 'cancelled',
  );
  const totalBudget = countableProjects.reduce(
    (total, project) => total + project.budget,
    0,
  );
  const totalSpend = state.transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0);
  const totalIncome = state.transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0);

  const activeMetrics = active.map((project) => ({
    project,
    metrics: metricsForProject(
      project,
      state.tasks.filter((task) => task.projectId === project.id),
      state.transactions.filter((transaction) => transaction.projectId === project.id),
    ),
  }));
  const budgetWeight = activeMetrics.reduce(
    (total, item) => total + item.project.budget,
    0,
  );
  const weightedHealth =
    budgetWeight > 0
      ? activeMetrics.reduce(
          (total, item) => total + item.metrics.health.score * item.project.budget,
          0,
        ) / budgetWeight
      : 0;
  const overallHealthLabel: HealthLabel =
    weightedHealth >= 78 ? 'healthy' : weightedHealth >= 52 ? 'at_risk' : 'critical';

  const forecastAtCompletion = activeMetrics.reduce(
    (total, item) => total + item.metrics.forecastAtCompletion,
    0,
  );
  const forecastVariance = activeMetrics.reduce(
    (total, item) => total + (item.metrics.forecastAtCompletion - (item.project.budget * item.project.progress) / 100),
    0,
  );

  const allTasks = state.tasks;
  const openTasks = allTasks.filter((task) => task.status !== 'done').length;
  const overdueCount = allTasks.filter(
    (task) => task.status !== 'done' && task.dueDate !== null && task.dueDate < todayISO(),
  ).length;

  return {
    projectCount: state.projects.length,
    activeCount: active.length,
    planningCount: state.projects.filter((project) => project.status === 'planning').length,
    onHoldCount: state.projects.filter((project) => project.status === 'on_hold').length,
    completedCount: state.projects.filter((project) => project.status === 'completed').length,
    atRiskCount: activeMetrics.filter(
      (item) => item.metrics.health.label === 'at_risk' || item.metrics.health.label === 'critical',
    ).length,
    totalBudget,
    totalSpend,
    totalIncome,
    net: totalIncome - totalSpend,
    forecastAtCompletion,
    forecastVariance,
    averageProgress:
      state.projects.length > 0
        ? state.projects.reduce((total, project) => total + project.progress, 0) /
          state.projects.length
        : 0,
    overallHealthScore: round(weightedHealth),
    overallHealthLabel,
    openTasks,
    overdueTasks: overdueCount,
    openDecisions: state.decisions.filter((decision) => decision.status !== 'decided').length,
    datasetCount: state.datasets.length,
  };
}

export function projectBudgetBurn(project: Project, transactions: Transaction[]): Array<{
  label: string;
  planned: number;
  actual: number;
}> {
  const keys = monthKeysBack(12);
  const months = monthlyCashflow(
    transactions.filter(
      (transaction) => transaction.projectId === project.id && transaction.type === 'expense',
    ),
    keys,
  );
  const duration = Math.max(1, daysBetween(project.startDate, project.endDate));
  const monthsTotal = Math.max(1, duration / 30.4);
  const monthlyPlan = project.budget / monthsTotal;
  let plannedCumulative = 0;
  let actualCumulative = 0;
  return months.map((month) => {
    plannedCumulative += monthlyPlan;
    actualCumulative += month.expense;
    return {
      label: month.label,
      planned: Math.min(plannedCumulative, project.budget),
      actual: actualCumulative,
    };
  });
}

export function taskVelocity(
  tasks: Task[],
  weeks = 6,
): Array<{ label: string; count: number }> {
  const today = todayISO();
  return Array.from({ length: weeks }, (_, index) => {
    const weeksAgo = weeks - 1 - index;
    const end = addDays(today, -weeksAgo * 7);
    const start = addDays(end, -6);
    const count = tasks.filter((task) => {
      if (!task.completedAt) return false;
      const completedDate = task.completedAt.slice(0, 10);
      return completedDate >= start && completedDate <= end;
    }).length;
    return { label: formatShortDate(start), count };
  });
}

export function attentionProjects(state: AppState): Array<{ project: Project; metrics: ProjectMetrics }> {
  return state.projects
    .filter((project) => project.status === 'active' || project.status === 'on_hold')
    .map((project) => ({
      project,
      metrics: metricsForProject(
        project,
        state.tasks.filter((task) => task.projectId === project.id),
        state.transactions.filter((transaction) => transaction.projectId === project.id),
      ),
    }))
    .sort((a, b) => a.metrics.health.score - b.metrics.health.score)
    .slice(0, 4);
}

export function upcomingDeadlines(
  state: AppState,
  days = 21,
): Array<{ task: Task; project: Project; daysLeft: number }> {
  const today = todayISO();
  const cutoff = addDays(today, days);
  return state.tasks
    .filter(
      (task) =>
        task.status !== 'done' &&
        task.dueDate !== null &&
        task.dueDate >= today &&
        task.dueDate <= cutoff,
    )
    .map((task) => ({
      task,
      project: state.projects.find((project) => project.id === task.projectId),
      daysLeft: daysBetween(today, task.dueDate as string),
    }))
    .filter((item): item is { task: Task; project: Project; daysLeft: number } => Boolean(item.project))
    .sort((a, b) => a.task.dueDate!.localeCompare(b.task.dueDate!))
    .slice(0, 6);
}
