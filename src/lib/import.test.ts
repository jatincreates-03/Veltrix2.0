import { describe, expect, it } from 'vitest';
import {
  buildDatasetFromTable,
  buildFinanceTransactions,
  detectColumnType,
  parseAmount,
  parseCSVText,
  parseFlexibleDate,
  suggestFinanceMapping,
  tableFromMatrix,
} from './import';
import type { Project } from './types';

describe('CSV parsing', () => {
  it('handles BOMs, quoted fields, escaped quotes and newlines', () => {
    const text = '\uFEFFname,note\r\nAda,"hello, world"\r\n"Lin","say ""hi""\nnext"';
    expect(parseCSVText(text)).toEqual([
      ['name', 'note'],
      ['Ada', 'hello, world'],
      ['Lin', 'say "hi"\nnext'],
    ]);
  });

  it('supports tab separated data', () => {
    expect(parseCSVText('a\tb\n1\t2', '\t')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('normalizes headers and converts types in a dataset', () => {
    const table = tableFromMatrix(
      [
        ['Amount', 'When', 'Flag', 'Amount'],
        ['1,200.50', '2026-01-05', 'Yes', '2'],
      ],
      'CSV',
    );
    expect(table.headers).toEqual(['Amount', 'When', 'Flag', 'Amount (2)']);
    const dataset = buildDatasetFromTable(table);
    expect(dataset.columns.map((column) => column.type)).toEqual([
      'number',
      'date',
      'boolean',
      'number',
    ]);
    expect(dataset.rows[0].c0).toBe(1200.5);
    expect(dataset.rows[0].c1).toBe('2026-01-05');
    expect(dataset.rows[0].c2).toBe(true);
  });

  it('detects column types from samples', () => {
    expect(detectColumnType(['1', '2.5', '300'])).toBe('number');
    expect(detectColumnType(['2026-01-01', '05/02/2026', 'March 3, 2026'])).toBe('date');
    expect(detectColumnType(['Yes', 'no', 'YES'])).toBe('boolean');
    expect(detectColumnType(['Cement', 'Steel', ''])).toBe('string');
  });
});

describe('amount and date parsing', () => {
  it('parses amounts with symbols, separators and parentheses', () => {
    expect(parseAmount('$1,234.50')).toBe(1234.5);
    expect(parseAmount('(1,200.00)')).toBe(-1200);
    expect(parseAmount('1.234,56')).toBe(1234.56);
    expect(parseAmount('€2 500')).toBe(2500);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('0')).toBe(0);
  });

  it('parses ISO, day-first and Excel serial dates', () => {
    expect(parseFlexibleDate('2026-12-05')).toBe('2026-12-05');
    expect(parseFlexibleDate('05/12/2026')).toBe('2026-12-05');
    expect(parseFlexibleDate('12/05/2026')).toBe('2026-05-12');
    expect(parseFlexibleDate('45678')).toBe('2025-01-21');
    expect(parseFlexibleDate('not a date')).toBeNull();
  });
});

describe('finance import', () => {
  const projects: Project[] = [
    {
      id: 'p1',
      code: 'PRJ-1',
      name: 'Harbour Point',
      description: '',
      client: '',
      owner: '',
      status: 'active',
      priority: 'medium',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      budget: 1000,
      progress: 10,
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  it('suggests a mapping from typical headers', () => {
    const mapping = suggestFinanceMapping([
      'Date',
      'Description',
      'Amount',
      'Type',
      'Project',
    ]);
    expect(mapping).toMatchObject({
      date: 0,
      description: 1,
      amount: 2,
      type: 3,
      project: 4,
      category: -1,
    });
  });

  it('builds validated transactions and links projects', () => {
    const parsed = {
      headers: ['Date', 'Description', 'Amount', 'Type', 'Project'],
      rows: [
        ['2026-01-05', 'Cement supply', '-1200', 'expense', 'PRJ-1'],
        ['2026-01-06', 'Milestone', '3000', 'income', 'Harbour Point'],
        ['not-a-date', 'Broken row', '10', 'expense', 'PRJ-1'],
      ],
      sheetName: null,
      fileType: 'CSV',
      truncated: false,
    };
    const result = buildFinanceTransactions(
      parsed,
      suggestFinanceMapping(parsed.headers),
      { type: 'expense', category: 'Other', status: 'cleared' },
      projects,
    );
    expect(result.transactions).toHaveLength(2);
    expect(result.skipped).toBe(1);
    expect(result.issues).toHaveLength(1);
    expect(result.transactions[0]).toMatchObject({
      type: 'expense',
      amount: 1200,
      projectId: 'p1',
      date: '2026-01-05',
      status: 'cleared',
    });
    expect(result.transactions[1]).toMatchObject({
      type: 'income',
      amount: 3000,
      projectId: 'p1',
    });
  });

  it('falls back to the default type for unsigned amounts', () => {
    const parsed = {
      headers: ['Date', 'Description', 'Amount'],
      rows: [['2026-02-01', 'Invoice', '450']],
      sheetName: null,
      fileType: 'CSV',
      truncated: false,
    };
    const result = buildFinanceTransactions(
      parsed,
      suggestFinanceMapping(parsed.headers),
      { type: 'expense', category: 'Contractors', status: 'pending' },
      [],
    );
    expect(result.transactions[0].type).toBe('expense');
    expect(result.transactions[0].category).toBe('Contractors');
    expect(result.transactions[0].status).toBe('pending');
    expect(result.transactions[0].projectId).toBeNull();
  });
});
