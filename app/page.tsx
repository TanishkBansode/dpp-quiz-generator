'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  FileQuestion,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Shield,
} from 'lucide-react';
import type { PaperMeta, Subject } from '@/types/quiz';
import { loadStudentStore, type PaperProgressSummary } from '@/lib/student-store';

const SUBJECT_FILTERS: Array<{ id: 'all' | Subject; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'math', label: 'Mathematics' },
  { id: 'biology', label: 'Biology' },
  { id: 'mixed', label: 'Mixed' },
];

const SUBJECT_STYLES: Record<Subject, { badge: string; accent: string }> = {
  physics: {
    badge: 'bg-blue-500/15 text-blue-200 border-blue-500/30',
    accent: 'from-blue-500 to-cyan-400',
  },
  chemistry: {
    badge: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30',
    accent: 'from-emerald-500 to-teal-400',
  },
  math: {
    badge: 'bg-violet-500/15 text-violet-200 border-violet-500/30',
    accent: 'from-violet-500 to-fuchsia-400',
  },
  biology: {
    badge: 'bg-rose-500/15 text-rose-200 border-rose-500/30',
    accent: 'from-rose-500 to-pink-400',
  },
  mixed: {
    badge: 'bg-indigo-500/15 text-indigo-200 border-indigo-500/30',
    accent: 'from-indigo-500 to-blue-400',
  },
};

