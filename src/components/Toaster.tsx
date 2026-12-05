import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { dismissToast, subscribeToasts, type ToastItem } from '../lib/toast';
import { cn } from '../lib/utils';

const toneStyles: Record<ToastItem['tone'], string> = {
  info: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  success: 'border-mint-500/30 bg-mint-500/10 text-mint-300',
  warning: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  error: 'border-coral-500/30 bg-coral-500/10 text-coral-300',
};

const toneIcons: Record<ToastItem['tone'], ReactNode> = {
  info: <Info className="h-4 w-4" />,
  success: <CheckCircle2 className="h-4 w-4" />,
  warning: <AlertTriangle className="h-4 w-4" />,
  error: <XCircle className="h-4 w-4" />,
};

export function Toaster(): ReactNode {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto flex animate-rise-in items-start gap-3 rounded-xl border border-line-strong bg-ink-800/95 p-3.5 shadow-lift backdrop-blur"
        >
          <span
            className={cn(
              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
              toneStyles[item.tone],
            )}
          >
            {toneIcons[item.tone]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-mist-100">{item.title}</p>
            {item.description ? (
              <p className="mt-0.5 text-[11px] leading-relaxed text-mist-400">
                {item.description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(item.id)}
            className="rounded p-1 text-mist-500 transition hover:text-mist-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
