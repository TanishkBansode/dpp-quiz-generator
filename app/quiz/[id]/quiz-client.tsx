'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Eraser,
  Flag,
  Keyboard,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { OptionKey, PaperDetail, QuestionRecord } from '@/types/quiz';
import { MathMarkdown } from '@/components/math-markdown';
import { Modal } from '@/components/ui/modal';
import { ModeSelect } from '@/components/quiz/mode-select';
import { PalettePanel, type ReviewFilter } from '@/components/quiz/palette-panel';
import { ResultsSummary } from '@/components/quiz/results-summary';
import { useQuizAttempt } from '@/hooks/use-quiz-attempt';
import { formatDuration } from '@/lib/scoring';
import { loadStudentStore, makeSnippet, toggleBookmark } from '@/lib/student-store';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export default function QuizPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const qParam = Number(searchParams.get('q') ?? '0');
  const initialIndex = Number.isFinite(qParam) && qParam >= 0 ? Math.floor(qParam) : 0;

  const [paper, setPaper] = useState<PaperDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isAdmin, setIsAdmin] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showMobilePalette, setShowMobilePalette] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  const [isReporting, setIsReporting] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [flagging, setFlagging] = useState<Record<string, boolean>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});

  const [isEditingAdminMsg, setIsEditingAdminMsg] = useState(false);
  const [adminMsgInput, setAdminMsgInput] = useState('');
  const [savingAdminMsg, setSavingAdminMsg] = useState(false);

  const attempt = useQuizAttempt(paper, initialIndex);

  const fetchPaper = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorStatus(null);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorStatus(res.status);
        setErrorMessage(
          body.error ||
            (res.status === 404
              ? 'This practice paper does not exist or has been unpublished.'
              : 'Unable to load this paper right now.'),
        );
        return;
      }
      const data = (await res.json()) as PaperDetail;
      setPaper(data);
    } catch {
      setErrorStatus(0);
      setErrorMessage('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPaper();
  }, [fetchPaper]);

  useEffect(() => {
    fetch('/api/admin/session', { credentials: 'same-origin' })
      .then(r => r.json())
      .then((d: { authenticated?: boolean }) => setIsAdmin(Boolean(d.authenticated)))
      .catch(() => setIsAdmin(false));
  }, []);

  useEffect(() => {
    if (!paper) return;
    const store = loadStudentStore();
    setBookmarkedIds(
      new Set(store.bookmarks.filter(b => b.quizId === paper.id).map(b => b.questionId)),
    );
  }, [paper]);

  const currentQuestion: QuestionRecord | undefined = paper?.questions[attempt.currentIndex];
  const isMarked = attempt.markedIndices.includes(attempt.currentIndex);
  const chosenOption = attempt.selectedOptions[attempt.currentIndex];
  const isRevealed =
    attempt.showResults ||
    (attempt.mode === 'practice' && Boolean(attempt.revealedInPractice[attempt.currentIndex]));
  const isCorrect = Boolean(
    chosenOption && currentQuestion?.correctOption && chosenOption === currentQuestion.correctOption,
  );

  // Keyboard shortcuts during active session
  useEffect(() => {
    if (!paper || !attempt.mode || showSubmitConfirm || showMobilePalette || isReporting || isEditingAdminMsg) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'a' || key === '1') attempt.selectOption('A');
      else if (key === 'b' || key === '2') attempt.selectOption('B');
      else if (key === 'c' || key === '3') attempt.selectOption('C');
      else if (key === 'd' || key === '4') attempt.selectOption('D');
      else if (e.key === 'ArrowRight') attempt.goToQuestion(attempt.currentIndex + 1);
      else if (e.key === 'ArrowLeft') attempt.goToQuestion(attempt.currentIndex - 1);
      else if (key === 'm') attempt.toggleMarkForReview(false);
      else if (key === 'g') setShowMobilePalette(prev => !prev);
      else if (key === '?') setShowShortcuts(prev => !prev);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paper, attempt, showSubmitConfirm, showMobilePalette, isReporting, isEditingAdminMsg]);

  const handleCopyLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('q', String(attempt.currentIndex));
    navigator.clipboard?.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBookmarkToggle = () => {
    if (!paper || !currentQuestion) return;
    const { isBookmarked } = toggleBookmark({
      quizId: paper.id,
      quizTitle: paper.title,
      subject: paper.subject,
      questionId: currentQuestion.id,
      questionOrder: currentQuestion.order,
      snippet: makeSnippet(currentQuestion.question),
    });
    setBookmarkedIds(prev => {
      const next = new Set(prev);
      if (isBookmarked) next.add(currentQuestion.id);
      else next.delete(currentQuestion.id);
      return next;
    });
  };

  const handleSubmitReport = async () => {
    if (!paper || !currentQuestion) return;
    if (reportReason.trim().length < 3) {
      setReportError('Please briefly describe the issue (at least 3 characters).');
      return;
    }
    setReportError(null);
    setFlagging(prev => ({ ...prev, [currentQuestion.id]: true }));
    try {
      const res = await fetch('/api/quiz/flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizId: paper.id,
          questionId: currentQuestion.id,
          questionIndex: currentQuestion.order,
          reason: reportReason.trim(),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not submit report.');
      }
      setFlagged(prev => ({ ...prev, [currentQuestion.id]: true }));
      setIsReporting(false);
      setReportReason('');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setFlagging(prev => ({ ...prev, [currentQuestion.id]: false }));
    }
  };

  const handleSaveAdminMsg = async () => {
    if (!paper || !currentQuestion) return;
    setSavingAdminMsg(true);
    try {
      const res = await fetch(
        `/api/quiz/${encodeURIComponent(paper.id)}/questions/${encodeURIComponent(currentQuestion.id)}`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            adminMessage: adminMsgInput.trim() || null,
          }),
        },
      );
      if (res.ok) {
        setPaper(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            questions: prev.questions.map(q =>
              q.id === currentQuestion.id
                ? { ...q, adminMessage: adminMsgInput.trim() || undefined }
                : q,
            ),
          };
        });
        setIsEditingAdminMsg(false);
      }
    } finally {
      setSavingAdminMsg(false);
    }
  };

  const resetLocalTransientUI = () => {
    setIsReporting(false);
    setReportReason('');
    setReportError(null);
    setIsEditingAdminMsg(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
        <p className="text-sm text-slate-300">Loading paper…</p>
      </div>
    );
  }

  if (errorMessage || !paper) {
    const isNotFound = errorStatus === 404;
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border border-red-500/20 bg-red-500/10 p-8 text-center space-y-5">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-white">
              {isNotFound ? 'Paper Not Found' : 'Unable to Load Paper'}
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">{errorMessage}</p>
          </div>
          <div className="flex justify-center gap-3">
            {!isNotFound && (
              <button
                type="button"
                onClick={fetchPaper}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors inline-flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push('/')}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-medium transition-colors"
            >
              Back to Papers
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (paper.questions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 gap-4 text-center">
        <p className="text-slate-300">No questions are currently available in this paper.</p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-sm font-medium"
        >
          Back to Papers
        </Link>
      </div>
    );
  }

  const activeIndices = attempt.activeSubset ?? paper.questions.map((_, i) => i);
  const currentPosInSubset = activeIndices.indexOf(attempt.currentIndex);
  const isLastQuestion =
    currentPosInSubset === -1
      ? attempt.currentIndex === paper.questions.length - 1
      : currentPosInSubset === activeIndices.length - 1;
  const isFirstQuestion =
    currentPosInSubset === -1 ? attempt.currentIndex === 0 : currentPosInSubset === 0;

  const goPrev = () => {
    resetLocalTransientUI();
    if (attempt.activeSubset && currentPosInSubset > 0) {
      attempt.goToQuestion(attempt.activeSubset[currentPosInSubset - 1]);
    } else {
      attempt.goToQuestion(attempt.currentIndex - 1);
    }
  };

  const goNext = () => {
    resetLocalTransientUI();
    if (isLastQuestion) {
      if (attempt.showResults) {
        router.push('/');
      } else if (attempt.mode === 'test') {
        setShowSubmitConfirm(true);
      } else {
        attempt.finishAttempt();
      }
      return;
    }
    if (attempt.activeSubset && currentPosInSubset >= 0) {
      attempt.goToQuestion(attempt.activeSubset[currentPosInSubset + 1]);
    } else {
      attempt.goToQuestion(attempt.currentIndex + 1);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 relative overflow-x-clip">
      <div className="fixed inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
      <div
        className={`fixed top-0 right-0 w-[450px] h-[450px] rounded-full blur-[150px] pointer-events-none transition-colors duration-700 ${
          isRevealed
            ? isCorrect
              ? 'bg-emerald-600/12'
              : 'bg-red-600/12'
            : 'bg-indigo-600/10'
        }`}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Back to Papers"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-white truncate">{paper.title}</h1>
                {paper.status === 'draft' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
                    Draft
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300">
                {attempt.mode
                  ? `${attempt.mode === 'test' ? 'Test Mode' : 'Practice Mode'} • Question ${attempt.currentIndex + 1} of ${paper.questions.length}`
                  : `${paper.questions.length} Questions • +${paper.markingScheme.correct}/${paper.markingScheme.incorrect}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {attempt.mode === 'test' && attempt.remainingTimerSec !== null && !attempt.showResults && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-mono font-semibold ${
                  attempt.remainingTimerSec < 300
                    ? 'bg-red-500/15 border-red-500/40 text-red-200'
                    : 'bg-white/5 border-white/10 text-white'
                }`}
              >
                <Clock className="w-4 h-4" />
                {formatDuration(attempt.remainingTimerSec)}
              </div>
            )}

            {attempt.mode && (
              <>
                <button
                  type="button"
                  onClick={() => setShowMobilePalette(true)}
                  aria-label="Open question palette"
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-slate-200"
                >
                  <LayoutGrid className="w-4 h-4" />
                  Palette
                </button>
                <button
                  type="button"
                  onClick={() => setShowShortcuts(true)}
                  aria-label="Keyboard shortcuts"
                  className="hidden sm:inline-flex p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white"
                >
                  <Keyboard className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-slate-200 transition-colors"
            >
              {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </header>

        {/* Progress Bar */}
        {attempt.mode && (
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full"
              animate={{
                width: `${((attempt.currentIndex + 1) / paper.questions.length) * 100}%`,
              }}
              transition={{ duration: 0.25 }}
            />
          </div>
        )}

        {/* Mode Selection */}
        {!attempt.mode && (
          <div className="max-w-3xl mx-auto pt-4">
            <ModeSelect
              paper={paper}
              savedAttempt={attempt.savedPromptAttempt}
              onResume={attempt.resumeSavedAttempt}
              onDismissSaved={attempt.dismissSavedAttempt}
              onStart={attempt.startSession}
            />
          </div>
        )}

        {/* Active CBT / Review Layout */}
        {attempt.mode && currentQuestion && (
          <div className="space-y-6">
            {/* Persistent Results Summary across ALL reviewed questions */}
            {attempt.showResults && attempt.breakdown && (
              <ResultsSummary
                breakdown={attempt.breakdown}
                markingScheme={attempt.markingScheme}
                mode={attempt.mode}
                onRetryWrong={attempt.retryWrongAndSkipped}
                onRestart={() => attempt.setMode(null)}
              />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-6 items-start">
              {/* Main Question Column */}
              <div className="space-y-5 min-w-0">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={currentQuestion.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16 }}
                    className="rounded-3xl border border-white/10 bg-white/[0.025] backdrop-blur-xl shadow-2xl overflow-hidden"
                  >
                    <div className="p-5 sm:p-8 space-y-6">
                      {/* Question meta & quick actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-200 border border-indigo-500/30 font-semibold">
                            Q{attempt.currentIndex + 1}
                          </span>
                          <span>
                            +{attempt.markingScheme.correct} / {attempt.markingScheme.incorrect}
                          </span>
                          <span className="text-slate-400">•</span>
                          <span className="font-mono text-slate-300">
                            {formatDuration(attempt.timeSpentSecByIndex[attempt.currentIndex] ?? 0)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleBookmarkToggle}
                            aria-label={bookmarkedIds.has(currentQuestion.id) ? 'Remove bookmark' : 'Bookmark question'}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                              bookmarkedIds.has(currentQuestion.id)
                                ? 'bg-amber-500/15 text-amber-200 border-amber-500/40'
                                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                bookmarkedIds.has(currentQuestion.id) ? 'fill-amber-300' : ''
                              }`}
                            />
                            <span className="hidden sm:inline">
                              {bookmarkedIds.has(currentQuestion.id) ? 'Saved' : 'Bookmark'}
                            </span>
                          </button>

                          {!attempt.showResults && (
                            <button
                              type="button"
                              onClick={() => attempt.toggleMarkForReview(false)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                isMarked
                                  ? 'bg-purple-500/20 text-purple-200 border-purple-500/40'
                                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                              }`}
                            >
                              <Flag className={`w-3.5 h-3.5 ${isMarked ? 'fill-purple-300' : ''}`} />
                              <span className="hidden sm:inline">
                                {isMarked ? 'Marked' : 'Mark Review'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Warnings & Admin Errata */}
                      {currentQuestion.pendingReportsCount ? (
                        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 flex items-start gap-2.5 text-orange-200 text-sm">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            {currentQuestion.pendingReportsCount}{' '}
                            {currentQuestion.pendingReportsCount === 1 ? 'report is' : 'reports are'} pending review for this question.
                          </span>
                        </div>
                      ) : null}

                      {currentQuestion.hasDiagramWarning && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-amber-100 text-sm">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                          <span>
                            This question may reference a diagram or chemical structure from the original PDF.
                          </span>
                        </div>
                      )}

                      {currentQuestion.adminMessage && !isEditingAdminMsg && (
                        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 flex items-start gap-2.5 text-cyan-100 text-sm">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-cyan-300" />
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-300 mb-0.5">
                              Admin Note
                            </p>
                            <p>{currentQuestion.adminMessage}</p>
                          </div>
                        </div>
                      )}

                      {isAdmin && (
                        <div>
                          {isEditingAdminMsg ? (
                            <div className="rounded-xl border border-white/10 bg-slate-900 p-4 space-y-3">
                              <textarea
                                value={adminMsgInput}
                                onChange={e => setAdminMsgInput(e.target.value)}
                                placeholder="Add errata or note for students…"
                                className="w-full h-24 rounded-lg bg-slate-950 border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-cyan-500 resize-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={savingAdminMsg}
                                  onClick={handleSaveAdminMsg}
                                  className="px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
                                >
                                  {savingAdminMsg ? 'Saving…' : 'Save Note'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsEditingAdminMsg(false)}
                                  className="px-3.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminMsgInput(currentQuestion.adminMessage || '');
                                setIsEditingAdminMsg(true);
                              }}
                              className="text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              {currentQuestion.adminMessage ? 'Edit Admin Note' : '+ Add Admin Note'}
                            </button>
                          )}
                        </div>
                      )}

                      {/* Question Stem */}
                      <div className="text-base sm:text-lg text-white leading-relaxed">
                        <MathMarkdown content={currentQuestion.question} />
                      </div>

                      {/* Options */}
                      <div className="space-y-3">
                        {OPTION_KEYS.map(key => {
                          const value = currentQuestion.options[key];
                          const isSelected = chosenOption === key;
                          const isCorrectOption = currentQuestion.correctOption === key;

                          let btnClass =
                            'border-white/10 bg-white/[0.02] hover:border-indigo-400/60 hover:bg-white/[0.05] text-slate-100';
                          let badgeClass = 'bg-white/10 text-slate-200';
                          let statusIcon = null;

                          if (isRevealed) {
                            if (isCorrectOption) {
                              btnClass =
                                'border-emerald-500/60 bg-emerald-500/12 text-emerald-50 ring-1 ring-emerald-500/40';
                              badgeClass = 'bg-emerald-500 text-white';
                              statusIcon = <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />;
                            } else if (isSelected && !isCorrectOption) {
                              btnClass = 'border-red-500/50 bg-red-500/10 text-red-100';
                              badgeClass = 'bg-red-500 text-white';
                              statusIcon = <XCircle className="w-5 h-5 text-red-400 shrink-0" />;
                            } else {
                              btnClass = 'border-white/5 bg-transparent text-slate-400';
                            }
                          } else if (isSelected) {
                            btnClass =
                              'border-indigo-500 bg-indigo-500/15 text-white ring-1 ring-indigo-500/70';
                            badgeClass = 'bg-indigo-500 text-white';
                          }

                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={isRevealed}
                              onClick={() => attempt.selectOption(key)}
                              className={`w-full flex items-center justify-between gap-4 p-4 rounded-2xl border transition-all text-left ${btnClass}`}
                            >
                              <div className="flex items-start gap-4 min-w-0 flex-1">
                                <span
                                  className={`w-9 h-9 rounded-xl text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                                >
                                  {key}
                                </span>
                                <div className="text-sm sm:text-base leading-relaxed min-w-0 flex-1 pt-1">
                                  <MathMarkdown content={value} />
                                </div>
                              </div>
                              {statusIcon}
                            </button>
                          );
                        })}
                      </div>

                      {/* Practice Check Answer / Test Clear Response */}
                      {!attempt.showResults && (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {chosenOption && !isRevealed && (
                              <button
                                type="button"
                                onClick={attempt.clearResponse}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10"
                              >
                                <Eraser className="w-3.5 h-3.5" />
                                Clear Response
                              </button>
                            )}
                            {attempt.mode === 'test' && (
                              <button
                                type="button"
                                onClick={() => attempt.toggleMarkForReview(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30"
                              >
                                <Flag className="w-3.5 h-3.5" />
                                Mark for Review &amp; Next
                              </button>
                            )}
                          </div>

                          {attempt.mode === 'practice' && !isRevealed && (
                            <button
                              type="button"
                              onClick={attempt.revealPracticeSolution}
                              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
                            >
                              {chosenOption ? 'Check Answer & Solution' : 'Reveal Solution'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Revealed Solution */}
                    {isRevealed && (
                      <div className="border-t border-white/10 bg-indigo-500/[0.04] p-5 sm:p-8 space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                                !chosenOption
                                  ? 'bg-slate-700/60 text-slate-200'
                                  : isCorrect
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-red-500/20 text-red-300'
                              }`}
                            >
                              {isCorrect ? (
                                <CheckCircle2 className="w-5 h-5" />
                              ) : (
                                <XCircle className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <h3
                                className={`text-lg font-bold ${
                                  !chosenOption
                                    ? 'text-slate-100'
                                    : isCorrect
                                      ? 'text-emerald-300'
                                      : 'text-red-300'
                                }`}
                              >
                                {!chosenOption ? 'Not Attempted' : isCorrect ? 'Correct!' : 'Incorrect'}
                              </h3>
                              <p className="text-xs text-slate-300">
                                {currentQuestion.solutionStatus === 'edited'
                                  ? 'Reviewed / edited by admin'
                                  : `AI-generated solution${
                                      currentQuestion.generationMeta?.model
                                        ? ` (${currentQuestion.generationMeta.model})`
                                        : ''
                                    } — report if incorrect`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                if (!flagged[currentQuestion.id]) {
                                  setIsReporting(prev => !prev);
                                  setReportError(null);
                                }
                              }}
                              disabled={Boolean(flagged[currentQuestion.id])}
                              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                                flagged[currentQuestion.id]
                                  ? 'bg-orange-500/15 border-orange-500/30 text-orange-200'
                                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                              }`}
                            >
                              <Flag
                                className={`w-3.5 h-3.5 ${
                                  flagged[currentQuestion.id] ? 'fill-orange-300' : ''
                                }`}
                              />
                              {flagged[currentQuestion.id] ? 'Reported' : 'Report Error'}
                            </button>

                            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                                Answer
                              </span>
                              <span className="w-6 h-6 rounded-md bg-emerald-500 text-white text-xs font-bold flex items-center justify-center">
                                {currentQuestion.correctOption ?? '?'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {isReporting && !flagged[currentQuestion.id] && (
                          <div className="rounded-2xl border border-orange-500/30 bg-orange-500/[0.06] p-4 space-y-3">
                            <label
                              htmlFor="report-reason"
                              className="text-xs font-semibold uppercase tracking-wider text-orange-200 block"
                            >
                              Describe the issue
                            </label>
                            <textarea
                              id="report-reason"
                              value={reportReason}
                              onChange={e => setReportReason(e.target.value)}
                              placeholder="e.g., Sign error in step 2; correct option should be B because…"
                              className="w-full h-24 rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-orange-400 resize-none"
                            />
                            {reportError && <p className="text-xs text-red-300">{reportError}</p>}
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={Boolean(flagging[currentQuestion.id])}
                                onClick={handleSubmitReport}
                                className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                              >
                                {flagging[currentQuestion.id] && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                )}
                                Submit Report
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsReporting(false);
                                  setReportError(null);
                                }}
                                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-medium"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-indigo-300">
                            <Sparkles className="w-4 h-4" />
                            Step-by-Step Solution
                          </div>
                          <MathMarkdown content={currentQuestion.solution} prose />
                        </div>
                      </div>
                    )}
                  </motion.article>
                </AnimatePresence>

                {/* Prev / Next Navigation */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={isFirstQuestion}
                    onClick={goPrev}
                    className="px-6 py-3.5 rounded-xl font-medium text-sm text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    ← Previous Question
                  </button>

                  <div className="flex gap-3">
                    {!attempt.showResults && attempt.mode === 'test' && !isLastQuestion && (
                      <button
                        type="button"
                        onClick={() => setShowSubmitConfirm(true)}
                        className="px-5 py-3.5 rounded-xl font-medium text-sm text-emerald-200 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors"
                      >
                        Submit Test
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={goNext}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-medium text-sm text-white bg-indigo-600 hover:bg-indigo-500 transition-colors shadow-lg shadow-indigo-500/20"
                    >
                      {attempt.showResults && isLastQuestion ? (
                        'Back to Papers'
                      ) : !attempt.showResults && isLastQuestion ? (
                        attempt.mode === 'test' ? (
                          'Submit Test'
                        ) : (
                          'Finish Practice'
                        )
                      ) : (
                        <>
                          Save &amp; Next <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Sticky Desktop Palette Sidebar */}
              <aside className="hidden lg:block sticky top-6 rounded-3xl border border-white/10 bg-white/[0.025] p-5 backdrop-blur-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <LayoutGrid className="w-4 h-4 text-indigo-300" />
                    Question Palette
                  </h2>
                  <span className="text-xs text-slate-300">
                    {Object.keys(attempt.selectedOptions).length}/{paper.questions.length}
                  </span>
                </div>

                <PalettePanel
                  questions={paper.questions}
                  currentIndex={attempt.currentIndex}
                  selectedOptions={attempt.selectedOptions}
                  markedIndices={attempt.markedIndices}
                  showResults={attempt.showResults}
                  reviewFilter={reviewFilter}
                  onChangeFilter={setReviewFilter}
                  getIndexState={attempt.getIndexState}
                  onJump={idx => {
                    resetLocalTransientUI();
                    attempt.goToQuestion(idx);
                  }}
                  visibleIndices={attempt.activeSubset}
                />

                {!attempt.showResults && (
                  <button
                    type="button"
                    onClick={() =>
                      attempt.mode === 'test' ? setShowSubmitConfirm(true) : attempt.finishAttempt()
                    }
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
                  >
                    {attempt.mode === 'test' ? 'Submit Test' : 'Finish Practice'}
                  </button>
                )}
              </aside>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Palette Modal */}
      <Modal
        open={showMobilePalette}
        onClose={() => setShowMobilePalette(false)}
        title="Question Palette"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <PalettePanel
            questions={paper.questions}
            currentIndex={attempt.currentIndex}
            selectedOptions={attempt.selectedOptions}
            markedIndices={attempt.markedIndices}
            showResults={attempt.showResults}
            reviewFilter={reviewFilter}
            onChangeFilter={setReviewFilter}
            getIndexState={attempt.getIndexState}
            onJump={idx => {
              resetLocalTransientUI();
              attempt.goToQuestion(idx);
              setShowMobilePalette(false);
            }}
            visibleIndices={attempt.activeSubset}
          />
          {!attempt.showResults && (
            <button
              type="button"
              onClick={() => {
                setShowMobilePalette(false);
                if (attempt.mode === 'test') setShowSubmitConfirm(true);
                else attempt.finishAttempt();
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
            >
              {attempt.mode === 'test' ? 'Submit Test' : 'Finish Practice'}
            </button>
          )}
        </div>
      </Modal>

      {/* Pre-Submit Summary Modal */}
      <Modal
        open={showSubmitConfirm}
        onClose={() => setShowSubmitConfirm(false)}
        title="Submit Test?"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-5">
          <p className="text-sm text-slate-300">
            Review your attempt counts before submitting. Questions marked for review with a selected option will still be evaluated.
          </p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
              <div className="text-xl font-bold text-emerald-300">
                {Object.keys(attempt.selectedOptions).length}
              </div>
              <div className="text-xs text-slate-300">Answered</div>
            </div>
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3">
              <div className="text-xl font-bold text-amber-300">
                {paper.questions.length - Object.keys(attempt.selectedOptions).length}
              </div>
              <div className="text-xs text-slate-300">Unanswered</div>
            </div>
            <div className="rounded-xl bg-purple-500/10 border border-purple-500/30 p-3">
              <div className="text-xl font-bold text-purple-300">
                {attempt.markedIndices.length}
              </div>
              <div className="text-xs text-slate-300">Marked</div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSubmitConfirm(false)}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-slate-200"
            >
              Keep Solving
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSubmitConfirm(false);
                attempt.finishAttempt();
              }}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
            >
              Confirm Submit
            </button>
          </div>
        </div>
      </Modal>

      {/* Keyboard Shortcuts Modal */}
      <Modal
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
        title="Keyboard Shortcuts"
        maxWidthClass="max-w-sm"
      >
        <dl className="space-y-2.5 text-sm">
          {[
            ['A – D / 1 – 4', 'Select option'],
            ['← / →', 'Previous / Next question'],
            ['M', 'Toggle Mark for Review'],
            ['G', 'Toggle Question Palette'],
            ['Esc', 'Close dialog'],
            ['?', 'Show shortcuts'],
          ].map(([k, desc]) => (
            <div key={k} className="flex items-center justify-between">
              <dt className="text-slate-300">{desc}</dt>
              <dd className="px-2 py-0.5 rounded bg-white/10 border border-white/10 text-xs font-mono text-white">
                {k}
              </dd>
            </div>
          ))}
        </dl>
      </Modal>
    </div>
  );
}
