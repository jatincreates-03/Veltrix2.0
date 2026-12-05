import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FolderKanban,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  healthLabelText,
  healthLabelTone,
  metricsForProject,
  projectBudgetBurn,
  taskVelocity,
} from '../lib/analytics';
import { formatCompactCurrency, formatCurrency } from '../lib/format';
import {
  formatDateRange,
  formatFullDate,
  formatShortDate,
  relativeTime,
  todayISO,
} from '../lib/date';
import { summarizeTransactions } from '../lib/finance';
import {
  TASK_STATUSES,
  priorityLabel,
  priorityTone,
  projectStatusLabel,
  projectStatusTone,
  taskStatusLabel,
  taskStatusTone,
  transactionStatusLabel,
  transactionStatusTone,
} from '../lib/labels';
import type { Project, Task, Transaction } from '../lib/types';
import { useAppState, useStore } from '../store/AppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  IconButton,
  LinkButton,
  PageHeader,
  ProgressBar,
  Tabs,
} from '../components/ui';
import { Gauge, LineChart } from '../components/charts';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { TaskFormModal } from '../components/TaskFormModal';
import { TransactionFormModal } from '../components/TransactionFormModal';

function Tile({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: string;
}): ReactNode {
  return (
    <div className="rounded-xl border border-line-soft bg-ink-900/50 p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-mist-500">{label}</p>
      <p className={`num mt-1.5 text-lg font-semibold ${tone ?? 'text-mist-50'}`}>{value}</p>
      {note ? <p className="mt-1 text-[10px] text-mist-500">{note}</p> : null}
    </div>
  );
}

function ScoreRow({ label, score }: { label: string; score: number }): ReactNode {
  const tone = score >= 78 ? 'mint' : score >= 52 ? 'amber' : 'coral';
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="text-mist-400">{label}</span>
        <span className="num font-medium text-mist-100">{Math.round(score)}</span>
      </div>
      <ProgressBar value={score} tone={tone} size="sm" />
    </div>
  );
}

function TaskCard({
  task,
  today,
  onEdit,
  onDelete,
}: {
  task: Task;
  today: string;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}): ReactNode {
  const store = useStore();
  const overdue = task.status !== 'done' && task.dueDate !== null && task.dueDate < today;
  return (
    <div className="rounded-lg border border-line bg-ink-850/80 p-2.5 transition hover:border-line-strong">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium leading-snug text-mist-200">{task.title}</p>
        <Badge tone={priorityTone[task.priority]}>{priorityLabel[task.priority]}</Badge>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9.5px] text-mist-500">
        <span
          className={`rounded border px-1.5 py-0.5 ${
            overdue ? 'border-coral-500/30 bg-coral-500/10 text-coral-300' : 'border-line'
          }`}
        >
          {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
        </span>
        <span>{task.estimateHours}h</span>
        {task.assignee ? (
          <span className="ml-auto">
            <Avatar name={task.assignee} size="sm" />
          </span>
        ) : null}
      </div>
      <div className="mt-2 flex items-center gap-1">
        <select
          aria-label={`Status for ${task.title}`}
          value={task.status}
          onChange={(event) => store.setTaskStatus(task.id, event.target.value as Task['status'])}
          className="min-w-0 flex-1 rounded-md border border-line bg-ink-900 px-1.5 py-1 text-[10px] text-mist-300 outline-none focus:border-volt-500/60"
        >
          {TASK_STATUSES.map((status) => (
            <option key={status} value={status}>
              {taskStatusLabel[status]}
            </option>
          ))}
        </select>
        <IconButton label="Edit task" onClick={() => onEdit(task)} className="h-7 w-7">
          <Pencil className="h-3 w-3" />
        </IconButton>
        <IconButton label="Delete task" onClick={() => onDelete(task)} className="h-7 w-7">
          <Trash2 className="h-3 w-3" />
        </IconButton>
      </div>
    </div>
  );
}

function ProjectMissing(): ReactNode {
  return (
    <div className="panel">
      <EmptyState
        icon={<FolderKanban className="h-5 w-5" />}
        title="Project not found"
        description="It may have been deleted, or the link is out of date."
        action={
          <LinkButton to="/projects" variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            Back to projects
          </LinkButton>
        }
      />
    </div>
  );
}

