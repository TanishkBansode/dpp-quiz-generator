import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import QuizClient from './quiz-client';

export default function QuizPageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-10 h-10 text-indigo-400 animate-spin" />
          <p className="text-sm text-slate-300">Loading paper…</p>
        </div>
      }
    >
      <QuizClient />
    </Suspense>
  );
}
