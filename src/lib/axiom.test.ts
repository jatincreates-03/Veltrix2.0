import { describe, expect, it } from 'vitest';
import { AXIOM_SUGGESTIONS, answerAxiom } from './axiomChat';
import { createSeedData } from './seed';

const state = createSeedData().state;

describe('local AXIOM assistant', () => {
  it('briefs the portfolio by default', () => {
    const answer = answerAxiom(state, 'How is the portfolio doing?');
    expect(answer.text).toContain('projects');
    expect(answer.text).toContain('Portfolio health');
    expect(answer.bullets.length).toBeGreaterThan(1);
  });

  it('answers budget risk from the ledger', () => {
    const answer = answerAxiom(state, 'Where are we over budget?');
    expect(answer.text.toLowerCase()).toContain('spend');
    expect(answer.bullets.some((line) => line.toLowerCase().includes('over budget'))).toBe(true);
    expect(answer.links.some((link) => link.to === '/finance')).toBe(true);
  });

  it('deep-dives a named project', () => {
    const project = state.projects.find((item) => item.code === 'PRJ-104');
    expect(project).toBeDefined();
    const answer = answerAxiom(state, 'Tell me about PRJ-104');
    expect(answer.text).toContain(project?.name ?? '');
    expect(answer.links.some((link) => link.to.startsWith('/projects/'))).toBe(true);
  });

  it('reports open decisions with recommendations', () => {
    const answer = answerAxiom(state, 'Which decisions are open?');
    expect(answer.text).toContain('decisions');
    expect(answer.bullets.join(' ')).toMatch(/leads at|decided/);
    expect(answer.links.some((link) => link.to === '/decisions')).toBe(true);
  });

  it('exposes suggested questions', () => {
    expect(AXIOM_SUGGESTIONS.length).toBeGreaterThanOrEqual(4);
  });
});