function ProjectWorkspace({ project }: { project: Project }): ReactNode {
  const state = useAppState();
  const store = useStore();
  const navigate = useNavigate();
  const currency = state.workspace.currency;
  const locale = state.workspace.locale;
  const today = todayISO();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab');
  const tab =
    requestedTab && ['overview', 'tasks', 'finance', 'intelligence'].includes(requestedTab)
      ? requestedTab
      : 'overview';
  const setTab = (nextTab: string) => {
    const next = new URLSearchParams(params);
    next.set('tab', nextTab);
    setParams(next, { replace: true });
  };
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [txOpen, setTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const projectTasks = useMemo(
    () => state.tasks.filter((task) => task.projectId === project.id),
    [state.tasks, project.id],
  );
  const projectTransactions = useMemo(
    () =>
      state.transactions
        .filter((transaction) => transaction.projectId === project.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.transactions, project.id],
  );
  const metrics = useMemo(
    () => metricsForProject(project, projectTasks, projectTransactions),
    [project, projectTasks, projectTransactions],
  );
  const finance = useMemo(
    () => summarizeTransactions(projectTransactions),
    [projectTransactions],
  );
  const burn = useMemo(
    () => projectBudgetBurn(project, projectTransactions),
    [project, projectTransactions],
  );
  const velocity = useMemo(() => taskVelocity(projectTasks, 6), [projectTasks]);
  const activities = state.activities.filter((activity) => activity.entityId === project.id);
  const deadlines = projectTasks
    .filter(
      (task) =>
        task.status !== 'done' &&
        task.dueDate !== null &&
        task.dueDate >= today,
    )
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
    .slice(0, 5);

  const recommendations = useMemo(() => {
    const items: Array<{ title: string; detail: string; tone: 'coral' | 'amber' | 'mint' }> = [];
    if (project.status === 'active' && project.endDate < today) {
      items.push({
        tone: 'coral',
        title: 'Re-baseline the delivery date',
        detail: `The planned end date passed on ${formatShortDate(project.endDate)}. Approve a new baseline with the client before the next status cycle.`,
      });
    }
    if (metrics.spendVariance > 0) {
      items.push({
        tone: 'amber',
        title: 'Reconcile committed cost',
        detail: `${formatCurrency(metrics.spendVariance, currency, locale)} is running ahead of the planned curve. Validate accruals and open commitments in Finance.`,
      });
    }
    if (metrics.tasks.overdue > 0) {
      items.push({
        tone: 'amber',
        title: `Clear ${metrics.tasks.overdue} overdue task${metrics.tasks.overdue === 1 ? '' : 's'}`,
        detail: 'Reassign or re-date the open items so the delivery signal is honest again.',
      });
    }
    if (metrics.scheduleDelta < -6 && project.status === 'active') {
      items.push({
        tone: 'amber',
        title: 'Recover the critical path',
        detail: `Progress is ${Math.abs(Math.round(metrics.scheduleDelta))} points behind elapsed time. Sequence the next two milestones and protect the critical path.`,
      });
    }
    if (metrics.forecastVariance > project.budget * 0.08) {
      items.push({
        tone: 'amber',
        title: 'Reforecast before the next review',
        detail: `The current burn implies a completion cost near ${formatCompactCurrency(metrics.forecastAtCompletion, currency, locale)}.`,
      });
    }
    if (items.length === 0) {
      items.push({
        tone: 'mint',
        title: 'Protect the current cadence',
        detail: 'Schedule, budget and task signals are aligned. Keep the weekly review rhythm and watch the next milestone.',
      });
    }
    return items.slice(0, 4);
  }, [project, metrics, today, currency, locale]);

  const statusCounts = TASK_STATUSES.map((status) => ({
    status,
    tasks: projectTasks.filter((task) => task.status === status),
  }));

  return (
    <div>
      <Link
        to="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-mist-400 transition hover:text-mist-100"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All projects
      </Link>

      <PageHeader
        eyebrow={`${project.client || 'Internal'} · ${project.code}`}
        title={project.name}
        description={project.description || 'No project description yet.'}
        actions={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone={projectStatusTone[project.status]} dot>
          {projectStatusLabel[project.status]}
        </Badge>
        <Badge tone={priorityTone[project.priority]}>
          {priorityLabel[project.priority]} priority
        </Badge>
        <Badge tone={healthLabelTone(metrics.health.label)} dot>
          {healthLabelText(metrics.health.label)} · {metrics.health.score}/100
        </Badge>
        <span className="text-[11px] text-mist-500">
          <CalendarDays className="mr-1 inline h-3 w-3" />
          {formatDateRange(project.startDate, project.endDate)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-mist-500">
          <Avatar name={project.owner || 'Unassigned'} size="sm" />
          {project.owner || 'Unassigned'}
        </span>
        {project.tags.map((tag) => (
          <Badge key={tag} tone="neutral">
            {tag}
          </Badge>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile
          label="Budget"
          value={formatCurrency(project.budget, currency, locale)}
          note={`${Math.round(metrics.budgetUsedPct)}% committed`}
        />
        <Tile
          label="Actual spend"
          value={formatCurrency(metrics.expense, currency, locale)}
          note={`${formatCompactCurrency(metrics.budgetRemaining, currency, locale)} remaining`}
          tone={metrics.expense > project.budget ? 'text-coral-300' : 'text-mist-50'}
        />
        <Tile
          label="Income recorded"
          value={formatCurrency(metrics.income, currency, locale)}
          note={`Net ${formatCompactCurrency(metrics.net, currency, locale)}`}
          tone={metrics.net >= 0 ? 'text-mint-300' : 'text-coral-300'}
        />
        <Tile
          label="Forecast at completion"
          value={
            metrics.forecastAtCompletion > 0
              ? formatCompactCurrency(metrics.forecastAtCompletion, currency, locale)
              : '—'
          }
          note={
            metrics.forecastAtCompletion > 0
              ? `${metrics.forecastVariance >= 0 ? '+' : ''}${formatCompactCurrency(metrics.forecastVariance, currency, locale)} vs budget`
              : 'Add spend to enable forecast'
          }
          tone={metrics.forecastVariance > 0 ? 'text-amber-300' : 'text-mist-50'}
        />
      </div>

      <Tabs
        className="mt-5"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'tasks', label: 'Tasks', count: projectTasks.filter((task) => task.status !== 'done').length },
          { id: 'finance', label: 'Finance', count: projectTransactions.length },
          { id: 'intelligence', label: 'Intelligence' },
        ]}
      />

      <div className="mt-4">
        {tab === 'overview' ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Delivery position"
                description="Progress is self-reported; elapsed time and spend are computed."
              />
              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-mist-300">Delivery progress</span>
                    <span className="num font-medium text-mist-50">{project.progress}%</span>
                  </div>
                  <ProgressBar value={project.progress} tone="volt" />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-mist-300">Time elapsed</span>
                    <span className="num font-medium text-mist-50">
                      {Math.round(metrics.timeProgressPct)}%
                    </span>
                  </div>
                  <ProgressBar value={metrics.timeProgressPct} tone="neutral" />
                </div>
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[11px] ${
                    metrics.scheduleDelta >= 0
                      ? 'border-mint-500/20 bg-mint-500/[0.06] text-mint-200'
                      : metrics.scheduleDelta > -8
                        ? 'border-amber-500/20 bg-amber-500/[0.06] text-amber-200'
                        : 'border-coral-500/20 bg-coral-500/[0.06] text-coral-200'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {metrics.scheduleDelta >= 0
                      ? `${Math.round(metrics.scheduleDelta)} points ahead of planned pace.`
                      : `${Math.abs(Math.round(metrics.scheduleDelta))} points behind planned pace — the schedule is the primary risk.`}
                  </span>
                </div>
              </div>
              <div className="mt-5 border-t border-line-soft pt-4">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-mist-500">
                  Health drivers
                </p>
                <ul className="space-y-1.5">
                  {metrics.health.drivers.map((driver) => (
                    <li key={driver} className="flex items-center gap-2 text-[11px] text-mist-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-volt-400" />
                      {driver}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader title="Budget health" />
                <div className="mt-4 space-y-2.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-mist-400">Planned spend curve</span>
                    <span className="num text-mist-100">
                      {formatCompactCurrency(metrics.expectedSpend, currency, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-mist-400">Actual spend</span>
                    <span className="num text-mist-100">
                      {formatCompactCurrency(metrics.expense, currency, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-line-soft pt-2.5">
                    <span className="text-mist-400">Variance</span>
                    <span
                      className={`num font-medium ${
                        metrics.spendVariance > 0 ? 'text-coral-300' : 'text-mint-300'
                      }`}
                    >
                      {metrics.spendVariance > 0 ? '+' : ''}
                      {formatCompactCurrency(metrics.spendVariance, currency, locale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-mist-400">Open / done tasks</span>
                    <span className="num text-mist-100">
                      {metrics.tasks.open} / {metrics.tasks.done}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-mist-400">Overdue tasks</span>
                    <span
                      className={`num ${metrics.tasks.overdue > 0 ? 'text-coral-300' : 'text-mist-100'}`}
                    >
                      {metrics.tasks.overdue}
                    </span>
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Upcoming deadlines"
                  actions={
                    <Button size="sm" variant="ghost" onClick={() => setTaskOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Task
                    </Button>
                  }
                />
                <div className="mt-3 space-y-2">
                  {deadlines.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-mist-500">
                      No upcoming deadlines.
                    </p>
                  ) : (
                    deadlines.map((task) => (
                      <div key={task.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-mist-300">{task.title}</span>
                        <span className="num shrink-0 text-mist-500">
                          {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Recent ledger activity"
                actions={
                  <Link
                    to={`/finance?project=${project.id}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
                  >
                    Open finance
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                }
              />
              <div className="mt-3 divide-y divide-line-soft">
                {projectTransactions.slice(0, 5).map((transaction) => (
                  <div key={transaction.id} className="flex items-center gap-3 py-2.5 first:pt-0">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        transaction.type === 'income' ? 'bg-mint-400' : 'bg-volt-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] text-mist-200">{transaction.description}</p>
                      <p className="text-[10px] text-mist-500">
                        {formatFullDate(transaction.date)} · {transaction.category}
                      </p>
                    </div>
                    <span
                      className={`num shrink-0 text-[11px] font-medium ${
                        transaction.type === 'income' ? 'text-mint-300' : 'text-mist-100'
                      }`}
                    >
                      {transaction.type === 'income' ? '+' : '−'}
                      {formatCurrency(transaction.amount, currency, locale)}
                    </span>
                  </div>
                ))}
                {projectTransactions.length === 0 ? (
                  <p className="py-3 text-center text-[11px] text-mist-500">
                    No transactions linked yet.
                  </p>
                ) : null}
              </div>
            </Card>

            <Card>
              <CardHeader title="Workspace activity" />
              <div className="mt-3 space-y-2.5">
                {activities.slice(0, 5).map((activity) => (
                  <div key={activity.id} className="text-[11px]">
                    <p className="leading-relaxed text-mist-300">{activity.message}</p>
                    <p className="mt-0.5 text-[10px] text-mist-600">
                      {relativeTime(activity.at)}
                    </p>
                  </div>
                ))}
                {activities.length === 0 ? (
                  <p className="py-3 text-center text-[11px] text-mist-500">
                    No activity yet.
                  </p>
                ) : null}
              </div>
            </Card>
          </div>
        ) : null}

        {tab === 'tasks' ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-mist-400">
                {metrics.tasks.total} tasks · {metrics.tasks.completionPct.toFixed(0)}% complete ·{' '}
                {metrics.tasks.remainingHours}h remaining
              </p>
              <Button variant="primary" size="sm" onClick={() => setTaskOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add task
              </Button>
            </div>
            {projectTasks.length === 0 ? (
              <div className="panel">
                <EmptyState
                  icon={<CheckCircle2 className="h-5 w-5" />}
                  title="No tasks yet"
                  description="Tasks feed velocity, health and delivery forecasting."
                  action={
                    <Button variant="primary" onClick={() => setTaskOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Add the first task
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                {statusCounts.map(({ status, tasks: columnTasks }) => (
                  <div
                    key={status}
                    className="rounded-xl border border-line bg-ink-900/40 p-2.5"
                  >
                    <div className="mb-2.5 flex items-center justify-between px-0.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mist-300">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            status === 'done'
                              ? 'bg-mint-400'
                              : status === 'review'
                                ? 'bg-sky-400'
                                : status === 'in_progress'
                                  ? 'bg-volt-400'
                                  : 'bg-mist-500'
                          }`}
                        />
                        {taskStatusLabel[status]}
                      </span>
                      <Badge tone={taskStatusTone[status]}>{columnTasks.length}</Badge>
                    </div>
                    <div className="space-y-2">
                      {columnTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          today={today}
                          onEdit={(item) => {
                            setEditingTask(item);
                            setTaskOpen(true);
                          }}
                          onDelete={(item) => setTaskToDelete(item)}
                        />
                      ))}
                      {columnTasks.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-line py-5 text-center text-[10px] text-mist-600">
                          Nothing here
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {tab === 'finance' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <Tile
                label="Income"
                value={formatCompactCurrency(finance.income, currency, locale)}
                note={`${projectTransactions.filter((item) => item.type === 'income').length} entries`}
                tone="text-mint-300"
              />
              <Tile
                label="Expenses"
                value={formatCompactCurrency(finance.expense, currency, locale)}
                note={`${projectTransactions.filter((item) => item.type === 'expense').length} entries`}
              />
              <Tile
                label="Net"
                value={formatCompactCurrency(finance.net, currency, locale)}
                tone={finance.net >= 0 ? 'text-mint-300' : 'text-coral-300'}
              />
              <Tile
                label="Pending"
                value={formatCompactCurrency(finance.pending, currency, locale)}
                note={`${finance.pendingCount} awaiting reconciliation`}
                tone={finance.pendingCount > 0 ? 'text-amber-300' : 'text-mist-50'}
              />
            </div>

            <Card padded={false}>
              <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                <CardHeader
                  title="Project ledger"
                  description="Every entry linked to this project, newest first."
                />
                <Button variant="primary" size="sm" onClick={() => setTxOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Record transaction
                </Button>
              </div>
              {projectTransactions.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="h-5 w-5" />}
                  title="No transactions linked"
                  description="Record spend or income to unlock budget, forecast and cash-flow intelligence."
                  action={
                    <Button variant="primary" onClick={() => setTxOpen(true)}>
                      <Plus className="h-4 w-4" />
                      Record the first entry
                    </Button>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-y border-line-soft bg-ink-900/50 text-[10px] uppercase tracking-wider text-mist-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Date</th>
                        <th className="px-4 py-2.5 font-semibold">Description</th>
                        <th className="px-4 py-2.5 font-semibold">Category</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                        <th className="w-12 px-2 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {projectTransactions.slice(0, 30).map((transaction) => (
                        <tr
                          key={transaction.id}
                          className="border-b border-line-soft text-mist-300 last:border-b-0"
                        >
                          <td className="num whitespace-nowrap px-4 py-2.5">
                            {formatShortDate(transaction.date)}
                          </td>
                          <td className="max-w-[280px] truncate px-4 py-2.5 text-mist-200">
                            {transaction.description}
                            {transaction.reference ? (
                              <span className="ml-2 rounded bg-ink-800 px-1 py-0.5 text-[9px] text-mist-500">
                                {transaction.reference}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-2.5">{transaction.category}</td>
                          <td className="px-4 py-2.5">
                            <Badge tone={transactionStatusTone[transaction.status]}>
                              {transactionStatusLabel[transaction.status]}
                            </Badge>
                          </td>
                          <td
                            className={`num px-4 py-2.5 text-right font-medium ${
                              transaction.type === 'income' ? 'text-mint-300' : 'text-mist-100'
                            }`}
                          >
                            {transaction.type === 'income' ? '+' : '−'}
                            {formatCurrency(transaction.amount, currency, locale)}
                          </td>
                          <td className="px-2 py-2.5">
                            <IconButton
                              label="Edit transaction"
                              onClick={() => {
                                setEditingTx(transaction);
                                setTxOpen(true);
                              }}
                              className="h-7 w-7"
                            >
                              <Pencil className="h-3 w-3" />
                            </IconButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <div className="flex justify-end">
              <Link
                to={`/finance?project=${project.id}`}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-volt-300 hover:text-volt-200"
              >
                Manage in Finance
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        ) : null}

        {tab === 'intelligence' ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card>
              <CardHeader
                title="Project health"
                description="Weighted from schedule, budget and task signals."
              />
              <div className="mt-4 flex flex-col items-center">
                <Gauge score={metrics.health.score} label="Health score" size={176} />
                <Badge tone={healthLabelTone(metrics.health.label)} dot className="mt-2">
                  {healthLabelText(metrics.health.label)}
                </Badge>
              </div>
              <div className="mt-5 space-y-3">
                <ScoreRow label="Schedule" score={metrics.health.scheduleScore} />
                <ScoreRow label="Budget" score={metrics.health.budgetScore} />
                <ScoreRow label="Tasks" score={metrics.health.taskScore} />
              </div>
              <ul className="mt-4 space-y-1.5 border-t border-line-soft pt-3">
                {metrics.health.drivers.map((driver) => (
                  <li key={driver} className="flex items-start gap-2 text-[11px] text-mist-400">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-mist-500" />
                    {driver}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Budget burn vs plan"
                description="Cumulative project spend against the prorated budget curve."
                actions={
                  metrics.forecastAtCompletion > 0 ? (
                    <Badge tone={metrics.forecastVariance > 0 ? 'amber' : 'mint'}>
                      Forecast {formatCompactCurrency(metrics.forecastAtCompletion, currency, locale)}
                    </Badge>
                  ) : undefined
                }
              />
              <div className="mt-4">
                <LineChart
                  labels={burn.map((point) => point.label)}
                  series={[
                    {
                      label: 'Planned',
                      values: burn.map((point) => point.planned),
                      color: '#63c7ff',
                      dashed: true,
                    },
                    {
                      label: 'Actual',
                      values: burn.map((point) => point.actual),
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
                title="Task velocity"
                description="Completed tasks per week, last six weeks."
              />
              <div className="mt-4 flex items-center gap-4">
                <p className="num text-3xl font-semibold text-mist-50">
                  {velocity.reduce((total, week) => total + week.count, 0)}
                </p>
                <div>
                  <p className="text-[11px] text-mist-300">tasks completed</p>
                  <p className="text-[10px] text-mist-500">
                    {metrics.tasks.open} still open · {metrics.tasks.overdue} overdue
                  </p>
                </div>
              </div>
              <div className="mt-4 flex h-24 items-end gap-2">
                {velocity.map((week) => (
                  <div key={week.label} className="flex flex-1 flex-col items-center gap-1.5">
                    <div
                      className="w-full rounded-t bg-gradient-to-t from-volt-600 to-volt-300"
                      style={{
                        height: `${Math.max(4, (week.count / Math.max(...velocity.map((item) => item.count), 1)) * 72)}px`,
                      }}
                      title={`${week.count} completed`}
                    />
                    <span className="text-[9px] text-mist-600">{week.label}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
                title="Decision support"
                description="Rule-based guidance from the project's live signals."
                actions={
                  <Badge tone="volt" dot>
                    <Sparkles className="h-3 w-3" />
                    Local
                  </Badge>
                }
              />
              <div className="mt-4 space-y-2.5">
                {recommendations.map((recommendation) => (
                  <div
                    key={recommendation.title}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 text-[11px] ${
                      recommendation.tone === 'coral'
                        ? 'border-coral-500/25 bg-coral-500/[0.06]'
                        : recommendation.tone === 'amber'
                          ? 'border-amber-500/25 bg-amber-500/[0.06]'
                          : 'border-mint-500/25 bg-mint-500/[0.06]'
                    }`}
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        recommendation.tone === 'coral'
                          ? 'text-coral-300'
                          : recommendation.tone === 'amber'
                            ? 'text-amber-300'
                            : 'text-mint-300'
                      }`}
                    />
                    <div>
                      <p className="font-semibold text-mist-100">{recommendation.title}</p>
                      <p className="mt-1 leading-relaxed text-mist-400">{recommendation.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : null}
      </div>

      <ProjectFormModal open={editOpen} onClose={() => setEditOpen(false)} project={project} />
      <TaskFormModal
        open={taskOpen}
        onClose={() => {
          setTaskOpen(false);
          setEditingTask(null);
        }}
        projectId={project.id}
        task={editingTask}
      />
      <TransactionFormModal
        open={txOpen}
        onClose={() => {
          setTxOpen(false);
          setEditingTx(null);
        }}
        defaultProjectId={project.id}
        transaction={editingTx}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete project?"
        message={`Deleting ${project.name} also removes its ${projectTasks.length} tasks. Linked transactions stay in Finance but become unassigned. This cannot be undone.`}
        confirmLabel="Delete project"
        onConfirm={() => {
          store.deleteProject(project.id);
          navigate('/projects');
        }}
      />

      <ConfirmDialog
        open={taskToDelete !== null}
        onClose={() => setTaskToDelete(null)}
        title="Delete task?"
        message={
          taskToDelete
            ? `"${taskToDelete.title}" will be removed from this project.`
            : ''
        }
        confirmLabel="Delete task"
        onConfirm={() => {
          if (taskToDelete) store.deleteTask(taskToDelete.id);
        }}
      />
    </div>
  );
}

/** Thin wrapper so hook rules stay valid when the project is missing. */
export default function ProjectDetail(): ReactNode {
  const { projectId } = useParams();
  const state = useAppState();
  const project = state.projects.find((item) => item.id === projectId);
  if (!project) return <ProjectMissing />;
  return <ProjectWorkspace project={project} />;
}
