import { monthKeysBack, todayISO } from './date';
import {
  portfolioSummary,
  projectMetrics,
} from './analytics';
import { monthlyCashflow, summarizeTransactions } from './finance';
import { formatCurrency, formatPercent } from './format';
import type { AppState } from './types';

export type InsightSeverity = 'critical' | 'warning' | 'info' | 'positive';

export interface InsightAction {
  label: string;
  to: string;
}

export interface Insight {
  id: string;
  severity: InsightSeverity;
  title: string;
  detail: string;
  action: InsightAction | null;
}

const severityRank: Record<InsightSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
  positive: 3,
};

export function generateInsights(state: AppState): Insight[] {
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;
  const today = todayISO();
  const insights: Insight[] = [];
  const summary = portfolioSummary(state);

  for (const project of state.projects) {
    if (project.status === 'cancelled' || project.status === 'completed') continue;
    const metrics = projectMetrics(state, project.id);
    if (!metrics) continue;
    if (project.status === 'active' && project.endDate < today) {
      insights.push({
        id: `past-end-${project.id}`,
        severity: 'critical',
        title: `${project.name} is past its planned end date`,
        detail: `The project is ${project.progress}% complete with ${formatCurrency(
          metrics.budgetRemaining,
          currency,
          locale,
        )} of budget remaining. Re-baseline the schedule or close it out.`,
        action: { label: 'Open project', to: `/projects/${project.id}` },
      });
    }
    if (metrics.expense > project.budget) {
      insights.push({
        id: `over-budget-${project.id}`,
        severity: 'critical',
        title: `${project.name} has exceeded its budget`,
        detail: `Actual spend is ${formatCurrency(metrics.expense, currency, locale)} against a budget of ${formatCurrency(
          project.budget,
          currency,
          locale,
        )} — ${formatPercent(metrics.budgetUsedPct / 100)} consumed.`,
        action: { label: 'Review finance', to: '/finance' },
      });
    } else if (
      project.progress > 8 &&
      metrics.forecastVariance > project.budget * 0.08
    ) {
      insights.push({
        id: `forecast-${project.id}`,
        severity: 'warning',
        title: `${project.name} is trending above budget`,
        detail: `At the current burn rate the project lands near ${formatCurrency(
          metrics.forecastAtCompletion,
          currency,
          locale,
        )}, ${formatCurrency(metrics.forecastVariance, currency, locale)} over budget.`,
        action: { label: 'Open intelligence', to: `/intelligence?project=${project.id}` },
      });
    }
  }

  if (summary.overdueTasks > 0) {
    insights.push({
      id: 'overdue-tasks',
      severity: 'warning',
      title: `${summary.overdueTasks} task${summary.overdueTasks === 1 ? '' : 's'} past due`,
      detail: 'Overdue work is the earliest signal of delivery slippage. Reassign or re-date the open items.',
      action: { label: 'Open projects', to: '/projects' },
    });
  }

  const recentMonths = monthKeysBack(4);
  const cashflow = monthlyCashflow(state.transactions, recentMonths);
  const negativeMonths = cashflow.filter((month) => month.net < 0);
  if (negativeMonths.length >= 2) {
    insights.push({
      id: 'cashflow-dip',
      severity: 'warning',
      title: 'Cash flow has been negative in recent months',
      detail: `${negativeMonths.length} of the last ${recentMonths.length} months closed negative. Review billing milestones and upcoming commitments.`,
      action: { label: 'Open finance', to: '/finance' },
    });
  }

  const finance = summarizeTransactions(state.transactions);
  if (finance.pendingCount >= 5) {
    insights.push({
      id: 'pending-reconciliation',
      severity: 'info',
      title: `${finance.pendingCount} transactions are awaiting reconciliation`,
      detail: `${formatCurrency(finance.pending, currency, locale)} is still pending. Clearing the ledger keeps forecasts trustworthy.`,
      action: { label: 'Reconcile', to: '/finance' },
    });
  }

  if (summary.openDecisions > 0) {
    insights.push({
      id: 'open-decisions',
      severity: 'info',
      title: `${summary.openDecisions} decision${summary.openDecisions === 1 ? '' : 's'} still open`,
      detail: 'Weighted scoring is ready — record a choice to close the loop and keep the decision log current.',
      action: { label: 'Open Decision Lab', to: '/decisions' },
    });
  }

  if (state.datasets.length === 0) {
    insights.push({
      id: 'no-datasets',
      severity: 'info',
      title: 'No external data connected',
      detail: 'Import a CSV or Excel workbook to bring spend plans and ledgers into the intelligence layer.',
      action: { label: 'Import data', to: '/data' },
    });
  }

  const healthyProjects = summary.activeCount - summary.atRiskCount;
  if (summary.activeCount > 0 && healthyProjects > 0) {
    insights.push({
      id: 'healthy-projects',
      severity: 'positive',
      title: `${healthyProjects} active project${healthyProjects === 1 ? '' : 's'} tracking healthy`,
      detail: `Portfolio health is ${summary.overallHealthScore}/100. Protect the delivery cadence that is working.`,
      action: { label: 'View portfolio', to: '/reports' },
    });
  }

  return insights
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity])
    .slice(0, 6);
}
