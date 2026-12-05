import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  Radar as RadarIcon,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  healthLabelText,
  healthLabelTone,
  metricsForProject,
  type ProjectMetrics,
} from '../lib/analytics';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format';
import { formatShortDate, daysUntil, monthKeysBack, monthLabel, todayISO } from '../lib/date';
import { localAxiomProvider } from '../lib/axiom';
import { priorityLabel } from '../lib/labels';
import { useAppState } from '../store/AppStore';
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  ProgressBar,
  Select,
  StatCard,
} from '../components/ui';
import { Gauge, HBarList, LineChart } from '../components/charts';

export default function ProjectIntelligence(): ReactNode {
  const state = useAppState();
  const [params, setParams] = useSearchParams();
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;
  const candidateProjects = state.projects.filter(
    (project) => project.status === 'active' || project.status === 'on_hold',
  );
  const selectedId =
    params.get('project') && state.projects.some((project) => project.id === params.get('project'))
      ? (params.get('project') as string)
      : candidateProjects[0]?.id ?? state.projects[0]?.id ?? null;

  const selected = state.projects.find((project) => project.id === selectedId) ?? null;
  const [compareId, setCompareId] = useState<string>('');

  const metrics = useMemo(() => {
    const map = new Map<string, ProjectMetrics>();
    for (const project of state.projects) {
      map.set(
        project.id,
        metricsForProject(
          project,
          state.tasks.filter((task) => task.projectId === project.id),
          state.transactions.filter((transaction) => transaction.projectId === project.id),
        ),
      );
    }
    return map;
  }, [state]);

  const selectedMetrics = selected ? metrics.get(selected.id) ?? null : null;
  const compareProject = state.projects.find((project) => project.id === compareId) ?? null;
  const compareMetrics = compareProject ? metrics.get(compareProject.id) ?? null : null;
  const insights = localAxiomProvider.getInsights(state);

  const projectTasks = useMemo(
    () => (selected ? state.tasks.filter((task) => task.projectId === selected.id) : []),
    [selected, state.tasks],
  );
  const projectTransactions = useMemo(
    () =>
      selected
        ? state.transactions
            .filter((transaction) => transaction.projectId === selected.id)
            .sort((a, b) => a.date.localeCompare(b.date))
        : [],
    [selected, state.transactions],
  );

  const monthlySeries = useMemo(() => {
    const months = monthKeysBack(12);
    const actual = months.map((key) =>
      projectTransactions
        .filter((transaction) => transaction.type === 'expense' && transaction.date.startsWith(key))
        .reduce((total, transaction) => total + transaction.amount, 0),
    );
    const activeMonths = months.filter((key) =>
      projectTransactions.some((transaction) => transaction.date.startsWith(key)),
    ).length;
    const totalExpense = projectTransactions.reduce(
      (total, transaction) => total + (transaction.type === 'expense' ? transaction.amount : 0),
      0,
    );
    const monthlyPlan = activeMonths > 0 ? totalExpense / activeMonths : 0;
    return {
      labels: months.map((key) => monthLabel(key)),
      planned: months.map(() => monthlyPlan),
      actual,
    };
  }, [projectTransactions]);

  const openTasks = projectTasks.filter((task) => task.status !== 'done');
  const overdue = openTasks.filter((task) => task.dueDate && task.dueDate < todayISO());
  const dueSoon = openTasks
    .filter((task) => task.dueDate && task.dueDate >= todayISO() && daysUntil(task.dueDate) <= 14)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));

  const healthRows = [...state.projects]
    .map((project) => ({ project, metrics: metrics.get(project.id) as ProjectMetrics }))
    .filter((row) => row.project.status !== 'cancelled')
    .sort((a, b) => a.metrics.health.score - b.metrics.health.score);

  return (
    <div>
      <PageHeader
        eyebrow="Project intelligence hub"
        title="Project Intelligence"
        description="Diagnose delivery, model budget trajectory and compare projects on the same measures."
        actions={
          <Select
            value={selectedId ?? ''}
            onChange={(event) => {
              const next = new URLSearchParams(params);
              next.set('project', event.target.value);
              setParams(next, { replace: true });
            }}
            className="w-auto min-w-[250px]"
            aria-label="Select project"
          >
            {state.projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.code} · {project.name}
              </option>
            ))}
          </Select>
        }
      />

      {!selected || !selectedMetrics ? (
        <div className="panel">
          <EmptyState
            icon={<RadarIcon className="h-5 w-5" />}
            title="No projects to analyse"
            description="Create a project to unlock delivery, budget and forecast intelligence."
            action={
              <Link to="/projects" className="text-xs font-medium text-volt-300">
                Go to projects
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Health score"
              value={`${selectedMetrics.health.score}/100`}
              accent
              note={healthLabelText(selectedMetrics.health.label)}
            />
            <StatCard
              label="Schedule variance"
              value={`${selectedMetrics.scheduleDelta >= 0 ? '+' : ''}${Math.round(selectedMetrics.scheduleDelta)} pts`}
              note={`${selected.progress}% done vs ${Math.round(selectedMetrics.timeProgressPct)}% elapsed`}
            />
            <StatCard
              label="Budget variance"
              value={formatCompactCurrency(selectedMetrics.spendVariance, currency, locale)}
              note={`Actual ${formatCompactCurrency(selectedMetrics.expense, currency, locale)}`}
            />
            <StatCard
              label="Open tasks"
              value={selectedMetrics.tasks.open}
              note={`${selectedMetrics.tasks.overdue} overdue · ${selectedMetrics.tasks.remainingHours}h left`}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader
                title="Health breakdown"
                description="Each factor is normalized to 100."
              />
              <div className="mt-4 flex flex-col items-center">
                <Gauge score={selectedMetrics.health.score} size={168} />
              </div>
              <div className="mt-5 space-y-3">
                {[
                  ['Schedule', selectedMetrics.health.scheduleScore],
                  ['Budget', selectedMetrics.health.budgetScore],
                  ['Tasks', selectedMetrics.health.taskScore],
                ].map(([label, score]) => (
                  <div key={label as string}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-mist-400">{label}</span>
                      <span className="num font-medium text-mist-100">{Math.round(score as number)}</span>
                    </div>
                    <ProgressBar
                      value={score as number}
                      size="sm"
                      tone={
                        (score as number) >= 78 ? 'mint' : (score as number) >= 52 ? 'amber' : 'coral'
                      }
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-1.5 border-t border-line-soft pt-3">
                {selectedMetrics.health.drivers.map((driver) => (
                  <p key={driver} className="flex items-start gap-2 text-[11px] text-mist-400">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-volt-400" />
                    {driver}
                  </p>
                ))}
              </div>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Monthly spend — plan vs actual"
                description="Planned is the average monthly rate implied by current spend."
              />
              <div className="mt-4">
                <LineChart
                  labels={monthlySeries.labels}
                  series={[
                    {
                      label: 'Plan',
                      values: monthlySeries.planned,
                      color: '#63c7ff',
                      dashed: true,
                    },
                    { label: 'Actual', values: monthlySeries.actual, color: '#9d8fff' },
                  ]}
                  formatValue={(value) => formatCompactCurrency(value, currency, locale)}
                  height={244}
                />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg border border-line-soft bg-ink-900/50 px-2.5 py-2">
                  <p className="text-[9px] uppercase tracking-wider text-mist-600">Budget</p>
                  <p className="num mt-0.5 text-xs text-mist-100">
                    {formatCompactCurrency(selected.budget, currency, locale)}
                  </p>
                </div>
                <div className="rounded-lg border border-line-soft bg-ink-900/50 px-2.5 py-2">
                  <p className="text-[9px] uppercase tracking-wider text-mist-600">Spent</p>
                  <p className="num mt-0.5 text-xs text-mist-100">
                    {formatCompactCurrency(selectedMetrics.expense, currency, locale)}
                  </p>
                </div>
                <div className="rounded-lg border border-line-soft bg-ink-900/50 px-2.5 py-2">
                  <p className="text-[9px] uppercase tracking-wider text-mist-600">Forecast</p>
                  <p className="num mt-0.5 text-xs text-mist-100">
                    {selectedMetrics.forecastAtCompletion > 0
                      ? formatCompactCurrency(selectedMetrics.forecastAtCompletion, currency, locale)
                      : '—'}
                  </p>
                </div>
                <div className="rounded-lg border border-line-soft bg-ink-900/50 px-2.5 py-2">
                  <p className="text-[9px] uppercase tracking-wider text-mist-600">Remaining</p>
                  <p className="num mt-0.5 text-xs text-mist-100">
                    {formatCompactCurrency(selectedMetrics.budgetRemaining, currency, locale)}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader
                title="Delivery risk"
                description="What could derail the next milestone."
              />
              <div className="mt-4 space-y-2.5">
                <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-mist-400">Overdue tasks</span>
                    <span className={`num font-medium ${overdue.length > 0 ? 'text-coral-300' : 'text-mint-300'}`}>
                      {overdue.length}
                    </span>
                  </div>
                  {overdue.slice(0, 3).map((task) => (
                    <p key={task.id} className="mt-1 truncate text-[10px] text-mist-500">
                      {task.title} · due {formatShortDate(task.dueDate)}
                    </p>
                  ))}
                </div>
                <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-mist-400">Due within 14 days</span>
                    <span className="num font-medium text-amber-300">{dueSoon.length}</span>
                  </div>
                  {dueSoon.slice(0, 3).map((task) => (
                    <p key={task.id} className="mt-1 truncate text-[10px] text-mist-500">
                      {task.title} · {formatShortDate(task.dueDate)}
                    </p>
                  ))}
                </div>
                <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-mist-400">Planned end</span>
                    <span className="num font-medium text-mist-100">
                      {formatShortDate(selected.endDate)}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-mist-500">
                    {daysUntil(selected.endDate) >= 0
                      ? `${daysUntil(selected.endDate)} days remaining in the baseline`
                      : `${Math.abs(daysUntil(selected.endDate))} days past the baseline`}
                  </p>
                </div>
              </div>
              <Link
                to={`/projects/${selected.id}?tab=tasks`}
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
              >
                Manage tasks
                <ArrowRight className="h-3 w-3" />
              </Link>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Compare projects"
                description="Benchmark this project against another on identical measures."
                actions={
                  <Select
                    value={compareId}
                    onChange={(event) => setCompareId(event.target.value)}
                    className="w-auto"
                    aria-label="Compare with project"
                  >
                    <option value="">Choose project…</option>
                    {state.projects
                      .filter((project) => project.id !== selected.id)
                      .map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.code} · {project.name}
                        </option>
                      ))}
                  </Select>
                }
              />
              {!compareProject || !compareMetrics ? (
                <p className="py-10 text-center text-xs text-mist-500">
                  Select a second project to see a side-by-side comparison.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="text-[10px] uppercase tracking-wider text-mist-500">
                      <tr>
                        <th className="pb-2 font-semibold">Measure</th>
                        <th className="pb-2 text-right font-semibold">{selected.code}</th>
                        <th className="pb-2 text-right font-semibold">{compareProject.code}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft">
                      {[
                        {
                          label: 'Health score',
                          a: String(selectedMetrics.health.score),
                          b: String(compareMetrics.health.score),
                        },
                        {
                          label: 'Progress',
                          a: formatPercent(selected.progress / 100),
                          b: formatPercent(compareProject.progress / 100),
                        },
                        {
                          label: 'Time elapsed',
                          a: formatPercent(selectedMetrics.timeProgressPct / 100),
                          b: formatPercent(compareMetrics.timeProgressPct / 100),
                        },
                        {
                          label: 'Budget used',
                          a: formatPercent(selectedMetrics.budgetUsedPct / 100),
                          b: formatPercent(compareMetrics.budgetUsedPct / 100),
                        },
                        {
                          label: 'Spend',
                          a: formatCurrency(selectedMetrics.expense, currency, locale),
                          b: formatCurrency(compareMetrics.expense, currency, locale),
                        },
                        {
                          label: 'Forecast',
                          a:
                            selectedMetrics.forecastAtCompletion > 0
                              ? formatCurrency(selectedMetrics.forecastAtCompletion, currency, locale)
                              : '—',
                          b:
                            compareMetrics.forecastAtCompletion > 0
                              ? formatCurrency(compareMetrics.forecastAtCompletion, currency, locale)
                              : '—',
                        },
                        {
                          label: 'Overdue tasks',
                          a: String(selectedMetrics.tasks.overdue),
                          b: String(compareMetrics.tasks.overdue),
                        },
                      ].map((row) => (
                        <tr key={row.label} className="text-mist-300">
                          <td className="py-2">{row.label}</td>
                          <td className="num py-2 text-right font-medium text-mist-100">{row.a}</td>
                          <td className="num py-2 text-right text-mist-200">{row.b}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Portfolio risk ladder"
                description="Lowest health first across every project."
              />
              <div className="mt-4 space-y-2">
                {healthRows.map(({ project, metrics: rowMetrics }) => (
                  <Link
                    key={project.id}
                    to={`/intelligence?project=${project.id}`}
                    className="flex items-center gap-3 rounded-lg border border-line-soft bg-ink-900/40 px-3 py-2.5 transition hover:border-line-strong"
                  >
                    <span className="num w-8 shrink-0 text-right text-[11px] font-semibold text-mist-200">
                      {rowMetrics.health.score}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-medium text-mist-200">{project.name}</p>
                      <p className="text-[10px] text-mist-500">
                        {priorityLabel[project.priority]} priority · {formatPercent(project.progress / 100)} done
                      </p>
                    </div>
                    <Badge tone={healthLabelTone(rowMetrics.health.label)} dot>
                      {healthLabelText(rowMetrics.health.label)}
                    </Badge>
                  </Link>
                ))}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Workspace intelligence"
                description="Cross-portfolio signals from the local engine."
                actions={<Sparkles className="h-4 w-4 text-volt-300" />}
              />
              <div className="mt-4 space-y-2.5">
                {insights.slice(0, 4).map((insight) => (
                  <div
                    key={insight.id}
                    className="rounded-xl border border-line-soft bg-ink-900/40 p-3"
                  >
                    <div className="flex items-start gap-2">
                      {insight.severity === 'critical' ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral-300" />
                      ) : insight.severity === 'positive' ? (
                        <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mint-300" />
                      ) : insight.severity === 'warning' ? (
                        <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                      ) : (
                        <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-mist-100">{insight.title}</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-mist-400">
                          {insight.detail}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHeader
              title="Cost drivers"
              description="Largest project cost categories."
            />
            <div className="mt-4">
              {projectTransactions.filter((transaction) => transaction.type === 'expense').length === 0 ? (
                <p className="py-6 text-center text-xs text-mist-500">
                  No project expenses recorded yet.{' '}
                  <Link to={`/finance?project=${selected.id}`} className="text-volt-300">
                    Add spend
                  </Link>
                </p>
              ) : (
                <HBarList
                  items={Array.from(
                    projectTransactions
                      .filter((transaction) => transaction.type === 'expense')
                      .reduce((map, transaction) => {
                        map.set(transaction.category, (map.get(transaction.category) ?? 0) + transaction.amount);
                        return map;
                      }, new Map<string, number>())
                      .entries(),
                  )
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 6)
                    .map(([category, amount]) => ({ label: category, value: amount }))}
                  formatValue={(value) => formatCompactCurrency(value, currency, locale)}
                />
              )}
            </div>
            <Link
              to={`/projects/${selected.id}`}
              className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
            >
              Open project workspace
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </Card>
        </>
      )}
    </div>
  );
}
