import { useEffect, useState, type ReactNode } from 'react';
import { todayISO } from '../lib/date';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSACTION_STATUSES,
  transactionStatusLabel,
} from '../lib/labels';
import { categoriesOf } from '../lib/finance';
import { useAppState, useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import type { Transaction, TransactionStatus, TransactionType } from '../lib/types';
import { Button, Field, Input, Modal, Select, Textarea } from './ui';

interface FormState {
  type: TransactionType;
  projectId: string;
  category: string;
  amount: string;
  date: string;
  status: TransactionStatus;
  description: string;
  reference: string;
}

const emptyForm = (): FormState => ({
  type: 'expense',
  projectId: '',
  category: 'Contractors',
  amount: '',
  date: todayISO(),
  status: 'pending',
  description: '',
  reference: '',
});

export function TransactionFormModal({
  open,
  onClose,
  transaction,
  defaultProjectId,
}: {
  open: boolean;
  onClose: () => void;
  transaction?: Transaction | null;
  defaultProjectId?: string;
}): ReactNode {
  const state = useAppState();
  const store = useStore();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (transaction) {
      setForm({
        type: transaction.type,
        projectId: transaction.projectId ?? '',
        category: transaction.category,
        amount: String(transaction.amount),
        date: transaction.date,
        status: transaction.status,
        description: transaction.description,
        reference: transaction.reference,
      });
    } else {
      setForm({
        ...emptyForm(),
        projectId: defaultProjectId ?? '',
        category: 'Contractors',
      });
    }
    setErrors({});
  }, [open, transaction, defaultProjectId]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const categories = Array.from(
    new Set([
      ...(form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES),
      ...categoriesOf(state.transactions),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const submit = () => {
    const nextErrors: Record<string, string> = {};
    if (!form.amount || Number.isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
      nextErrors.amount = 'Enter an amount greater than zero.';
    }
    if (!form.date) nextErrors.date = 'Choose a date.';
    if (!form.description.trim()) nextErrors.description = 'Add a short description.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const values = {
      type: form.type,
      projectId: form.projectId || null,
      category: form.category.trim() || 'Other',
      amount: Math.abs(Number(form.amount)),
      date: form.date,
      status: form.status,
      description: form.description.trim(),
      reference: form.reference.trim(),
    };

    if (transaction) {
      store.updateTransaction(transaction.id, values);
      toast({ title: 'Transaction updated', description: values.description, tone: 'success' });
    } else {
      store.addTransaction(values);
      toast({ title: 'Transaction recorded', description: values.description, tone: 'success' });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? 'Edit transaction' : 'Record transaction'}
      description="Every entry flows into project, portfolio and cash-flow intelligence."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            {transaction ? 'Save transaction' : 'Add transaction'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-ink-900 p-1">
            {(['income', 'expense'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => update('type', type)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium capitalize transition ${
                  form.type === type
                    ? type === 'income'
                      ? 'bg-mint-500/15 text-mint-300'
                      : 'bg-coral-500/15 text-coral-300'
                    : 'text-mist-400 hover:text-mist-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Status">
          <Select
            value={form.status}
            onChange={(event) => update('status', event.target.value as TransactionStatus)}
          >
            {TRANSACTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {transactionStatusLabel[status]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount" error={errors.amount} hint="Always stored as a positive value.">
          <Input
            type="number"
            min={0}
            step={0.01}
            value={form.amount}
            onChange={(event) => update('amount', event.target.value)}
            placeholder="0.00"
            className="num"
            autoFocus
          />
        </Field>
        <Field label="Date" error={errors.date}>
          <Input
            type="date"
            value={form.date}
            onChange={(event) => update('date', event.target.value)}
          />
        </Field>
        <Field label="Category">
          <Input
            list="transaction-categories"
            value={form.category}
            onChange={(event) => update('category', event.target.value)}
          />
          <datalist id="transaction-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </Field>
        <Field label="Project" hint="Leave unassigned for operating overheads.">
          <Select
            value={form.projectId}
            onChange={(event) => update('projectId', event.target.value)}
          >
            <option value="">Unassigned</option>
            {state.projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.code} · {project.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Description" error={errors.description} className="sm:col-span-2">
          <Textarea
            rows={2}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder="What is this entry for?"
          />
        </Field>
        <Field label="Reference" hint="Invoice, claim or ledger reference." className="sm:col-span-2">
          <Input
            value={form.reference}
            onChange={(event) => update('reference', event.target.value)}
            placeholder="INV-104-4"
            className="num"
          />
        </Field>
      </div>
    </Modal>
  );
}
