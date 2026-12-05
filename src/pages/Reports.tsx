import { useMemo, useState, type ReactNode } from 'react';
import { Download, FileJson, Printer } from 'lucide-react';
import {
  healthLabelText,
  healthLabelTone,
  metricsForProject,
  portfolioSummary,
} from '../lib/analytics';
import {
  categoryTotals,
  monthlyCashflow,
  summarizeTransactions,
} from '../lib/finance';
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
} from '../lib/format';
import {
  addDays,
  formatFullDate,
  monthKeysBack,
  toISODate,
  todayISO,
} from '../lib/date';
import { decisionStatusLabel } from '../lib/labels';
import { downloadFile, escapeCSV } from '../lib/utils';
import { useAppState } from '../store/AppStore';
import { toast } from '../lib/toast';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui';
import { BarChart, Gauge } from '../components/charts';

type Preset = 'qtd' | 'last_quarter' | 'ytd' | 'last12' | 'all' | 'custom';

const SECTIONS = [
  { key: 'portfolio', label: 'Portfolio summary' },
  { key: 'projects', label: 'Project status' },
  { key: 'finance', label: 'Finance & cash flow' },
  { key: 'categories', label: 'Category breakdown' },
  { key: 'decisions', label: 'Decision record' },
  { key: 'datasets', label: 'Data assets' },
] as const;

type SectionKey = (typeof SECTIONS)[number]['key'];

function quarterBounds(offset: number): { from: string; to: string; label: string } {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth() + offset * 3, 1);
  const start = new Date(base.getFullYear(), Math.floor(base.getMonth() / 3) * 3, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
  return {
    from: toISODate(start),
    to: toISODate(end),
    label: `Q${Math.floor(start.getMonth() / 3) + 1} ${start.getFullYear()}`,
  };
}

