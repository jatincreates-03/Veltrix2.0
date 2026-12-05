import { portfolioSummary, projectMetrics } from './analytics';
import { chosenOption, decisionReadiness, decisionTieRisk, rankedOptions } from './decisions';
import { summarizeTransactions } from './finance';
import { formatCompactCurrency, formatCurrency } from './format';
import { generateInsights } from './intelligence';
import type { AppState } from './types';

export interface AxiomLink {
  label: string;
  to: string;
}

export interface AxiomAnswer {
  text: string;
  bullets: string[];
  links: AxiomLink[];
}

export const AXIOM_SUGGESTIONS = [
  'What needs my attention right now?',
  'Where are we over budget?',
  'Summarise cash flow',
  'Which decisions are still open?',
  'Which project is riskiest?',
];

const INTRO: AxiomAnswer = {
  text: 'I am AXIOM, a local assistant. I answer only from the projects, ledger, decisions and datasets stored in this browser — no server and no external AI model.',
  bullets: [
    'Ask for a portfolio briefing, cash position, budget risk, decisions or task deadlines.',
    'Name any project or code (for example PRJ-104) for a deep dive.',
    'Every answer links back to the screen where the record lives.',
  ],
  links: [
    { label: 'Portfolio report', to: '/reports' },
    { label: 'Finance ledger', to: '/finance' },
    { label: 'Decision Lab', to: '/decisions' },
  ],
};

