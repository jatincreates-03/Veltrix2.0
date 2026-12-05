import * as XLSX from 'xlsx';
import type {
  DatasetColumn,
  DatasetColumnType,
  DatasetRow,
  Project,
  TransactionInput,
  TransactionStatus,
  TransactionType,
} from './types';
import { clamp } from './utils';

export const MAX_IMPORT_ROWS = 3000;
export const MAX_IMPORT_COLUMNS = 40;

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  sheetName: string | null;
  fileType: string;
  truncated: boolean;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** A small, quote-aware CSV/TSV parser. Supports CRLF, quoted fields and escaped quotes. */
export function parseCSVText(text: string, delimiter = ','): string[][] {
  const clean = stripBom(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    if (inQuotes) {
      if (char === '"') {
        if (clean[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === delimiter) {
      row.push(field);
      field = '';
      continue;
    }
    if (char === '\n') {
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  return rows;
}

function normalizeCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value).trim();
}

export function tableFromMatrix(
  matrix: unknown[][],
  fileType: string,
  sheetName: string | null = null,
): ParsedTable {
  const nonEmpty = matrix.filter(
    (row) => Array.isArray(row) && row.some((cell) => normalizeCell(cell) !== ''),
  );
  if (nonEmpty.length === 0) {
    throw new Error('The file has no readable rows.');
  }

  const rawHeaders = nonEmpty[0].map((cell, index) => normalizeCell(cell) || `Column ${index + 1}`);
  const columnCount = Math.min(rawHeaders.length, MAX_IMPORT_COLUMNS);
  const headers: string[] = [];
  const seen = new Map<string, number>();
  for (let index = 0; index < columnCount; index += 1) {
    const base = rawHeaders[index];
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    headers.push(count > 1 ? `${base} (${count})` : base);
  }

  const truncated = nonEmpty.length - 1 > MAX_IMPORT_ROWS;
  const rows = nonEmpty.slice(1, MAX_IMPORT_ROWS + 1).map((row) =>
    headers.map((_, index) => normalizeCell(row[index])),
  );

  return { headers, rows, sheetName, fileType, truncated };
}

export async function parseTabularFile(file: File): Promise<ParsedTable> {
  const name = file.name.toLowerCase();
  let fileType = 'CSV';
  if (name.endsWith('.xlsx')) fileType = 'XLSX';
  else if (name.endsWith('.xls')) fileType = 'XLS';
  else if (name.endsWith('.tsv')) fileType = 'TSV';
  else if (name.endsWith('.csv') || name.endsWith('.txt')) fileType = 'CSV';
  else {
    throw new Error('Unsupported file. Use .csv, .tsv, .xlsx or .xls.');
  }

  if (fileType === 'CSV' || fileType === 'TSV') {
    const text = await file.text();
    if (!text.trim()) throw new Error('The file is empty.');
    const matrix = parseCSVText(text, fileType === 'TSV' ? '\t' : ',');
    return tableFromMatrix(matrix, fileType, null);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('The workbook has no sheets.');
  const sheet = workbook.Sheets[sheetName];
  const raw = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  }) as unknown as unknown[][];
  return tableFromMatrix(raw, fileType, sheetName);
}

/** Parses amounts with currency symbols, thousands separators and parentheses negatives. */
export function parseAmount(input: string): number | null {
  if (!input) return null;
  let text = input.trim();
  if (!text) return null;

  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }

  text = text
    .replace(/[\u2212\u2013]/g, '-')
    .replace(/[^0-9.,+-]/g, '');
  if (!/[0-9]/.test(text)) return null;

  if (text.startsWith('+')) text = text.slice(1);
  if (text.startsWith('-')) {
    negative = !negative;
    text = text.slice(1);
  }
  if (text.endsWith('-')) {
    negative = !negative;
    text = text.slice(0, -1);
  }

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else {
      text = text.replace(/,/g, '');
    }
  } else if (lastComma >= 0) {
    const parts = text.split(',');
    const tail = parts[parts.length - 1];
    if (parts.length > 1 && tail.length === 3) {
      text = parts.join('');
    } else {
      text = parts.join('.');
    }
  } else if (lastDot >= 0) {
    const parts = text.split('.');
    const tail = parts[parts.length - 1];
    if (parts.length > 2 && tail.length === 3) {
      text = parts.join('');
    }
  }

  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return negative ? -Math.abs(value) : value;
}

