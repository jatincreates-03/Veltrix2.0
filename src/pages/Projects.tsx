import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarRange, FolderKanban, Plus, Users } from 'lucide-react';
import {
  healthLabelText,
  healthLabelTone,
  metricsForProject,
  type ProjectMetrics,
} from '../lib/analytics';
import { formatCompactCurrency, formatPercent } from '../lib/format';
import { formatDateRange, isPastDate, todayISO } from '../lib/date';
import {
  PRIORITIES,
  PROJECT_STATUSES,
  priorityLabel,
  priorityTone,
  projectStatusLabel,
  projectStatusTone,
} from '../lib/labels';
import type { Priority, Project, ProjectStatus } from '../lib/types';
import { useAppState } from '../store/AppStore';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  ProgressBar,
  SearchInput,
  Select,
} from '../components/ui';
import { ProjectFormModal } from '../components/ProjectFormModal';

type SortKey = 'updated' | 'health' | 'progress' | 'budget' | 'name';

interface ProjectRow {
  project: Project;
  metrics: ProjectMetrics;
}

function ProjectCard({ row }: { row: ProjectRow }): ReactNode {
  const { project, metrics } = row;
  const currency = useAppState().workspace.currency;
  const locale = useAppState().workspace.locale;

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group panel relative flex flex-col overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:border-volt-500/30 hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="num text-[10px] font-semibold tracking-wider text-mist-500">
              {project.code}
            </span>
            <Badge tone={priorityTone[project.priority]}>{priorityLabel[project.priority]}</Badge>
          </div>
          <h3 className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-mist-50 group-hover:text-white">
            {project.name}
          </h3>
          <p className="mt-1 truncate text-[11px] text-mist-500">{project.client || 'Internal'}</p>
        </div>
        <Badge tone={projectStatusTone[project.status]} dot>
          {projectStatusLabel[project.status]}
        </Badge>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <ProgressBar
          value={project.progress}
          tone={metrics.health.label === 'critical' ? 'coral' : metrics.health.label === 'at_risk' ? 'amber' : 'mint'}
          size="sm"
        />
        <span className="num w-9 shrink-0 text-right text-[10px] text-mist-400">
          {project.progress}%
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg border border-line-soft bg-ink-900/60 px-2.5 py-2">
          <p className="text-[9px] uppercase tracking-wider text-mist-600">Spent</p>
          <p className="num mt-0.5 font-medium text-mist-100">
            {formatCompactCurrency(metrics.expense, currency, locale)}
          </p>
        </div>
        <div className="rounded-lg border border-line-soft bg-ink-900/60 px-2.5 py-2">
          <p className="text-[9px] uppercase tracking-wider text-mist-600">Budget</p>
          <p className="num mt-0.5 font-medium text-mist-100">
            {formatCompactCurrency(project.budget, currency, locale)}
          </p>
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={project.owner || 'Unassigned'} size="sm" />
          <span className="truncate text-[10px] text-mist-400">{project.owner}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={healthLabelTone(metrics.health.label)} dot>
            {healthLabelText(metrics.health.label)}
          </Badge>
          <ArrowUpRight className="h-3.5 w-3.5 text-mist-600 transition group-hover:text-volt-300" />
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-line-soft pt-2.5 text-[10px] text-mist-600">
        <span className="inline-flex items-center gap-1">
          <CalendarRange className="h-3 w-3" />
          {formatDateRange(project.startDate, project.endDate)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="h-3 w-3" />
          {metrics.tasks.open} open task{metrics.tasks.open === 1 ? '' : 's'}
        </span>
      </div>
    </Link>
  );
}

