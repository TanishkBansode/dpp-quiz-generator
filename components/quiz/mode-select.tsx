'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Clock, RotateCcw, Sparkles, SlidersHorizontal } from 'lucide-react';
import type { MarkingScheme, PaperDetail } from '@/types/quiz';
import type { PersistedAttempt } from '@/lib/student-store';
import type { QuizMode } from '@/hooks/use-quiz-attempt';

interface ModeSelectProps {
  paper: PaperDetail;
  savedAttempt: PersistedAttempt | null;
  onResume: () => void;
  onDismissSaved: () => void;
  onStart: (mode: QuizMode, config: { durationMin: number | null; scheme: MarkingScheme }) => void;
}

const SCHEME_PRESETS: Array<{ label: string; scheme: MarkingScheme }> = [
  { label: 'JEE / NEET (+4 / -1)', scheme: { correct: 4, incorrect: -1, unanswered: 0 } },
  { label: 'Standard (+1 / 0)', scheme: { correct: 1, incorrect: 0, unanswered: 0 } },
  { label: 'Strict (+4 / -2)', scheme: { correct: 4, incorrect: -2, unanswered: 0 } },
];

export function ModeSelect({
  paper,
  savedAttempt,
  onResume,
  onDismissSaved,
  onStart,
}: ModeSelectProps) {
  const defaultMinutes = paper.defaultDurationMin ?? Math.max(15, paper.questions.length * 3);
  const [enableTimer, setEnableTimer] = useState(true);
  const [durationMin, setDurationMin] = useState<number>(defaultMinutes);
  const [scheme, setScheme] = useState<MarkingScheme>(paper.markingScheme);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {savedAttempt && (
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-indigo-200 flex items-center gap-2">
              <RotateCcw className="w-4 h-4" />
              Unfinished {savedAttempt.mode === 'test' ? 'Test' : 'Practice'} Session Found
            </p>
            <p className="text-xs text-slate-300">
              {Object.keys(savedAttempt.selectedOptions).length} of {paper.questions.length} answered • Saved{' '}
              {new Date(savedAttempt.updatedAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onResume}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
            >
              Resume Session
            </button>
            <button
              type="button"
              onClick={onDismissSaved}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium transition-colors"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 sm:p-10 backdrop-blur-xl shadow-2xl space-y-8">
        <div className="text-center space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
            {paper.subject.toUpperCase()} • {paper.questions.length} Questions
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Choose How to Solve
          </h2>
          <p className="text-slate-300 text-sm max-w-md mx-auto">
            Pick Practice Mode for instant feedback, or Test Mode for an exam-style timed attempt.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onStart('practice', { durationMin: null, scheme })}
            className="group p-6 sm:p-7 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-indigo-500/60 hover:bg-indigo-500/[0.06] transition-all text-left flex flex-col"
          >
            <div className="w-11 h-11 rounded-xl bg-indigo-500/15 flex items-center justify-center mb-4 text-indigo-300 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1.5">Practice Mode</h3>
            <p className="text-slate-300 text-sm leading-relaxed flex-grow">
              Change your selection freely before clicking <span className="text-white font-medium">Check Answer</span> to reveal step-by-step solutions. Ideal for learning.
            </p>
            <span className="mt-4 text-xs font-semibold text-indigo-300">Start Practice →</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onStart('test', {
                durationMin: enableTimer ? Math.max(1, durationMin) : null,
                scheme,
              })
            }
            className="group p-6 sm:p-7 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-blue-500/60 hover:bg-blue-500/[0.06] transition-all text-left flex flex-col"
          >
            <div className="w-11 h-11 rounded-xl bg-blue-500/15 flex items-center justify-center mb-4 text-blue-300 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1.5">Test Mode (CBT)</h3>
            <p className="text-slate-300 text-sm leading-relaxed flex-grow">
              NTA-style 5-state palette, Mark for Review, optional countdown timer, and full post-test accuracy analysis after submission.
            </p>
            <span className="mt-4 text-xs font-semibold text-blue-300">
              Start Test {enableTimer ? `(${durationMin} min)` : '(Untimed)'} →
            </span>
          </button>
        </div>

        {/* Test Configuration */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <SlidersHorizontal className="w-4 h-4 text-indigo-300" />
            Test Mode Settings
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300 block" htmlFor="marking-scheme">
                Marking Scheme
              </label>
              <select
                id="marking-scheme"
                value={`${scheme.correct}:${scheme.incorrect}`}
                onChange={e => {
                  const [c, inc] = e.target.value.split(':').map(Number);
                  setScheme({ correct: c, incorrect: inc, unanswered: 0 });
                }}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              >
                {SCHEME_PRESETS.map(p => (
                  <option
                    key={p.label}
                    value={`${p.scheme.correct}:${p.scheme.incorrect}`}
                  >
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between" htmlFor="test-duration">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Countdown Timer
                </span>
                <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enableTimer}
                    onChange={e => setEnableTimer(e.target.checked)}
                    className="w-4 h-4 rounded accent-indigo-500"
                  />
                  Enabled
                </label>
              </label>
              <input
                id="test-duration"
                type="number"
                min={1}
                max={360}
                disabled={!enableTimer}
                value={durationMin}
                onChange={e => setDurationMin(Math.max(1, Math.min(360, Number(e.target.value) || 1)))}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-40 outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
