'use client';

import type { OptionKey, PaletteState, QuestionRecord } from '@/types/quiz';

export type ReviewFilter = 'all' | 'correct' | 'wrong' | 'skipped' | 'marked';

interface PalettePanelProps {
  questions: QuestionRecord[];
  currentIndex: number;
  selectedOptions: Record<number, OptionKey>;
  markedIndices: number[];
  showResults: boolean;
  reviewFilter: ReviewFilter;
  onChangeFilter: (filter: ReviewFilter) => void;
  getIndexState: (idx: number) => PaletteState;
  onJump: (idx: number) => void;
  visibleIndices?: number[] | null;
}

const STATE_STYLES: Record<PaletteState, string> = {
  not_visited: 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10',
  not_answered: 'bg-amber-500/15 text-amber-200 border-amber-500/40 hover:bg-amber-500/25',
  answered: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40 hover:bg-emerald-500/30',
  marked: 'bg-purple-500/20 text-purple-200 border-purple-500/40 hover:bg-purple-500/30',
  answered_and_marked:
    'bg-purple-500/30 text-white border-emerald-400 ring-1 ring-emerald-400/60',
};

export function PalettePanel({
  questions,
  currentIndex,
  selectedOptions,
  markedIndices,
  showResults,
  reviewFilter,
  onChangeFilter,
  getIndexState,
  onJump,
  visibleIndices,
}: PalettePanelProps) {
  const markedSet = new Set(markedIndices);
  const candidateIndices =
    visibleIndices && visibleIndices.length > 0
      ? visibleIndices
      : questions.map((_, i) => i);

  const filteredIndices = showResults
    ? candidateIndices.filter(idx => {
        const chosen = selectedOptions[idx];
        const correct = questions[idx].correctOption;
        if (reviewFilter === 'correct') return Boolean(chosen && correct && chosen === correct);
        if (reviewFilter === 'wrong') return Boolean(chosen && correct && chosen !== correct);
        if (reviewFilter === 'skipped') return !chosen;
        if (reviewFilter === 'marked') return markedSet.has(idx);
        return true;
      })
    : candidateIndices;

  const counts = candidateIndices.reduce(
    (acc, idx) => {
      const st = getIndexState(idx);
      acc[st] += 1;
      return acc;
    },
    {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked: 0,
      answered_and_marked: 0,
    } as Record<PaletteState, number>,
  );

  return (
    <div className="space-y-4">
      {showResults && (
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'correct', 'wrong', 'skipped', 'marked'] as ReviewFilter[]).map(f => (
            <button
              key={f}
              type="button"
              onClick={() => onChangeFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-colors ${
                reviewFilter === f
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {filteredIndices.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">No questions match this filter.</p>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {filteredIndices.map(idx => {
            const isCurrent = idx === currentIndex;
            const state = getIndexState(idx);
            let cls = STATE_STYLES[state];

            if (showResults) {
              const chosen = selectedOptions[idx];
              const correct = questions[idx].correctOption;
              if (chosen && correct && chosen === correct) {
                cls = 'bg-emerald-500/25 text-emerald-100 border-emerald-500/50';
              } else if (chosen && correct && chosen !== correct) {
                cls = 'bg-red-500/25 text-red-100 border-red-500/50';
              } else {
                cls = 'bg-white/[0.04] text-slate-300 border-white/10';
              }
            }

            return (
              <button
                key={questions[idx].id}
                type="button"
                onClick={() => onJump(idx)}
                aria-label={`Jump to question ${idx + 1}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`relative aspect-square rounded-lg border text-xs font-semibold transition-all flex items-center justify-center ${cls} ${
                  isCurrent ? 'ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900 scale-105' : ''
                }`}
              >
                {idx + 1}
                {markedSet.has(idx) && (
                  <span
                    className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-purple-300"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {!showResults && (
        <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px] text-slate-300">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/40 border border-emerald-400/60" />
            <span>Answered ({counts.answered})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/30 border border-amber-400/60" />
            <span>Visited ({counts.not_answered})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-purple-500/35 border border-purple-400/60" />
            <span>Marked ({counts.marked})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-purple-500/50 border border-emerald-400" />
            <span>Ans+Mark ({counts.answered_and_marked})</span>
          </div>
          <div className="flex items-center gap-2 col-span-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-white/5 border border-white/20" />
            <span>Not Visited ({counts.not_visited})</span>
          </div>
        </div>
      )}
    </div>
  );
}
