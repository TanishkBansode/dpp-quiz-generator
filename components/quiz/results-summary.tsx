'use client';

import { RotateCcw, Sparkles, Clock, Target, CheckCircle2, XCircle, MinusCircle } from 'lucide-react';
import type { ScoreBreakdown } from '@/lib/scoring';
import { formatDuration } from '@/lib/scoring';
import type { MarkingScheme } from '@/types/quiz';

interface ResultsSummaryProps {
  breakdown: ScoreBreakdown;
  markingScheme: MarkingScheme;
  mode: 'practice' | 'test';
  onRetryWrong: () => void;
  onRestart: () => void;
}

export function ResultsSummary({
  breakdown,
  markingScheme,
  mode,
  onRetryWrong,
  onRestart,
}: ResultsSummaryProps) {
  const retryCount = breakdown.incorrect + breakdown.skipped;
  const pct =
    breakdown.maxMarks > 0
      ? Math.max(0, Math.min(100, Math.round((breakdown.marks / breakdown.maxMarks) * 100)))
      : 0;

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.025] p-6 sm:p-8 backdrop-blur-xl shadow-xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
            <Sparkles className="w-3.5 h-3.5" />
            {mode === 'test' ? 'Test Results Summary' : 'Practice Session Summary'}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {breakdown.marks}{' '}
            <span className="text-slate-400 text-lg font-medium">/ {breakdown.maxMarks} marks</span>
          </h2>
          <p className="text-xs text-slate-300">
            Scheme: +{markingScheme.correct} correct, {markingScheme.incorrect} wrong,{' '}
            {markingScheme.unanswered} skipped
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {retryCount > 0 && (
            <button
              type="button"
              onClick={onRetryWrong}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Wrong &amp; Skipped ({retryCount})
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm font-medium transition-colors"
          >
            New Attempt
          </button>
        </div>
      </div>

      {/* Lightweight CSS percentage bar (no chart library needed) */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-slate-300">
          <span>Score Ratio</span>
          <span className="font-semibold text-white">{pct}%</span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden flex">
          <div
            className="bg-emerald-500 transition-all duration-500"
            style={{ width: `${(breakdown.correct / Math.max(1, breakdown.total)) * 100}%` }}
            title={`Correct: ${breakdown.correct}`}
          />
          <div
            className="bg-red-500 transition-all duration-500"
            style={{ width: `${(breakdown.incorrect / Math.max(1, breakdown.total)) * 100}%` }}
            title={`Wrong: ${breakdown.incorrect}`}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatTile icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />} label="Correct" value={String(breakdown.correct)} />
        <StatTile icon={<XCircle className="w-4 h-4 text-red-400" />} label="Wrong" value={String(breakdown.incorrect)} />
        <StatTile icon={<MinusCircle className="w-4 h-4 text-slate-300" />} label="Skipped" value={String(breakdown.skipped)} />
        <StatTile icon={<Target className="w-4 h-4 text-indigo-300" />} label="Accuracy" value={`${breakdown.accuracyPercent}%`} />
        <StatTile
          icon={<Clock className="w-4 h-4 text-cyan-300" />}
          label="Total Time"
          value={formatDuration(breakdown.totalTimeSec)}
        />
      </div>
    </div>
  );
}

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3 space-y-1">
      <div className="flex items-center gap-1.5 text-xs text-slate-300">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-lg font-bold text-white">{value}</div>
    </div>
  );
}