function validISO(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function excelSerialToISO(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 20_000 || serial > 80_000) return null;
  const utc = Math.round((serial - 25_569) * 86_400_000);
  const date = new Date(utc);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

/** Parses ISO, D/M/Y, M/D/Y (disambiguated) and Excel serial dates. */
export function parseFlexibleDate(input: string): string | null {
  const text = input.trim();
  if (!text) return null;

  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text);
  if (iso) return validISO(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(text);
  if (dayFirst) {
    let year = Number(dayFirst[3]);
    if (year < 100) year += year > 70 ? 1900 : 2000;
    let day = Number(dayFirst[1]);
    let month = Number(dayFirst[2]);
    if (month > 12 && day <= 12) {
      const swap = day;
      day = month;
      month = swap;
    }
    return validISO(year, month, day);
  }

  if (/^\d{5}(\.\d+)?$/.test(text)) return excelSerialToISO(Number(text));

  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    const date = new Date(parsed);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  }
  return null;
}

export function detectColumnType(values: string[]): DatasetColumnType {
  const sample = values.filter((value) => value.trim() !== '').slice(0, 250);
  if (sample.length === 0) return 'string';

  const booleanHits = sample.filter((value) => /^(true|false|yes|no)$/i.test(value)).length;
  if (booleanHits / sample.length >= 0.9) return 'boolean';

  const dateHits = sample.filter((value) => parseFlexibleDate(value) !== null).length;
  const numberHits = sample.filter((value) => parseAmount(value) !== null).length;

  if (dateHits / sample.length >= 0.9 && numberHits / sample.length < 0.9) return 'date';
  if (numberHits / sample.length >= 0.9) return 'number';
  return 'string';
}

export function buildDatasetColumns(
  headers: string[],
  rows: string[][],
): DatasetColumn[] {
  return headers.map((header, index) => {
    const values = rows.map((row) => row[index] ?? '');
    return {
      key: `c${index}`,
      label: header,
      type: detectColumnType(values),
    };
  });
}

function convertCell(type: DatasetColumnType, value: string): string | number | boolean | null {
  if (value === '') return null;
  if (type === 'number') {
    const amount = parseAmount(value);
    return amount === null ? value : amount;
  }
  if (type === 'date') {
    return parseFlexibleDate(value) ?? value;
  }
  if (type === 'boolean') {
    return /^(true|yes)$/i.test(value);
  }
  return value;
}

export function buildDatasetFromTable(parsed: ParsedTable): {
  columns: DatasetColumn[];
  rows: DatasetRow[];
} {
  const columns = buildDatasetColumns(parsed.headers, parsed.rows);
  const rows = parsed.rows.map((values) => {
    const row: DatasetRow = {};
    columns.forEach((column, index) => {
      row[column.key] = convertCell(column.type, values[index] ?? '');
    });
    return row;
  });
  return { columns, rows };
}

export interface FinanceImportMapping {
  date: number;
  description: number;
  amount: number;
  category: number;
  type: number;
  project: number;
}

export interface FinanceImportDefaults {
  type: TransactionType;
  category: string;
  status: TransactionStatus;
}

export interface FinanceImportResult {
  transactions: TransactionInput[];
  issues: string[];
  skipped: number;
}