export function answerAxiom(state: AppState, rawQuestion: string): AxiomAnswer {
  const question = rawQuestion.trim().toLowerCase();
  if (!question) return INTRO;

  const currency = state.workspace.currency;
  const locale = state.workspace.locale;
  const summary = portfolioSummary(state);
  const finance = summarizeTransactions(state.transactions);
  const money = (value: number) => formatCurrency(value, currency, locale);
  const compact = (value: number) => formatCompactCurrency(value, currency, locale);
  const has = (...words: string[]) => words.some((word) => question.includes(word));

  const project = state.projects.find(
    (item) =>
      question.includes(item.code.toLowerCase()) ||
      question.includes(item.name.toLowerCase()),
  );

  if (project) {
    const metrics = projectMetrics(state, project.id);
    if (!metrics) {
      return {
        text: `${project.name} exists, but there is no finance or delivery data attached yet.`,
        bullets: [],
        links: [{ label: `Open ${project.code}`, to: `/projects/${project.id}` }],
      };
    }
    return {
      text: `${project.name} (${project.code}) is ${project.status.replace('_', ' ')} at ${project.progress}% delivery, with a health score of ${metrics.health.score}/100 (${metrics.health.label.replace('_', ' ')}).`,
      bullets: [
        `Budget ${money(project.budget)} · spent ${money(metrics.expense)} · remaining ${money(metrics.budgetRemaining)}.`,
        `Forecast at completion ${metrics.forecastAtCompletion > 0 ? money(metrics.forecastAtCompletion) : 'not available'} with ${money(metrics.forecastVariance)} variance against budget.`,
        `${metrics.tasks.open} open tasks, ${metrics.tasks.overdue} overdue and ${Math.round(metrics.tasks.remainingHours)} estimated hours remaining.`,
      ],
      links: [
        { label: `Open ${project.code} workspace`, to: `/projects/${project.id}` },
        { label: 'Project intelligence', to: `/intelligence?project=${project.id}` },
      ],
    };
  }

  if (has('attention', 'risk', 'risky', 'critical', 'health', 'behind', 'late')) {
    const insights = generateInsights(state);
    const ranked = [...state.projects]
      .filter((item) => item.status !== 'cancelled' && item.status !== 'completed')
      .map((item) => ({ project: item, metrics: projectMetrics(state, item.id) }))
      .filter((row) => row.metrics !== null)
      .sort((a, b) => (a.metrics?.health.score ?? 100) - (b.metrics?.health.score ?? 100));
    const worst = ranked[0];
    return {
      text: `Portfolio health is ${summary.overallHealthScore}/100 (${summary.overallHealthLabel.replace('_', ' ')}). ${summary.atRiskCount} active projects are at risk and ${summary.overdueTasks} tasks are overdue.`,
      bullets: insights.slice(0, 4).map((insight) => insight.title),
      links: [
        ...(worst
          ? [{ label: `Review ${worst.project.code}`, to: `/projects/${worst.project.id}` }]
          : []),
        { label: 'Project intelligence', to: '/intelligence' },
        { label: 'Portfolio report', to: '/reports' },
      ],
    };
  }

  if (has('budget', 'spend', 'spent', 'cost', 'over budget', 'burn', 'forecast')) {
    const overBudget = state.projects
      .map((item) => ({ project: item, metrics: projectMetrics(state, item.id) }))
      .filter((row) => row.metrics && row.metrics.expense > row.project.budget)
      .sort((a, b) => (b.metrics?.expense ?? 0) - (a.metrics?.expense ?? 0));
    return {
      text: `Recorded spend is ${money(summary.totalSpend)} against a portfolio budget of ${money(summary.totalBudget)}, leaving ${money(summary.totalBudget - summary.totalSpend)} available.`,
      bullets: [
        ...overBudget.slice(0, 4).map(
          (row) =>
            `${row.project.name} is over budget: ${money(row.metrics?.expense ?? 0)} spent of ${money(row.project.budget)}.`,
        ),
        `Forecast at completion is ${money(summary.forecastAtCompletion)} with ${money(summary.forecastVariance)} variance.`,
      ],
      links: [
        { label: 'Open finance', to: '/finance' },
        { label: 'Budget intelligence', to: '/intelligence' },
      ],
    };
  }

  if (has('cash', 'finance', 'income', 'expense', 'net', 'reconcil', 'ledger', 'pending')) {
    return {
      text: `The ledger shows ${money(finance.income)} income and ${money(finance.expense)} expenses, for a net position of ${money(finance.net)}.`,
      bullets: [
        `${finance.pendingCount} transactions worth ${money(finance.pending)} are still pending reconciliation.`,
        `Average recorded expense is ${money(finance.averageExpense)}.`,
        `Recorded spend covers ${summary.totalBudget > 0 ? Math.round((summary.totalSpend / summary.totalBudget) * 100) : 0}% of the portfolio budget.`,
      ],
      links: [{ label: 'Open finance ledger', to: '/finance' }],
    };
  }

  if (has('decision', 'choose', 'recommend', 'score', 'option')) {
    const open = state.decisions.filter((decision) => decision.status !== 'decided');
    const lines = state.decisions.map((decision) => {
      const ranked = rankedOptions(decision);
      const top = ranked[0];
      const saved = chosenOption(decision);
      if (decision.status === 'decided') {
        return `${decision.title} is decided${saved ? ` in favour of ${saved.label}` : ''}.`;
      }
      const tie = decisionTieRisk(decision) ? ' The top two are within 2 points — gather more evidence.' : '';
      return `${decision.title}: ${top ? top.option.label : 'no options'} leads at ${top ? top.score : 0}/100 with ${Math.round(decisionReadiness(decision) * 100)}% scoring completeness.${tie}`;
    });
    return {
      text: `${state.decisions.length} decisions are recorded; ${open.length} are still open.`,
      bullets: lines.slice(0, 4),
      links: [{ label: 'Open Decision Lab', to: '/decisions' }],
    };
  }

  if (has('data', 'dataset', 'row', 'column', 'import', 'spreadsheet', 'excel', 'csv')) {
    return {
      text: `${state.datasets.length} datasets are stored locally with ${summary.datasetCount === 0 ? 'no' : state.datasets.reduce((total, dataset) => total + dataset.rowCount, 0)} imported rows.`,
      bullets: state.datasets
        .slice(0, 4)
        .map(
          (dataset) =>
            `${dataset.name}: ${dataset.rowCount} rows, ${dataset.columns.length} columns, ${dataset.fileType} source.`,
        ),
      links: [{ label: 'Open Data Intelligence', to: '/data' }],
    };
  }

  if (has('task', 'overdue', 'deadline', 'due', 'schedule')) {
    const overdue = state.tasks.filter(
      (task) =>
        task.status !== 'done' && task.dueDate !== null && task.dueDate < new Date().toISOString().slice(0, 10),
    );
    const upcoming = state.tasks
      .filter((task) => task.status !== 'done' && task.dueDate !== null && task.dueDate >= new Date().toISOString().slice(0, 10))
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      .slice(0, 4);
    return {
      text: `${summary.openTasks} tasks are open, ${overdue.length} of them overdue and ${summary.overdueTasks} past their planned date.`,
      bullets: [
        ...overdue.slice(0, 3).map((task) => `Overdue: ${task.title} (${task.dueDate}).`),
        ...upcoming.map((task) => `Due ${task.dueDate}: ${task.title}.`),
      ],
      links: [{ label: 'Open projects', to: '/projects' }],
    };
  }

  if (has('help', 'what can you', 'how do', 'capabilities')) return INTRO;

  return {
    text: `Across ${summary.projectCount} projects you hold ${compact(summary.totalBudget)} of budget, ${compact(summary.totalSpend)} recorded spend and a ${compact(summary.net)} net position. Portfolio health is ${summary.overallHealthScore}/100.`,
    bullets: [
      `${summary.activeCount} active projects · ${summary.atRiskCount} at risk · ${summary.onHoldCount} on hold.`,
      `${summary.overdueTasks} overdue tasks and ${summary.openDecisions} open decisions need a look.`,
      `${finance.pendingCount} ledger entries worth ${compact(finance.pending)} await reconciliation.`,
      'Ask about budget, cash flow, decisions, data, deadlines, or name a project.',
    ],
    links: [
      { label: 'Command Center', to: '/' },
      { label: 'Portfolio report', to: '/reports' },
    ],
  };
}
