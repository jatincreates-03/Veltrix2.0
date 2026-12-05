import { describe, expect, it } from 'vitest';
import {
  categoryTotals,
  filterTransactions,
  monthlyCashflow,
  sortTransactionsByDate,
  summarizeTransactions,
  transactionTotal,
} from './finance';
import type { Transaction } from './types';

let seq = 0;

function tx(overrides: Partial<Transaction> = {}): Transaction {
  seq += 1;
  return {
    id: `txn-${seq}`,
    projectId: null,
    type: 'expense',
    category: 'Contractors',
    amount: 100,
    date: '2026-01-10',
    description: 'Entry',
    status: 'cleared',
    reference: '',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

const ledger: Transaction[] = [
  tx({ type: 'income', category: 'Milestone', amount: 1000, date: '2026-01-10' }),
  tx({ type: 'expense', category: 'Contractors', amount: 400, date: '2026-01-12' }),
  tx({ type: 'expense', category: 'Travel', amount: 600, date: '2026-02-03', status: 'pending' }),
  tx({ type: 'expense', category: 'Equipment', amount: 250, date: '2026-01-20', projectId: 'p2' }),
];

describe('finance summary', () => {
  it('totals income, expenses and pending items', () => {
    const summary = summarizeTransactions(ledger);
    expect(summary.income).toBe(1000);
    expect(summary.expense).toBe(1250);
    expect(summary.net).toBe(-250);
    expect(summary.pending).toBe(600);
    expect(summary.pendingCount).toBe(1);
    expect(summary.count).toBe(4);
    expect(summary.largestExpense).toBe(600);
  });

  it('totals a specific transaction type', () => {
    expect(transactionTotal(ledger, 'income')).toBe(1000);
    expect(transactionTotal(ledger, 'expense')).toBe(1250);
  });
});

describe('monthly cash flow', () => {
  it('buckets income and expenses by month', () => {
    const months = monthlyCashflow(ledger, ['2026-01', '2026-02', '2026-03']);
    expect(months).toHaveLength(3);
    expect(months[0]).toMatchObject({ income: 1000, expense: 650, net: 350 });
    expect(months[1]).toMatchObject({ income: 0, expense: 600, net: -600 });
    expect(months[2]).toMatchObject({ income: 0, expense: 0, net: 0 });
    expect(months[0].label).toBe('Jan 26');
  });
});

describe('category breakdown', () => {
  it('groups expenses and sorts them by amount', () => {
    const categories = categoryTotals(ledger, 'expense');
    expect(categories.map((item) => item.category)).toEqual([
      'Travel',
      'Contractors',
      'Equipment',
    ]);
    expect(categories[0].amount).toBe(600);
    expect(categories[0].share).toBeCloseTo(0.48, 5);
    expect(categories[1].count).toBe(1);
  });
});

describe('transaction filtering and sorting', () => {
  it('filters by project, type, status, category and search text', () => {
    expect(filterTransactions(ledger, { projectId: 'p2' })).toHaveLength(1);
    expect(filterTransactions(ledger, { projectId: 'unlinked' })).toHaveLength(3);
    expect(filterTransactions(ledger, { type: 'income' })).toHaveLength(1);
    expect(filterTransactions(ledger, { status: 'pending' })).toHaveLength(1);
    expect(filterTransactions(ledger, { category: 'Travel' })).toHaveLength(1);
    expect(filterTransactions(ledger, { search: 'contractors' })).toHaveLength(1);
    expect(filterTransactions(ledger, { search: 'nope' })).toHaveLength(0);
  });

  it('filters by date range', () => {
    const january = filterTransactions(ledger, { from: '2026-01-01', to: '2026-01-31' });
    expect(january).toHaveLength(3);
  });

  it('sorts transactions by date in either direction', () => {
    const sorted = sortTransactionsByDate(ledger, 'asc');
    expect(sorted.map((item) => item.date)).toEqual([
      '2026-01-10',
      '2026-01-12',
      '2026-01-20',
      '2026-02-03',
    ]);
    expect(sortTransactionsByDate(ledger, 'desc')[0].date).toBe('2026-02-03');
  });
});
