import type { OptionKey, Subject } from '@/types/quiz';

const STORE_KEY = 'dpp_student_store_v1';
const ATTEMPT_PREFIX = 'dpp_attempt_v1_';

export interface SavedBookmark {
  quizId: string;
  quizTitle: string;
  subject: Subject;
  questionId: string;
  questionOrder: number;
  snippet: string;
  savedAt: string;
}

export interface SavedMistake {
  quizId: string;
  quizTitle: string;
  subject: Subject;
  questionId: string;
  questionOrder: number;
  snippet: string;
  selectedOption: OptionKey;
  correctOption: OptionKey;
  mastered: boolean;
  recordedAt: string;
}

export interface PaperProgressSummary {
  quizId: string;
  quizTitle: string;
  status: 'in_progress' | 'completed';
  answeredCount: number;
  totalQuestions: number;
  bestMarks?: number;
  maxMarks?: number;
  bestAccuracy?: number;
  lastMode?: 'practice' | 'test';
  updatedAt: string;
}

export interface StudentStore {
  version: 1;
  bookmarks: SavedBookmark[];
  mistakes: SavedMistake[];
  paperProgress: Record<string, PaperProgressSummary>;
}

const EMPTY_STORE: StudentStore = {
  version: 1,
  bookmarks: [],
  mistakes: [],
  paperProgress: {},
};

export interface PersistedAttempt {
  version: 1;
  quizId: string;
  quizTitle: string;
  mode: 'practice' | 'test';
  currentQuestionIndex: number;
  selectedOptions: Record<number, OptionKey>;
  visitedIndices: number[];
  markedIndices: number[];
  timeSpentSecByIndex: Record<number, number>;
  remainingTimerSec: number | null;
  totalTimerSec: number | null;
  showResults: boolean;
  markingScheme: { correct: number; incorrect: number; unanswered: number };
  updatedAt: string;
}

export function loadStudentStore(): StudentStore {
  if (typeof window === 'undefined') return { ...EMPTY_STORE, bookmarks: [], mistakes: [], paperProgress: {} };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { ...EMPTY_STORE, bookmarks: [], mistakes: [], paperProgress: {} };
    const parsed = JSON.parse(raw) as Partial<StudentStore>;
    if (parsed.version !== 1) return { ...EMPTY_STORE, bookmarks: [], mistakes: [], paperProgress: {} };
    return {
      version: 1,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      paperProgress:
        parsed.paperProgress && typeof parsed.paperProgress === 'object' ? parsed.paperProgress : {},
    };
  } catch {
    return { ...EMPTY_STORE, bookmarks: [], mistakes: [], paperProgress: {} };
  }
}

export function saveStudentStore(store: StudentStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('Could not persist student store:', err);
  }
}

