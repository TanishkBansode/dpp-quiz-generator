'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { OptionKey, ReportRecord, ReportStatus } from '@/types/quiz';
import { MathMarkdown } from '@/components/math-markdown';

interface DiffPreview {
  reportId: string;
  previous: { correctOption: OptionKey | null; solution: string };
  proposed: {
    correctOption: OptionKey;
    solution: string;
    hasDiagramWarning: boolean;
    isAmbiguous: boolean;
  };
}

export default function AdminReportsPage() {
  const router = useRouter();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('pending');
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [diffPreview, setDiffPreview] = useState<DiffPreview | null>(null);
  const [manualId, setManualId] = useState<string | null>(null);
  const [manualOption, setManualOption] = useState<OptionKey>('A');
  const [manualSolution, setManualSolution] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports?status=${statusFilter}&limit=50`, {
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        router.push('/admin');
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to fetch reports.');
      }
      const data = (await res.json()) as { reports: ReportRecord[]; pendingCount?: number };
      setReports(data.reports ?? []);
      if (typeof data.pendingCount === 'number') setPendingCount(data.pendingCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, router]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handlePreviewRegen = async (report: ReportRecord) => {
    setBusyId(report.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/${encodeURIComponent(report.id)}/resolve`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate', previewOnly: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        previous?: DiffPreview['previous'];
        proposed?: DiffPreview['proposed'];
      };
      if (!res.ok || !data.previous || !data.proposed) {
        throw new Error(data.error || 'Could not generate preview.');
      }
      setDiffPreview({
        reportId: report.id,
        previous: data.previous,
        proposed: data.proposed,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Regeneration preview failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyResolution = async (
    reportId: string,
    payload:
      | { action: 'manual'; correctOption: OptionKey; solution: string; resolutionNote?: string }
      | { action: 'dismiss'; resolutionNote?: string },
  ) => {
    setBusyId(reportId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to resolve report.');
      }
      setDiffPreview(null);
      setManualId(null);
      setManualSolution('');
      setResolutionNote('');
      fetchReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply resolution.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 px-4 sm:px-8 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Studio
          </Link>
          {!loading && !error && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-200 text-xs font-semibold">
              <AlertCircle className="w-3.5 h-3.5" />
              {pendingCount} Pending
            </span>
          )}
        </header>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-white tracking-tight">Reports Triage Queue</h1>
          <p className="text-sm text-slate-300">
            Review student feedback, regenerate solutions using the reported reason with a diff preview, or dismiss invalid flags.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['pending', 'resolved', 'dismissed', 'all'] as const).map(s => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                statusFilter === s
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-red-200">
            <span className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              {error}
            </span>
            <button
              type="button"
              onClick={fetchReports}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-9 h-9 text-indigo-400 animate-spin" />
            <p className="text-sm text-slate-300">Loading reports…</p>
          </div>
        ) : error ? null : reports.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-16 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h2 className="text-lg font-semibold text-white">No {statusFilter === 'all' ? '' : statusFilter} reports</h2>
            <p className="text-sm text-slate-300">Queue is clear.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {reports.map(report => (
              <article
                key={report.id}
                className="rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-7 space-y-5"
              >
                <div className="flex flex-col md:flex-row justify-between gap-5">
                  <div className="space-y-3 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-semibold uppercase border ${
                          report.status === 'pending'
                            ? 'bg-orange-500/15 text-orange-200 border-orange-500/30'
                            : report.status === 'resolved'
                              ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
                              : 'bg-slate-700/60 text-slate-200 border-white/15'
                        }`}
                      >
                        {report.status}
                      </span>
                      <span className="font-semibold text-indigo-200">{report.quizTitle}</span>
                      <span className="text-slate-400">• Q{report.questionOrder + 1}</span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Calendar className="w-3 h-3" />
                        {new Date(report.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" /> Student Reason
                      </p>
                      <p className="text-white text-base font-medium leading-relaxed">
                        &ldquo;{report.reason}&rdquo;
                      </p>
                    </div>

                    <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-4 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Question Snapshot (Key: {report.questionSnapshot.correctOption ?? 'None'})
                      </p>
                      <div className="text-sm text-slate-100">
                        <MathMarkdown content={report.questionSnapshot.question} />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col flex-wrap gap-2 shrink-0 md:w-48">
                    <Link
                      href={`/quiz/${report.quizId}?q=${report.questionOrder}`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-indigo-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Question
                    </Link>

                    {report.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() => handlePreviewRegen(report)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-xs font-semibold text-indigo-100 disabled:opacity-50"
                        >
                          {busyId === report.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          AI Preview Fix
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (manualId === report.id) {
                              setManualId(null);
                            } else {
                              setManualId(report.id);
                              setManualOption(report.questionSnapshot.correctOption ?? 'A');
                              setManualSolution(report.questionSnapshot.solution ?? '');
                            }
                          }}
                          className="px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-100"
                        >
                          {manualId === report.id ? 'Cancel Edit' : 'Manual Fix'}
                        </button>

                        <button
                          type="button"
                          disabled={busyId === report.id}
                          onClick={() =>
                            handleApplyResolution(report.id, {
                              action: 'dismiss',
                              resolutionNote: 'Reviewed and dismissed as invalid/no error.',
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-red-500/15 border border-white/10 text-xs font-semibold text-slate-300 hover:text-red-200"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Before / After Diff Preview */}
                {diffPreview?.reportId === report.id && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/90 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-indigo-200">AI Regeneration Diff Preview</h3>
                      <button
                        type="button"
                        onClick={() => setDiffPreview(null)}
                        className="text-xs text-slate-300 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-2">
                        <p className="text-xs font-semibold text-slate-300">
                          Previous (Answer: {diffPreview.previous.correctOption ?? 'None'})
                        </p>
                        <MathMarkdown content={diffPreview.previous.solution} prose className="text-sm" />
                      </div>
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
                        <p className="text-xs font-semibold text-emerald-200">
                          Proposed (Answer: {diffPreview.proposed.correctOption})
                        </p>
                        <MathMarkdown content={diffPreview.proposed.solution} prose className="text-sm" />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyId === report.id}
                        onClick={() =>
                          handleApplyResolution(report.id, {
                            action: 'manual',
                            correctOption: diffPreview.proposed.correctOption,
                            solution: diffPreview.proposed.solution,
                            resolutionNote: 'Approved AI regeneration with student feedback.',
                          })
                        }
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                      >
                        Approve &amp; Resolve Duplicate Reports
                      </button>
                    </div>
                  </div>
                )}

                {/* Manual Edit Form */}
                {manualId === report.id && (
                  <div className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-5 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-200 block">Correct Option</label>
                        <select
                          value={manualOption}
                          onChange={e => setManualOption(e.target.value as OptionKey)}
                          className="w-full sm:w-32 px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm text-white"
                        >
                          <option value="A">A</option>
                          <option value="B">B</option>
                          <option value="C">C</option>
                          <option value="D">D</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-200 block">Resolution Note (optional)</label>
                        <input
                          type="text"
                          value={resolutionNote}
                          onChange={e => setResolutionNote(e.target.value)}
                          placeholder="e.g., Fixed sign error in step 2"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-sm text-white"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-200 block">
                        Updated Solution (Markdown / LaTeX / mhchem)
                      </label>
                      <textarea
                        value={manualSolution}
                        onChange={e => setManualSolution(e.target.value)}
                        className="w-full h-36 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white resize-y outline-none focus:border-amber-400"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={busyId === report.id || !manualSolution.trim()}
                        onClick={() =>
                          handleApplyResolution(report.id, {
                            action: 'manual',
                            correctOption: manualOption,
                            solution: manualSolution.trim(),
                            resolutionNote: resolutionNote.trim() || undefined,
                          })
                        }
                        className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold"
                      >
                        Save Fix &amp; Resolve
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
