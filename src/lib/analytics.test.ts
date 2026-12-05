import { describe, expect, it } from 'vitest';
import { addDays, todayISO } from './date';
import {
  healthLabelText,
  metricsForProject,
  portfolioSummary,
  taskStats,
} from './analytics';
import type { AppState, Project, Task, Transaction } from './types';

const today = todayISO();
let seq = 0;

function makeProject(overrides: Partial<Project> = {}): Project {
  seq += 1;
  return {
    id: `prj-${seq}`,
    code: `PRJ-${seq}`,
    name: `Project ${seq}`,
    description: '',
    client: 'Client',
    owner: 'Owner',
    status: 'active',
    priority: 'medium',
    startDate: addDays(today, -30),
    endDate: addDays(today, 30),
    budget: 1000,
    progress: 50,
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeTask(projectId: string, overrides: Partial<Task> = {}): Task {
  seq += 1;
  return {
    id: `task-${seq}`,
    projectId,
    title: `Task ${seq}`,
    status: 'todo',
    assignee: 'Owner',
    dueDate: addDays(today, 5),
    estimateHours: 4,
    priority: 'medium',
    tags: [],
    createdAt: new Date().toISOString(),
    completedAt: null,
    ...overrides,
  };
}

function makeTx(projectId: string | null, overrides: Partial<Transaction> = {}): Transaction {
  seq += 1;
  return {
    id: `txn-${seq}`,
    projectId,
    type: 'expense',
    category: 'Contractors',
    amount: 100,
    date: today,
    description: 'Entry',
    status: 'cleared',
    reference: '',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeState(
  projects: Project[],
  tasks: Task[] = [],
  transactions: Transaction[] = [],
): AppState {
  return {
    version: 1,
    workspace: {
      name: 'Test workspace',
      currency: 'USD',
      locale: 'en-US',
      fiscalYearStartMonth: 1,
      createdAt: new Date().toISOString(),
    },
    projects,
    tasks,
    transactions,
    decisions: [],
    datasets: [],
    activities: [],
  };
}

describe('project health and metrics', () => {
  it('marks an on-schedule, on-budget project healthy', () => {
    const project = makeProject({ expense: undefined } as Partial<Project>);
    const metrics = metricsForProject(project, [], [makeTx(project.id, { amount: 500 })]);
    expect(metrics.health.label).toBe('healthy');
    expect(healthLabelText(metrics.health.label)).toBe('Healthy');
    expect(metrics.health.scheduleScore).toBe(100);
    expect(metrics.budgetUsedPct).toBe(50);
    expect(metrics.spendVariance).toBe(0);
    expect(metrics.timeProgressPct).toBe(50);
  });

  it('at risks a project that is overspending against progress', () => {
    const project = makeProject({ id: 'over' });
    const metrics = metricsForProject(project, [], [makeTx('over', { amount: 900 })]);
    expect(metrics.expense).toBe(900);
    expect(metrics.spendVariance).toBe(400);
    expect(metrics.health.label).toBe('at_risk');
    expect(metrics.health.budgetScore).toBeLessThan(30);
  });

  it('marks completed and on-hold projects explicitly', () => {
    const completed = makeProject({ status: 'completed', progress: 100 });
    expect(
      metricsForProject(completed, [], []).health.label,
    ).toBe('completed');
    const onHold = makeProject({ status: 'on_hold', progress: 90 });
    expect(metricsForProject(onHold, [], []).health.label).toBe('at_risk');
    expect(metricsForProject(onHold, [], []).health.label).not.toBe('healthy');
  });

  it('forecasts completion from burn rate', () => {
    const project = makeProject({ id: 'forecast', progress: 20, budget: 1000 });
    const metrics = metricsForProject(project, [], [makeTx('forecast', { amount: 400 })]);
    expect(metrics.forecastAtCompletion).toBe(2000);
    expect(metrics.forecastVariance).toBe(1000);
    expect(metrics.tasks.total).toBe(0);
  });

  it('counts overdue tasks and completion', () => {
    const tasks = [
      makeTask('tasks', { status: 'done', completedAt: new Date().toISOString() }),
      makeTask('tasks', { dueDate: addDays(today, -2) }),
      makeTask('tasks', { dueDate: null }),
    ];
    const stats = taskStats(tasks);
    expect(stats.total).toBe(3);
    expect(stats.done).toBe(1);
    expect(stats.open).toBe(2);
    expect(stats.overdue).toBe(1);
    expect(stats.completionPct).toBeCloseTo(33.33, 1);
  });
});

describe('portfolio summary', () => {
  it('aggregates budgets, finance and delivery signals', () => {
    const a = makeProject({ id: 'a', budget: 1000, progress: 60 });
    const b = makeProject({ id: 'b', budget: 2000, progress: 40, status: 'planning' });
    const state = makeState(
      [a, b],
      [
        makeTask('a', { status: 'todo' }),
        makeTask('a', { status: 'done', completedAt: new Date().toISOString() }),
        makeTask('b', { status: 'todo', dueDate: addDays(today, -3) }),
      ],
      [
        makeTx('a', { amount: 200 }),
        makeTx('b', { amount: 300 }),
        makeTx(null, { amount: 150 }),
        makeTx('a', { type: 'income', amount: 500 }),
      ],
    );
    const summary = portfolioSummary(state);
    expect(summary.projectCount).toBe(2);
    expect(summary.activeCount).toBe(1);
    expect(summary.planningCount).toBe(1);
    expect(summary.totalBudget).toBe(3000);
    expect(summary.totalSpend).toBe(650);
    expect(summary.totalIncome).toBe(500);
    expect(summary.net).toBe(-150);
    expect(summary.overdueTasks).toBe(1);
    expect(summary.overallHealthScore).toBeGreaterThan(0);
    expect(summary.overallHealthScore).toBeLessThanOrEqual(100);
  });
});
