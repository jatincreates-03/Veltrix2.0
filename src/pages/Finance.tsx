import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  categoriesOf,
  categoryTotals,
  filterTransactions,
  monthlyCashflow,
  sortTransactionsByDate,
  summarizeTransactions,
  type StatusFilter,
  type TypeFilter,
} from '../lib/finance';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format';
import {
  formatShortDate,
  monthKeysBack,
  monthLabel,
  todayISO,
  addDays,
} from '../lib/date';
import {
  TRANSACTION_STATUSES,
  transactionStatusLabel,
  transactionStatusTone,
} from '../lib/labels';
import { toCSV, downloadFile } from '../lib/utils';
import { toast } from '../lib/toast';
import type { Transaction } from '../lib/types';
import { useAppState, useStore } from '../store/AppStore';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
  SearchInput,
  Select,
  StatCard,
} from '../components/ui';
import { BarChart, Donut, HBarList, CHART_COLORS } from '../components/charts';
import { TransactionFormModal } from '../components/TransactionFormModal';
import { FinanceImportModal } from '../components/FinanceImportModal';

export default function Finance(): ReactNode {
  const state = useAppState();
  const store = useStore();
  const [params, setParams] = useSearchParams();
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;

  const projectFilter = params.get('project') ?? 'all';
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState('all');
  const [range, setRange] = useState<'all' | '90' | '30'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const filtered = useMemo(() => {
    const from =
      range === 'all' ? undefined : addDays(todayISO(), range === '90' ? -90 : -30);
    return sortTransactionsByDate(
      filterTransactions(state.transactions, {
        search,
        projectId: projectFilter,
        type,
        status,
        category,
        from,
      }),
      'desc',
    );
  }, [state.transactions, search, projectFilter, type, status, category, range]);

  const summary = useMemo(() => summarizeTransactions(filtered), [filtered]);
  const months = useMemo(() => monthKeysBack(12), []);
  const cashflow = useMemo(() => monthlyCashflow(filtered, months), [filtered, months]);
  const expenseCategories = useMemo(() => categoryTotals(filtered, 'expense').slice(0, 7), [filtered]);
  const incomeCategories = useMemo(() => categoryTotals(filtered, 'income'), [filtered]);
  const categoryOptions = useMemo(() => categoriesOf(state.transactions), [state.transactions]);

  const projectName = (projectId: string | null): string => {
    if (!projectId) return 'Unassigned';
    const project = state.projects.find((item) => item.id === projectId);
    return project ? `${project.code}` : 'Unassigned';
  };

  const exportCSV = () => {
    if (filtered.length === 0) {
      toast({ title: 'Nothing to export', description: 'Adjust the filters first.', tone: 'warning' });
      return;
    }
    const csv = toCSV(
      ['Date', 'Description', 'Type', 'Category', 'Project', 'Status', 'Reference', 'Amount'],
      filtered.map((transaction) => [
        transaction.date,
        transaction.description,
        transaction.type,
        transaction.category,
        projectName(transaction.projectId),
        transaction.status,
        transaction.reference,
        transaction.amount.toFixed(2),
      ]),
    );
    downloadFile(`veltrix-ledger-${todayISO()}.csv`, csv, 'text/csv;charset=utf-8');
    toast({ title: 'Ledger exported', description: `${filtered.length} rows written to CSV.`, tone: 'success' });
  };

  const exportXLSX = () => {
    if (filtered.length === 0) {
      toast({ title: 'Nothing to export', description: 'Adjust the filters first.', tone: 'warning' });
      return;
    }
    const rows = filtered.map((transaction) => ({
      Date: transaction.date,
      Description: transaction.description,
      Type: transaction.type,
      Category: transaction.category,
      Project: projectName(transaction.projectId),
      Status: transaction.status,
      Reference: transaction.reference,
      Amount: transaction.amount,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Ledger');
    const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([output], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `veltrix-ledger-${todayISO()}.xlsx`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Excel workbook exported', tone: 'success' });
  };

  const reconciliationBuckets = TRANSACTION_STATUSES.map((item) => ({
    status: item,
    count: filtered.filter((transaction) => transaction.status === item).length,
    amount: filtered
      .filter((transaction) => transaction.status === item)
      .reduce((total, transaction) => total + transaction.amount, 0),
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Finance intelligence"
        title="Finance"
        description="One ledger for project spend, revenue and overheads — reconciled, attributable and forecast-ready."
        actions={
          <>
            <Button variant="ghost" onClick={exportCSV}>
              <Download className="h-4 w-4" />
              CSV
            </Button>
            <Button variant="ghost" onClick={exportXLSX}>
              <Download className="h-4 w-4" />
              Excel
            </Button>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Import
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Record
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Income"
          value={formatCompactCurrency(summary.income, currency, locale)}
          icon={<ArrowDownRight className="h-4 w-4" />}
          note={`${filtered.filter((item) => item.type === 'income').length} entries`}
        />
        <StatCard
          label="Expenses"
          value={formatCompactCurrency(summary.expense, currency, locale)}
          icon={<ArrowUpRight className="h-4 w-4" />}
          note={`Avg ${formatCompactCurrency(summary.averageExpense, currency, locale)}`}
        />
        <StatCard
          label="Net"
          value={formatCompactCurrency(summary.net, currency, locale)}
          accent
          note={summary.net >= 0 ? 'Surplus' : 'Deficit'}
        />
        <StatCard
          label="Pending"
          value={formatCompactCurrency(summary.pending, currency, locale)}
          note={`${summary.pendingCount} to reconcile`}
        />
      </div>

      <div className="panel mt-4 p-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search description, category, reference…"
            className="xl:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={projectFilter}
              onChange={(event) => {
                const next = new URLSearchParams(params);
                if (event.target.value === 'all') next.delete('project');
                else next.set('project', event.target.value);
                setParams(next, { replace: true });
              }}
              className="w-auto"
              aria-label="Filter by project"
            >
              <option value="all">All projects</option>
              <option value="unlinked">Unassigned / overhead</option>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.code} · {project.name}
                </option>
              ))}
            </Select>
            <Select
              value={type}
              onChange={(event) => setType(event.target.value as TypeFilter)}
              className="w-auto"
              aria-label="Filter by type"
            >
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </Select>
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
              className="w-auto"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {TRANSACTION_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {transactionStatusLabel[item]}
                </option>
              ))}
            </Select>
            <Select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="w-auto"
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {categoryOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <Select
              value={range}
              onChange={(event) => setRange(event.target.value as 'all' | '90' | '30')}
              className="w-auto"
              aria-label="Filter by date range"
            >
              <option value="all">All time</option>
              <option value="90">Last 90 days</option>
              <option value="30">Last 30 days</option>
            </Select>
          </div>
          <span className="ml-auto text-[11px] text-mist-500">
            <span className="num font-semibold text-mist-200">{filtered.length}</span> entries
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Cash flow"
            description="Income against expense for the filtered ledger."
          />
          <div className="mt-4">
            <BarChart
              labels={cashflow.map((month) => month.label)}
              series={[
                { label: 'Income', values: cashflow.map((month) => month.income), color: '#4ae3a2' },
                { label: 'Expenses', values: cashflow.map((month) => month.expense), color: '#9d8fff' },
              ]}
              formatValue={(value) => formatCompactCurrency(value, currency, locale)}
              height={236}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Expense mix" description="Where the money is going." />
          <div className="mt-4 flex flex-col items-center gap-4">
            <Donut
              segments={expenseCategories.map((item, index) => ({
                label: item.category,
                value: item.amount,
                color: CHART_COLORS[index % CHART_COLORS.length],
              }))}
              centerValue={formatCompactCurrency(summary.expense, currency, locale)}
              centerLabel="Expense"
              size={158}
            />
            <div className="w-full space-y-1.5">
              {expenseCategories.slice(0, 5).map((item, index) => (
                <div key={item.category} className="flex items-center justify-between text-[11px]">
                  <span className="flex min-w-0 items-center gap-2 text-mist-300">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                    />
                    <span className="truncate">{item.category}</span>
                  </span>
                  <span className="num shrink-0 text-mist-400">
                    {formatPercent(item.share)}
                  </span>
                </div>
              ))}
              {expenseCategories.length === 0 ? (
                <p className="text-center text-[11px] text-mist-500">No expenses in this view.</p>
              ) : null}
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top expense categories" description="Ranked by recorded spend." />
          <div className="mt-4">
            {expenseCategories.length === 0 ? (
              <p className="py-6 text-center text-xs text-mist-500">No expense data.</p>
            ) : (
              <HBarList
                items={expenseCategories.map((item, index) => ({
                  label: item.category,
                  value: item.amount,
                  color: CHART_COLORS[index % CHART_COLORS.length],
                  detail: `${item.count}×`,
                }))}
                formatValue={(value) => formatCompactCurrency(value, currency, locale)}
              />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Reconciliation" description="Keep the ledger trustworthy." />
          <div className="mt-4 space-y-2.5">
            {reconciliationBuckets.map((bucket) => (
              <div
                key={bucket.status}
                className="flex items-center justify-between rounded-lg border border-line-soft bg-ink-900/50 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <Badge tone={transactionStatusTone[bucket.status]} dot>
                    {transactionStatusLabel[bucket.status]}
                  </Badge>
                  <span className="text-[11px] text-mist-500">{bucket.count} entries</span>
                </div>
                <span className="num text-xs font-medium text-mist-100">
                  {formatCompactCurrency(bucket.amount, currency, locale)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-line-soft pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-mist-500">
              Income categories
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {incomeCategories.length === 0 ? (
                <span className="text-[11px] text-mist-500">No income recorded in this view.</span>
              ) : (
                incomeCategories.map((item) => (
                  <Badge key={item.category} tone="mint">
                    {item.category} · {formatCompactCurrency(item.amount, currency, locale)}
                  </Badge>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-4" padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft p-4">
          <CardHeader
            title="Ledger"
            description="Newest entries first. Every entry is attributable and editable."
          />
          <Button size="sm" variant="secondary" onClick={() => setImportOpen(true)}>
            <Upload className="h-3.5 w-3.5" />
            Import file
          </Button>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" />}
            title="No transactions match"
            description="Record an entry, import a statement, or relax the filters."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Record transaction
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="border-b border-line-soft bg-ink-900/50 text-[10px] uppercase tracking-wider text-mist-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Description</th>
                  <th className="px-4 py-2.5 font-semibold">Project</th>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                  <th className="w-20 px-2 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((transaction) => (
                  <tr
                    key={transaction.id}
                    className="border-b border-line-soft text-mist-300 transition last:border-b-0 hover:bg-ink-850/60"
                  >
                    <td className="num whitespace-nowrap px-4 py-2.5">
                      {formatShortDate(transaction.date)}
                      <span className="ml-1 text-[9px] text-mist-600">
                        {transaction.date.slice(0, 4)}
                      </span>
                    </td>
                    <td className="max-w-[300px] px-4 py-2.5">
                      <p className="truncate text-mist-200">{transaction.description}</p>
                      <p className="text-[10px] text-mist-600">
                        {transaction.reference || 'No reference'}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">
                      {transaction.projectId ? (
                        <Link
                          to={`/projects/${transaction.projectId}`}
                          className="inline-flex items-center gap-1 text-[11px] text-volt-300 hover:text-volt-200"
                        >
                          {projectName(transaction.projectId)}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="text-[11px] text-mist-600">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">{transaction.category}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={transactionStatusTone[transaction.status]}>
                        {transactionStatusLabel[transaction.status]}
                      </Badge>
                    </td>
                    <td
                      className={`num whitespace-nowrap px-4 py-2.5 text-right font-medium ${
                        transaction.type === 'income' ? 'text-mint-300' : 'text-mist-100'
                      }`}
                    >
                      {transaction.type === 'income' ? '+' : '−'}
                      {formatCurrency(transaction.amount, currency, locale, 2)}
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <IconButton
                          label="Edit transaction"
                          onClick={() => {
                            setEditing(transaction);
                            setFormOpen(true);
                          }}
                          className="h-7 w-7"
                        >
                          <Pencil className="h-3 w-3" />
                        </IconButton>
                        <IconButton
                          label="Delete transaction"
                          onClick={() => setDeleteTarget(transaction)}
                          className="h-7 w-7 hover:text-coral-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <p className="mt-3 flex items-center gap-1.5 text-[10px] text-mist-600">
        <Receipt className="h-3 w-3" />
        Latest entry {filtered[0] ? monthLabel(filtered[0].date.slice(0, 7)) : '—'} · amounts stored
        as positive values with an explicit type.
      </p>

      <TransactionFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        transaction={editing}
        defaultProjectId={projectFilter !== 'all' && projectFilter !== 'unlinked' ? projectFilter : undefined}
      />
      <FinanceImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete transaction?"
        message={
          deleteTarget
            ? `"${deleteTarget.description}" will be removed from the ledger and from all analytics.`
            : ''
        }
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (deleteTarget) store.deleteTransaction(deleteTarget.id);
        }}
      />
    </div>
  );
}
