'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, FileText, Loader2, AlertCircle, ArrowLeft, CheckCircle2, Sparkles, Trash2, Pencil, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Link from 'next/link';

interface QuizMeta {
  id: string;
  title: string;
  createdAt: string;
  questionCount: number;
}

export default function AdminPage() {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);
  const [progressStep, setProgressStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  
  const [extractOnly, setExtractOnly] = useState(false);
  const [generatingSolutionsId, setGeneratingSolutionsId] = useState<string | null>(null);
  
  const [quizzes, setQuizzes] = useState<QuizMeta[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

  const router = useRouter();

  const fetchQuizzes = async () => {
    setLoadingQuizzes(true);
    try {
      const res = await fetch('/api/quizzes');
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Failed to fetch: ${res.status} ${text.substring(0, 50)}`);
      }
      const data = await res.json();
      setQuizzes(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Failed to fetch quizzes:', err);
    } finally {
      setLoadingQuizzes(false);
    }
  };

  useEffect(() => {
    if (isAuthorized) {
      fetchQuizzes();
    }
  }, [isAuthorized]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123';
    
    if (passwordInput === adminPassword) {
      setIsAuthorized(true);
      setAuthError(false);
      localStorage.setItem('admin_session', adminPassword);
    } else {
      setAuthError(true);
    }
  };

  useEffect(() => {
    const session = localStorage.getItem('admin_session');
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123';
    if (session === adminPassword) {
      setIsAuthorized(true);
    }
  }, []);

  const handleRename = async (id: string) => {
    if (!newTitle.trim()) return;
    try {
      const res = await fetch(`/api/quiz/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle }),
      });
      if (res.ok) {
        setQuizzes(quizzes.map(q => q.id === id ? { ...q, title: newTitle } : q));
        setEditingId(null);
      }
    } catch (err) {
      console.error('Failed to rename quiz:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/quiz/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setQuizzes(quizzes.filter(q => q.id !== id));
        setIsDeletingId(null);
      }
    } catch (err) {
      console.error('Failed to delete quiz:', err);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 max-w-md w-full bg-white/[0.02] border border-white/10 rounded-3xl p-8 backdrop-blur-xl shadow-2xl"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-500/20">
              <Sparkles className="w-8 h-8 text-indigo-400" />
            </div>
            <h1 className="text-2xl font-bold">Admin Access</h1>
            <p className="text-slate-400 mt-2">Enter the admin password to continue.</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              placeholder="Admin Password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className={`w-full px-4 py-3 bg-white/5 border rounded-xl text-white outline-none transition-all ${authError ? 'border-red-500' : 'border-white/10 focus:border-indigo-500'}`}
              autoFocus
            />
            {authError && <p className="text-red-400 text-sm">Incorrect password. Please try again.</p>}
            <button className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-medium transition-colors">
              Enter Dashboard
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type === 'application/pdf') {
        setFile(droppedFile);
        setError(null);
      } else {
        setError('Please upload a PDF file.');
      }
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const base64 = reader.result.split(',')[1];
          resolve(base64);
        } else {
          reject(new Error('Failed to read file'));
        }
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    setError(null);
    setProgressStep('Reading PDF file...');

    try {
      const base64Data = await fileToBase64(file);
      
      // Phase 1: Extraction
      setProgressStep('Extracting questions from PDF...');
      
      const extractRes = await fetch('/api/process-pdf/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data,
          fileName: file.name
        })
      });

      if (!extractRes.ok) {
        const text = await extractRes.text();
        throw new Error(`Extraction failed (${extractRes.status}): ${text.substring(0, 100)}`);
      }

      const extractData = await extractRes.json();
      const extractedQuestions = extractData.questions;

      let questions = [];

      if (extractOnly) {
        questions = extractedQuestions.map((q: any) => ({
          ...q,
          solution: "*Solution pending generation*",
        }));
      } else {
        // Phase 2: Solution Generation (with client-side batching to avoid timeouts)
        const allSolvedQuestions = [];
        const solveChunkSize = 10; // Process 10 questions per API call to reduce wait time
        
        const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        for (let i = 0; i < extractedQuestions.length; i += solveChunkSize) {
          if (i > 0) {
            await sleep(5000); // Wait 5 seconds between batch calls
          }
          
          const chunk = extractedQuestions.slice(i, i + solveChunkSize);
          setProgressStep(`Generating solutions: ${i + 1}-${Math.min(i + solveChunkSize, extractedQuestions.length)} of ${extractedQuestions.length}...`);

          const solveRes = await fetch('/api/process-pdf/solve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              questions: chunk
            })
          });

          if (!solveRes.ok) {
            const text = await solveRes.text();
            throw new Error(`Solving failed at batch ${i/solveChunkSize + 1} (${solveRes.status}): ${text.substring(0, 100)}`);
          }

          const solveData = await solveRes.json();
          allSolvedQuestions.push(...solveData.questions);
        }

        questions = allSolvedQuestions;
      }

      setProgressStep(`Found ${questions.length} questions. Saving quiz...`);

      // Save the generated quiz
      const saveRes = await fetch('/api/save-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          title: title || file.name.replace('.pdf', ''),
          questions 
        }),
      });

      if (!saveRes.ok) {
        const text = await saveRes.text();
        throw new Error(`Saving failed (${saveRes.status}): ${text.substring(0, 100)}`);
      }

      const saveData = await saveRes.json();

      setProgressStep('Done! Refreshing quiz list...');
      fetchQuizzes();
      setLoading(false);
      setFile(null);
      setTitle('');
      
      setTimeout(() => {
        setProgressStep('');
      }, 2000);

    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || 'An error occurred while processing the PDF.');
      setLoading(false);
      setProgressStep('');
    }
  };

  const handleGenerateSolutions = async (id: string) => {
    if (!confirm("This will generate missing solutions for this quiz. Proceed?")) return;
    setGeneratingSolutionsId(id);
    try {
      const res = await fetch(`/api/quiz/${id}`);
      if (!res.ok) throw new Error("Failed to fetch quiz details.");
      const data = await res.json();
      const questions = data.questions || [];
      
      const questionsToSolve = questions.filter(
        (q: any) => !q.solution || q.solution === "*Solution pending generation*" || q.solution.includes("Error generating solution")
      );
      
      if (questionsToSolve.length === 0) {
        alert("All questions already have solutions!");
        setGeneratingSolutionsId(null);
        return;
      }
      
      const solveChunkSize = 10;
      const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
      let solvedMap = new Map();
      
      for (let i = 0; i < questionsToSolve.length; i += solveChunkSize) {
        if (i > 0) await sleep(5000);
        const chunk = questionsToSolve.slice(i, i + solveChunkSize);
        const solveRes = await fetch('/api/process-pdf/solve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ questions: chunk })
        });
        
        if (!solveRes.ok) {
          const text = await solveRes.text();
          throw new Error(`Solving failed (${solveRes.status}): ${text.substring(0, 100)}`);
        }
        
        const solveData = await solveRes.json();
        solveData.questions.forEach((sq: any) => {
           solvedMap.set(sq.question, sq);
        });
      }
      
      const updatedQuestions = questions.map((q: any) => {
        if (solvedMap.has(q.question)) {
          return solvedMap.get(q.question);
        }
        return q;
      });
      
      const patchRes = await fetch(`/api/quiz/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: updatedQuestions }),
      });
      
      if (!patchRes.ok) throw new Error("Failed to save updated solutions.");
      
      alert("Solutions generated successfully!");
    } catch (err: any) {
      console.error(err);
      alert(`Failed to generate solutions: ${err.message}`);
    } finally {
      setGeneratingSolutionsId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 selection:bg-indigo-500/30 flex flex-col items-center py-12 px-4 relative">
      {/* Background Pattern */}
      <div className="absolute inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
      
      {/* Ambient glowing orbs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-indigo-600/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-blue-600/10 blur-[150px] pointer-events-none" />

      <div className="w-full max-w-4xl space-y-8 sm:space-y-12 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="bg-white/[0.02] border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-8 backdrop-blur-xl"
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href="/" className="text-slate-400 hover:text-white flex items-center text-sm font-medium transition-colors sm:self-auto self-start">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Home
            </Link>
            <div className="flex items-center space-x-3 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
              <Link href="/admin/reports" className="bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold px-4 py-1.5 rounded-full uppercase tracking-wider flex items-center hover:bg-orange-500/20 transition-all shadow-sm">
                <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
                Reports
              </Link>
              <div className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold px-4 py-1.5 rounded-full uppercase tracking-wider flex items-center">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Admin Portal
              </div>
            </div>
          </div>

          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-500/10 text-indigo-400 mb-2 ring-1 ring-inset ring-indigo-500/20 shadow-inner">
              <FileText className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">Upload DPP PDF</h1>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-slate-300 mb-2">
                Quiz Title (Optional)
              </label>
              <input
                type="text"
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Physics Chapter 1 DPP"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
              />
            </div>

            <label className="flex items-center space-x-3 cursor-pointer p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <input
                type="checkbox"
                checked={extractOnly}
                onChange={(e) => setExtractOnly(e.target.checked)}
                className="w-5 h-5 rounded border-white/10 text-indigo-500 focus:ring-indigo-500 bg-white/5 cursor-pointer accent-indigo-500"
              />
              <div>
                <span className="text-sm font-medium text-slate-200 block">Extract Only (Fast Mode)</span>
                <span className="text-xs text-slate-500">Skips generating solutions. You can generate them later.</span>
              </div>
            </label>

            <div 
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all duration-300 relative overflow-hidden group ${
                file ? 'border-indigo-500 bg-indigo-500/5' : 'border-white/10 hover:border-indigo-500/50 hover:bg-white/5'
              }`}
            >
              <input 
                type="file" 
                accept="application/pdf" 
                onChange={handleFileChange} 
                className="hidden" 
                id="file-upload" 
                disabled={loading}
              />
              <label 
                htmlFor="file-upload"
                className={`cursor-pointer flex flex-col items-center justify-center space-y-4 ${loading ? 'pointer-events-none opacity-50' : ''}`}
              >
                {file ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-indigo-500/20 flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8 text-indigo-400" />
                    </div>
                    <div>
                      <div className="text-indigo-300 font-medium text-lg">{file.name}</div>
                      <div className="text-slate-500 text-sm mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB PDF Document</div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Upload className="w-8 h-8 text-slate-400 group-hover:text-indigo-400 transition-colors" />
                    </div>
                    <div>
                      <div className="text-slate-200 font-medium text-lg">Click to upload or drag & drop</div>
                      <div className="text-slate-500 text-sm mt-1">PDF files only (max 50MB recommended)</div>
                    </div>
                  </>
                )}
              </label>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center space-x-3 text-red-400 bg-red-500/10 border border-red-500/20 p-4 rounded-xl text-sm"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            {loading && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-indigo-500/10 border border-indigo-500/20 p-4 rounded-xl flex flex-col items-center justify-center space-y-3"
              >
                <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                <p className="text-indigo-300 text-sm font-medium animate-pulse">{progressStep}</p>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            onClick={handleUpload}
            disabled={!file || loading}
            className="relative w-full overflow-hidden flex items-center justify-center py-4 px-4 rounded-xl text-white font-medium bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-all duration-300 shadow-lg shadow-indigo-500/25"
          >
            {loading ? (
              <span className="flex items-center">
                Processing PDF...
              </span>
            ) : (
              <span className="flex items-center">
                <Sparkles className="w-5 h-5 mr-2" />
                Generate Magic Quiz
              </span>
            )}
          </button>
        </motion.div>

        {/* Manage Quizzes Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/[0.02] border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-white/5 pb-6">
            <h2 className="text-2xl font-bold text-white">Manage Quizzes</h2>
            <div className="text-xs font-semibold text-slate-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
              {quizzes.length} Total
            </div>
          </div>

          {loadingQuizzes ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : quizzes.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              No quizzes available to manage.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {quizzes.map((quiz) => (
                <div key={quiz.id} className="py-4 flex items-center justify-between group">
                  <div className="flex-grow mr-4">
                    {editingId === quiz.id ? (
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          className="flex-grow bg-white/10 border border-indigo-500 rounded px-3 py-1 text-white outline-none focus:ring-1 focus:ring-indigo-500"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRename(quiz.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                        />
                        <button 
                          onClick={() => handleRename(quiz.id)}
                          className="p-1.5 text-green-400 hover:bg-green-400/10 rounded-md transition-colors"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setEditingId(null)}
                          className="p-1.5 text-red-400 hover:bg-red-400/10 rounded-md transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col">
                        <h3 className="text-lg font-medium text-slate-200">{quiz.title}</h3>
                        <p className="text-xs text-slate-500">
                          {quiz.questionCount} Questions • {new Date(quiz.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {isDeletingId === quiz.id ? (
                      <div className="flex items-center bg-red-500/10 border border-red-500/20 rounded-lg p-1">
                        <span className="text-xs text-red-400 px-2 font-medium">Confirm?</span>
                        <button 
                          onClick={() => handleDelete(quiz.id)}
                          className="p-1.5 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors shadow-sm"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setIsDeletingId(null)}
                          className="p-1.5 text-slate-400 hover:text-white transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : editingId !== quiz.id && (
                      <>
                        <button 
                          onClick={() => handleGenerateSolutions(quiz.id)}
                          disabled={generatingSolutionsId !== null}
                          className="p-2 text-slate-400 hover:text-amber-400 hover:bg-amber-400/10 rounded-xl transition-all disabled:opacity-50"
                          title="Generate Missing Solutions"
                        >
                          {generatingSolutionsId === quiz.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </button>
                        <button 
                          onClick={() => {
                            setEditingId(quiz.id);
                            setNewTitle(quiz.title);
                          }}
                          className="p-2 text-slate-400 hover:text-indigo-400 hover:bg-indigo-400/10 rounded-xl transition-all disabled:opacity-50"
                          title="Rename Quiz"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => setIsDeletingId(quiz.id)}
                          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all disabled:opacity-50"
                          title="Delete Quiz"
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
        </motion.div>
      </div>
    </div>
  );
}
