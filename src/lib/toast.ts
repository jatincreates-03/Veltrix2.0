import { uid } from './utils';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
}

let items: ToastItem[] = [];
const listeners = new Set<(snapshot: ToastItem[]) => void>();

function emit(): void {
  const snapshot = [...items];
  for (const listener of listeners) listener(snapshot);
}

export function subscribeToasts(listener: (snapshot: ToastItem[]) => void): () => void {
  listeners.add(listener);
  listener([...items]);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id: string): void {
  items = items.filter((item) => item.id !== id);
  emit();
}

export function toast(input: ToastInput): string {
  const item: ToastItem = {
    id: uid('toast'),
    title: input.title,
    description: input.description,
    tone: input.tone ?? 'info',
  };
  items = [...items.slice(-3), item];
  emit();
  if (typeof window !== 'undefined') {
    window.setTimeout(() => dismissToast(item.id), input.duration ?? 4200);
  }
  return item.id;
}