export default function Projects(): ReactNode {
  const state = useAppState();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ProjectStatus | 'all'>('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('updated');
  const [createOpen, setCreateOpen] = useState(false);

  const rows = useMemo<ProjectRow[]>(() => {
    const needle = search.trim().toLowerCase();
    const computed = state.projects.map((project) => ({
      project,
      metrics: metricsForProject(
        project,
        state.tasks.filter((task) => task.projectId === project.id),
        state.transactions.filter((transaction) => transaction.projectId === project.id),
      ),
    }));
    const filtered = computed.filter(({ project }) => {
      if (status !== 'all' && project.status !== status) return false;
      if (priority !== 'all' && project.priority !== priority) return false;
      if (needle) {
        const haystack = `${project.name} ${project.code} ${project.client} ${project.owner} ${project.description}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
    const sorted = [...filtered];
    switch (sort) {
      case 'health':
        sorted.sort((a, b) => a.metrics.health.score - b.metrics.health.score);
        break;
      case 'progress':
        sorted.sort((a, b) => b.project.progress - a.project.progress);
        break;
      case 'budget':
        sorted.sort((a, b) => b.project.budget - a.project.budget);
        break;
      case 'name':
        sorted.sort((a, b) => a.project.name.localeCompare(b.project.name));
        break;
      default:
        sorted.sort((a, b) => b.project.updatedAt.localeCompare(a.project.updatedAt));
    }
    return sorted;
  }, [state, search, status, priority, sort]);

  const counts = useMemo(() => {
    const map: Record<ProjectStatus, number> = {
      planning: 0,
      active: 0,
      on_hold: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const project of state.projects) map[project.status] += 1;
    return map;
  }, [state.projects]);

  const totalBudget = rows.reduce((sum, row) => sum + row.project.budget, 0);
  const totalSpend = rows.reduce((sum, row) => sum + row.metrics.expense, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Delivery portfolio"
        title="Projects"
        description="Plan, staff and steer every engagement. Health is computed from schedule, budget and task reality."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New project
          </Button>
        }
      />

      <div className="panel mb-4 p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search projects, clients, owners…"
            className="lg:max-w-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onChange={(event) => setStatus(event.target.value as ProjectStatus | 'all')}
              className="w-auto"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {PROJECT_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {projectStatusLabel[item]} ({counts[item]})
                </option>
              ))}
            </Select>
            <Select
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority | 'all')}
              className="w-auto"
              aria-label="Filter by priority"
            >
              <option value="all">All priorities</option>
              {PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {priorityLabel[item]}
                </option>
              ))}
            </Select>
            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="w-auto"
              aria-label="Sort projects"
            >
              <option value="updated">Recently updated</option>
              <option value="health">Health: risk first</option>
              <option value="progress">Progress</option>
              <option value="budget">Budget</option>
              <option value="name">Name</option>
            </Select>
          </div>
          <div className="ml-auto flex items-center gap-4 text-[11px] text-mist-500">
            <span>
              <span className="num font-semibold text-mist-200">{rows.length}</span> shown
            </span>
            <span className="hidden sm:inline">
              {formatCompactCurrency(totalSpend, state.workspace.currency, state.workspace.locale)} of{' '}
              {formatCompactCurrency(totalBudget, state.workspace.currency, state.workspace.locale)}
            </span>
            <span className="hidden md:inline">
              {formatPercent(totalBudget > 0 ? totalSpend / totalBudget : 0)} consumed
            </span>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<FolderKanban className="h-5 w-5" />}
            title={state.projects.length === 0 ? 'Start your portfolio' : 'No projects match'}
            description={
              state.projects.length === 0
                ? 'Create your first project to unlock tasks, finance intelligence and portfolio reporting.'
                : 'Adjust the search or filters to see more projects.'
            }
            action={
              state.projects.length === 0 ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create project
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                    setPriority('all');
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <ProjectCard key={row.project.id} row={row} />
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2 text-[10px] text-mist-600">
        {PROJECT_STATUSES.map((item) => (
          <span
            key={item}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 ${
              status === item ? 'border-volt-500/40 text-volt-200' : 'border-line'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-mist-500" />
            {projectStatusLabel[item]}: {counts[item]}
          </span>
        ))}
        {state.projects.some((project) => project.status === 'active' && isPastDate(project.endDate)) ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 px-2 py-1 text-amber-200">
            {todayISO() ? 'Schedule attention required' : ''}
          </span>
        ) : null}
      </div>

      <ProjectFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
