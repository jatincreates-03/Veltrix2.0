import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonthsToKey,
  daysBetween,
  monthKeyOf,
  monthKeysBack,
  monthKeysBetween,
  monthLabel,
  todayISO,
  timeProgress,
} from './date';
import { toCSV, clamp, median, round, uid } from './utils';
import { formatCurrency, formatPercent } from './format';

describe('date helpers', () => {
  it('adds days across month boundaries', () => {
    expect(addDays('2026-01-30', 3)).toBe('2026-02-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('measures whole days between dates', () => {
    expect(daysBetween('2026-01-01', '2026-01-31')).toBe(30);
    expect(daysBetween('2026-01-31', '2026-01-01')).toBe(-30);
  });

  it('walks months backwards and forwards', () => {
    expect(addMonthsToKey('2026-01', -2)).toBe('2025-11');
    expect(addMonthsToKey('2026-12', 1)).toBe('2027-01');
    expect(monthKeysBack(3, '2026-02-15')).toEqual(['2025-12', '2026-01', '2026-02']);
  });

  it('builds inclusive month ranges', () => {
    expect(monthKeysBetween('2025-11-30', '2026-02-02')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(monthKeysBetween('2026-04-02', '2026-02-01')).toEqual([]);
  });

  it('labels months and derives elapsing time', () => {
    expect(monthLabel('2026-09')).toBe('Sep 26');
    expect(monthKeyOf('2026-11-23')).toBe('2026-11');
    expect(timeProgress(addDays(todayISO(), -10), addDays(todayISO(), 10))).toBe(50);
    expect(timeProgress(addDays(todayISO(), -20), addDays(todayISO(), -10))).toBe(100);
  });
});

describe('format helpers', () => {
  it('formats currency and percentages', () => {
    expect(formatCurrency(1000, 'USD', 'en-US')).toBe('$1,000');
    expect(formatPercent(0.42)).toBe('42%');
    expect(formatPercent(0.4235, 1)).toBe('42.4%');
  });
});

describe('shared utilities', () => {
  it('clamps and rounds safely', () => {
    expect(clamp(12, 0, 10)).toBe(10);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(round(1.2345, 2)).toBe(1.23);
    expect(median([7, 1, 5])).toBe(5);
    expect(median([4, 1, 8, 2])).toBe(3);
  });

  it('escapes CSV fields and newlines', () => {
    expect(escapeField('a,b')).toBe('"a,b"');
    expect(escapeField('say "hi"')).toBe('"say ""hi"""');
    expect(toCSV(['A', 'B'], [['a,b', 'say "hi"']])).toBe('A,B\n"a,b","say ""hi"""');
  });

  it('creates prefixed unique ids', () => {
    expect(uid('prj')).toMatch(/^prj_/);
    expect(uid()).not.toBe(uid());
  });
});

function escapeField(value: string): string {
  const cell = toCSV(['x'], [[value]]);
  return cell.split('\n')[1];
}
