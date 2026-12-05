import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { cn } from '../lib/utils';
import type { Tone } from '../lib/labels';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-b from-volt-400 to-volt-600 text-white shadow-[0_8px_24px_-10px_rgba(132,116,255,0.8)] hover:from-volt-300 hover:to-volt-500 border border-volt-400/40',
  secondary:
    'bg-ink-700/80 text-mist-100 border border-line-strong hover:bg-ink-600 hover:border-mist-600',
  ghost:
    'bg-transparent text-mist-300 border border-transparent hover:bg-ink-700/70 hover:text-mist-100',
  danger:
    'bg-coral-500/10 text-coral-300 border border-coral-500/30 hover:bg-coral-500/20',
  subtle:
    'bg-ink-800 text-mist-200 border border-line hover:border-line-strong hover:bg-ink-700',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

const buttonBase =
  'inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400/60 disabled:pointer-events-none disabled:opacity-45 active:translate-y-px';

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}): ReactNode {
  return (
    <button
      type={type}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  );
}

export function LinkButton({
  to,
  variant = 'secondary',
  size = 'md',
  className,
  children,
}: {
  to: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <Link
      to={to}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
    >
      {children}
    </Link>
  );
}

export function IconButton({
  className,
  label,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }): ReactNode {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-mist-400 transition hover:bg-ink-700 hover:text-mist-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-400/60',
        className,
      )}
      {...props}
    />
  );
}

const badgeTones: Record<Tone, string> = {
  neutral: 'border-line-strong bg-ink-700/70 text-mist-300',
  volt: 'border-volt-500/30 bg-volt-500/10 text-volt-300',
  mint: 'border-mint-500/25 bg-mint-500/10 text-mint-300',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  coral: 'border-coral-500/25 bg-coral-500/10 text-coral-300',
  sky: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
};

const dotTones: Record<Tone, string> = {
  neutral: 'bg-mist-400',
  volt: 'bg-volt-400',
  mint: 'bg-mint-400',
  amber: 'bg-amber-400',
  coral: 'bg-coral-400',
  sky: 'bg-sky-400',
};

export function Badge({
  tone = 'neutral',
  children,
  dot = false,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}): ReactNode {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', dotTones[tone])} /> : null}
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}): ReactNode {
  return <div className={cn('panel', padded && 'p-5', className)}>{children}</div>;
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-mist-100">{title}</h3>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-mist-400">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <label className={cn('block', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11px] text-coral-300">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[11px] text-mist-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>): ReactNode {
  return <input className={cn('field', className)} {...props} />;
}

export function Textarea({
  className,
  rows = 3,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>): ReactNode {
  return <textarea className={cn('field resize-y', className)} rows={rows} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>): ReactNode {
  return (
    <select className={cn('field appearance-none pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}): ReactNode {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" />
      <input
        className="field pl-9"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-mist-500 hover:text-mist-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}): ReactNode {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  } as const;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-ink-950/80 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'panel relative z-10 my-auto w-full animate-rise-in overflow-hidden border-line-strong bg-ink-850 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)]',
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-6 border-b border-line-soft px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-mist-50">{title}</h2>
            {description ? (
              <p className="mt-1 text-xs leading-relaxed text-mist-400">{description}</p>
            ) : null}
          </div>
          <IconButton label="Close" onClick={onClose} className="-mr-2 -mt-1">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <div className="flex items-center justify-end gap-2 border-t border-line-soft bg-ink-900/60 px-6 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
  danger = true,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  danger?: boolean;
}): ReactNode {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-mist-300">{message}</p>
    </Modal>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
  className?: string;
}): ReactNode {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-0.5 overflow-x-auto border-b border-line-soft sm:gap-1',
        className,
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative -mb-px flex items-center gap-1.5 whitespace-nowrap px-2.5 py-3 text-[13px] font-medium transition sm:gap-2 sm:px-3.5 sm:text-sm',
              isActive
                ? 'border-b-2 border-volt-400 text-mist-50'
                : 'border-b-2 border-transparent text-mist-400 hover:text-mist-200',
            )}
          >
            {tab.label}
            {typeof tab.count === 'number' ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                  isActive ? 'bg-volt-500/20 text-volt-200' : 'bg-ink-700 text-mist-400',
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function ProgressBar({
  value,
  tone = 'volt',
  size = 'md',
  className,
}: {
  value: number;
  tone?: 'volt' | 'mint' | 'amber' | 'coral' | 'sky' | 'neutral';
  size?: 'sm' | 'md';
  className?: string;
}): ReactNode {
  const colors = {
    volt: 'bg-gradient-to-r from-volt-500 to-volt-300',
    mint: 'bg-gradient-to-r from-mint-500 to-mint-300',
    amber: 'bg-gradient-to-r from-amber-500 to-amber-300',
    coral: 'bg-gradient-to-r from-coral-500 to-coral-300',
    sky: 'bg-gradient-to-r from-sky-500 to-sky-300',
    neutral: 'bg-mist-500',
  } as const;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
      className={cn('w-full overflow-hidden rounded-full bg-ink-700', size === 'sm' ? 'h-1.5' : 'h-2', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', colors[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}): ReactNode {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {icon ? (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-ink-800 text-mist-400">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-mist-100">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-mist-400">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}): ReactNode {
  return (
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-volt-300">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-mist-50 sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-mist-400">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>
      ) : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  note,
  icon,
  delta,
  accent = false,
  className,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon?: ReactNode;
  delta?: ReactNode;
  accent?: boolean;
  className?: string;
}): ReactNode {
  return (
    <div
      className={cn(
        'panel relative overflow-hidden p-4',
        accent &&
          'border-volt-500/25 bg-gradient-to-br from-volt-500/[0.12] via-ink-850 to-ink-850',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-mist-400">
          {label}
        </p>
        {icon ? <span className="text-mist-500">{icon}</span> : null}
      </div>
      <p className="num mt-2.5 text-[19px] font-semibold leading-tight text-mist-50 sm:text-[22px]">
        {value}
      </p>
      <div className="mt-2 flex items-center gap-2 text-[11px]">
        {delta}
        {note ? <span className="text-mist-500">{note}</span> : null}
      </div>
    </div>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }): ReactNode {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  const palette = ['bg-volt-500/25 text-volt-200', 'bg-mint-500/20 text-mint-200', 'bg-sky-500/20 text-sky-200', 'bg-amber-500/20 text-amber-200'];
  const index = name.split('').reduce((total, char) => total + char.charCodeAt(0), 0) % palette.length;
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-white/5 font-semibold',
        palette[index],
        size === 'sm' ? 'h-6 w-6 text-[9px]' : 'h-8 w-8 text-[11px]',
      )}
      title={name}
    >
      {initials || '?'}
    </span>
  );
}

export function InfoCallout({
  tone = 'sky',
  title,
  children,
  icon,
}: {
  tone?: Tone;
  title: string;
  children: ReactNode;
  icon?: ReactNode;
}): ReactNode {
  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border p-3.5 text-xs leading-relaxed',
        badgeTones[tone].replace('text-', 'text-'),
      )}
    >
      {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
      <div>
        <p className="font-semibold">{title}</p>
        <div className="mt-1 opacity-80">{children}</div>
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }): ReactNode {
  return (
    <span
      className={cn(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-mist-500 border-t-transparent',
        className,
      )}
    />
  );
}
