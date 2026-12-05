import { useEffect, useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { toast } from '../lib/toast';
import { clamp } from '../lib/utils';
import type { Decision } from '../lib/types';
import { Button, Field, IconButton, Input, Modal, Textarea } from './ui';

interface CriterionDraft {
  id: string;
  label: string;
  weight: string;
}

interface OptionDraft {
  id: string;
  label: string;
  scores: number[];
}

let draftCounter = 0;
const nextId = (prefix: string) => {
  draftCounter += 1;
  return `${prefix}-${draftCounter}`;
};

const initialCriteria = (): CriterionDraft[] => [
  { id: nextId('crit'), label: 'Total cost', weight: '5' },
  { id: nextId('crit'), label: 'Time to value', weight: '3' },
  { id: nextId('crit'), label: 'Team fit', weight: '3' },
];

const initialOptions = (count: number): OptionDraft[] => [
  {
    id: nextId('opt'),
    label: 'Option A',
    scores: Array.from({ length: count }, () => 5),
  },
  {
    id: nextId('opt'),
    label: 'Option B',
    scores: Array.from({ length: count }, () => 5),
  },
];

export function DecisionCreateModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: (decisionId: string) => void;
}): ReactNode {
  const store = useStore();
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [notes, setNotes] = useState('');
  const [criteria, setCriteria] = useState<CriterionDraft[]>(initialCriteria);
  const [options, setOptions] = useState<OptionDraft[]>(() => initialOptions(3));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const defaults = initialCriteria();
    setTitle('');
    setQuestion('');
    setNotes('');
    setCriteria(defaults);
    setOptions(initialOptions(defaults.length));
    setError('');
  }, [open]);

  const addCriterion = () => {
    setCriteria((current) => [
      ...current,
      { id: nextId('crit'), label: '', weight: '3' },
    ]);
    setOptions((current) =>
      current.map((option) => ({ ...option, scores: [...option.scores, 5] })),
    );
  };

  const removeCriterion = (index: number) => {
    if (criteria.length <= 1) return;
    setCriteria((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setOptions((current) =>
      current.map((option) => ({
        ...option,
        scores: option.scores.filter((_, scoreIndex) => scoreIndex !== index),
      })),
    );
  };

  const updateCriterion = (index: number, patch: Partial<CriterionDraft>) => {
    setCriteria((current) =>
      current.map((criterion, itemIndex) =>
        itemIndex === index ? { ...criterion, ...patch } : criterion,
      ),
    );
  };

  const addOption = () => {
    setOptions((current) => [
      ...current,
      {
        id: nextId('opt'),
        label: `Option ${String.fromCharCode(65 + current.length)}`,
        scores: Array.from({ length: criteria.length }, () => 5),
      },
    ]);
  };

  const removeOption = (index: number) => {
    if (options.length <= 1) return;
    setOptions((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const updateOption = (index: number, patch: Partial<OptionDraft>) => {
    setOptions((current) =>
      current.map((option, itemIndex) => (itemIndex === index ? { ...option, ...patch } : option)),
    );
  };

  const setScore = (optionIndex: number, criterionIndex: number, value: number) => {
    setOptions((current) =>
      current.map((option, itemIndex) =>
        itemIndex === optionIndex
          ? {
              ...option,
              scores: option.scores.map((score, scoreIndex) =>
                scoreIndex === criterionIndex ? clamp(value || 1, 1, 10) : score,
              ),
            }
          : option,
      ),
    );
  };

  const submit = () => {
    if (!title.trim()) {
      setError('Name the decision.');
      return;
    }
    if (criteria.some((criterion) => !criterion.label.trim())) {
      setError('Every criterion needs a label.');
      return;
    }
    if (options.some((option) => !option.label.trim())) {
      setError('Every option needs a label.');
      return;
    }
    const decision: Decision = store.addDecision({
      title,
      question,
      notes,
      criteria: criteria.map((criterion) => ({
        label: criterion.label,
        weight: clamp(Number(criterion.weight) || 1, 1, 10),
      })),
      options: options.map((option) => ({ label: option.label, scores: option.scores })),
    });
    toast({
      title: 'Decision created',
      description: 'Score the options to see the weighted ranking.',
      tone: 'success',
    });
    onCreated?.(decision.id);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New decision"
      description="Define the criteria and options, then score each option from 1 to 10."
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            Create decision
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {error ? (
          <p className="rounded-lg border border-coral-500/30 bg-coral-500/10 px-3 py-2 text-xs text-coral-300">
            {error}
          </p>
        ) : null}
        <Field label="Decision title">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Q1 analytics warehouse"
            autoFocus
          />
        </Field>
        <Field label="Question" hint="The specific choice that has to be made.">
          <Input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Which option should we commit to?"
          />
        </Field>
        <Field label="Context & notes">
          <Textarea
            rows={2}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Constraints, assumptions, what would change the answer…"
          />
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
              Criteria
            </h3>
            <Button size="sm" variant="ghost" onClick={addCriterion}>
              <Plus className="h-3.5 w-3.5" />
              Add criterion
            </Button>
          </div>
          <div className="space-y-2">
            {criteria.map((criterion, index) => (
              <div key={criterion.id} className="flex items-center gap-2">
                <Input
                  value={criterion.label}
                  onChange={(event) => updateCriterion(index, { label: event.target.value })}
                  placeholder={`Criterion ${index + 1}`}
                />
                <div className="w-28 shrink-0">
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={criterion.weight}
                    onChange={(event) => updateCriterion(index, { weight: event.target.value })}
                    className="num"
                    aria-label={`Weight for criterion ${index + 1}`}
                  />
                </div>
                <IconButton
                  label="Remove criterion"
                  onClick={() => removeCriterion(index)}
                  disabled={criteria.length <= 1}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-mist-500">
            Weight 1–10. Weights are normalized; scores are entered per option below.
          </p>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-mist-400">
              Options
            </h3>
            <Button size="sm" variant="ghost" onClick={addOption}>
              <Plus className="h-3.5 w-3.5" />
              Add option
            </Button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-ink-900 text-[10px] uppercase tracking-wider text-mist-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Option</th>
                  {criteria.map((criterion) => (
                    <th key={criterion.id} className="px-2 py-2 text-center font-semibold">
                      {criterion.label || '—'}
                    </th>
                  ))}
                  <th className="w-10 px-1 py-2" />
                </tr>
              </thead>
              <tbody>
                {options.map((option, optionIndex) => (
                  <tr key={option.id} className="border-t border-line-soft">
                    <td className="px-3 py-2">
                      <Input
                        value={option.label}
                        onChange={(event) =>
                          updateOption(optionIndex, { label: event.target.value })
                        }
                        placeholder={`Option ${optionIndex + 1}`}
                      />
                    </td>
                    {criteria.map((criterion, criterionIndex) => (
                      <td key={criterion.id} className="px-1.5 py-2">
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          value={option.scores[criterionIndex] ?? 5}
                          onChange={(event) =>
                            setScore(optionIndex, criterionIndex, Number(event.target.value))
                          }
                          className="num w-16 text-center"
                          aria-label={`${option.label} — ${criterion.label || 'criterion'} score`}
                        />
                      </td>
                    ))}
                    <td className="px-1 py-2">
                      <IconButton
                        label="Remove option"
                        onClick={() => removeOption(optionIndex)}
                        disabled={options.length <= 1}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </IconButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Modal>
  );
}
