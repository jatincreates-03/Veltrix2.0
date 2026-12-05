import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import {
  buildFinanceTransactions,
  parseTabularFile,
  suggestFinanceMapping,
  type FinanceImportDefaults,
  type FinanceImportMapping,
  type ParsedTable,
} from '../lib/import';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_STATUSES,
  transactionStatusLabel,
} from '../lib/labels';
import { formatCurrency } from '../lib/format';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import type { TransactionStatus, TransactionType } from '../lib/types';
import { Badge, Button, Field, Input, InfoCallout, Modal, Select } from './ui';

const mappingFields: Array<{ key: keyof FinanceImportMapping; label: string; hint: string }> = [
  { key: 'date', label: 'Date column', hint: 'Required' },
  { key: 'amount', label: 'Amount column', hint: 'Required' },
  { key: 'description', label: 'Description column', hint: 'Optional' },
  { key: 'category', label: 'Category column', hint: 'Optional' },
  { key: 'type', label: 'Type column', hint: 'Optional' },
  { key: 'project', label: 'Project column', hint: 'Optional' },
];

export function FinanceImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): ReactNode {
  const state = useAppState();
  const store = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<FinanceImportMapping>({
    date: 0,
    description: -1,
    amount: 1,
    category: -1,
    type: -1,
    project: -1,
  });
  const [defaults, setDefaults] = useState<FinanceImportDefaults>({
    type: 'expense',
    category: 'Other',
    status: 'cleared',
  });

  const result = useMemo(() => {
    if (!parsed) return null;
    return buildFinanceTransactions(parsed, mapping, defaults, state.projects);
  }, [parsed, mapping, defaults, state.projects]);

  const reset = () => {
    setBusy(false);
    setError('');
    setFileName('');
    setParsed(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const table = await parseTabularFile(file);
      setParsed(table);
      setFileName(file.name);
      setMapping(suggestFinanceMapping(table.headers));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be read.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const confirmImport = () => {
    if (!result || result.transactions.length === 0) return;
    const count = store.importTransactions(result.transactions);
    toast({
      title: `${count} transactions imported`,
      description: 'Dates, amounts and project links were validated before posting.',
      tone: 'success',
    });
    close();
  };

  const currency = state.workspace.currency;
  const locale = state.workspace.locale;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import transactions"
      description="Bring a bank export or ledger extract into the finance suite. Nothing is posted until you confirm."
      size="xl"
      footer={
        parsed ? (
          <>
            <Button variant="ghost" onClick={() => setParsed(null)}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Change file
            </Button>
            <Button
              variant="primary"
              onClick={confirmImport}
              disabled={!result || result.transactions.length === 0}
            >
              Import {result?.transactions.length ?? 0} transactions
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
        )
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.tsv,.xlsx,.xls"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {error ? (
        <div className="mb-4">
          <InfoCallout tone="coral" title="Import problem">
            {error}
          </InfoCallout>
        </div>
      ) : null}

      {!parsed ? (
        <div className="space-y-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-ink-900/60 px-6 py-10 text-center transition hover:border-volt-500/50 hover:bg-ink-850 disabled:opacity-60"
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-ink-800 text-volt-300">
              <UploadCloud className="h-5 w-5" />
            </span>
            <span className="text-sm font-medium text-mist-100">
              {busy ? 'Reading file…' : 'Choose a CSV, TSV or Excel file'}
            </span>
            <span className="mt-1 text-xs text-mist-400">
              Up to 3,000 rows. Column types are detected automatically.
            </span>
          </button>
          <InfoCallout tone="sky" title="How amounts are interpreted">
            A mapped type column wins. Without one, negative amounts are treated as expenses and
            positive amounts follow the default type below. Nothing is written until you confirm.
          </InfoCallout>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-ink-900/60 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-ink-800 text-mint-300">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <div>
                <p className="max-w-[380px] truncate text-xs font-medium text-mist-100">
                  {fileName}
                </p>
                <p className="text-[10px] text-mist-500">
                  {parsed.fileType} · {parsed.rows.length} rows · {parsed.headers.length} columns
                  {parsed.sheetName ? ` · sheet “${parsed.sheetName}”` : ''}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setParsed(null)}>
              <X className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>

          {parsed.truncated ? (
            <InfoCallout tone="amber" title="Row limit applied">
              Only the first 3,000 rows will be imported.
            </InfoCallout>
          ) : null}

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
              Map columns
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {mappingFields.map((field) => (
                <Field key={field.key} label={field.label} hint={field.hint}>
                  <Select
                    value={mapping[field.key]}
                    onChange={(event) =>
                      setMapping((current) => ({
                        ...current,
                        [field.key]: Number(event.target.value),
                      }))
                    }
                  >
                    <option value={-1}>Not mapped</option>
                    {parsed.headers.map((header, index) => (
                      <option key={`${header}-${index}`} value={index}>
                        {header}
                      </option>
                    ))}
                  </Select>
                </Field>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
              Defaults for unmapped values
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Default type">
                <Select
                  value={defaults.type}
                  onChange={(event) =>
                    setDefaults((current) => ({
                      ...current,
                      type: event.target.value as TransactionType,
                    }))
                  }
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </Select>
              </Field>
              <Field label="Default category">
                <Input
                  list="finance-import-categories"
                  value={defaults.category}
                  onChange={(event) =>
                    setDefaults((current) => ({ ...current, category: event.target.value }))
                  }
                />
                <datalist id="finance-import-categories">
                  {[...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((category) => (
                    <option key={category} value={category} />
                  ))}
                </datalist>
              </Field>
              <Field label="Default status">
                <Select
                  value={defaults.status}
                  onChange={(event) =>
                    setDefaults((current) => ({
                      ...current,
                      status: event.target.value as TransactionStatus,
                    }))
                  }
                >
                  {TRANSACTION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {transactionStatusLabel[status]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>

          {result && result.issues.length > 0 ? (
            <InfoCallout tone="amber" title="Rows that will be skipped">
              <ul className="list-inside list-disc space-y-0.5">
                {result.issues.slice(0, 6).map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </InfoCallout>
          ) : null}

          {result ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
                  Preview
                </h3>
                <Badge tone={result.transactions.length > 0 ? 'mint' : 'coral'}>
                  {result.transactions.length} valid · {result.skipped} skipped
                </Badge>
              </div>
              <div className="overflow-hidden rounded-xl border border-line">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-ink-900 text-[10px] uppercase tracking-wider text-mist-500">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Date</th>
                        <th className="px-3 py-2 font-semibold">Description</th>
                        <th className="px-3 py-2 font-semibold">Type</th>
                        <th className="px-3 py-2 text-right font-semibold">Amount</th>
                        <th className="px-3 py-2 font-semibold">Category</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.transactions.slice(0, 6).map((transaction, index) => (
                        <tr
                          key={`${transaction.reference}-${index}`}
                          className="border-t border-line-soft text-mist-300"
                        >
                          <td className="num whitespace-nowrap px-3 py-2">{transaction.date}</td>
                          <td className="max-w-[220px] truncate px-3 py-2">
                            {transaction.description}
                          </td>
                          <td className="px-3 py-2 capitalize">{transaction.type}</td>
                          <td className="num px-3 py-2 text-right text-mist-100">
                            {formatCurrency(transaction.amount, currency, locale, 2)}
                          </td>
                          <td className="px-3 py-2">{transaction.category}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {result.transactions.length === 0 ? (
                <p className="mt-2 text-[11px] text-coral-300">
                  Map a valid date and amount column to continue.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