export function suggestFinanceMapping(headers: string[]): FinanceImportMapping {
  const find = (pattern: RegExp, exclude: number[] = []): number =>
    headers.findIndex((header, index) => !exclude.includes(index) && pattern.test(header));

  const date = find(/^(date|posted|posting|transaction date|period|day)$/i);
  const description = find(/description|memo|narrative|detail|vendor|payee|reference/i);
  const amount = find(/^(amount|total|value|sum|net|debit|credit)(\s|\(|$)/i);
  const category = find(/category|account|cost cent|gl|expense type|ledger/i);
  const type = find(/^(type|direction|dr\/cr|debit\/credit)$/i);
  const project = find(/project|job|engagement|client/i);

  return {
    date: date >= 0 ? date : 0,
    description: description >= 0 ? description : -1,
    amount: amount >= 0 ? amount : Math.min(1, headers.length - 1),
    category,
    type,
    project,
  };
}

function matchProject(text: string, projects: Project[]): string | null {
  const needle = text.trim().toLowerCase();
  if (!needle) return null;
  const exact = projects.find(
    (project) =>
      project.code.toLowerCase() === needle || project.name.toLowerCase() === needle,
  );
  if (exact) return exact.id;
  const partial = projects.find(
    (project) =>
      project.code.toLowerCase().includes(needle) || project.name.toLowerCase().includes(needle),
  );
  return partial ? partial.id : null;
}

function normalizeType(raw: string): TransactionType | null {
  const value = raw.trim().toLowerCase();
  if (!value) return null;
  if (/(income|credit|revenue|deposit|receipt|in\b)/.test(value)) return 'income';
  if (/(expense|debit|payment|withdraw|out\b|cost)/.test(value)) return 'expense';
  return null;
}

export function buildFinanceTransactions(
  parsed: ParsedTable,
  mapping: FinanceImportMapping,
  defaults: FinanceImportDefaults,
  projects: Project[],
): FinanceImportResult {
  const transactions: TransactionInput[] = [];
  const issues: string[] = [];
  let skipped = 0;

  parsed.rows.forEach((row, rowIndex) => {
    const line = rowIndex + 2;
    const dateText = mapping.date >= 0 ? row[mapping.date] ?? '' : '';
    const amountText = mapping.amount >= 0 ? row[mapping.amount] ?? '' : '';

    const date = parseFlexibleDate(dateText);
    const signedAmount = parseAmount(amountText);

    if (!date) {
      skipped += 1;
      if (issues.length < 12) issues.push(`Line ${line}: unrecognized date "${dateText}".`);
      return;
    }
    if (signedAmount === null || signedAmount === 0) {
      skipped += 1;
      if (issues.length < 12) issues.push(`Line ${line}: amount is missing or zero.`);
      return;
    }

    const rawType = mapping.type >= 0 ? row[mapping.type] ?? '' : '';
    let type: TransactionType;
    if (rawType.trim()) {
      type = normalizeType(rawType) ?? defaults.type;
    } else if (signedAmount < 0) {
      type = 'expense';
    } else {
      type = defaults.type;
    }

    const description =
      (mapping.description >= 0 ? row[mapping.description] ?? '' : '').trim() ||
      `Imported ${type}`;
    const category =
      (mapping.category >= 0 ? row[mapping.category] ?? '' : '').trim() ||
      defaults.category ||
      'Other';
    const projectText = mapping.project >= 0 ? row[mapping.project] ?? '' : '';

    transactions.push({
      projectId: projectText.trim() ? matchProject(projectText, projects) : null,
      type,
      category,
      amount: Math.round(Math.abs(signedAmount) * 100) / 100,
      date,
      description: description.slice(0, 160),
      status: defaults.status,
      reference: `IMP-${String(rowIndex + 1).padStart(4, '0')}`,
    });
  });

  if (transactions.length === 0) {
    issues.unshift('No valid transactions were found. Check the column mapping and date/amount formats.');
  }

  return { transactions, issues, skipped };
}

export function clampMappingIndex(index: number, headerCount: number): number {
  return headerCount > 0 ? clamp(index, -1, headerCount - 1) : -1;
}
