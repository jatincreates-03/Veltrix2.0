import { describe, expect, it } from 'vitest';
import {
  chosenOption,
  decisionReadiness,
  decisionTieRisk,
  dominanceColumn,
  optionScore,
  rankedOptions,
} from './decisions';
import type { Decision } from './types';

let seq = 0;

function makeDecision(
  criteria: Array<{ label: string; weight: number }>,
  options: Array<{ label: string; scores: number[] }>,
): Decision {
  seq += 1;
  const builtCriteria = criteria.map((criterion) => ({
    id: `crit-${seq}-${criterion.label}`,
    label: criterion.label,
    weight: criterion.weight,
  }));
  const builtOptions = options.map((option) => ({
    id: `opt-${seq}-${option.label}`,
    label: option.label,
    scores: Object.fromEntries(
      builtCriteria.map((criterion, index) => [criterion.id, option.scores[index] ?? 5]),
    ),
  }));
  return {
    id: `dec-${seq}`,
    title: 'Warehouse choice',
    question: 'Which option?',
    criteria: builtCriteria,
    options: builtOptions,
    status: 'draft',
    chosenOptionId: null,
    notes: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('weighted decision scoring', () => {
  it('normalizes weights and returns a 0–100 weighted score', () => {
    const decision = makeDecision(
      [
        { label: 'Cost', weight: 5 },
        { label: 'Speed', weight: 3 },
      ],
      [
        { label: 'Snowflake', scores: [10, 5] },
        { label: 'BigQuery', scores: [5, 10] },
      ],
    );
    expect(optionScore(decision, decision.options[0])).toBe(81.3);
    expect(optionScore(decision, decision.options[1])).toBe(68.8);
    expect(rankedOptions(decision)[0].option.label).toBe('Snowflake');
    expect(rankedOptions(decision)[0].rank).toBe(1);
    expect(rankedOptions(decision)[1].rank).toBe(2);
    expect(decisionTieRisk(decision)).toBe(false);
  });

  it('flags a tie when the top two are within two points', () => {
    const decision = makeDecision(
      [{ label: 'Cost', weight: 5 }],
      [
        { label: 'A', scores: [5] },
        { label: 'B', scores: [5] },
      ],
    );
    expect(rankedOptions(decision)[0].score).toBe(50);
    expect(decisionTieRisk(decision)).toBe(true);
  });

  it('reports completeness of the scoring matrix', () => {
    const decision = makeDecision(
      [
        { label: 'Cost', weight: 5 },
        { label: 'Speed', weight: 3 },
      ],
      [
        { label: 'A', scores: [4, 7] },
        { label: 'B', scores: [2, 3] },
      ],
    );
    expect(decisionReadiness(decision)).toBe(1);
    expect(
      decisionReadiness({
        ...decision,
        options: [{ ...decision.options[0], scores: {} }, decision.options[1]],
      }),
    ).toBe(0.5);
    expect(decisionReadiness({ ...decision, criteria: [] })).toBe(0);
  });

  it('records a chosen option', () => {
    const decision = makeDecision(
      [{ label: 'Cost', weight: 5 }],
      [
        { label: 'A', scores: [9] },
        { label: 'B', scores: [4] },
      ],
    );
    expect(chosenOption(decision)).toBeNull();
    const chosen = { ...decision, chosenOptionId: decision.options[1].id };
    expect(chosenOption(chosen)?.label).toBe('B');
  });

  it('detects a dominant criterion column', () => {
    const decision = makeDecision(
      [
        { label: 'Cost', weight: 5 },
        { label: 'Speed', weight: 3 },
      ],
      [
        { label: 'A', scores: [10, 2] },
        { label: 'B', scores: [4, 10] },
      ],
    );
    expect(dominanceColumn(decision)).toBe('Cost');
    const tied = makeDecision(
      [{ label: 'Cost', weight: 5 }],
      [
        { label: 'A', scores: [4] },
        { label: 'B', scores: [4] },
      ],
    );
    expect(dominanceColumn(tied)).toBeNull();
    const noCriteria = makeDecision(
      [],
      [
        { label: 'A', scores: [] },
        { label: 'B', scores: [] },
      ],
    );
    expect(dominanceColumn(noCriteria)).toBeNull();
  });
});
