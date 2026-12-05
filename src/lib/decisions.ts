import { clamp, round } from './utils';
import type {
  Decision,
  DecisionCriterion,
  DecisionOption,
} from './types';

export interface CriterionScore {
  criterion: DecisionCriterion;
  score: number;
  weighted: number;
  contribution: number;
}

export interface RankedOption {
  option: DecisionOption;
  score: number;
  rank: number;
  breakdown: CriterionScore[];
}

export function normalizeWeight(weight: number): number {
  return clamp(Number.isFinite(weight) ? weight : 1, 1, 10);
}

export function normalizeScore(score: number): number {
  return clamp(Number.isFinite(score) ? score : 0, 0, 10);
}

export function totalWeight(criteria: DecisionCriterion[]): number {
  return criteria.reduce((total, criterion) => total + normalizeWeight(criterion.weight), 0);
}

/**
 * Weighted score on a 0–100 scale. Criteria weights are normalized,
 * option scores are entered on a 1–10 scale.
 */
export function optionScore(decision: Decision, option: DecisionOption): number {
  const denominator = totalWeight(decision.criteria);
  if (denominator <= 0) return 0;
  const weighted = decision.criteria.reduce(
    (total, criterion) =>
      total + normalizeWeight(criterion.weight) * normalizeScore(option.scores[criterion.id] ?? 0),
    0,
  );
  return round((weighted / denominator) * 10, 1);
}

export function optionBreakdown(decision: Decision, option: DecisionOption): CriterionScore[] {
  const denominator = totalWeight(decision.criteria);
  return decision.criteria.map((criterion) => {
    const score = normalizeScore(option.scores[criterion.id] ?? 0);
    const weight = normalizeWeight(criterion.weight);
    const weighted = (weight / (denominator || 1)) * score * 10;
    return {
      criterion,
      score,
      weighted: round(weighted, 1),
      contribution: denominator > 0 ? weight / denominator : 0,
    };
  });
}

export function rankedOptions(decision: Decision): RankedOption[] {
  const scored = decision.options
    .map((option) => ({
      option,
      score: optionScore(decision, option),
      breakdown: optionBreakdown(decision, option),
      rank: 0,
    }))
    .sort((a, b) => b.score - a.score);
  let rank = 1;
  return scored.map((item, index) => {
    if (index > 0 && item.score < scored[index - 1].score) rank = index + 1;
    return { ...item, rank };
  });
}

export function recommendedOption(decision: Decision): RankedOption | null {
  return rankedOptions(decision)[0] ?? null;
}

export function decisionReadiness(decision: Decision): number {
  if (decision.options.length === 0 || decision.criteria.length === 0) return 0;
  const cells = decision.options.length * decision.criteria.length;
  const filled = decision.options.reduce(
    (total, option) =>
      total +
      decision.criteria.filter((criterion) => normalizeScore(option.scores[criterion.id] ?? 0) > 0)
        .length,
    0,
  );
  return cells > 0 ? filled / cells : 0;
}

export function decisionTieRisk(decision: Decision): boolean {
  const ranked = rankedOptions(decision);
  return ranked.length > 1 && Math.abs(ranked[0].score - ranked[1].score) < 2;
}

export function chosenOption(decision: Decision): DecisionOption | null {
  if (!decision.chosenOptionId) return null;
  return decision.options.find((option) => option.id === decision.chosenOptionId) ?? null;
}

export function dominanceColumn(decision: Decision): string | null {
  const ranked = rankedOptions(decision);
  if (decision.criteria.length === 0 || ranked.length < 2) return null;
  for (const criterion of decision.criteria) {
    const scores = ranked
      .map((item) => normalizeScore(item.option.scores[criterion.id] ?? 0))
      .sort((a, b) => b - a);
    if (scores[0] === scores[1]) continue;
    const topScore = normalizeScore(ranked[0].option.scores[criterion.id] ?? 0);
    if (topScore === scores[0]) return criterion.label;
  }
  return null;
}
