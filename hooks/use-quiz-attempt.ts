'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MarkingScheme, OptionKey, PaperDetail } from '@/types/quiz';
import { calculateScoreBreakdown, getPaletteState } from '@/lib/scoring';
import {
  clearAttempt,
  loadAttempt,
  makeSnippet,
  recordMistakes,
  saveAttempt,
  upsertPaperProgress,
  type PersistedAttempt,
} from '@/lib/student-store';

export type QuizMode = 'practice' | 'test';

export function useQuizAttempt(paper: PaperDetail | null, initialQuestionIndex = 0) {
  const [mode, setMode] = useState<QuizMode | null>(null);
  const [currentIndex, setCurrentIndex] = useState(initialQuestionIndex);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, OptionKey>>({});
  const [visitedIndices, setVisitedIndices] = useState<number[]>([initialQuestionIndex]);
  const [markedIndices, setMarkedIndices] = useState<number[]>([]);
  const [timeSpentSecByIndex, setTimeSpentSecByIndex] = useState<Record<number, number>>({});
  const [remainingTimerSec, setRemainingTimerSec] = useState<number | null>(null);
  const [totalTimerSec, setTotalTimerSec] = useState<number | null>(null);
  const [markingScheme, setMarkingScheme] = useState<MarkingScheme>({
    correct: 4,
    incorrect: -1,
    unanswered: 0,
  });
  const [showResults, setShowResults] = useState(false);
  const [revealedInPractice, setRevealedInPractice] = useState<Record<number, boolean>>({});
  const [savedPromptAttempt, setSavedPromptAttempt] = useState<PersistedAttempt | null>(null);
  const [activeSubset, setActiveSubset] = useState<number[] | null>(null);
  const persistedReadyRef = useRef(false);

  // Sync default marking scheme & detect resumable localStorage attempt
  useEffect(() => {
    if (!paper) return;
    setMarkingScheme(paper.markingScheme);
    const saved = loadAttempt(paper.id);
    if (saved && !saved.showResults && Object.keys(saved.selectedOptions).length > 0) {
      setSavedPromptAttempt(saved);
    }
    persistedReadyRef.current = true;
  }, [paper]);

  // Honor ?q=<index> deep links
  useEffect(() => {
    if (!paper) return;
    const clamped = Math.max(0, Math.min(paper.questions.length - 1, initialQuestionIndex));
    if (initialQuestionIndex > 0 && mode === null) {
      setCurrentIndex(clamped);
      setVisitedIndices(prev => (prev.includes(clamped) ? prev : [...prev, clamped]));
    }
  }, [paper, initialQuestionIndex, mode]);

  const startSession = useCallback(
    (chosenMode: QuizMode, config?: { durationMin?: number | null; scheme?: MarkingScheme }) => {
      if (!paper) return;
      clearAttempt(paper.id);
      setSavedPromptAttempt(null);
      setActiveSubset(null);
      setMode(chosenMode);
      const startIdx = Math.max(0, Math.min(paper.questions.length - 1, initialQuestionIndex));
      setCurrentIndex(startIdx);
      setSelectedOptions({});
      setVisitedIndices([startIdx]);
      setMarkedIndices([]);
      setTimeSpentSecByIndex({});
      setRevealedInPractice({});
      setShowResults(false);
      if (config?.scheme) setMarkingScheme(config.scheme);

      const durMin = config?.durationMin;
      if (chosenMode === 'test' && durMin && durMin > 0) {
        setTotalTimerSec(durMin * 60);
        setRemainingTimerSec(durMin * 60);
      } else {
        setTotalTimerSec(null);
        setRemainingTimerSec(null);
      }
    },
    [paper, initialQuestionIndex],
  );

  const resumeSavedAttempt = useCallback(() => {
    if (!savedPromptAttempt) return;
    setMode(savedPromptAttempt.mode);
    setCurrentIndex(savedPromptAttempt.currentQuestionIndex);
    setSelectedOptions(savedPromptAttempt.selectedOptions);
    setVisitedIndices(savedPromptAttempt.visitedIndices);
    setMarkedIndices(savedPromptAttempt.markedIndices);
    setTimeSpentSecByIndex(savedPromptAttempt.timeSpentSecByIndex);
    setRemainingTimerSec(savedPromptAttempt.remainingTimerSec);
    setTotalTimerSec(savedPromptAttempt.totalTimerSec);
    setMarkingScheme(savedPromptAttempt.markingScheme);
    setShowResults(false);
    setSavedPromptAttempt(null);
  }, [savedPromptAttempt]);

  const dismissSavedAttempt = useCallback(() => {
    if (paper) clearAttempt(paper.id);
    setSavedPromptAttempt(null);
  }, [paper]);

  const finishAttempt = useCallback(() => {
    if (!paper) return;
    setShowResults(true);
    const activeQuestions = activeSubset
      ? activeSubset.map(idx => paper.questions[idx])
      : paper.questions;
    const remappedSelected: Record<number, OptionKey> = {};
    if (activeSubset) {
      activeSubset.forEach((origIdx, pos) => {
        if (selectedOptions[origIdx]) remappedSelected[pos] = selectedOptions[origIdx];
      });
    } else {
      Object.assign(remappedSelected, selectedOptions);
    }

    const breakdown = calculateScoreBreakdown(
      activeQuestions,
      remappedSelected,
      markingScheme,
      markedIndices,
      timeSpentSecByIndex,
    );

    // Log wrong answers into local-first Mistake Notebook
    const wrongEntries = activeQuestions
      .map((q, idx) => {
        const chosen = remappedSelected[idx];
        if (!chosen || !q.correctOption || chosen === q.correctOption) return null;
        return {
          quizId: paper.id,
          quizTitle: paper.title,
          subject: paper.subject,
          questionId: q.id,
          questionOrder: q.order,
          snippet: makeSnippet(q.question),
          selectedOption: chosen,
          correctOption: q.correctOption,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (wrongEntries.length > 0) {
      recordMistakes(wrongEntries);
    }

    if (!activeSubset) {
      upsertPaperProgress({
        quizId: paper.id,
        quizTitle: paper.title,
        status: 'completed',
        answeredCount: breakdown.answered,
        totalQuestions: paper.questions.length,
        bestMarks: breakdown.marks,
        maxMarks: breakdown.maxMarks,
        bestAccuracy: breakdown.accuracyPercent,
        lastMode: mode ?? 'test',
        updatedAt: new Date().toISOString(),
      });
      clearAttempt(paper.id);
    }
  }, [paper, activeSubset, selectedOptions, markingScheme, markedIndices, timeSpentSecByIndex, mode]);

  // Tick elapsed time per question & countdown timer in Test Mode
  useEffect(() => {
    if (!paper || !mode || showResults) return;
    const id = window.setInterval(() => {
      setTimeSpentSecByIndex(prev => ({
        ...prev,
        [currentIndex]: (prev[currentIndex] ?? 0) + 1,
      }));
      if (mode === 'test') {
        setRemainingTimerSec(prev => {
          if (prev === null) return null;
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [paper, mode, showResults, currentIndex]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (mode === 'test' && !showResults && remainingTimerSec === 0) {
      finishAttempt();
    }
  }, [mode, showResults, remainingTimerSec, finishAttempt]);

  // Persist active attempt to localStorage
  useEffect(() => {
    if (!paper || !mode || showResults || !persistedReadyRef.current || activeSubset) return;
    const attempt: PersistedAttempt = {
      version: 1,
      quizId: paper.id,
      quizTitle: paper.title,
      mode,
      currentQuestionIndex: currentIndex,
      selectedOptions,
      visitedIndices,
      markedIndices,
      timeSpentSecByIndex,
      remainingTimerSec,
      totalTimerSec,
      showResults: false,
      markingScheme,
      updatedAt: new Date().toISOString(),
    };
    saveAttempt(attempt);

    upsertPaperProgress({
      quizId: paper.id,
      quizTitle: paper.title,
      status: 'in_progress',
      answeredCount: Object.keys(selectedOptions).length,
      totalQuestions: paper.questions.length,
      lastMode: mode,
      updatedAt: attempt.updatedAt,
    });
  }, [
    paper,
    mode,
    showResults,
    activeSubset,
    currentIndex,
    selectedOptions,
    visitedIndices,
    markedIndices,
    timeSpentSecByIndex,
    remainingTimerSec,
    totalTimerSec,
    markingScheme,
  ]);

  const goToQuestion = useCallback(
    (index: number) => {
      if (!paper) return;
      const clamped = Math.max(0, Math.min(paper.questions.length - 1, index));
      setCurrentIndex(clamped);
      setVisitedIndices(prev => (prev.includes(clamped) ? prev : [...prev, clamped]));
    },
    [paper],
  );

  const selectOption = useCallback(
    (option: OptionKey) => {
      if (showResults) return;
      // In Practice Mode, once the student explicitly reveals the solution we lock that question
      if (mode === 'practice' && revealedInPractice[currentIndex]) return;
      setSelectedOptions(prev => ({ ...prev, [currentIndex]: option }));
    },
    [showResults, mode, revealedInPractice, currentIndex],
  );

  const clearResponse = useCallback(() => {
    if (showResults) return;
    if (mode === 'practice' && revealedInPractice[currentIndex]) return;
    setSelectedOptions(prev => {
      const next = { ...prev };
      delete next[currentIndex];
      return next;
    });
  }, [showResults, mode, revealedInPractice, currentIndex]);

  const toggleMarkForReview = useCallback(
    (advanceNext = false) => {
      setMarkedIndices(prev =>
        prev.includes(currentIndex)
          ? prev.filter(i => i !== currentIndex)
          : [...prev, currentIndex],
      );
      if (advanceNext && paper && currentIndex < paper.questions.length - 1) {
        goToQuestion(currentIndex + 1);
      }
    },
    [currentIndex, paper, goToQuestion],
  );

  const revealPracticeSolution = useCallback(() => {
    setRevealedInPractice(prev => ({ ...prev, [currentIndex]: true }));
  }, [currentIndex]);

  const retryWrongAndSkipped = useCallback(() => {
    if (!paper) return;
    const indices = paper.questions
      .map((q, idx) => {
        const chosen = selectedOptions[idx];
        return !chosen || (q.correctOption && chosen !== q.correctOption) ? idx : -1;
      })
      .filter(idx => idx !== -1);

    if (indices.length === 0) return;
    setActiveSubset(indices);
    setMode('practice');
    setSelectedOptions({});
    setRevealedInPractice({});
    setMarkedIndices([]);
    setShowResults(false);
    setCurrentIndex(indices[0]);
    setVisitedIndices([indices[0]]);
    setRemainingTimerSec(null);
    setTotalTimerSec(null);
  }, [paper, selectedOptions]);

  const breakdown = useMemo(() => {
    if (!paper) return null;
    return calculateScoreBreakdown(
      paper.questions,
      selectedOptions,
      markingScheme,
      markedIndices,
      timeSpentSecByIndex,
    );
  }, [paper, selectedOptions, markingScheme, markedIndices, timeSpentSecByIndex]);

  const getIndexState = useCallback(
    (idx: number) =>
      getPaletteState(idx, {
        visited: visitedIndices,
        selectedOptions,
        markedForReview: markedIndices,
      }),
    [visitedIndices, selectedOptions, markedIndices],
  );

  return {
    mode,
    setMode,
    currentIndex,
    selectedOptions,
    visitedIndices,
    markedIndices,
    timeSpentSecByIndex,
    remainingTimerSec,
    totalTimerSec,
    markingScheme,
    setMarkingScheme,
    showResults,
    setShowResults,
    revealedInPractice,
    savedPromptAttempt,
    activeSubset,
    breakdown,
    startSession,
    resumeSavedAttempt,
    dismissSavedAttempt,
    goToQuestion,
    selectOption,
    clearResponse,
    toggleMarkForReview,
    revealPracticeSolution,
    finishAttempt,
    retryWrongAndSkipped,
    getIndexState,
  };
}
