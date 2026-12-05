import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  chosenOption,
  decisionReadiness,
  decisionTieRisk,
  dominanceColumn,
  optionBreakdown,
  rankedOptions,
} from '../lib/decisions';
import {
  decisionStatusLabel,
  decisionStatusTone,
} from '../lib/labels';
import { formatPercent } from '../lib/format';
import { useAppState, useStore } from '../store/AppStore';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  PageHeader,
  ProgressBar,
  Textarea,
} from '../components/ui';
import { HBarList } from '../components/charts';
import { DecisionCreateModal } from '../components/DecisionCreateModal';
import type { Decision } from '../lib/types';

const CHART_TONES = ['#9d8fff', '#4ae3a2', '#ffc857', '#63c7ff', '#ff8a8a'];

function DecisionCard({
  decision,
  active,
  onSelect,
}: {
  decision: Decision;
  active: boolean;
  onSelect: () => void;
}): ReactNode {
  const ranked = rankedOptions(decision);
  const readiness = decisionReadiness(decision);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-xl border p-3 text-left transition ${
        active
          ? 'border-volt-500/40 bg-volt-500/[0.07]'
          : 'border-line bg-ink-900/40 hover:border-line-strong hover:bg-ink-850'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-mist-100">
          {decision.title}
        </p>
        <Badge tone={decisionStatusTone[decision.status]}>
          {decisionStatusLabel[decision.status]}
        </Badge>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <ProgressBar value={readiness * 100} size="sm" tone={readiness >= 0.7 ? 'mint' : 'sky'} />
        <span className="w-8 shrink-0 text-right text-[9px] text-mist-500">
          {formatPercent(readiness)}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between text-[10px] text-mist-500">
        <span>{decision.options.length} options · {decision.criteria.length} criteria</span>
        {ranked[0] ? (
          <span className="num font-medium text-volt-300">{ranked[0].score}</span>
        ) : null}
      </div>
    </button>
  );
}