export default function Reports(): ReactNode {
  const state = useAppState();
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;
  const today = todayISO();

  const [title, setTitle] = useState('Quarterly portfolio review');
  const [preset, setPreset] = useState<Preset>('qtd');
  const [customFrom, setCustomFrom] = useState(addDays(today, -90));
  const [customTo, setCustomTo] = useState(today);
  const [scope, setScope] = useState('all');
  const [sections, setSections] = useState<Record<SectionKey, boolean>>({
    portfolio: true,
    projects: true,
    finance: true,
    categories: true,
    decisions: true,
    datasets: true,
  });

  const period = useMemo(() => {
    switch (preset) {
      case 'qtd': {
        const bounds = quarterBounds(0);
        return { from: bounds.from, to: today, label: `${bounds.label} to date` };
      }
      case 'last_quarter': {
        const bounds = quarterBounds(-1);
        return bounds;
      }
      case 'ytd':
        return {
          from: `${today.slice(0, 4)}-01-01`,
          to: today,
          label: `Year to date ${today.slice(0, 4)}`,
        };
      case 'last12':
        return {
          from: addDays(today, -365),
          to: today,
          label: 'Last 12 months',
        };
      case 'all':
        return {
          from: state.projects.reduce(
            (earliest, project) => (project.startDate < earliest ? project.startDate : earliest),
            today,
          ),
          to: today,
          label: 'All recorded history',
        };
      default:
        return {
          from: customFrom,
          to: customTo,
          label: `${formatFullDate(customFrom)} – ${formatFullDate(customTo)}`,
        };
    }
  }, [preset, today, customFrom, customTo, state.projects]);

  const report = useMemo(() => {
    const scopedProjects =
      scope === 'all'
        ? state.projects
        : state.projects.filter((project) => project.id === scope);
    const scopedProjectIds = new Set(scopedProjects.map((project) => project.id));
    const scopedTransactions = state.transactions.filter((transaction) => {
      if (transaction.date < period.from || transaction.date > period.to) return false;
      if (scope === 'all') return true;
      return transaction.projectId !== null && scopedProjectIds.has(transaction.projectId);
    });
    const finance = summarizeTransactions(scopedTransactions);
    const projects = scopedProjects.map((project) => ({
      project,
      metrics: metricsForProject(
        project,
        state.tasks.filter((task) => task.projectId === project.id),
        state.transactions.filter((transaction) => transaction.projectId === project.id),
      ),
    }));
    const totalBudget = scopedProjects.reduce((total, project) => total + project.budget, 0);
    const totalSpend = scopedProjects.reduce(
      (total, project) =>
        total +
        state.transactions
          .filter((transaction) => transaction.projectId === project.id && transaction.type === 'expense')
          .reduce((sum, transaction) => sum + transaction.amount, 0),
      0,
    );
    const decisions = state.decisions.filter(
      (decision) => decision.createdAt.slice(0, 10) >= period.from && decision.createdAt.slice(0, 10) <= period.to,
    );
    return {
      projects,
      finance,
      decisions,
      totalBudget,
      totalSpend,
      categories: categoryTotals(scopedTransactions, 'expense'),
      months: monthlyCashflow(scopedTransactions, monthKeysBack(12)),
      health: portfolioSummary({ ...state, projects: scopedProjects }),
    };
  }, [state, scope, period]);

  const buildCSVRows = (): Array<Array<string | number>> => {
    const rows: Array<Array<string | number>> = [
      ['VELTRIX REPORT'],
      [title],
      ['Period', period.label],
      ['Workspace', state.workspace.name],
      ['Generated', new Date().toISOString()],
      [],
    ];
    if (sections.portfolio) {
      rows.push(['PORTFOLIO SUMMARY']);
      rows.push(['Projects', report.projects.length]);
      rows.push(['Budget', report.totalBudget.toFixed(2)]);
      rows.push(['Spend', report.finance.expense.toFixed(2)]);
      rows.push(['Income', report.finance.income.toFixed(2)]);
      rows.push(['Net', report.finance.net.toFixed(2)]);
      rows.push(['Health score', report.health.overallHealthScore]);
      rows.push([]);
    }
    if (sections.projects) {
      rows.push(['PROJECT STATUS']);
      rows.push(['Code', 'Name', 'Status', 'Progress %', 'Budget', 'Spend', 'Health']);
      for (const { project, metrics } of report.projects) {
        rows.push([
          project.code,
          project.name,
          project.status,
          project.progress,
          project.budget.toFixed(2),
          metrics.expense.toFixed(2),
          metrics.health.label,
        ]);
      }
      rows.push([]);
    }
    if (sections.finance) {
      rows.push(['FINANCE']);
      rows.push(['Income', report.finance.income.toFixed(2)]);
      rows.push(['Expense', report.finance.expense.toFixed(2)]);
      rows.push(['Net', report.finance.net.toFixed(2)]);
      rows.push(['Pending', report.finance.pending.toFixed(2)]);
      rows.push([]);
      rows.push(['MONTH', 'INCOME', 'EXPENSE', 'NET']);
      for (const month of report.months) {
        rows.push([month.label, month.income.toFixed(2), month.expense.toFixed(2), month.net.toFixed(2)]);
      }
      rows.push([]);
    }
    if (sections.categories) {
      rows.push(['CATEGORY BREAKDOWN']);
      rows.push(['Category', 'Amount', 'Share']);
      for (const category of report.categories) {
        rows.push([category.category, category.amount.toFixed(2), `${Math.round(category.share * 100)}%`]);
      }
      rows.push([]);
    }
    if (sections.decisions) {
      rows.push(['DECISIONS']);
      rows.push(['Decision', 'Status', 'Chosen']);
      for (const decision of report.decisions) {
        const chosen = decision.options.find((option) => option.id === decision.chosenOptionId);
        rows.push([decision.title, decision.status, chosen?.label ?? 'Not recorded']);
      }
      rows.push([]);
    }
    if (sections.datasets) {
      rows.push(['DATASETS']);
      rows.push(['Dataset', 'Rows', 'Type', 'Linked project']);
      for (const dataset of state.datasets) {
        const linked = state.projects.find((project) => project.id === dataset.projectId);
        rows.push([dataset.name, dataset.rowCount, dataset.fileType, linked?.code ?? '—']);
      }
    }
    return rows;
  };

  const exportCSV = () => {
    const rows = buildCSVRows();
    const csv = rows
      .map((row) => row.map((cell) => escapeCSV(String(cell))).join(','))
      .join('\n');
    downloadFile(`veltrix-report-${today}.csv`, csv, 'text/csv;charset=utf-8');
    toast({ title: 'Report CSV exported', tone: 'success' });
  };

  const exportJSON = () => {
    const payload = {
      title,
      period,
      workspace: state.workspace,
      generatedAt: new Date().toISOString(),
      sections: {
        portfolio: sections.portfolio
          ? {
              projects: report.projects.length,
              budget: report.totalBudget,
              finance: report.finance,
              health: report.health,
            }
          : null,
        projects: sections.projects
          ? report.projects.map(({ project, metrics }) => ({
              code: project.code,
              name: project.name,
              status: project.status,
              progress: project.progress,
              budget: project.budget,
              spend: metrics.expense,
              health: metrics.health.label,
            }))
          : null,
        finance: sections.finance ? report.finance : null,
        months: sections.finance ? report.months : null,
        categories: sections.categories ? report.categories : null,
        decisions: sections.decisions ? report.decisions : null,
        datasets: sections.datasets ? state.datasets : null,
      },
    };
    downloadFile(`veltrix-report-${today}.json`, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    toast({ title: 'Report JSON exported', tone: 'success' });
  };

  return (
    <div>
      <PageHeader
        eyebrow="Reports & portfolio intelligence"
        title="Reports"
        description="Compose a board-ready report from live workspace data and export it without a backend."
        actions={
          <>
            <Button variant="ghost" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print / PDF
            </Button>
            <Button variant="secondary" onClick={exportJSON}>
              <FileJson className="h-4 w-4" />
              JSON
            </Button>
            <Button variant="primary" onClick={exportCSV}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[320px_1fr]">
        <div className="space-y-4 print:hidden">
          <Card>
            <CardHeader title="Report setup" />
            <div className="mt-4 space-y-3">
              <Field label="Report title">
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
              </Field>
              <Field label="Period">
                <Select value={preset} onChange={(event) => setPreset(event.target.value as Preset)}>
                  <option value="qtd">Current quarter</option>
                  <option value="last_quarter">Previous quarter</option>
                  <option value="ytd">Year to date</option>
                  <option value="last12">Last 12 months</option>
                  <option value="all">All recorded history</option>
                  <option value="custom">Custom range</option>
                </Select>
              </Field>
              {preset === 'custom' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="From">
                    <Input
                      type="date"
                      value={customFrom}
                      onChange={(event) => setCustomFrom(event.target.value)}
                    />
                  </Field>
                  <Field label="To">
                    <Input
                      type="date"
                      value={customTo}
                      onChange={(event) => setCustomTo(event.target.value)}
                    />
                  </Field>
                </div>
              ) : null}
              <Field label="Scope">
                <Select value={scope} onChange={(event) => setScope(event.target.value)}>
                  <option value="all">Entire portfolio</option>
                  {state.projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.code} · {project.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <div>
                <p className="label">Sections</p>
                <div className="space-y-1.5">
                  {SECTIONS.map((section) => (
                    <label
                      key={section.key}
                      className="flex cursor-pointer items-center justify-between rounded-lg border border-line-soft bg-ink-900/50 px-2.5 py-2 text-[11px] text-mist-300"
                    >
                      {section.label}
                      <input
                        type="checkbox"
                        checked={sections[section.key]}
                        onChange={(event) =>
                          setSections((current) => ({
                            ...current,
                            [section.key]: event.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-volt-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Card>
          <div className="rounded-xl border border-line-soft bg-ink-900/40 p-3 text-[10px] leading-relaxed text-mist-500">
            The report is generated live from the same ledger and project records every other module
            uses — there is no separate reporting database to drift.
          </div>
        </div>

        <div className="panel p-5 sm:p-7 print:border-0 print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-soft pb-5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-volt-300">
                VELTRIX · portfolio report
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-mist-50">
                {title || 'Untitled report'}
              </h1>
              <p className="mt-1 text-sm text-mist-400">{period.label}</p>
              <p className="mt-1 text-[11px] text-mist-500">
                Prepared for {state.workspace.name} · generated {formatFullDate(today)}
              </p>
            </div>
            <Badge tone="neutral">{scope === 'all' ? 'Entire portfolio' : 'Single project'}</Badge>
          </div>

          {sections.portfolio ? (
            <section className="border-b border-line-soft py-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Portfolio summary
              </h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard
                  label="Projects in scope"
                  value={report.projects.length}
                  note={`${report.health.activeCount} active`}
                />
                <StatCard
                  label="Budget"
                  value={formatCompactCurrency(report.totalBudget, currency, locale)}
                  note={`${formatCompactCurrency(report.totalSpend, currency, locale)} spent`}
                />
                <StatCard
                  label="Net position"
                  value={formatCompactCurrency(report.finance.net, currency, locale)}
                  note="Income less expenses in period"
                />
                <div className="panel flex items-center justify-center p-3">
                  <Gauge
                    score={report.health.overallHealthScore}
                    label={healthLabelText(report.health.overallHealthLabel)}
                    size={132}
                  />
                </div>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                    Cash flow by month
                  </p>
                  <BarChart
                    labels={report.months.map((month) => month.label)}
                    series={[
                      { label: 'Income', values: report.months.map((month) => month.income), color: '#4ae3a2' },
                      { label: 'Expense', values: report.months.map((month) => month.expense), color: '#9d8fff' },
                    ]}
                    height={190}
                    formatValue={(value) => formatCompactCurrency(value, currency, locale)}
                  />
                </div>
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                    Accounting
                  </p>
                  <div className="space-y-2 text-[11px]">
                    {[
                      ['Income', report.finance.income],
                      ['Expenses', report.finance.expense],
                      ['Net', report.finance.net],
                      ['Pending reconciliation', report.finance.pending],
                      ['Average expense', report.finance.averageExpense],
                    ].map(([label, value]) => (
                      <div key={label as string} className="flex items-center justify-between border-b border-line-soft pb-2">
                        <span className="text-mist-400">{label}</span>
                        <span className="num font-medium text-mist-100">
                          {formatCurrency(value as number, currency, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {sections.projects ? (
            <section className="border-b border-line-soft py-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Project status
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wider text-mist-500">
                    <tr>
                      <th className="pb-2 font-semibold">Project</th>
                      <th className="pb-2 font-semibold">Status</th>
                      <th className="pb-2 text-right font-semibold">Progress</th>
                      <th className="pb-2 text-right font-semibold">Budget</th>
                      <th className="pb-2 text-right font-semibold">Spend</th>
                      <th className="pb-2 text-right font-semibold">Health</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {report.projects.map(({ project, metrics }) => (
                      <tr key={project.id} className="text-mist-300">
                        <td className="max-w-[260px] truncate py-2">
                          <span className="text-mist-100">{project.name}</span>
                          <span className="ml-1.5 text-[9px] text-mist-600">{project.code}</span>
                        </td>
                        <td className="py-2 capitalize">{project.status.replace('_', ' ')}</td>
                        <td className="num py-2 text-right">{project.progress}%</td>
                        <td className="num py-2 text-right">
                          {formatCompactCurrency(project.budget, currency, locale)}
                        </td>
                        <td className="num py-2 text-right">
                          {formatCompactCurrency(metrics.expense, currency, locale)}
                        </td>
                        <td className="py-2 text-right">
                          <Badge tone={healthLabelTone(metrics.health.label)}>
                            {healthLabelText(metrics.health.label)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {sections.finance ? (
            <section className="border-b border-line-soft py-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Finance & cash flow
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wider text-mist-500">
                    <tr>
                      <th className="pb-2 font-semibold">Month</th>
                      <th className="pb-2 text-right font-semibold">Income</th>
                      <th className="pb-2 text-right font-semibold">Expense</th>
                      <th className="pb-2 text-right font-semibold">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {report.months.map((month) => (
                      <tr key={month.key} className="text-mist-300">
                        <td className="py-2">{month.label}</td>
                        <td className="num py-2 text-right text-mint-300">
                          {formatCompactCurrency(month.income, currency, locale)}
                        </td>
                        <td className="num py-2 text-right">
                          {formatCompactCurrency(month.expense, currency, locale)}
                        </td>
                        <td className={`num py-2 text-right ${month.net >= 0 ? 'text-mint-300' : 'text-coral-300'}`}>
                          {formatCompactCurrency(month.net, currency, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {sections.categories && report.categories.length > 0 ? (
            <section className="border-b border-line-soft py-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Category breakdown
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {report.categories.map((category) => (
                  <div key={category.category} className="flex items-center justify-between text-[11px]">
                    <span className="text-mist-300">{category.category}</span>
                    <span className="text-mist-500">
                      {formatCompactCurrency(category.amount, currency, locale)} ·{' '}
                      {formatPercent(category.share)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {sections.decisions ? (
            <section className="border-b border-line-soft py-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Decision record
              </h2>
              <div className="space-y-2">
                {report.decisions.length === 0 ? (
                  <p className="text-[11px] text-mist-500">No decisions created in this period.</p>
                ) : (
                  report.decisions.map((decision) => {
                    const chosen = decision.options.find(
                      (option) => option.id === decision.chosenOptionId,
                    );
                    return (
                      <div key={decision.id} className="flex items-center justify-between text-[11px]">
                        <span className="text-mist-300">{decision.title}</span>
                        <span className="text-mist-500">
                          {decisionStatusLabel[decision.status]} · {chosen?.label ?? 'No choice recorded'}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          ) : null}

          {sections.datasets ? (
            <section className="pt-6">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-mist-400">
                Data assets
              </h2>
              <div className="space-y-2">
                {state.datasets.length === 0 ? (
                  <p className="text-[11px] text-mist-500">No datasets imported.</p>
                ) : (
                  state.datasets.map((dataset) => (
                    <div key={dataset.id} className="flex items-center justify-between text-[11px]">
                      <span className="text-mist-300">{dataset.name}</span>
                      <span className="text-mist-500">
                        {formatNumber(dataset.rowCount)} rows · {dataset.fileType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          ) : null}

          <p className="mt-6 border-t border-line-soft pt-4 text-[10px] text-mist-600">
            Generated by VELTRIX from local workspace data · {state.workspace.name}
          </p>
        </div>
      </div>
    </div>
  );
}
