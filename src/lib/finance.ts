import { monthKeyOf, monthLabel } from './date';
import type {
  ISODate,
  Transaction,
  TransactionStatus,
  TransactionType,
} from './types';

export type TypeFilter = TransactionType | 'all';
export type StatusFilter = TransactionStatus | 'all';

export interface FinanceSummary {
  income: number;
  expense: number;
  net: number;
  pending: number;
  pendingCount: number;
  count: number;
  averageExpense: number;
  largestExpense: number;
}

export function transactionTotal(
  transactions: Transaction[],
  type: TransactionType,
): number {
  return transactions
    .filter((transaction) => transaction.type === type)
    .reduce((total, transaction) => total + transaction.amount, 0);
}

export function summarizeTransactions(transactions: Transaction[]): FinanceSummary {
  const income = transactionTotal(transactions, 'income');
  const expense = transactionTotal(transactions, 'expense');
  const expenses = transactions.filter((transaction) => transaction.type === 'expense');
  const pending = transactions.filter((transaction) => transaction.status === 'pending');
  return {
    income,
    expense,
    net: income - expense,
    pending: pending.reduce((total, transaction) => total + transaction.amount, 0),
    pendingCount: pending.length,
    count: transactions.length,
    averageExpense:
      expenses.length > 0
        ? expenses.reduce((total, transaction) => total + transaction.amount, 0) /
          expenses.length
        : 0,
    largestExpense: expenses.reduce(
      (largest, transaction) => Math.max(largest, transaction.amount),
      0,
    ),
  };
}

export interface MonthCashflow {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}

export function monthlyCashflow(
  transactions: Transaction[],
  monthKeys: string[],
): MonthCashflow[] {
  const buckets = new Map<string, { income: number; expense: number }>();
  for (const key of monthKeys) buckets.set(key, { income: 0, expense: 0 });
  for (const transaction of transactions) {
    const key = monthKeyOf(transaction.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (transaction.type === 'income') bucket.income += transaction.amount;
    else bucket.expense += transaction.amount;
  }
  return monthKeys.map((key) => {
    const bucket = buckets.get(key) ?? { income: 0, expense: 0 };
    return {
      key,
      label: monthLabel(key),
      income: bucket.income,
      expense: bucket.expense,
      net: bucket.income - bucket.expense,
    };
  });
}

export interface CategoryTotal {
  category: string;
  amount: number;
  share: number;
  count: number;
}

export function categoryTotals(
  transactions: Transaction[],
  type: TransactionType,
): CategoryTotal[] {
  const map = new Map<string, { amount: number; count: number }>();
  for (const transaction of transactions) {
    if (transaction.type !== type) continue;
    const existing = map.get(transaction.category) ?? { amount: 0, count: 0 };
    existing.amount += transaction.amount;
    existing.count += 1;
    map.set(transaction.category, existing);
  }
  const total = Array.from(map.values()).reduce((sum, item) => sum + item.amount, 0);
  return Array.from(map.entries())
    .map(([category, item]) => ({
      category,
      amount: item.amount,
      count: item.count,
      share: total > 0 ? item.amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface TransactionFilter {
  search?: string;
  projectId?: string;
  type?: TypeFilter;
  status?: StatusFilter;
  category?: string;
  from?: ISODate;
  to?: ISODate;
}

export function filterTransactions(
  transactions: Transaction[],
  filter: TransactionFilter,
): Transaction[] {
  const search = filter.search?.trim().toLowerCase() ?? '';
  return transactions.filter((transaction) => {
    if (filter.projectId && filter.projectId !== 'all') {
      if (filter.projectId === 'unlinked') {
        if (transaction.projectId) return false;
      } else if (transaction.projectId !== filter.projectId) {
        return false;
      }
    }
    if (filter.type && filter.type !== 'all' && transaction.type !== filter.type) {
      return false;
    }
    if (filter.status && filter.status !== 'all' && transaction.status !== filter.status) {
      return false;
    }
    if (filter.category && filter.category !== 'all' && transaction.category !== filter.category) {
      return false;
    }
    if (filter.from && transaction.date < filter.from) return false;
    if (filter.to && transaction.date > filter.to) return false;
    if (search) {
      const haystack = `${transaction.description} ${transaction.category} ${transaction.reference}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

export function categoriesOf(transactions: Transaction[]): string[] {
  return Array.from(new Set(transactions.map((transaction) => transaction.category))).sort(
    (a, b) => a.localeCompare(b),
  );
}

export function sortTransactionsByDate(
  transactions: Transaction[],
  direction: 'asc' | 'desc' = 'desc',
): Transaction[] {
  return [...transactions].sort((a, b) => {
    const comparison = a.date.localeCompare(b.date);
    return direction === 'asc' ? comparison : -comparison;
  });
}

export function projectSpend(
  transactions: Transaction[],
  projectId: string,
): number {
  return transactions
    .filter(
      (transaction) =>
        transaction.projectId === projectId && transaction.type === 'expense',
    )
    .reduce((total, transaction) => total + transaction.amount, 0);
}

export function projectIncome(
  transactions: Transaction[],
  projectId: string,
): number {
  return transactions
    .filter(
      (transaction) =>
        transaction.projectId === projectId && transaction.type === 'income',
    )
    .reduce((total, transaction) => total + transaction.amount, 0);
}
