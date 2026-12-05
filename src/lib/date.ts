import type { ISODate, ISOTimestamp } from './types';

export const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function toISODate(date: Date): ISODate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(): ISODate {
  return toISODate(new Date());
}

export function parseISODate(iso: ISODate): Date {
  return new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

export function addDays(iso: ISODate, days: number): ISODate {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function daysBetween(from: ISODate, to: ISODate): number {
  const start = parseISODate(from).getTime();
  const end = parseISODate(to).getTime();
  return Math.round((end - start) / 86_400_000);
}

export function monthKeyOf(iso: ISODate): string {
  return iso.slice(0, 7);
}

export function monthLabel(key: string): string {
  const [year, month] = key.split('-');
  return `${MONTH_ABBR[Number(month) - 1] ?? '?'} ${year.slice(2)}`;
}

export function addMonthsToKey(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`;
}

export function monthKeysBack(count: number, from: ISODate = todayISO()): string[] {
  const current = monthKeyOf(from);
  return Array.from({ length: count }, (_, index) => addMonthsToKey(current, -(count - 1 - index)));
}

export function monthKeysBetween(startISO: ISODate, endISO: ISODate): string[] {
  const start = monthKeyOf(startISO);
  const end = monthKeyOf(endISO);
  if (start > end) return [];
  const keys: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    keys.push(cursor);
    cursor = addMonthsToKey(cursor, 1);
  }
  return keys;
}

export function formatShortDate(iso: ISODate | null | undefined): string {
  if (!iso) return '—';
  const date = parseISODate(iso);
  return `${date.getDate()} ${MONTH_ABBR[date.getMonth()]}`;
}

export function formatFullDate(iso: ISODate | null | undefined): string {
  if (!iso) return '—';
  const date = parseISODate(iso);
  return `${date.getDate()} ${MONTH_ABBR[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateRange(start: ISODate, end: ISODate): string {
  return `${formatShortDate(start)} – ${formatShortDate(end)} ${parseISODate(end).getFullYear()}`;
}

export function formatTimestamp(iso: ISOTimestamp): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.getDate()} ${MONTH_ABBR[date.getMonth()]} ${date.getFullYear()}`;
}

export function relativeTime(iso: ISOTimestamp, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const seconds = Math.max(0, Math.round((now.getTime() - then) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatTimestamp(iso);
}

export function isPastDate(iso: ISODate, at: ISODate = todayISO()): boolean {
  return iso < at;
}

/** Percentage (0–100) of the planned duration that has elapsed. */
export function timeProgress(startISO: ISODate, endISO: ISODate, at: ISODate = todayISO()): number {
  const total = daysBetween(startISO, endISO);
  if (total <= 0) return at >= endISO ? 100 : 0;
  const elapsed = daysBetween(startISO, at);
  return Math.min(100, Math.max(0, (elapsed / total) * 100));
}

export function daysUntil(iso: ISODate, at: ISODate = todayISO()): number {
  return daysBetween(at, iso);
}

export function nextWeekLabel(weeksAgo: number, from: Date = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() - weeksAgo * 7);
  return `${date.getDate()} ${MONTH_ABBR[date.getMonth()]}`;
}
