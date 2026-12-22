import {
  DEFAULT_MARKING_SCHEME,
  type MarkingScheme,
  type OptionKey,
  type PaletteState,
  type QuestionRecord,
} from '@/types/quiz';

export interface ScoreBreakdown {
  total: number;
  answered: number;
  correct: number;
  incorrect: number;
  skipped: number;
  marked: number;
  marks: number;
  maxMarks: number;
  accuracyPercent: number;
  totalTimeSec: number;
  avgTimePerAttemptedSec: number;
}

export function getPaletteState(
  index: number,
  options: {
    visited: Set<number> | number[];
    selectedOptions: Record<number, OptionKey>;
    markedForReview: Set<number> | number[];
  },
): PaletteState {
  const isVisited =
    options.visited instanceof Set
      ? options.visited.has(index)
      : options.visited.includes(index);
  const isMarked =
    options.markedForReview instanceof Set
      ? options.markedForReview.has(index)
      : options.markedForReview.includes(index);
  const isAnswered = options.selectedOptions[index] !== undefined;

  if (isAnswered && isMarked) return 'answered_and_marked';
  if (isMarked) return 'marked';
  if (isAnswered) return 'answered';
  if (isVisited) return 'not_answered';
  return 'not_visited';
}

/**
 * Computes exam score following JEE Main / NTA rules:
 * both `answered` and `answered_and_marked` responses are evaluated.
 */
export function calculateScoreBreakdown(
  questions: Pick<QuestionRecord, 'correctOption'>[],
  selectedOptions: Record<number, OptionKey>,
  scheme: MarkingScheme = DEFAULT_MARKING_SCHEME,
  markedForReview: number[] | Set<number> = [],
  timeSpentSecByIndex: Record<number, number> = {},
): ScoreBreakdown {
  const markedSet =
    markedForReview instanceof Set ? markedForReview : new Set(markedForReview);

  let correct = 0;
  let incorrect = 0;
  let skipped = 0;
  let marks = 0;
  let totalTimeSec = 0;

  for (let i = 0; i < questions.length; i++) {
    totalTimeSec += Math.max(0, timeSpentSecByIndex[i] ?? 0);
    const chosen = selectedOptions[i];
    if (!chosen) {
      skipped++;
      marks += scheme.unanswered;
      continue;
    }
    const answerKey = questions[i].correctOption;
    if (!answerKey) {
      // Unkeyed question: do not penalize
      continue;
    }
    if (chosen === answerKey) {
      correct++;
      marks += scheme.correct;
    } else {
      incorrect++;
      marks += scheme.incorrect;
    }
  }

  const answered = correct + incorrect;
  const maxMarks = questions.length * scheme.correct;
  const accuracyPercent = answered > 0 ? Math.round((correct / answered) * 100) : 0;
  const avgTimePerAttemptedSec = answered > 0 ? Math.round(totalTimeSec / answered) : 0;

  return {
    total: questions.length,
    answered,
    correct,
    incorrect,
    skipped,
    marked: markedSet.size,
    marks,
    maxMarks,
    accuracyPercent,
    totalTimeSec,
    avgTimePerAttemptedSec,
  };
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}
