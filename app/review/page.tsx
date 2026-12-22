'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { Subject } from '@/types/quiz';
import {
  exportStudentDataJson,
  importStudentDataJson,
  loadStudentStore,
  removeMistake,
  toggleBookmark,
  toggleMistakeMastered,
  type StudentStore,
} from '@/lib/student-store';
import { MathMarkdown } from '@/components/math-markdown';

export default function ReviewHubPage() {
  const [store, setStore] = useState<StudentStore>({
    version: 1,
    bookmarks: [],
    mistakes: [],
    paperProgress: {},
  });
  const [tab, setTab] = useState<'mistakes' | 'bookmarks'>('mistakes');
  const [subject, setSubject] = useState<'all' | Subject>('all');
  const [showMastered, setShowMastered] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setStore(loadStudentStore());
  }, []);

  const visibleMistakes = store.mistakes.filter(m => {
    if (!showMastered && m.mastered) return false;
    if (subject !== 'all' && m.subject !== subject) return false;
    return true;
  });

  const visibleBookmarks = store.bookmarks.filter(
    b => subject === 'all' || b.subject === subject,
  );

  const handleExport = () => {
    const json = exportStudentDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dpp-review-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported backup JSON.');
    setTimeout(() => setNotice(null), 2500);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = importStudentDataJson(text);
    if (result.ok) {
      setStore(result.store);
      setNotice('Imported backup successfully.');
    } else {
      setNotice(result.error);
    }
    e.target.value = '';
    setTimeout(() => setNotice(null), 3500);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 px-4 sm:px-8 py-8 sm:py-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Back to Papers"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Review Hub
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                Your local-first Mistake Notebook &amp; saved bookmarks (stored in this browser).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
            >
              <Upload className="w-3.5 h-3.5" /> Import
            </button>
          </div>
        </header>

        {notice && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-sm text-indigo-200">
            {notice}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setTab('mistakes')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === 'mistakes' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <XCircle className="w-4 h-4" />
              Mistakes ({store.mistakes.filter(m => !m.mastered).length})
            </button>
            <button
              type="button"
              onClick={() => setTab('bookmarks')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === 'bookmarks' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              Bookmarks ({store.bookmarks.length})
            </button>
          </div>

          <div className="flex items-center gap-3">
            {tab === 'mistakes' && (
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showMastered}
                  onChange={e => setShowMastered(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-500"
                />
                Show mastered
              </label>
            )}
            <select
              value={subject}
              onChange={e => setSubject(e.target.value as 'all' | Subject)}
              aria-label="Filter by subject"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="all">All Subjects</option>
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="math">Mathematics</option>
              <option value="biology">Biology</option>
              <option value="mixed">Mixed</option>
            </select>
          </div>
        </div>

        {tab === 'mistakes' ? (
          visibleMistakes.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h2 className="text-lg font-semibold text-white">No mistakes logged</h2>
              <p className="text-sm text-slate-300">
                Wrong answers from completed Practice or Test sessions automatically appear here for quick revision.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleMistakes.map(m => (
                <div
                  key={`${m.quizId}_${m.questionId}`}
                  className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-200 capitalize">
                        {m.subject}
                      </span>
                      <span className="text-slate-300 font-medium">{m.quizTitle}</span>
                      <span className="text-slate-400">• Q{m.questionOrder + 1}</span>
                    </div>
                    <div className="text-xs font-medium flex items-center gap-2">
                      <span className="text-red-300">You: {m.selectedOption}</span>
                      <span className="text-emerald-300">Key: {m.correctOption}</span>
                    </div>
                  </div>
                  <div className="text-sm text-slate-100">
                    <MathMarkdown content={m.snippet} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <Link
                      href={`/quiz/${m.quizId}?q=${m.questionOrder}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open Question
                    </Link>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStore(toggleMistakeMastered(m.quizId, m.questionId))}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          m.mastered
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {m.mastered ? 'Mastered' : 'Mark Mastered'}
                      </button>
                      <button
                        type="button"
                        aria-label="Remove mistake"
                        onClick={() => setStore(removeMistake(m.quizId, m.questionId))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : visibleBookmarks.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-12 text-center space-y-2">
            <Bookmark className="w-10 h-10 text-amber-300 mx-auto" />
            <h2 className="text-lg font-semibold text-white">No saved bookmarks yet</h2>
            <p className="text-sm text-slate-300">
              Tap the Bookmark icon on any question while solving to save it here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleBookmarks.map(b => (
              <div
                key={`${b.quizId}_${b.questionId}`}
                className="rounded-2xl border border-white/10 bg-white/[0.025] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-200 capitalize">
                    {b.subject}
                  </span>
                  <span className="text-slate-300 font-medium">{b.quizTitle}</span>
                  <span className="text-slate-400">• Q{b.questionOrder + 1}</span>
                </div>
                <div className="text-sm text-slate-100">
                  <MathMarkdown content={b.snippet} />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <Link
                    href={`/quiz/${b.quizId}?q=${b.questionOrder}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-indigo-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Question
                  </Link>
                  <button
                    type="button"
                    aria-label="Remove bookmark"
                    onClick={() => setStore(toggleBookmark(b).store)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
