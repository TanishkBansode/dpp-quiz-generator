'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Difficulty,
  OptionKey,
  PaperMeta,
  QuestionOptions,
  Subject,
} from '@/types/quiz';
import { MathMarkdown } from '@/components/math-markdown';

interface DraftQuestion {
  id: string;
  order: number;
  question: string;
  options: QuestionOptions;
  correctOption: OptionKey | null;
  extractedAnswerKey: OptionKey | null;
  keyConflict: boolean;
  solution: string;
  solutionStatus: 'pending' | 'generated' | 'edited' | 'error';
  hasDiagramWarning: boolean;
  generationMeta?: {
    model: string;
    promptVersion: string;
    generatedAt: string;
    inputKeyProvided: boolean;
  };
}

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [authConfigMsg, setAuthConfigMsg] = useState<string | null>(null);

  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Upload & Ingestion state
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Subject>('physics');
  const [chapter, setChapter] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [durationMin, setDurationMin] = useState<string>('');
  const [extractOnly, setExtractOnly] = useState(false);
  const [ingesting, setIngesting] = useState(false);
  const [progressStep, setProgressStep] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Preview-before-publish draft state
  const [stagedQuestions, setStagedQuestions] = useState<DraftQuestion[] | null>(null);
  const [stagedFileName, setStagedFileName] = useState<string>('');
  const [stagedPageCount, setStagedPageCount] = useState<number>(0);
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedNotice, setSavedNotice] = useState<{ id: string; title: string; status: string } | null>(
    null,
  );

  // Manage Papers state
  const [papers, setPapers] = useState<PaperMeta[]>([]);
  const [loadingPapers, setLoadingPapers] = useState(false);
  const [papersError, setPapersError] = useState<string | null>(null);
  const [pendingReportsCount, setPendingReportsCount] = useState<number | null>(null);
  const [generatingSolutionsId, setGeneratingSolutionsId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busyPaperId, setBusyPaperId] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
      const data = (await res.json()) as {
        authenticated?: boolean;
        configured?: boolean;
        reason?: string;
      };
      setAuthConfigured(data.configured !== false);
      setAuthConfigMsg(data.reason ?? null);
      setIsAuthorized(Boolean(data.authenticated));
    } catch {
      setIsAuthorized(false);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const fetchPapers = useCallback(async () => {
    setLoadingPapers(true);
    setPapersError(null);
    try {
      const res = await fetch('/api/quizzes?includeDrafts=1', { credentials: 'same-origin' });
      if (res.status === 401) {
        setIsAuthorized(false);
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Failed to load papers (HTTP ${res.status}).`);
      }
      const data = (await res.json()) as PaperMeta[];
      setPapers(Array.isArray(data) ? data : []);
    } catch (err) {
      setPapersError(err instanceof Error ? err.message : 'Unable to load papers.');
    } finally {
      setLoadingPapers(false);
    }
  }, []);

  const fetchReportsBadge = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/reports?status=pending&limit=1', {
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as { pendingCount?: number };
        if (typeof data.pendingCount === 'number') setPendingReportsCount(data.pendingCount);
      }
    } catch {
      // non-fatal badge fetch
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      fetchPapers();
      fetchReportsBadge();
    }
  }, [isAuthorized, fetchPapers, fetchReportsBadge]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput) {
      setAuthError('Please enter your admin password.');
      return;
    }
    setLoginBusy(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setAuthError(data.error || 'Sign-in failed.');
        return;
      }
      setPasswordInput('');
      setIsAuthorized(true);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    setIsAuthorized(false);
    setPapers([]);
    setStagedQuestions(null);
    setPendingReportsCount(null);
  };

  const handleExtractAndStage = async () => {
    if (!file) return;
    setIngesting(true);
    setUploadError(null);
    setSavedNotice(null);
    setStagedQuestions(null);

    try {
      setProgressStep('Splitting PDF into safe page chunks…');
      const { splitPdfIntoChunks } = await import('@/lib/pdf-chunks');
      const chunks = await splitPdfIntoChunks(file, {
        pagesPerChunk: 3,
        maxChunkBytes: 4 * 1024 * 1024,
      });

      const extracted: DraftQuestion[] = [];
      for (const chunk of chunks) {
        setProgressStep(
          `Extracting pages ${chunk.startPage}–${chunk.endPage} of ${chunk.totalPages} (${(chunk.sizeBytes / 1024 / 1024).toFixed(2)} MB)…`,
        );
        const formData = new FormData();
        formData.append(
          'file',
          new File([chunk.blob], `${file.name}-p${chunk.startPage}-${chunk.endPage}.pdf`, {
            type: 'application/pdf',
          }),
        );

        const res = await fetch('/api/process-pdf/extract', {
          method: 'POST',
          credentials: 'same-origin',
          body: formData,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || `Extraction failed on pages ${chunk.startPage}–${chunk.endPage}.`);
        }

        const data = (await res.json()) as {
          questions: Array<{
            question: string;
            options: QuestionOptions;
            correctOption: OptionKey | null;
            extractedAnswerKey: OptionKey | null;
            hasDiagramWarning: boolean;
          }>;
        };

        for (const q of data.questions) {
          const idx = extracted.length;
          extracted.push({
            id: `q_${String(idx + 1).padStart(4, '0')}`,
            order: idx,
            question: q.question,
            options: q.options,
            correctOption: q.correctOption ?? null,
            extractedAnswerKey: q.extractedAnswerKey ?? null,
            keyConflict: false,
            solution: '*Solution pending generation*',
            solutionStatus: 'pending',
            hasDiagramWarning: Boolean(q.hasDiagramWarning),
          });
        }
      }

      if (extracted.length === 0) {
        throw new Error('No multiple-choice questions were detected in this PDF.');
      }

      let finalQuestions = extracted;

      if (!extractOnly) {
        const batchSize = 10;
        const solvedAll: DraftQuestion[] = [];

        for (let i = 0; i < extracted.length; i += batchSize) {
          const slice = extracted.slice(i, i + batchSize);
          setProgressStep(
            `Generating solutions ${i + 1}–${Math.min(i + batchSize, extracted.length)} of ${extracted.length}…`,
          );
          const solveRes = await fetch('/api/process-pdf/solve', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              questions: slice.map(q => ({
                id: q.id,
                question: q.question,
                options: q.options,
                correctOption: q.correctOption,
                extractedAnswerKey: q.extractedAnswerKey,
                hasDiagramWarning: q.hasDiagramWarning,
              })),
            }),
          });

          if (!solveRes.ok) {
            const body = (await solveRes.json().catch(() => ({}))) as { error?: string };
            setUploadError(
              `Extracted all ${extracted.length} questions, but solution batch ${i / batchSize + 1} failed: ${body.error || solveRes.status}. You can still review and save as draft now.`,
            );
            solvedAll.push(...extracted.slice(i));
            break;
          }

          const solveData = (await solveRes.json()) as { questions: DraftQuestion[] };
          // Merge by explicit index/id to preserve order even with duplicate question text
          solveData.questions.forEach((sq, offset) => {
            const orig = slice[offset];
            solvedAll.push({
              ...orig,
              correctOption: sq.correctOption,
              keyConflict: sq.keyConflict,
              solution: sq.solution,
              solutionStatus: sq.solutionStatus,
              hasDiagramWarning: orig.hasDiagramWarning || sq.hasDiagramWarning,
              generationMeta: sq.generationMeta,
            });
          });
        }
        finalQuestions = solvedAll;
      }

      setStagedQuestions(finalQuestions);
      setStagedFileName(file.name);
      setStagedPageCount(chunks[0]?.totalPages ?? 0);
      if (!title.trim()) setTitle(file.name.replace(/\.pdf$/i, ''));
      setProgressStep('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'PDF processing failed.');
      setProgressStep('');
    } finally {
      setIngesting(false);
    }
  };

  const handleSavePaper = async (publishImmediately: boolean) => {
    if (!stagedQuestions || stagedQuestions.length === 0) return;
    setSavingDraft(true);
    setUploadError(null);
    try {
      const parsedDuration = Number(durationMin);
      const res = await fetch('/api/save-quiz', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || stagedFileName.replace(/\.pdf$/i, '') || 'Untitled Paper',
          status: publishImmediately ? 'published' : 'draft',
          subject,
          chapter: chapter.trim() || undefined,
          difficulty,
          defaultDurationMin:
            Number.isFinite(parsedDuration) && parsedDuration > 0 ? Math.floor(parsedDuration) : undefined,
          sourceMeta: {
            fileName: stagedFileName,
            pageCount: stagedPageCount || undefined,
            ingestionMethod: 'pdf-chunks',
          },
          questions: stagedQuestions,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { quizId?: string; error?: string };
      if (!res.ok || !data.quizId) {
        throw new Error(data.error || 'Failed to save paper.');
      }

      setSavedNotice({
        id: data.quizId,
        title: title.trim() || 'Untitled Paper',
        status: publishImmediately ? 'published' : 'draft',
      });
      setStagedQuestions(null);
      setFile(null);
      setTitle('');
      setChapter('');
      fetchPapers();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to save paper.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleRename = async (id: string) => {
    if (!newTitle.trim()) return;
    setBusyPaperId(id);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle.trim() }),
      });
      if (res.ok) {
        setPapers(prev => prev.map(p => (p.id === id ? { ...p, title: newTitle.trim() } : p)));
        setEditingId(null);
      }
    } finally {
      setBusyPaperId(null);
    }
  };

  const handleTogglePublish = async (paper: PaperMeta) => {
    const nextStatus = paper.status === 'published' ? 'draft' : 'published';
    setBusyPaperId(paper.id);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(paper.id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setPapers(prev => prev.map(p => (p.id === paper.id ? { ...p, status: nextStatus } : p)));
      }
    } finally {
      setBusyPaperId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyPaperId(id);
    try {
      const res = await fetch(`/api/quiz/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.ok) {
        setPapers(prev => prev.filter(p => p.id !== id));
        setDeletingId(null);
      }
    } finally {
      setBusyPaperId(null);
    }
  };

  const handleGenerateMissing = async (paperId: string) => {
    setGeneratingSolutionsId(paperId);
    try {
      const detailRes = await fetch(`/api/quiz/${encodeURIComponent(paperId)}`, {
        credentials: 'same-origin',
      });
      if (!detailRes.ok) throw new Error('Failed to load paper details.');
      const detail = (await detailRes.json()) as { questions: DraftQuestion[] };
      const pending = detail.questions.filter(
        q => q.solutionStatus === 'pending' || q.solutionStatus === 'error',
      );
      if (pending.length === 0) {
        alert('All questions in this paper already have solutions.');
        return;
      }

      for (let i = 0; i < pending.length; i += 10) {
        const chunk = pending.slice(i, i + 10);
        const solveRes = await fetch('/api/process-pdf/solve', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questions: chunk.map(q => ({
              id: q.id,
              question: q.question,
              options: q.options,
              correctOption: q.correctOption,
              extractedAnswerKey: q.extractedAnswerKey,
              hasDiagramWarning: q.hasDiagramWarning,
            })),
          }),
        });
        if (!solveRes.ok) {
          const body = (await solveRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Solution generation failed.');
        }
        const solvedData = (await solveRes.json()) as { questions: DraftQuestion[] };
        // Patch each question individually by its exact ID (no string matching!)
        for (let idx = 0; idx < chunk.length; idx++) {
          const target = chunk[idx];
          const solved = solvedData.questions[idx];
          if (!solved) continue;
          await fetch(
            `/api/quiz/${encodeURIComponent(paperId)}/questions/${encodeURIComponent(target.id)}`,
            {
              method: 'PATCH',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                correctOption: solved.correctOption,
                keyConflict: solved.keyConflict,
                solution: solved.solution,
                solutionStatus: solved.solutionStatus,
                hasDiagramWarning: target.hasDiagramWarning || solved.hasDiagramWarning,
                generationMeta: solved.generationMeta,
              }),
            },
          );
        }
      }
      fetchPapers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to generate solutions.');
    } finally {
      setGeneratingSolutionsId(null);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center p-4 relative">
        <div className="fixed inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 max-w-md w-full rounded-3xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur-xl shadow-2xl space-y-6"
        >
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Papers
            </Link>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-indigo-300">
              Admin Studio
            </span>
          </div>

          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7 text-indigo-300" />
            </div>
            <h1 className="text-2xl font-bold text-white">Admin Sign In</h1>
            <p className="text-sm text-slate-300">
              Sign in with your server-configured admin password.
            </p>
          </div>

          {!authConfigured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
              <span>{authConfigMsg || 'ADMIN_PASSWORD and SESSION_SECRET must be configured on the server.'}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-200">
                Admin Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  className="w-full px-4 py-3 pr-11 rounded-xl bg-slate-900/90 border border-white/10 text-white placeholder-slate-400 outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <p role="alert" className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy || !authConfigured}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2"
            >
              {loginBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 px-4 sm:px-8 py-8 sm:py-10 overflow-x-clip">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Top Admin Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Papers
            </Link>
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">Admin Studio</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-200 text-xs font-semibold transition-colors"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              Reports
              {pendingReportsCount !== null && pendingReportsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-orange-500 text-slate-950 text-[10px] font-bold">
                  {pendingReportsCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </header>

        {/* Saved notice */}
        {savedNotice && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-emerald-100">
              Saved <strong>{savedNotice.title}</strong> as <strong className="uppercase">{savedNotice.status}</strong>.
            </p>
            <div className="flex gap-2">
              <Link
                href={`/admin/quiz/${savedNotice.id}`}
                className="px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                Edit Questions
              </Link>
              <Link
                href={`/quiz/${savedNotice.id}`}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
              >
                Open Paper
              </Link>
            </div>
          </div>
        )}

        {/* Upload & Extract Card */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-300 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Upload DPP PDF</h2>
              <p className="text-xs text-slate-300">
                Split into safe page chunks in your browser before extraction. Review before publishing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="paper-title" className="text-xs font-medium text-slate-200 block">
                Paper Title
              </label>
              <input
                id="paper-title"
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g., Rotational Motion DPP-03"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white placeholder-slate-400 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="paper-subject" className="text-xs font-medium text-slate-200 block">
                Subject
              </label>
              <select
                id="paper-subject"
                value={subject}
                onChange={e => setSubject(e.target.value as Subject)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="physics">Physics</option>
                <option value="chemistry">Chemistry</option>
                <option value="math">Mathematics</option>
                <option value="biology">Biology</option>
                <option value="mixed">Mixed</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="paper-difficulty" className="text-xs font-medium text-slate-200 block">
                Difficulty
              </label>
              <select
                id="paper-difficulty"
                value={difficulty}
                onChange={e => setDifficulty(e.target.value as Difficulty)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="mixed">Mixed</option>
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="paper-chapter" className="text-xs font-medium text-slate-200 block">
                Chapter / Topic (optional)
              </label>
              <input
                id="paper-chapter"
                type="text"
                value={chapter}
                onChange={e => setChapter(e.target.value)}
                placeholder="e.g., Electrostatics"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white placeholder-slate-400 outline-none focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="paper-duration" className="text-xs font-medium text-slate-200 block">
                Default Timer in Minutes (optional)
              </label>
              <input
                id="paper-duration"
                type="number"
                min={1}
                max={360}
                value={durationMin}
                onChange={e => setDurationMin(e.target.value)}
                placeholder="Auto (3 min / question)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white placeholder-slate-400 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer hover:bg-white/[0.06] transition-colors">
            <input
              type="checkbox"
              checked={extractOnly}
              onChange={e => setExtractOnly(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded accent-indigo-500"
            />
            <div>
              <span className="text-sm font-medium text-slate-100 block">Extract Only (Fast Mode)</span>
              <span className="text-xs text-slate-300">
                Skip AI solution generation now; generate missing solutions later per paper.
              </span>
            </div>
          </label>

          <div
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped?.type === 'application/pdf') {
                setFile(dropped);
                setUploadError(null);
              } else {
                setUploadError('Please upload a valid PDF file.');
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
              file ? 'border-indigo-400 bg-indigo-500/10' : 'border-white/15 hover:border-indigo-400/60'
            }`}
          >
            <input
              id="pdf-file-input"
              type="file"
              accept="application/pdf"
              disabled={ingesting}
              onChange={e => {
                setFile(e.target.files?.[0] ?? null);
                setUploadError(null);
              }}
              className="hidden"
            />
            <label
              htmlFor="pdf-file-input"
              className={`cursor-pointer flex flex-col items-center gap-3 ${ingesting ? 'opacity-50 pointer-events-none' : ''}`}
            >
              {file ? (
                <>
                  <CheckCircle2 className="w-8 h-8 text-indigo-300" />
                  <span className="text-sm font-semibold text-white break-all">{file.name}</span>
                  <span className="text-xs text-slate-300">
                    {(file.size / 1024 / 1024).toFixed(2)} MB • Validated in chunks before upload
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-8 h-8 text-slate-300" />
                  <span className="text-sm font-medium text-white">Click to upload or drag &amp; drop a PDF</span>
                  <span className="text-xs text-slate-400">
                    Automatically split into small page chunks to prevent memory/payload failures
                  </span>
                </>
              )}
            </label>
          </div>

          <AnimatePresence>
            {uploadError && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{uploadError}</span>
              </motion.div>
            )}
            {ingesting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 flex items-center justify-center gap-3 text-sm text-indigo-200"
              >
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{progressStep || 'Processing PDF…'}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            disabled={!file || ingesting}
            onClick={handleExtractAndStage}
            className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-300/70 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            {ingesting ? 'Extracting…' : 'Extract & Preview Questions'}
          </button>
        </section>

        {/* Preview Before Publish */}
        {stagedQuestions && (
          <section className="rounded-3xl border border-indigo-500/30 bg-indigo-500/[0.04] p-5 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">
                  Preview Extracted Paper ({stagedQuestions.length} Questions)
                </h2>
                <p className="text-xs text-slate-300">
                  Review conflicts and diagram flags before saving. Defaults to Draft so students never see unreviewed output.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStagedQuestions(null)}
                className="text-xs text-slate-300 hover:text-white underline"
              >
                Discard Preview
              </button>
            </div>

            <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
              {stagedQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-indigo-300">Q{idx + 1}</span>
                    <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">
                      Key: {q.correctOption ?? 'None'}
                    </span>
                    {q.keyConflict && (
                      <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-200 border border-red-500/40 font-semibold">
                        Key Conflict
                      </span>
                    )}
                    {q.hasDiagramWarning && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40 font-semibold">
                        Diagram Flag
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-white/5 text-slate-300 capitalize">
                      {q.solutionStatus}
                    </span>
                  </div>
                  <div className="text-sm text-slate-100">
                    <MathMarkdown content={q.question} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 justify-end pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => handleSavePaper(false)}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                {savingDraft && <Loader2 className="w-4 h-4 animate-spin" />}
                Save as Draft
              </button>
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => handleSavePaper(true)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Globe className="w-4 h-4" />
                Save &amp; Publish
              </button>
            </div>
          </section>
        )}

        {/* Manage Papers */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
            <h2 className="text-xl font-bold text-white">Manage Papers</h2>
            {!loadingPapers && !papersError && (
              <span className="text-xs font-semibold text-slate-300 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
                {papers.length} Total
              </span>
            )}
          </div>

          {loadingPapers ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
            </div>
          ) : papersError ? (
            <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-6 text-center space-y-3">
              <p className="text-sm text-red-200">{papersError}</p>
              <button
                type="button"
                onClick={fetchPapers}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : papers.length === 0 ? (
            <p className="text-center py-10 text-sm text-slate-300">No papers created yet.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {papers.map(paper => (
                <div
                  key={paper.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    {editingId === paper.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newTitle}
                          onChange={e => setNewTitle(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleRename(paper.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-900 border border-indigo-500 text-sm text-white outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          aria-label="Confirm rename"
                          onClick={() => handleRename(paper.id)}
                          className="p-1.5 rounded-lg text-emerald-300 hover:bg-emerald-500/10"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-lg text-red-300 hover:bg-red-500/10"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/quiz/${paper.id}`}
                            className="text-base font-semibold text-white hover:text-indigo-300 transition-colors truncate"
                          >
                            {paper.title}
                          </Link>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              paper.status === 'published'
                                ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-200 border-amber-500/30'
                            }`}
                          >
                            {paper.status}
                          </span>
                          {paper.keyConflictCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/15 text-red-200 border border-red-500/30">
                              {paper.keyConflictCount} conflict{paper.keyConflictCount === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300">
                          {paper.subject.toUpperCase()} • {paper.solvedCount}/{paper.questionCount} solved •{' '}
                          {new Date(paper.createdAt).toLocaleDateString()}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {deletingId === paper.id ? (
                      <div className="flex items-center gap-1.5 bg-red-500/10 border border-red-500/30 rounded-lg px-2 py-1">
                        <span className="text-xs text-red-200">Delete?</span>
                        <button
                          type="button"
                          disabled={busyPaperId === paper.id}
                          onClick={() => handleDelete(paper.id)}
                          className="p-1 rounded bg-red-600 text-white hover:bg-red-500"
                          aria-label="Confirm delete paper"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          aria-label="Cancel delete"
                          className="p-1 text-slate-300 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyPaperId === paper.id}
                          onClick={() => handleTogglePublish(paper)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200"
                        >
                          {paper.status === 'published' ? 'Unpublish' : 'Publish'}
                        </button>
                        <button
                          type="button"
                          disabled={generatingSolutionsId !== null}
                          onClick={() => handleGenerateMissing(paper.id)}
                          aria-label={`Generate missing solutions for ${paper.title}`}
                          title="Generate missing solutions"
                          className="p-2 rounded-lg text-slate-300 hover:text-amber-300 hover:bg-amber-500/10 disabled:opacity-40"
                        >
                          {generatingSolutionsId === paper.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </button>
                        <Link
                          href={`/admin/quiz/${paper.id}`}
                          aria-label={`Edit questions in ${paper.title}`}
                          title="Edit questions"
                          className="p-2 rounded-lg text-slate-300 hover:text-indigo-300 hover:bg-indigo-500/10"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(paper.id);
                            setNewTitle(paper.title);
                          }}
                          aria-label={`Rename ${paper.title}`}
                          className="px-2 py-1.5 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/10"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(paper.id)}
                          aria-label={`Delete ${paper.title}`}
                          className="p-2 rounded-lg text-slate-300 hover:text-red-300 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
