import { median, round, sum } from './utils';
import type { DatasetCell, DatasetColumn, DatasetRow } from './types';

export interface NumericSummary {
  count: number;
  min: number;
  max: number;
  sum: number;
  mean: number;
  median: number;
  negativeCount: number;
}

export function numericValues(rows: DatasetRow[], columnKey: string): number[] {
  const values: number[] = [];
  for (const row of rows) {
    const cell = row[columnKey];
    if (typeof cell === 'number' && Number.isFinite(cell)) values.push(cell);
  }
  return values;
}

export function numericSummary(values: number[]): NumericSummary {
  if (values.length === 0) {
    return { count: 0, min: 0, max: 0, sum: 0, mean: 0, median: 0, negativeCount: 0 };
  }
  const total = sum(values);
  return {
    count: values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    sum: round(total, 2),
    mean: round(total / values.length, 2),
    median: median(values),
    negativeCount: values.filter((value) => value < 0).length,
  };
}

export function cellText(cell: DatasetCell): string {
  if (cell === null || cell === undefined) return '—';
  if (typeof cell === 'boolean') return cell ? 'Yes' : 'No';
  if (typeof cell === 'number') {
    return Number.isInteger(cell) ? cell.toString() : cell.toFixed(2);
  }
  return cell;
}

export type AggregateKind = 'sum' | 'avg' | 'count' | 'min' | 'max';

export interface AggregatePoint {
  label: string;
  value: number;
}

export function aggregateSeries(
  rows: DatasetRow[],
  xKey: string,
  yKey: string,
  agg: AggregateKind,
): AggregatePoint[] {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const x = row[xKey];
    const y = row[yKey];
    if (x === null || x === undefined) continue;
    if (typeof y !== 'number' || !Number.isFinite(y)) continue;
    const key = String(x);
    const bucket = groups.get(key) ?? [];
    bucket.push(y);
    groups.set(key, bucket);
  }

  const points = Array.from(groups.entries()).map(([label, values]) => {
    let value: number;
    switch (agg) {
      case 'avg':
        value = sum(values) / values.length;
        break;
      case 'count':
        value = values.length;
        break;
      case 'min':
        value = Math.min(...values);
        break;
      case 'max':
        value = Math.max(...values);
        break;
      default:
        value = sum(values);
    }
    return { label, value: round(value, 2) };
  });

  const allNumeric = points.every((point) => /^-?\d+(\.\d+)?$/.test(point.label));
  if (allNumeric) {
    points.sort((a, b) => Number(a.label) - Number(b.label));
  } else {
    points.sort((a, b) => a.label.localeCompare(b.label));
  }
  return points;
}

export function previewRows(rows: DatasetRow[], limit = 60): DatasetRow[] {
  return rows.slice(0, limit);
}

export function columnsByType(columns: DatasetColumn[], type: DatasetColumn['type']): DatasetColumn[] {
  return columns.filter((column) => column.type === type);
}