export function makeSnippet(text: string, maxLen = 140): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen).trim()}…` : clean;
}

export function toggleBookmark(item: Omit<SavedBookmark, 'savedAt'>): { store: StudentStore; isBookmarked: boolean } {
  const store = loadStudentStore();
  const idx = store.bookmarks.findIndex(
    b => b.quizId === item.quizId && b.questionId === item.questionId,
  );
  let isBookmarked: boolean;
  if (idx >= 0) {
    store.bookmarks.splice(idx, 1);
    isBookmarked = false;
  } else {
    store.bookmarks.unshift({ ...item, savedAt: new Date().toISOString() });
    // Keep local storage bounded
    if (store.bookmarks.length > 500) store.bookmarks = store.bookmarks.slice(0, 500);
    isBookmarked = true;
  }
  saveStudentStore(store);
  return { store, isBookmarked };
}

export function recordMistakes(entries: Array<Omit<SavedMistake, 'mastered' | 'recordedAt'>>): StudentStore {
  const store = loadStudentStore();
  const now = new Date().toISOString();

  for (const entry of entries) {
    const existingIdx = store.mistakes.findIndex(
      m => m.quizId === entry.quizId && m.questionId === entry.questionId,
    );
    const updated: SavedMistake = { ...entry, mastered: false, recordedAt: now };
    if (existingIdx >= 0) {
      store.mistakes[existingIdx] = updated;
    } else {
      store.mistakes.unshift(updated);
    }
  }
  if (store.mistakes.length > 500) store.mistakes = store.mistakes.slice(0, 500);
  saveStudentStore(store);
  return store;
}

export function toggleMistakeMastered(quizId: string, questionId: string): StudentStore {
  const store = loadStudentStore();
  const item = store.mistakes.find(m => m.quizId === quizId && m.questionId === questionId);
  if (item) {
    item.mastered = !item.mastered;
    saveStudentStore(store);
  }
  return store;
}

export function removeMistake(quizId: string, questionId: string): StudentStore {
  const store = loadStudentStore();
  store.mistakes = store.mistakes.filter(m => !(m.quizId === quizId && m.questionId === questionId));
  saveStudentStore(store);
  return store;
}

export function upsertPaperProgress(summary: PaperProgressSummary): StudentStore {
  const store = loadStudentStore();
  const prev = store.paperProgress[summary.quizId];
  const merged: PaperProgressSummary = {
    ...summary,
    bestMarks:
      summary.bestMarks !== undefined
        ? prev?.bestMarks !== undefined
          ? Math.max(prev.bestMarks, summary.bestMarks)
          : summary.bestMarks
        : prev?.bestMarks,
    bestAccuracy:
      summary.bestAccuracy !== undefined
        ? prev?.bestAccuracy !== undefined
          ? Math.max(prev.bestAccuracy, summary.bestAccuracy)
          : summary.bestAccuracy
        : prev?.bestAccuracy,
    maxMarks: summary.maxMarks ?? prev?.maxMarks,
  };
  store.paperProgress[summary.quizId] = merged;
  saveStudentStore(store);
  return store;
}

export function loadAttempt(quizId: string): PersistedAttempt | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${ATTEMPT_PREFIX}${quizId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAttempt>;
    if (parsed.version !== 1 || parsed.quizId !== quizId || !parsed.mode) return null;
    return {
      version: 1,
      quizId,
      quizTitle: typeof parsed.quizTitle === 'string' ? parsed.quizTitle : 'DPP Paper',
      mode: parsed.mode === 'test' ? 'test' : 'practice',
      currentQuestionIndex: typeof parsed.currentQuestionIndex === 'number' ? parsed.currentQuestionIndex : 0,
      selectedOptions: parsed.selectedOptions && typeof parsed.selectedOptions === 'object' ? parsed.selectedOptions : {},
      visitedIndices: Array.isArray(parsed.visitedIndices) ? parsed.visitedIndices : [0],
      markedIndices: Array.isArray(parsed.markedIndices) ? parsed.markedIndices : [],
      timeSpentSecByIndex:
        parsed.timeSpentSecByIndex && typeof parsed.timeSpentSecByIndex === 'object'
          ? parsed.timeSpentSecByIndex
          : {},
      remainingTimerSec: typeof parsed.remainingTimerSec === 'number' ? parsed.remainingTimerSec : null,
      totalTimerSec: typeof parsed.totalTimerSec === 'number' ? parsed.totalTimerSec : null,
      showResults: Boolean(parsed.showResults),
      markingScheme: parsed.markingScheme ?? { correct: 4, incorrect: -1, unanswered: 0 },
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveAttempt(attempt: PersistedAttempt): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${ATTEMPT_PREFIX}${attempt.quizId}`, JSON.stringify(attempt));
  } catch (err) {
    console.warn('Could not persist quiz attempt:', err);
  }
}

export function clearAttempt(quizId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${ATTEMPT_PREFIX}${quizId}`);
  } catch {
    // ignore
  }
}

export function exportStudentDataJson(): string {
  return JSON.stringify(loadStudentStore(), null, 2);
}

export function importStudentDataJson(rawJson: string): { ok: true; store: StudentStore } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<StudentStore>;
    if (parsed.version !== 1 || !Array.isArray(parsed.bookmarks) || !Array.isArray(parsed.mistakes)) {
      return { ok: false, error: 'Invalid backup file format.' };
    }
    const clean: StudentStore = {
      version: 1,
      bookmarks: parsed.bookmarks.slice(0, 500),
      mistakes: parsed.mistakes.slice(0, 500),
      paperProgress:
        parsed.paperProgress && typeof parsed.paperProgress === 'object' ? parsed.paperProgress : {},
    };
    saveStudentStore(clean);
    return { ok: true, store: clean };
  } catch {
    return { ok: false, error: 'Could not parse JSON backup file.' };
  }
}