function DecisionWorkspace({ decision }: { decision: Decision }): ReactNode {
  const store = useStore();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(decision.title);
  const [question, setQuestion] = useState(decision.question);
  const [notes, setNotes] = useState(decision.notes);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    setEditing(false);
    setTitle(decision.title);
    setQuestion(decision.question);
    setNotes(decision.notes);
  }, [decision.id, decision.title, decision.question, decision.notes]);

  const ranked = rankedOptions(decision);
  const readiness = decisionReadiness(decision);
  const tie = decisionTieRisk(decision);
  const dominant = dominanceColumn(decision);
  const chosen = chosenOption(decision);

  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={decisionStatusTone[decision.status]} dot>
              {decisionStatusLabel[decision.status]}
            </Badge>
            {chosen ? (
              <Badge tone="mint" dot>
                Chosen: {chosen.label}
              </Badge>
            ) : null}
            <Badge tone="neutral">{decision.criteria.length} criteria</Badge>
            <Badge tone="neutral">{decision.options.length} options</Badge>
          </div>
          <div className="flex items-center gap-1">
            <IconButton label="Edit decision details" onClick={() => setEditing((current) => !current)}>
              <Pencil className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Delete decision"
              onClick={() => setDeleteOpen(true)}
              className="hover:text-coral-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>

        {editing ? (
          <div className="mt-4 space-y-3">
            <Field label="Title">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </Field>
            <Field label="Question">
              <Input value={question} onChange={(event) => setQuestion(event.target.value)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  store.updateDecisionTitle(decision.id, title, question);
                  setEditing(false);
                }}
              >
                Save details
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3">
            <h2 className="text-xl font-semibold tracking-tight text-mist-50">{decision.title}</h2>
            {decision.question ? (
              <p className="mt-1 text-xs leading-relaxed text-mist-400">{decision.question}</p>
            ) : null}
          </div>
        )}

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-mist-400">Scoring completeness</span>
            <span className="num text-mist-100">{formatPercent(readiness)}</span>
          </div>
          <ProgressBar value={readiness * 100} tone={readiness >= 0.7 ? 'mint' : 'sky'} size="sm" />
        </div>

        {ranked[0] ? (
          <div className="mt-4 rounded-xl border border-volt-500/25 bg-gradient-to-br from-volt-500/[0.1] to-ink-850 p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-volt-300">
              <Scale className="h-3 w-3" />
              Recommendation
            </p>
            <p className="mt-1.5 text-base font-semibold text-mist-50">{ranked[0].option.label}</p>
            <p className="num mt-0.5 text-[11px] text-mist-400">
              Weighted score {ranked[0].score}/100
              {ranked[1]
                ? ` · ${(ranked[0].score - ranked[1].score).toFixed(1)} pts ahead of ${ranked[1].option.label}`
                : ' · only option'}
            </p>
            {tie ? (
              <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-200">
                <AlertTriangle className="h-3 w-3" />
                The top two options are within 2 points — avoid deciding from scores alone.
              </p>
            ) : null}
            {dominant ? (
              <p className="mt-1 text-[10px] text-mist-500">
                Dominates on “{dominant}”.
              </p>
            ) : null}
          </div>
        ) : null}

        {chosen ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-mint-500/25 bg-mint-500/[0.06] px-3 py-2.5 text-[11px] text-mint-200">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            Recorded choice: {chosen.label}. Reopen to keep modelling.
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => store.setDecisionChoice(decision.id, null)}
            >
              Reopen
            </Button>
          </div>
        ) : null}
      </Card>

      <Card>
        <CardHeader
          title="Weighted scoring matrix"
          description="Scores are 1–10 per criterion; scroll horizontally to edit every weight."
          actions={
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => store.addCriterion(decision.id, '', 3)}
              >
                <Plus className="h-3 w-3" />
                Criterion
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => store.addOption(decision.id, `Option ${decision.options.length + 1}`)}
              >
                <Plus className="h-3 w-3" />
                Option
              </Button>
            </div>
          }
        />
        <div className="mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead className="bg-ink-900 text-[10px] uppercase tracking-wider text-mist-500">
              <tr>
                <th className="min-w-[160px] px-3 py-2 font-semibold">Option</th>
                <th className="w-[56px] px-2 py-2 text-right font-semibold">Score</th>
                <th className="w-[84px] px-2 py-2" />
                {decision.criteria.map((criterion) => (
                  <th key={criterion.id} className="min-w-[185px] px-2 py-2 font-semibold">
                    <div className="space-y-1.5">
                      <Input
                        value={criterion.label}
                        onChange={(event) =>
                          store.updateCriterion(decision.id, criterion.id, {
                            label: event.target.value,
                          })
                        }
                        className="h-7 min-w-0 px-1.5 py-1 text-[10px] normal-case tracking-normal"
                        aria-label="Criterion label"
                      />
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          value={criterion.weight}
                          onChange={(event) =>
                            store.updateCriterion(decision.id, criterion.id, {
                              weight: Number(event.target.value),
                            })
                          }
                          className="num h-7 w-12 px-1 py-1 text-center text-[10px]"
                          aria-label={`Weight for ${criterion.label}`}
                        />
                        <span className="text-[8px] font-medium normal-case tracking-normal text-mist-500">
                          weight
                        </span>
                        <IconButton
                          label={`Remove ${criterion.label}`}
                          onClick={() => store.removeCriterion(decision.id, criterion.id)}
                          disabled={decision.criteria.length <= 1}
                          className="ml-auto h-6 w-6"
                        >
                          <Trash2 className="h-3 w-3" />
                        </IconButton>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {decision.options.map((option) => {
                const rankedOption = ranked.find((item) => item.option.id === option.id);
                const isChosen = decision.chosenOptionId === option.id;
                return (
                  <tr key={option.id} className="border-t border-line-soft">
                    <td className="min-w-[160px] px-3 py-2">
                      <Input
                        value={option.label}
                        onChange={(event) =>
                          store.updateOptionLabel(decision.id, option.id, event.target.value)
                        }
                        className="h-8 min-w-[160px] py-1 text-[11px]"
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <span
                        className={`num inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                          rankedOption?.rank === 1
                            ? 'border-volt-500/35 bg-volt-500/10 text-volt-200'
                            : 'border-line text-mist-400'
                        }`}
                      >
                        {rankedOption?.score ?? 0}
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      {isChosen ? (
                        <Badge tone="mint">Chosen</Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => store.setDecisionChoice(decision.id, option.id)}
                        >
                          Choose
                        </Button>
                      )}
                    </td>
                    {decision.criteria.map((criterion) => (
                      <td key={criterion.id} className="px-1.5 py-2">
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          value={option.scores[criterion.id] ?? 5}
                          onChange={(event) =>
                            store.setOptionScore(
                              decision.id,
                              option.id,
                              criterion.id,
                              Number(event.target.value),
                            )
                          }
                          className="num h-8 w-16 px-1 py-1 text-center"
                          aria-label={`${option.label} — ${criterion.label}`}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {decision.options.map((option, index) => (
            <div
              key={option.id}
              className="rounded-xl border border-line-soft bg-ink-900/50 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[11px] font-semibold text-mist-100">
                  {option.label}
                </p>
                <span className="num text-[10px] text-mist-500">
                  rank {ranked.find((item) => item.option.id === option.id)?.rank}
                </span>
              </div>
              <div className="mt-2 space-y-1.5">
                {optionBreakdown(decision, option).map((entry) => (
                  <div key={entry.criterion.id} className="flex items-center gap-2">
                    <span className="w-28 shrink-0 text-[9px] leading-tight text-mist-500">
                      {entry.criterion.label}
                    </span>
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-ink-700">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${entry.score * 10}%`,
                          backgroundColor: CHART_TONES[index % CHART_TONES.length],
                        }}
                      />
                    </div>
                    <span className="num w-6 shrink-0 text-right text-[9px] text-mist-500">
                      {entry.score}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Ranking" description="Weighted scores across all options." />
          <div className="mt-4">
            <HBarList
              items={ranked.map((item, index) => ({
                label: item.option.label,
                value: item.score,
                color: CHART_TONES[index % CHART_TONES.length],
                detail: `#${item.rank}`,
              }))}
              maxValue={100}
              formatValue={(value) => `${value}/100`}
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Decision notes"
            description="Context that would change the answer."
            actions={
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  store.updateDecisionNotes(decision.id, notes);
                }}
              >
                Save notes
              </Button>
            }
          />
          <div className="mt-3">
            <Textarea
              rows={8}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Assumptions, constraints, the condition under which this recommendation changes…"
            />
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete decision?"
        message={`"${decision.title}" and all of its scoring will be permanently removed.`}
        confirmLabel="Delete decision"
        onConfirm={() => store.deleteDecision(decision.id)}
      />
    </div>
  );
}

export default function DecisionLab(): ReactNode {
  const state = useAppState();
  const [params, setParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);

  const requested = params.get('decision');
  const selected =
    state.decisions.find((decision) => decision.id === requested) ??
    state.decisions[0] ??
    null;

  const summary = useMemo(() => {
    const open = state.decisions.filter((decision) => decision.status !== 'decided').length;
    const decided = state.decisions.length - open;
    return { open, decided };
  }, [state.decisions]);

  return (
    <div>
      <PageHeader
        eyebrow="Decision intelligence"
        title="Decision Lab"
        description="Score options against weighted criteria, record the choice and keep the rationale attached."
        actions={
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New decision
          </Button>
        }
      />

      {state.decisions.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<Scale className="h-5 w-5" />}
            title="No decisions yet"
            description="Build your first decision with weighted criteria, then let the scoring rank the options."
            action={
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create decision
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[300px_1fr]">
          <div className="min-w-0 space-y-3">
            <div className="flex items-center justify-between px-1 text-[11px] text-mist-500">
              <span>{state.decisions.length} decisions</span>
              <span>
                {summary.open} open · {summary.decided} decided
              </span>
            </div>
            <div className="space-y-2">
              {state.decisions.map((decision) => (
                <DecisionCard
                  key={decision.id}
                  decision={decision}
                  active={decision.id === selected?.id}
                  onSelect={() => {
                    const next = new URLSearchParams(params);
                    next.set('decision', decision.id);
                    setParams(next, { replace: true });
                  }}
                />
              ))}
            </div>
            <div className="rounded-xl border border-line-soft bg-ink-900/40 p-3 text-[10px] leading-relaxed text-mist-500">
              A decision is a record, not a spreadsheet: scores, weights, the recommendation and
              the final choice stay attached to the workspace.
            </div>
          </div>

          {selected ? <DecisionWorkspace decision={selected} /> : null}
        </div>
      )}

      <DecisionCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(decisionId) => {
          const next = new URLSearchParams(params);
          next.set('decision', decisionId);
          setParams(next, { replace: true });
        }}
      />
    </div>
  );
}
