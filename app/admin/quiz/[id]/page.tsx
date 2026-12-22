'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Save,
} from 'lucide-react';
import type { OptionKey, PaperDetail, QuestionRecord, Subject, Difficulty } from '@/types/quiz';
import { MathMarkdown } from '@/components/math-markdown';

export default function AdminPaperEditorPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params.id === 'string' ? params.id : '';

  const [paper, setPaper] = useState<PaperDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [draft, setDraft] = useState<QuestionRecord | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaSubject, setMetaSubject] = useState<Subject>('mixed');
  const [metaChapter, setMetaChapter] = useState('');
  const [metaDifficulty, setMetaDifficulty] = useState<Difficulty>('mixed');
  const [savingMeta, setSavingMeta] = useState(false);

  const loadPaper = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const sessionRes = await fetch('/api/admin/session', { credentials: 'same-origin' });
      const session = (await sessionRes.json()) as { authenticated?: boolean };
      if (!session.authenticated) {
        router.push('/admin');
        return;
      }

      const res = await fetch(`/api/quiz/${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to load paper.');
      }
      const data = (await res.json()) as PaperDetail;
      setPaper(data);
      setMetaTitle(data.title);
      setMetaSubject(data.subject);
      setMetaChapter(data.chapter ?? '');
      setMetaDifficulty(data.difficulty);
      setDraft(data.questions[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load paper.');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    loadPaper();
  }, [loadPaper]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const handleSelectQuestion = (idx: number) => {
    if (!paper) return;
    if (dirty && !window.confirm('You have unsaved changes to this question. Discard them?')) {
      return;
    }
    setSelectedIdx(idx);
    setDraft(paper.questions[idx]);
    setDirty(false);
    setSaveMsg(null);
  };

  const handleSaveQuestion = async () => {
    if (!paper || !draft) return;
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(paper.id)}/questions/${encodeURIComponent(draft.id)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: draft.question,
            options: draft.options,
            correctOption: draft.correctOption,
            keyConflict: false,
            solution: draft.solution,
            solutionStatus: 'edited',
            hasDiagramWarning: draft.hasDiagramWarning,
            adminMessage: draft.adminMessage?.trim() || null,
          }),
        },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Failed to save question.');
      }
      const updated = { ...draft, keyConflict: false, solutionStatus: 'edited' as const };
      setPaper(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          questions: prev.questions.map((q, i) => (i === selectedIdx ? updated : q)),
        };
      });
      setDraft(updated);
      setDirty(false);
      setSaveMsg('Saved question changes.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMeta = async (nextStatus?: 'draft' | 'published') => {
    if (!paper) return;
    setSavingMeta(true);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(paper.id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: metaTitle.trim() || paper.title,
          subject: metaSubject,
          chapter: metaChapter.trim(),
          difficulty: metaDifficulty,
          status: nextStatus ?? paper.status,
        }),
      });
      if (res.ok) {
        setPaper(prev =>
          prev
            ? {
                ...prev,
                title: metaTitle.trim() || prev.title,
                subject: metaSubject,
                chapter: metaChapter.trim() || undefined,
                difficulty: metaDifficulty,
                status: nextStatus ?? prev.status,
              }
            : prev,
        );
        setSaveMsg(nextStatus ? `Paper marked as ${nextStatus}.` : 'Metadata saved.');
      }
    } finally {
      setSavingMeta(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (error || !paper) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col items-center justify-center p-6 gap-4 text-center">
        <p className="text-red-300">{error || 'Paper not found.'}</p>
        <Link href="/admin" className="px-4 py-2 rounded-xl bg-white/10 text-sm text-white">
          Back to Admin Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 px-4 sm:px-8 py-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 shrink-0"
              aria-label="Back to Admin Studio"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-white truncate">{paper.title}</h1>
              <p className="text-xs text-slate-300 capitalize">
                {paper.status} • {paper.questions.length} Questions
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/quiz/${paper.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Preview Paper
            </Link>
            <button
              type="button"
              disabled={savingMeta}
              onClick={() => handleSaveMeta(paper.status === 'published' ? 'draft' : 'published')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
            >
              <Globe className="w-3.5 h-3.5" />
              {paper.status === 'published' ? 'Unpublish' : 'Publish Paper'}
            </button>
          </div>
        </header>

        {saveMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-100 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" /> {saveMsg}
          </div>
        )}

        {/* Paper Metadata Bar */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2 space-y-1">
            <label className="text-[11px] font-medium text-slate-300 block">Title</label>
            <input
              type="text"
              value={metaTitle}
              onChange={e => setMetaTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300 block">Subject</label>
            <select
              value={metaSubject}
              onChange={e => setMetaSubject(e.target.value as Subject)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white"
            >
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="math">Mathematics</option>
              <option value="biology">Biology</option>
              <option value="mixed">Mixed</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-300 block">Chapter</label>
            <input
              type="text"
              value={metaChapter}
              onChange={e => setMetaChapter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/10 text-sm text-white"
            />
          </div>
          <button
            type="button"
            disabled={savingMeta}
            onClick={() => handleSaveMeta()}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Save Metadata
          </button>
        </div>

        {/* Question List + Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
          <aside className="rounded-2xl border border-white/10 bg-white/[0.025] p-3 space-y-1 max-h-[70vh] overflow-y-auto">
            {paper.questions.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() => handleSelectQuestion(idx)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                  idx === selectedIdx
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>Question {idx + 1}</span>
                <span className="flex items-center gap-1">
                  {q.keyConflict && <AlertTriangle className="w-3.5 h-3.5 text-red-400" />}
                  {q.hasDiagramWarning && <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />}
                </span>
              </button>
            ))}
          </aside>

          {draft && (
            <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-7 space-y-5 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <h2 className="text-lg font-bold text-white">Editing Question {selectedIdx + 1}</h2>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveQuestion}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Save Question
                </button>
              </div>

              {draft.keyConflict && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
                  PDF answer key ({draft.extractedAnswerKey}) conflicted with AI derivation. Confirm the correct option below and save to clear.
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-200 block">Question Stem</label>
                    <textarea
                      value={draft.question}
                      onChange={e => {
                        setDraft({ ...draft, question: e.target.value });
                        setDirty(true);
                      }}
                      className="w-full h-28 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm text-white resize-y"
                    />
                  </div>

                  {(['A', 'B', 'C', 'D'] as OptionKey[]).map(key => (
                    <div key={key} className="space-y-1">
                      <label className="text-xs font-medium text-slate-200 block">Option {key}</label>
                      <input
                        type="text"
                        value={draft.options[key]}
                        onChange={e => {
                          setDraft({
                            ...draft,
                            options: { ...draft.options, [key]: e.target.value },
                          });
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm text-white"
                      />
                    </div>
                  ))}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-slate-200 block">Correct Option</label>
                      <select
                        value={draft.correctOption ?? ''}
                        onChange={e => {
                          setDraft({
                            ...draft,
                            correctOption: (e.target.value || null) as OptionKey | null,
                          });
                          setDirty(true);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm text-white"
                      >
                        <option value="">Unset</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-200 self-end pb-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.hasDiagramWarning)}
                        onChange={e => {
                          setDraft({ ...draft, hasDiagramWarning: e.target.checked });
                          setDirty(true);
                        }}
                        className="w-4 h-4 rounded accent-amber-500"
                      />
                      Diagram Warning
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-200 block">Solution (Markdown / LaTeX / mhchem)</label>
                    <textarea
                      value={draft.solution}
                      onChange={e => {
                        setDraft({ ...draft, solution: e.target.value });
                        setDirty(true);
                      }}
                      className="w-full h-44 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm text-white resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-200 block">Admin Errata Note (optional)</label>
                    <input
                      type="text"
                      value={draft.adminMessage ?? ''}
                      onChange={e => {
                        setDraft({ ...draft, adminMessage: e.target.value });
                        setDirty(true);
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-sm text-white"
                    />
                  </div>
                </div>

                {/* Live KaTeX Preview */}
                <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    Live Math &amp; Chemistry Preview
                  </p>
                  <div className="text-base text-white">
                    <MathMarkdown content={draft.question} />
                  </div>
                  <div className="space-y-2">
                    {(['A', 'B', 'C', 'D'] as OptionKey[]).map(key => (
                      <div
                        key={key}
                        className={`p-3 rounded-xl border text-sm flex gap-3 ${
                          draft.correctOption === key
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                            : 'border-white/10 text-slate-200'
                        }`}
                      >
                        <span className="font-bold">{key}.</span>
                        <MathMarkdown content={draft.options[key]} />
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <p className="text-xs font-semibold text-indigo-200">Solution</p>
                    <MathMarkdown content={draft.solution} prose className="text-sm" />
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
