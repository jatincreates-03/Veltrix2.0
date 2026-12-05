import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  FileBarChart,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Radar,
  Scale,
  Search,
  Settings,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useAppState } from '../store/AppStore';
import { getAxiomReadiness } from '../lib/axiom';
import { ErrorBoundary } from './ErrorBoundary';
import { formatFullDate, todayISO } from '../lib/date';
import { cn } from '../lib/utils';
import { Avatar, Badge } from './ui';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ to: string; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Command Center', icon: LayoutDashboard },
      { to: '/axiom', label: 'AXIOM Assistant', icon: Sparkles },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/intelligence', label: 'Project Intelligence', icon: Radar },
    ],
  },
  {
    label: 'Money',
    items: [{ to: '/finance', label: 'Finance', icon: Wallet }],
  },
  {
    label: 'Decide',
    items: [{ to: '/decisions', label: 'Decision Lab', icon: Scale }],
  },
  {
    label: 'Data',
    items: [{ to: '/data', label: 'Data Intelligence', icon: Database }],
  },
  {
    label: 'Output',
    items: [{ to: '/reports', label: 'Reports', icon: FileBarChart }],
  },
];

function Brand(): ReactNode {
  return (
    <NavLink to="/" className="flex items-center gap-3 px-1">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-volt-400/30 bg-gradient-to-br from-volt-400 to-volt-700 shadow-glow">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M4 4l8 16L20 4"
            stroke="white"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span>
        <span className="block text-sm font-bold tracking-[0.22em] text-mist-50">VELTRIX</span>
        <span className="block whitespace-nowrap text-[8.5px] font-medium uppercase tracking-[0.08em] text-mist-500">
          Manage better · decide smarter
        </span>
      </span>
    </NavLink>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }): ReactNode {
  const location = useLocation();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-600">
            {group.label}
          </p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  className={cn(
                    'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition',
                    active
                      ? 'bg-volt-500/[0.12] text-mist-50 shadow-[inset_0_0_0_1px_rgba(132,116,255,0.22)]'
                      : 'text-mist-400 hover:bg-ink-800 hover:text-mist-100',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition',
                      active ? 'text-volt-300' : 'text-mist-500 group-hover:text-mist-300',
                    )}
                  />
                  {item.label}
                  {active ? (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-volt-400" />
                  ) : null}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter(): ReactNode {
  const state = useAppState();
  const axiom = getAxiomReadiness();
  return (
    <div className="space-y-2.5 border-t border-line-soft p-3">
      <div className="rounded-xl border border-line bg-ink-900/70 p-3">
        <div className="flex items-center gap-2">
          <Avatar name={state.workspace.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-mist-100">
              {state.workspace.name}
            </p>
            <p className="text-[10px] text-mist-500">Local-first workspace</p>
          </div>
        </div>
        <NavLink
          to="/settings"
          className="mt-2.5 flex items-center justify-between rounded-md px-1 py-1 text-[11px] text-mist-400 transition hover:text-mist-100"
        >
          Workspace settings
          <Settings className="h-3.5 w-3.5" />
        </NavLink>
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <NavLink
          to="/axiom"
          className="inline-flex min-w-0 items-center gap-1.5 text-[10px] font-medium text-mist-500 transition hover:text-mist-200"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mint-400" />
          <span className="truncate">{axiom.providerLabel}</span>
        </NavLink>
        <span className="shrink-0 text-[10px] font-semibold tracking-widest text-mist-600">
          v1.0
        </span>
      </div>
    </div>
  );
}

export function Sidebar(): ReactNode {
  return (
    <aside className="hidden h-screen w-[248px] shrink-0 flex-col border-r border-line-soft bg-ink-950/60 print:hidden lg:sticky lg:top-0 lg:flex">
      <div className="px-3 pb-2 pt-5">
        <Brand />
      </div>
      <NavItems />
      <SidebarFooter />
    </aside>
  );
}

interface SearchHit {
  key: string;
  kind: string;
  label: string;
  sub: string;
  to: string;
}

function GlobalSearch({ className }: { className?: string }): ReactNode {
  const state = useAppState();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeTimer = useRef<number | null>(null);

  const hits = useMemo<SearchHit[]>(() => {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2) return [];
    const results: SearchHit[] = [];
    for (const project of state.projects) {
      if (
        `${project.name} ${project.code} ${project.client} ${project.owner}`
          .toLowerCase()
          .includes(needle)
      ) {
        results.push({
          key: project.id,
          kind: 'Project',
          label: project.name,
          sub: `${project.code} · ${project.client}`,
          to: `/projects/${project.id}`,
        });
      }
    }
    for (const decision of state.decisions) {
      if (`${decision.title} ${decision.question}`.toLowerCase().includes(needle)) {
        results.push({
          key: decision.id,
          kind: 'Decision',
          label: decision.title,
          sub: decision.status === 'decided' ? 'Decided' : 'In progress',
          to: `/decisions?decision=${decision.id}`,
        });
      }
    }
    for (const dataset of state.datasets) {
      if (`${dataset.name} ${dataset.description}`.toLowerCase().includes(needle)) {
        results.push({
          key: dataset.id,
          kind: 'Dataset',
          label: dataset.name,
          sub: `${dataset.rowCount} rows · ${dataset.fileType}`,
          to: `/data?dataset=${dataset.id}`,
        });
      }
    }
    for (const transaction of state.transactions) {
      if (
        `${transaction.description} ${transaction.category} ${transaction.reference}`
          .toLowerCase()
          .includes(needle)
      ) {
        results.push({
          key: transaction.id,
          kind: 'Ledger',
          label: transaction.description,
          sub: `${transaction.date} · ${transaction.category}`,
          to: '/finance',
        });
      }
    }
    return results.slice(0, 8);
  }, [query, state]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  const go = (hit: SearchHit) => {
    navigate(hit.to);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className={cn('relative w-full', className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            closeTimer.current = window.setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && hits[0]) go(hits[0]);
            if (event.key === 'Escape') setOpen(false);
          }}
          placeholder="Search projects, decisions, ledger, datasets…"
          aria-label="Global search"
          className="field h-9 border-line bg-ink-900/80 pl-9 pr-14"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line bg-ink-800 px-1.5 py-0.5 text-[9px] font-semibold text-mist-500">
          ⌘K
        </span>
      </div>
      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-line-strong bg-ink-850 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
          {hits.length === 0 ? (
            <p className="px-3.5 py-4 text-xs text-mist-400">
              No matches for “{query.trim()}”.
            </p>
          ) : (
            hits.map((hit) => (
              <button
                key={`${hit.kind}-${hit.key}`}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => go(hit)}
                className="flex w-full items-center gap-3 border-b border-line-soft px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-ink-750"
              >
                <span className="rounded-md border border-line bg-ink-800 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-mist-400">
                  {hit.kind}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-mist-100">
                    {hit.label}
                  </span>
                  <span className="block truncate text-[10px] text-mist-500">{hit.sub}</span>
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

function Topbar({ onOpenMenu }: { onOpenMenu: () => void }): ReactNode {
  const state = useAppState();
  const axiom = getAxiomReadiness();
  return (
    <header className="sticky top-0 z-40 border-b border-line-soft bg-ink-950/80 backdrop-blur-xl print:hidden">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-10">
        <button
          type="button"
          aria-label="Open navigation"
          onClick={onOpenMenu}
          className="-ml-1 rounded-lg p-2 text-mist-300 transition hover:bg-ink-800 hover:text-mist-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <GlobalSearch className="hidden max-w-md md:block" />
        <div className="ml-auto flex items-center gap-2.5">
          <NavLink
            to="/axiom"
            title="Open the AXIOM assistant"
            className="transition hover:opacity-80"
          >
            <Badge tone="mint" dot className="hidden sm:inline-flex">
              {axiom.status === 'ready' ? 'AXIOM local' : 'AXIOM offline'}
            </Badge>
          </NavLink>
          <Badge tone="neutral" className="hidden md:inline-flex">
            {formatFullDate(todayISO())}
          </Badge>
          <NavLink
            to="/settings"
            className="flex items-center gap-2 rounded-full border border-line bg-ink-850 py-1 pl-1 pr-2.5 transition hover:border-line-strong"
            title={state.workspace.name}
          >
            <Avatar name={state.workspace.name} size="sm" />
            <span className="hidden max-w-[130px] truncate text-[11px] font-medium text-mist-300 sm:block">
              {state.workspace.name}
            </span>
          </NavLink>
        </div>
      </div>
      <div className="border-t border-line-soft px-4 py-2 md:hidden">
        <GlobalSearch />
      </div>
    </header>
  );
}

function MobileDrawer({ onClose }: { onClose: () => void }): ReactNode {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-[272px] animate-fade-in flex-col border-r border-line-strong bg-ink-900">
        <div className="flex items-center justify-between px-3 pb-2 pt-5">
          <Brand />
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="rounded-lg p-2 text-mist-400 hover:bg-ink-800 hover:text-mist-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <NavItems onNavigate={onClose} />
        <SidebarFooter />
      </aside>
    </div>
  );
}

export function Layout(): ReactNode {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <main
          key={location.pathname}
          className="mx-auto w-full max-w-[1500px] flex-1 animate-fade-in px-4 py-7 sm:px-6 lg:px-10"
        >
          <ErrorBoundary key={location.pathname}>
            <Outlet />
          </ErrorBoundary>
          <footer className="mt-14 flex flex-col items-start justify-between gap-2 border-t border-line-soft pt-5 text-[10px] text-mist-600 print:hidden sm:flex-row sm:items-center">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-volt-500" />
              VELTRIX · Project, finance & decision intelligence
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3 w-3" />
              Local-first · stored in this browser · AXIOM assistant runs locally
            </span>
          </footer>
        </main>
      </div>
      {menuOpen ? <MobileDrawer onClose={() => setMenuOpen(false)} /> : null}
    </div>
  );
}
