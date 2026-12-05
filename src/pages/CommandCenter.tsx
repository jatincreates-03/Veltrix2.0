import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CircleDollarSign,
  FolderKanban,
  Layers,
  Plus,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  attentionProjects,
  healthLabelText,
  healthLabelTone,
  metricsForProject,
  portfolioSummary,
  upcomingDeadlines,
} from '../lib/analytics';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format';
import { monthKeysBack, relativeTime } from '../lib/date';
import { monthlyCashflow } from '../lib/finance';
import { localAxiomProvider } from '../lib/axiom';
import { useAppState } from '../store/AppStore';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  LinkButton,
  PageHeader,
  ProgressBar,
  StatCard,
} from '../components/ui';
import { BarChart, Donut, HBarList } from '../components/charts';
import { ProjectFormModal } from '../components/ProjectFormModal';

const healthColors: Record<string, string> = {
  healthy: '#4ae3a2',
  at_risk: '#ffc857',
  critical: '#ff8a8a',
  planning: '#63c7ff',
  completed: '#7f8ca1',
};

const severityDot: Record<string, string> = {
  critical: 'bg-coral-400',
  warning: 'bg-amber-400',
  info: 'bg-sky-400',
  positive: 'bg-mint-400',
};

export default function CommandCenter(): ReactNode {
  const state = useAppState();
  const [createOpen, setCreateOpen] = useState(false);
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;

  const analytics = useMemo(() => {
    const summary = portfolioSummary(state);
    const months = monthKeysBack(12);
    const cashflow = monthlyCashflow(state.transactions, months);
    const insights = localAxiomProvider.getInsights(state);
    const projectMetrics = state.projects.map((project) => ({
      project,
      metrics: metricsForProject(
        project,
        state.tasks.filter((task) => task.projectId === project.id),
        state.transactions.filter((transaction) => transaction.projectId === project.id),
      ),
    }));
    const healthCounts = new Map<string, number>();
    for (const item of projectMetrics) {
      if (item.project.status === 'cancelled') continue;
      const label = item.metrics.health.label;
      healthCounts.set(label, (healthCounts.get(label) ?? 0) + 1);
    }
    const distribution = (
      ['healthy', 'at_risk', 'critical', 'planning', 'completed'] as const
    )
      .filter((label) => (healthCounts.get(label) ?? 0) > 0)
      .map((label) => ({
        label: healthLabelText(label),
        value: healthCounts.get(label) ?? 0,
        color: healthColors[label],
      }));
    const spendList = projectMetrics
      .filter((item) => item.project.status === 'active' || item.project.status === 'on_hold')
      .sort((a, b) => b.metrics.expense - a.metrics.expense)
      .slice(0, 6);
    return {
      summary,
      months,
      cashflow,
      insights,
      distribution,
      spendList,
      attention: attentionProjects(state),
      deadlines: upcomingDeadlines(state, 21),
    };
  }, [state]);

  const { summary, cashflow, insights, distribution, spendList, attention, deadlines } = analytics;
  const netPositive = summary.net >= 0;
  const maxBudget = Math.max(...spendList.map((item) => item.project.budget), 1);

  return (
    <div>
      <PageHeader
        eyebrow="Command center"
        title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${state.workspace.name.split(' ')[0]}`}
        description="One live view across projects, finance, decisions and data — every number is derived from your actual workspace."
        actions={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New project
            </Button>
            <LinkButton to="/finance" variant="primary">
              Record finance
              <ArrowUpRight className="h-4 w-4" />
            </LinkButton>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Portfolio budget"
          value={formatCompactCurrency(summary.totalBudget, currency, locale)}
          icon={<Layers className="h-4 w-4" />}
          note={`${summary.projectCount} projects`}
        />
        <StatCard
          label="Net position"
          value={formatCompactCurrency(summary.net, currency, locale)}
          icon={netPositive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
          delta={
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                netPositive ? 'text-mint-300' : 'text-coral-300'
              }`}
            >
              {netPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {formatCompactCurrency(summary.totalIncome, currency, locale)} income
            </span>
          }
        />
        <StatCard
          label="Portfolio health"
          value={`${summary.overallHealthScore}/100`}
          icon={<Activity className="h-4 w-4" />}
          delta={
            <Badge tone={healthLabelTone(summary.overallHealthLabel)} dot>
              {healthLabelText(summary.overallHealthLabel)}
            </Badge>
          }
          accent
        />
        <StatCard
          label="Active projects"
          value={summary.activeCount}
          icon={<FolderKanban className="h-4 w-4" />}
          note={`${summary.atRiskCount} at risk · ${summary.onHoldCount} on hold`}
        />
        <StatCard
          label="Recorded spend"
          value={formatCompactCurrency(summary.totalSpend, currency, locale)}
          icon={<CircleDollarSign className="h-4 w-4" />}
          note="All ledger entries"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Cash flow — last 12 months"
            description="Recorded income and expenses across every project and overhead."
            actions={
              <Link
                to="/finance"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
              >
                Open finance
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4">
            <BarChart
              labels={cashflow.map((month) => month.label)}
              series={[
                {
                  label: 'Income',
                  values: cashflow.map((month) => month.income),
                  color: '#4ae3a2',
                },
                {
                  label: 'Expenses',
                  values: cashflow.map((month) => month.expense),
                  color: '#9d8fff',
                },
              ]}
              height={252}
              formatValue={(value) => formatCompactCurrency(value, currency, locale)}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Portfolio health"
            description="Budget-weighted across active delivery."
          />
          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
            <Donut
              segments={distribution}
              centerValue={String(summary.overallHealthScore)}
              centerLabel="of 100"
              size={156}
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              {distribution.map((segment) => (
                <div key={segment.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 text-mist-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: segment.color }}
                    />
                    {segment.label}
                  </span>
                  <span className="num font-medium text-mist-100">{segment.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-line-soft bg-ink-900/60 px-3 py-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-mist-400">Overdue tasks</span>
              <span className="num font-medium text-mist-100">{summary.overdueTasks}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <span className="text-mist-400">Open decisions</span>
              <span className="num font-medium text-mist-100">{summary.openDecisions}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px]">
              <span className="text-mist-400">Linked datasets</span>
              <span className="num font-medium text-mist-100">{summary.datasetCount}</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Projects that need attention"
            description="Lowest health first, with live budget and delivery signals."
            actions={
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
              >
                Intelligence
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 space-y-2.5">
            {attention.length === 0 ? (
              <p className="py-6 text-center text-xs text-mist-400">
                No active projects yet. Create one to start tracking.
              </p>
            ) : (
              attention.map(({ project, metrics }) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="group block rounded-xl border border-line-soft bg-ink-900/40 p-3.5 transition hover:border-line-strong hover:bg-ink-850"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-mist-100 group-hover:text-white">
                        {project.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-mist-500">
                        {project.code} · {metrics.health.drivers[0]}
                      </p>
                    </div>
                    <Badge tone={healthLabelTone(metrics.health.label)} dot>
                      {healthLabelText(metrics.health.label)}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <ProgressBar
                      value={project.progress}
                      tone={metrics.health.label === 'critical' ? 'coral' : metrics.health.label === 'at_risk' ? 'amber' : 'mint'}
                      size="sm"
                    />
                    <span className="num w-9 shrink-0 text-right text-[10px] text-mist-400">
                      {project.progress}%
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-mist-500">
                    <span>
                      {formatCompactCurrency(metrics.expense, currency, locale)} of{' '}
                      {formatCompactCurrency(project.budget, currency, locale)} spent
                    </span>
                    <span>{formatPercent(metrics.budgetUsedPct / 100)}</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="AXIOM signals"
            description="Deterministic intelligence computed locally from your data."
            actions={
              <LinkButton to="/axiom" size="sm" variant="ghost">
                Ask AXIOM
                <ArrowRight className="h-3 w-3" />
              </LinkButton>
            }
          />
          <div className="mt-4 space-y-3">
            {insights.map((insight) => (
              <div
                key={insight.id}
                className="rounded-xl border border-line-soft bg-ink-900/40 p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${severityDot[insight.severity]}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-snug text-mist-100">
                      {insight.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-mist-400">
                      {insight.detail}
                    </p>
                    {insight.action ? (
                      <Link
                        to={insight.action.to}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
                      >
                        {insight.action.label}
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
            <p className="flex items-center gap-1.5 px-1 text-[10px] text-mist-500">
              <Sparkles className="h-3 w-3" />
              Runs entirely in this browser. Ask AXIOM for a guided briefing.
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Budget vs actual"
            description="Active and paused delivery, measured against committed budget."
          />
          <div className="mt-4">
            {spendList.length === 0 ? (
              <p className="py-8 text-center text-xs text-mist-400">
                No project spend recorded yet.
              </p>
            ) : (
              <HBarList
                items={spendList.map(({ project, metrics }) => ({
                  label: `${project.code} · ${project.name}`,
                  value: metrics.expense,
                  maxValue: maxBudget,
                  color: healthColors[metrics.health.label],
                  detail: `${Math.round(metrics.budgetUsedPct)}% of budget`,
                }))}
                formatValue={(value) => formatCompactCurrency(value, currency, locale)}
              />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Delivery radar"
            description="Upcoming task deadlines in the next three weeks."
            actions={<CalendarClock className="h-4 w-4 text-mist-500" />}
          />
          <div className="mt-4 space-y-2">
            {deadlines.length === 0 ? (
              <p className="py-6 text-center text-xs text-mist-400">
                Nothing due in the next 21 days.
              </p>
            ) : (
              deadlines.map(({ task, project, daysLeft }) => (
                <Link
                  key={task.id}
                  to={`/projects/${project.id}`}
                  className="flex items-center gap-3 rounded-lg border border-line-soft bg-ink-900/40 px-3 py-2.5 transition hover:border-line-strong"
                >
                  <span className="flex h-7 w-9 shrink-0 flex-col items-center justify-center rounded-md border border-line bg-ink-800 text-[9px] uppercase leading-none text-mist-400">
                    <span className="num text-[11px] font-semibold text-mist-100">
                      {daysLeft === 0 ? 'Today' : daysLeft}
                    </span>
                    {daysLeft === 0 ? null : <span>days</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-medium text-mist-200">
                      {task.title}
                    </span>
                    <span className="block truncate text-[10px] text-mist-500">
                      {project.code} · {task.assignee || 'Unassigned'}
                    </span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-mist-600" />
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Recent activity"
            description="Everything that changed in this workspace."
            actions={
              <Link
                to="/reports"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
              >
                Reports
                <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-line-soft">
            {state.activities.slice(0, 7).map((activity) => (
              <div key={activity.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-ink-800 text-mist-400">
                  <Activity className="h-3 w-3" />
                </span>
                <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-mist-300">
                  {activity.message}
                </p>
                <span className="shrink-0 text-[10px] text-mist-600">
                  {relativeTime(activity.at)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Signature focus" description="What the numbers are telling you." />
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-mist-500">Revenue coverage</p>
              <p className="num mt-1 text-lg font-semibold text-mist-50">
                {formatPercent(
                  summary.totalSpend > 0 ? summary.totalIncome / summary.totalSpend : 1,
                )}
              </p>
              <p className="mt-1 text-[10px] text-mist-500">
                recorded income against recorded spend
              </p>
            </div>
            <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-mist-500">Forecast at completion</p>
              <p className="num mt-1 text-lg font-semibold text-mist-50">
                {formatCompactCurrency(summary.forecastAtCompletion, currency, locale)}
              </p>
              <p className={`mt-1 text-[10px] ${summary.forecastVariance > 0 ? 'text-coral-300' : 'text-mint-300'}`}>
                {formatCurrency(summary.forecastVariance, currency, locale)} vs current budget curve
              </p>
            </div>
            {summary.atRiskCount > 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-3 text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {summary.atRiskCount} active project{summary.atRiskCount === 1 ? '' : 's'} need a
                  decision this week.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-mint-500/20 bg-mint-500/[0.06] p-3 text-[11px] text-mint-200">
                <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Portfolio is healthy. Protect the current delivery cadence.</span>
              </div>
            )}
          </div>
          <Link
            to="/decisions"
            className="mt-4 flex items-center justify-between rounded-lg border border-line bg-ink-900/60 px-3 py-2.5 text-[11px] font-medium text-mist-300 transition hover:border-line-strong hover:text-mist-100"
          >
            Open Decision Lab
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>

      <ProjectFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