export default function HomePage() {
  const [papers, setPapers] = useState<PaperMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState<'all' | Subject>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'questions' | 'recent'>('newest');

  const [progressMap, setProgressMap] = useState<Record<string, PaperProgressSummary>>({});
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);

  const fetchPapers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/quizzes');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Could not load papers (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as PaperMeta[];
      setPapers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load practice papers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  useEffect(() => {
    const store = loadStudentStore();
    setProgressMap(store.paperProgress);
    setBookmarkCount(store.bookmarks.length);
    setMistakeCount(store.mistakes.filter(m => !m.mastered).length);
  }, []);

  const continuePaper = useMemo(() => {
    const inProgress = Object.values(progressMap)
      .filter(p => p.status === 'in_progress' && p.answeredCount > 0)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return inProgress[0] ?? null;
  }, [progressMap]);

  const filteredPapers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = papers.filter(p => {
      if (subject !== 'all' && p.subject !== subject) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.chapter ?? '').toLowerCase().includes(q) ||
        p.tags.some(t => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'questions') return b.questionCount - a.questionCount;
      if (sortBy === 'recent') {
        const aTime = progressMap[a.id]?.updatedAt ?? '';
        const bTime = progressMap[b.id]?.updatedAt ?? '';
        return bTime.localeCompare(aTime);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [papers, query, subject, sortBy, progressMap]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 relative overflow-x-clip">
      <div className="fixed inset-0 z-0 opacity-[0.025] bg-grid-slate-100 pointer-events-none" />
      <div className="fixed top-[-20%] left-[-15%] w-[50%] h-[50%] rounded-full bg-violet-600/12 blur-[150px] pointer-events-none" />
      <div className="fixed bottom-[-15%] right-[-10%] w-[45%] h-[45%] rounded-full bg-blue-600/12 blur-[150px] pointer-events-none" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
        {/* Navigation */}
        <nav className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white block leading-none">
                DPP Papers
              </span>
              <span className="text-xs text-slate-400">Practice &amp; CBT Studio</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/review"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors"
            >
              <Bookmark className="w-3.5 h-3.5 text-amber-300" />
              <span>Review</span>
              {(bookmarkCount > 0 || mistakeCount > 0) && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                  {bookmarkCount + mistakeCount}
                </span>
              )}
            </Link>

            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
          </div>
        </nav>

        {/* Hero */}
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white">
            Your{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-indigo-300 to-cyan-300">
              practice papers
            </span>
          </h1>
          <p className="text-slate-300 text-base sm:text-lg max-w-xl">
            Pick a paper, choose Practice or timed Test Mode, and review every mistake.
          </p>
        </div>

        {/* Continue Banner */}
        {continuePaper && (
          <Link
            href={`/quiz/${continuePaper.quizId}`}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/15 transition-colors"
          >
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                Continue where you left off
              </span>
              <h2 className="text-base font-semibold text-white">{continuePaper.quizTitle}</h2>
              <p className="text-xs text-slate-300">
                {continuePaper.answeredCount} / {continuePaper.totalQuestions} answered •{' '}
                {continuePaper.lastMode === 'test' ? 'Test Mode' : 'Practice Mode'}
              </p>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium shrink-0 self-start sm:self-center">
              <Play className="w-3.5 h-3.5 fill-current" /> Resume
            </span>
          </Link>
        )}

        {/* Search & Filters */}
        {!error && papers.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search by title, chapter, or tag…"
                  aria-label="Search papers"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder-slate-400 outline-none focus:border-indigo-500"
                />
              </div>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as 'newest' | 'questions' | 'recent')}
                aria-label="Sort papers"
                className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-slate-100 outline-none focus:border-indigo-500"
              >
                <option value="newest">Newest First</option>
                <option value="questions">Most Questions</option>
                <option value="recent">Recently Attempted</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              {SUBJECT_FILTERS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSubject(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    subject === item.id
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : 'bg-white/[0.03] text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <span className="ml-auto text-xs text-slate-400 self-center">
                {filteredPapers.length} paper{filteredPapers.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        )}

        {/* States */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 gap-3">
            <Loader2 className="w-9 h-9 text-indigo-400 animate-spin" />
            <p className="text-sm text-slate-300">Loading papers…</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-500/25 bg-red-500/[0.08] p-8 sm:p-12 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold text-white">Unable to Load Papers</h2>
              <p className="text-sm text-slate-200 max-w-md mx-auto">{error}</p>
            </div>
            <button
              type="button"
              onClick={fetchPapers}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" /> Retry
            </button>
          </div>
        ) : papers.length === 0 ? (
          <div className="text-center py-24 px-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mx-auto">
              <BookOpen className="w-8 h-8 text-indigo-300" />
            </div>
            <h2 className="text-2xl font-bold text-white">No papers published yet</h2>
            <p className="text-slate-300 max-w-sm mx-auto text-sm leading-relaxed">
              Papers will appear here once they are uploaded, reviewed, and published from the Admin Studio.
            </p>
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white transition-colors"
            >
              <Shield className="w-4 h-4 text-indigo-300" /> Open Admin Studio
            </Link>
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="text-center py-20 px-6 bg-white/[0.02] border border-white/10 rounded-3xl space-y-3">
            <p className="text-slate-200 font-medium">No papers match your search or filter.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSubject('all');
              }}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPapers.map((paper, i) => {
              const style = SUBJECT_STYLES[paper.subject] ?? SUBJECT_STYLES.mixed;
              const prog = progressMap[paper.id];

              return (
                <motion.div
                  key={paper.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.04, 0.25), duration: 0.3 }}
                  className="group"
                >
                  <Link href={`/quiz/${paper.id}`} className="block h-full">
                    <div className="h-full rounded-2xl border border-white/10 bg-white/[0.025] hover:bg-white/[0.045] hover:border-white/20 p-6 transition-all relative overflow-hidden flex flex-col gap-4">
                      <div
                        className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r ${style.accent} opacity-0 group-hover:opacity-100 transition-opacity`}
                      />

                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${style.badge}`}
                        >
                          {paper.subject}
                        </span>
                        {prog?.status === 'completed' && prog.bestMarks !== undefined && (
                          <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-full">
                            Best: {prog.bestMarks}/{prog.maxMarks ?? paper.questionCount * paper.markingScheme.correct}
                          </span>
                        )}
                        {prog?.status === 'in_progress' && (
                          <span className="text-[11px] font-semibold text-amber-200 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full">
                            {prog.answeredCount}/{paper.questionCount} done
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 flex-grow">
                        <h3 className="text-lg font-semibold text-white group-hover:text-indigo-100 transition-colors leading-snug">
                          {paper.title}
                        </h3>
                        {paper.chapter && (
                          <p className="text-xs text-slate-400">{paper.chapter}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-300 pt-4 border-t border-white/10 mt-auto">
                        <div className="flex items-center gap-3.5">
                          <span className="inline-flex items-center gap-1">
                            <FileQuestion className="w-3.5 h-3.5 text-indigo-300" />
                            {paper.questionCount} Qs
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {new Date(paper.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        </div>
                        <ArrowRight className="w-4 h-4 text-indigo-300 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
