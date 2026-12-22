import { describe, expect, it } from 'vitest';
import {
  chunkBatchOps,
  decodeFirestoreValue,
  encodeFirestoreValue,
  MAX_BATCH_WRITES,
} from '@/lib/firestore-rest';
import {
  computePaperCounters,
  mapPaperMeta,
  stripTransientQuestionFields,
} from '@/lib/quiz-repository';

describe('Firestore REST value codec', () => {
  it('round-trips primitives, dates, arrays, and nested maps', () => {
    const dt = new Date('2026-12-22T12:00:00.000Z');
    const samples = [
      null,
      true,
      false,
      42,
      -3.14,
      'hello $\\ce{H2O}$',
      [1, 'two', { nested: true }],
      { a: 1, b: [true, null], c: { d: 'ok' } },
    ];
    for (const s of samples) {
      expect(decodeFirestoreValue(encodeFirestoreValue(s))).toEqual(s);
    }
    expect(decodeFirestoreValue(encodeFirestoreValue(dt))).toBe(dt.toISOString());
  });

  it('chunks large batch operations safely under 500 writes', () => {
    const ops = Array.from({ length: 950 }, (_, i) => i);
    const chunks = chunkBatchOps(ops);
    expect(MAX_BATCH_WRITES).toBeLessThanOrEqual(450);
    expect(chunks.length).toBe(3);
    expect(chunks[0].length).toBe(MAX_BATCH_WRITES);
    expect(chunks[2].length).toBe(950 - MAX_BATCH_WRITES * 2);
  });
});

describe('Quiz repository mapping & hygiene', () => {
  it('maps legacy v1 quiz doc safely as published with computed counts', () => {
    const meta = mapPaperMeta({
      id: 'legacy1',
      path: 'quizzes/legacy1',
      data: {
        title: 'Old Physics DPP',
        createdAt: '2026-01-01T00:00:00.000Z',
        questions: [
          { question: 'Q1', options: { A: '1', B: '2', C: '3', D: '4' }, correctOption: 'A', solution: 'Step 1' },
          { question: 'Q2', options: { A: '1', B: '2', C: '3', D: '4' }, correctOption: 'B', solution: '*Solution pending generation*' },
        ],
      },
    });
    expect(meta.schemaVersion).toBe(1);
    expect(meta.status).toBe('published');
    expect(meta.questionCount).toBe(2);
    expect(meta.solvedCount).toBe(1);
    expect(meta.legacyQuestionsPresent).toBe(true);
  });

  it('strips transient pendingReportsCount and id before persistence', () => {
    const clean = stripTransientQuestionFields({
      id: 'q_0001',
      order: 0,
      question: 'Test?',
      pendingReportsCount: 3,
    });
    expect('pendingReportsCount' in clean).toBe(false);
    expect('id' in clean).toBe(false);
    expect(clean.question).toBe('Test?');
  });

  it('computes accurate solved and keyConflict counters', () => {
    const counts = computePaperCounters([
      { solution: 'Good', solutionStatus: 'generated', keyConflict: false },
      { solution: '*Solution pending generation*', solutionStatus: 'pending', keyConflict: true },
      { solution: 'Edited', solutionStatus: 'edited', keyConflict: true },
      { solution: 'Err', solutionStatus: 'error', keyConflict: false },
    ]);
    expect(counts).toEqual({ questionCount: 4, solvedCount: 2, keyConflictCount: 2 });
  });
});
