import { describe, expect, it } from 'vitest';
import { normalizeLatex } from '@/lib/latex';
import { calculateScoreBreakdown, formatDuration, getPaletteState } from '@/lib/scoring';
import { mergeSolvedBatch } from '@/lib/gemini';

describe('normalizeLatex', () => {
  it('converts inline \\(...\\) and block \\[...\\] delimiters', () => {
    expect(normalizeLatex('Energy is \\(E = mc^2\\).')).toBe('Energy is $E = mc^2$.');
    expect(normalizeLatex('Solve \\[x^2 + 1 = 0\\]')).toBe('Solve \n$$\nx^2 + 1 = 0\n$$\n');
  });

  it('preserves code spans, fenced blocks, and escaped backslashes', () => {
    expect(normalizeLatex('Use `\\(not math\\)` in LaTeX')).toBe('Use `\\(not math\\)` in LaTeX');
    expect(normalizeLatex('```\n\\[keep\\]\n```')).toBe('```\n\\[keep\\]\n```');
    expect(normalizeLatex('Chem $\\ce{2H2 + O2 -> 2H2O}$')).toBe('Chem $\\ce{2H2 + O2 -> 2H2O}$');
  });
});

describe('scoring engine & NTA palette states', () => {
  it('derives all 5 NTA palette states accurately', () => {
    expect(getPaletteState(0, { visited: [], selectedOptions: {}, markedForReview: [] })).toBe('not_visited');
    expect(getPaletteState(0, { visited: [0], selectedOptions: {}, markedForReview: [] })).toBe('not_answered');
    expect(getPaletteState(0, { visited: [0], selectedOptions: { 0: 'A' }, markedForReview: [] })).toBe('answered');
    expect(getPaletteState(0, { visited: [0], selectedOptions: {}, markedForReview: [0] })).toBe('marked');
    expect(getPaletteState(0, { visited: [0], selectedOptions: { 0: 'B' }, markedForReview: [0] })).toBe('answered_and_marked');
  });

  it('scores +4/-1 including answered_and_marked per JEE rules', () => {
    const questions = [
      { correctOption: 'A' as const },
      { correctOption: 'B' as const },
      { correctOption: 'C' as const },
      { correctOption: null },
    ];
    const result = calculateScoreBreakdown(
      questions,
      { 0: 'A', 1: 'D', 3: 'A' },
      { correct: 4, incorrect: -1, unanswered: 0 },
      [0],
      { 0: 30, 1: 45, 2: 10 },
    );
    expect(result.correct).toBe(1);
    expect(result.incorrect).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.marks).toBe(3); // +4 - 1 + 0 (unkeyed skipped from penalty)
    expect(result.maxMarks).toBe(16);
    expect(result.accuracyPercent).toBe(50);
    expect(result.totalTimeSec).toBe(85);
    expect(formatDuration(result.totalTimeSec)).toBe('01:25');
  });
});

describe('mergeSolvedBatch', () => {
  it('merges by explicit index even when question text is duplicated and flags key conflicts without overwriting PDF key', () => {
    const inputs = [
      {
        id: 'q_0001',
        question: 'Duplicate stem',
        options: { A: '1', B: '2', C: '3', D: '4' },
        extractedAnswerKey: 'A' as const,
        correctOption: 'A' as const,
      },
      {
        id: 'q_0002',
        question: 'Duplicate stem',
        options: { A: '1', B: '2', C: '3', D: '4' },
        extractedAnswerKey: null,
        correctOption: null,
      },
    ];
    const merged = mergeSolvedBatch(
      inputs,
      [
        { index: 1, correctOption: 'D', solution: 'Second solution' },
        { index: 0, correctOption: 'B', solution: 'First solution' },
      ],
      { model: 'gemini-3.8-flash', promptVersion: 'solve-v2.0', generatedAt: '2026-12-22T00:00:00Z' },
    );

    // Explicit PDF key A is preserved while conflict flag is set!
    expect(merged[0].correctOption).toBe('A');
    expect(merged[0].keyConflict).toBe(true);
    expect(merged[0].solution).toContain('Answer Key Conflict');
    expect(merged[0].solution).toContain('First solution');
    expect(merged[0].generationMeta?.model).toBe('gemini-3.8-flash');

    // Second question takes AI answer because no PDF key was present
    expect(merged[1].correctOption).toBe('D');
    expect(merged[1].keyConflict).toBe(false);
    expect(merged[1].solution).toBe('Second solution');
  });
});
