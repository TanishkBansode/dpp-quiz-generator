'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export const runtime = 'edge';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, XCircle, ArrowRight, BookOpen, Loader2, Share2, Sparkles, AlertCircle, ArrowLeft, Flag, LayoutGrid, X } from 'lucide-react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface Question {
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctOption: string;
  solution: string;
  pendingReportsCount?: number;
  adminMessage?: string;
}

export default function QuizPage() {
  const { id } = useParams();
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [quizTitle, setQuizTitle] = useState<string>('DPP Quiz');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [copied, setCopied] = useState(false);
  const [quizMode, setQuizMode] = useState<'immediate' | 'standard' | null>(null);
  const [flagging, setFlagging] = useState<Record<number, boolean>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [reportReason, setReportReason] = useState<string>('');
  const [isReporting, setIsReporting] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState(false);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isEditingAdminMessage, setIsEditingAdminMessage] = useState(false);
  const [adminMessageInput, setAdminMessageInput] = useState('');

  useEffect(() => {
    const fetchQuiz = async () => {
      try {
        const res = await fetch(`/api/quiz/${id}`);
        if (!res.ok) {
          throw new Error('Quiz not found');
        }
        const data = await res.json();
        if (data.questions) {
          setQuestions(data.questions);
          setQuizTitle(data.title || 'DPP Quiz');
        } else {
          // Fallback for old format
          setQuestions(data);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchQuiz();
  }, [id]);

  useEffect(() => {
    const session = localStorage.getItem('admin_session');
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'admin123';
    if (session === adminPassword) {
      setIsAdmin(true);
    }
  }, []);

  const handleSaveAdminMessage = async () => {
    const updatedQuestions = [...questions];
    updatedQuestions[currentQuestionIndex].adminMessage = adminMessageInput;
    
    try {
      const res = await fetch(`/api/quiz/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: updatedQuestions })
      });
      if (res.ok) {
        setQuestions(updatedQuestions);
        setIsEditingAdminMessage(false);
      }
    } catch(err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="bg-red-500/10 text-red-400 p-8 rounded-3xl max-w-md w-full text-center shadow-2xl border border-red-500/20 backdrop-blur-xl">
          <AlertCircle className="w-16 h-16 mx-auto mb-6 opacity-80" />
          <h2 className="text-2xl font-bold mb-3 text-white">Quiz Not Found</h2>
          <p className="text-slate-300 mb-8">{error}</p>
          <button 
            onClick={() => router.push('/')}
            className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors font-medium text-white"
          >
            Back to Quizzes
          </button>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <p className="text-slate-500">No questions found in this quiz.</p>
      </div>
    );
  }

  const handleOptionSelect = (option: string) => {
    if (showResults) return;
    // In immediate mode, don't allow changing answer once selected
    if (quizMode === 'immediate' && selectedOptions[currentQuestionIndex]) return;
    setSelectedOptions(prev => ({ ...prev, [currentQuestionIndex]: option }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setIsReporting(false);
      setIsEditingAdminMessage(false);
      setReportReason('');
    } else {
      if (showResults) {
        window.location.href = '/';
      } else {
        setShowResults(true);
        setCurrentQuestionIndex(0); // Reset to show results from beginning
      }
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
      setIsReporting(false);
      setIsEditingAdminMessage(false);
      setReportReason('');
    }
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach((q, idx) => {
      if (selectedOptions[idx] === q.correctOption) {
        score++;
      }
    });
    return score;
  };

  const currentQuestion = questions[currentQuestionIndex];
  const isAnswered = selectedOptions[currentQuestionIndex] !== undefined;
  const isCorrect = selectedOptions[currentQuestionIndex] === currentQuestion.correctOption;
  const showImmediateSolution = quizMode === 'immediate' && isAnswered;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFlag = async () => {
    if (flagging[currentQuestionIndex] || flagged[currentQuestionIndex]) return;
    
    if (!reportReason.trim()) {
      setIsReporting(true);
      return;
    }

    setFlagging(prev => ({ ...prev, [currentQuestionIndex]: true }));
    try {
      const res = await fetch('/api/quiz/flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizId: id,
          questionIndex: currentQuestionIndex,
          questionText: currentQuestion.question.substring(0, 100) + '...',
          reason: reportReason
        })
      });

      if (res.ok) {
        setFlagged(prev => ({ ...prev, [currentQuestionIndex]: true }));
        setIsReporting(false);
        setReportReason('');
      }
    } catch (err) {
      console.error('Flagging error:', err);
    } finally {
      setFlagging(prev => ({ ...prev, [currentQuestionIndex]: false }));
    }
  };

  const handleJumpToQuestion = (index: number) => {
    setCurrentQuestionIndex(index);
    setIsReporting(false);
    setIsEditingAdminMessage(false);
    setReportReason('');
    setShowGrid(false);
    if (showResults) {
      // If we are in review mode, we might want to keep that state
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 selection:bg-indigo-500/30 py-12 px-4 sm:px-6 lg:px-8 relative overflow-x-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 z-0 opacity-[0.03] bg-grid-slate-100 pointer-events-none" />
      
      {/* Ambient glowing orbs based on correct/incorrect/neutral state */}
      <div className={`absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-[150px] pointer-events-none transition-colors duration-1000 ${
        (showResults || showImmediateSolution) ? (isCorrect ? 'bg-emerald-600/10' : 'bg-red-600/10') : 'bg-indigo-600/10'
      }`} />
      
      <div className="relative z-10 max-w-4xl mx-auto tracking-wider">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div className="flex items-center space-x-4">
            <Link href="/" className="p-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors hidden sm:block">
              <ArrowLeft className="w-5 h-5 text-slate-300" />
            </Link>
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">{quizTitle}</h1>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button 
              onClick={() => setShowGrid(true)}
              className="flex items-center space-x-2 text-sm font-medium text-slate-300 hover:text-white transition-colors bg-white/5 hover:bg-white/10 border border-white/5 px-4 py-2 rounded-full backdrop-blur-sm"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Questions</span>
            </button>
            <button 
              onClick={handleCopyLink}
              className="flex items-center space-x-2 text-sm font-medium text-slate-300 hover:text-white transition-colors bg-white/5 hover:bg-white/10 border border-white/5 px-4 py-2 rounded-full backdrop-blur-sm"
            >
              {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{copied ? 'Copied URL!' : 'Share Quiz'}</span>
            </button>
            <div className="text-sm font-medium text-slate-400 bg-white/5 border border-white/5 px-4 py-2 rounded-full">
              {showResults ? 'Review Mode' : `Q ${currentQuestionIndex + 1}/${questions.length}`}
            </div>
          </div>
        </div>

        {/* Question Grid Modal */}
        <AnimatePresence>
          {showGrid && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowGrid(false)}
                className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-2xl bg-slate-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between p-6 border-b border-white/5 bg-white/5">
                  <div className="flex items-center space-x-3">
                    <LayoutGrid className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-lg font-bold text-white">Question Navigation</h3>
                  </div>
                  <button 
                    onClick={() => setShowGrid(false)}
                    className="p-2 hover:bg-white/5 rounded-xl transition-colors"
                  >
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>
                
                <div className="p-8 max-h-[60vh] overflow-y-auto">
                  <div className="grid grid-cols-5 sm:grid-cols-8 gap-3">
                    {questions.map((_, idx) => {
                      const isCurrent = idx === currentQuestionIndex;
                      const isAnswered = selectedOptions[idx] !== undefined;
                      
                      return (
                        <button
                          key={idx}
                          onClick={() => handleJumpToQuestion(idx)}
                          className={`
                            aspect-square flex items-center justify-center rounded-xl text-sm font-bold transition-all
                            ${isCurrent ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20 scale-110 ring-2 ring-indigo-400' : 
                              isAnswered ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 
                              'bg-white/5 text-slate-400 border border-white/10 hover:border-white/20 hover:bg-white/10'}
                          `}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
                
                <div className="p-6 bg-white/5 border-t border-white/5 flex flex-wrap gap-4 justify-center text-xs font-medium uppercase tracking-widest text-slate-500">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-indigo-500" />
                    <span>Current</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-indigo-500/40 border border-indigo-500/30" />
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-white/5 border border-white/10" />
                    <span>Not Visited</span>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Progress Bar */}
        <div className="w-full h-1.5 bg-white/5 rounded-full mb-12 overflow-hidden">
          <motion.div 
            className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Mode Selection */}
        {!quizMode && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white/[0.02] border border-white/5 rounded-3xl shadow-2xl p-8 sm:p-12 text-center backdrop-blur-xl relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/5 to-transparent pointer-events-none" />
            <Sparkles className="w-12 h-12 text-indigo-400 mx-auto mb-6" />
            <h2 className="text-3xl font-bold text-white mb-3">Choose Your Mode</h2>
            <p className="text-slate-400 mb-10">How would you like to take this quiz?</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <button 
                onClick={() => setQuizMode('immediate')}
                className="group p-8 rounded-3xl bg-white/5 border border-white/10 hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-6 h-6 text-indigo-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Practice Mode</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Get immediate feedback and solutions after every question. Best for learning.</p>
              </button>

              <button 
                onClick={() => setQuizMode('standard')}
                className="group p-8 rounded-3xl bg-white/5 border border-white/10 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <CheckCircle2 className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Test Mode</h3>
                <p className="text-slate-400 text-sm leading-relaxed">See your results and solutions only after finishing the entire quiz. Best for evaluation.</p>
              </button>
            </div>
          </motion.div>
        )}

        {/* Results Summary */}
        {quizMode && showResults && currentQuestionIndex === 0 && (
          <motion.div 
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="bg-white/[0.02] border border-white/5 rounded-3xl shadow-2xl p-10 mb-12 text-center backdrop-blur-xl relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/5 to-transparent pointer-events-none" />
            <Sparkles className="w-12 h-12 text-indigo-400 mx-auto mb-6" />
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">Quiz Complete!</h2>
            <p className="text-slate-400 mb-8">Here's how you performed.</p>
            
            <div className="relative inline-flex items-center justify-center w-40 h-40 mb-6">
              <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                <circle cx="80" cy="80" r="70" fill="transparent" stroke="currentColor" strokeWidth="8" className="text-white/5" />
                <motion.circle 
                  cx="80" 
                  cy="80" 
                  r="70" 
                  fill="transparent" 
                  stroke="currentColor" 
                  strokeWidth="8" 
                  strokeLinecap="round"
                  className="text-indigo-500 drop-shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                  strokeDasharray={440}
                  initial={{ strokeDashoffset: 440 }}
                  animate={{ strokeDashoffset: 440 - (440 * (calculateScore() / questions.length)) }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                />
              </svg>
              <div className="flex flex-col items-center">
                <span className="text-5xl font-bold text-white tracking-tight">{calculateScore()}</span>
                <span className="text-sm font-medium text-slate-400">out of {questions.length}</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Question Card */}
        {quizMode && (
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestionIndex}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="bg-white/[0.02] rounded-3xl shadow-2xl border border-white/5 overflow-hidden backdrop-blur-xl"
            >
              <div className="p-5 sm:p-10">
                {currentQuestion.pendingReportsCount ? currentQuestion.pendingReportsCount > 0 && (
                  <div className="mb-6 bg-orange-500/10 border border-orange-500/20 px-5 py-4 rounded-2xl flex items-start space-x-3 text-orange-400 shadow-sm shadow-orange-500/5">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-medium leading-relaxed">
                      {currentQuestion.pendingReportsCount} {currentQuestion.pendingReportsCount === 1 ? 'person has' : 'people have'} reported an error in this question. An admin is currently reviewing it.
                    </p>
                  </div>
                ) : null}

                {currentQuestion.adminMessage && !isEditingAdminMessage && (
                  <div className="mb-6 bg-cyan-500/10 border border-cyan-500/20 px-5 py-4 rounded-2xl flex items-start space-x-3 text-cyan-400 shadow-sm shadow-cyan-500/5">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-widest mb-1 text-cyan-500 opacity-80">Admin Message</p>
                      <p className="text-sm font-medium leading-relaxed">
                         {currentQuestion.adminMessage}
                      </p>
                    </div>
                  </div>
                )}

                {isAdmin && (
                  <div className="mb-6">
                    {isEditingAdminMessage ? (
                      <div className="bg-slate-900 border border-white/10 p-4 rounded-2xl">
                        <textarea 
                           className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white mb-3 focus:ring-1 focus:ring-cyan-500 outline-none resize-none"
                           value={adminMessageInput}
                           onChange={(e) => setAdminMessageInput(e.target.value)}
                           placeholder="Enter admin message for this question..."
                        />
                        <div className="flex space-x-2">
                           <button onClick={handleSaveAdminMessage} className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold transition-colors">Save</button>
                           <button onClick={() => setIsEditingAdminMessage(false)} className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-xl text-xs font-bold transition-colors">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => { setAdminMessageInput(currentQuestion.adminMessage || ''); setIsEditingAdminMessage(true); }} className="text-xs font-bold bg-cyan-500/10 text-cyan-400 px-3 py-1.5 rounded-lg border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors">
                         {currentQuestion.adminMessage ? 'Edit Admin Message' : '+ Add Admin Message'}
                      </button>
                    )}
                  </div>
                )}

                <div className="text-xl sm:text-2xl font-medium text-white mb-8 sm:mb-10 leading-relaxed tracking-normal overflow-x-auto overflow-y-hidden max-w-full pb-2">
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {currentQuestion.question}
                  </ReactMarkdown>
                </div>

                <div className="space-y-4">
                  {Object.entries(currentQuestion.options).map(([key, value]) => {
                    const isSelected = selectedOptions[currentQuestionIndex] === key;
                    const isCorrectOption = currentQuestion.correctOption === key;
                    
                    let optionClass = "border-white/10 hover:border-indigo-500/50 hover:bg-white/5 text-slate-300";
                    let icon = null;

                    const revealAnswer = showResults || showImmediateSolution;

                    if (revealAnswer) {
                      if (isCorrectOption) {
                        optionClass = "border-emerald-500/50 bg-emerald-500/10 text-emerald-100 ring-1 ring-emerald-500/50";
                        icon = <CheckCircle2 className="w-6 h-6 text-emerald-400" />;
                      } else if (isSelected && !isCorrectOption) {
                        optionClass = "border-red-500/30 bg-red-500/5 text-red-200";
                        icon = <XCircle className="w-6 h-6 text-red-400" />;
                      } else {
                        optionClass = "border-white/5 bg-transparent text-slate-500 opacity-50";
                      }
                    } else if (isSelected) {
                      optionClass = "border-indigo-500 bg-indigo-500/10 text-indigo-100 ring-1 ring-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.2)]";
                    }

                    return (
                      <button
                        key={key}
                        onClick={() => handleOptionSelect(key)}
                        disabled={revealAnswer}
                        className={`w-full flex items-center justify-between p-5 rounded-2xl border-2 transition-all duration-200 text-left group ${optionClass}`}
                      >
                        <div className="flex items-center space-x-5">
                          <span className={`flex items-center justify-center w-10 h-10 rounded-xl text-sm font-bold transition-colors ${
                            isSelected && !revealAnswer ? 'bg-indigo-500 text-white' : 
                            revealAnswer && isCorrectOption ? 'bg-emerald-500 text-white' :
                            revealAnswer && isSelected && !isCorrectOption ? 'bg-red-500 text-white' :
                            'bg-white/10 text-slate-400 group-hover:bg-indigo-500/20 group-hover:text-indigo-300'
                          }`}>
                            {key}
                          </span>
                          <div className="font-medium text-base sm:text-lg leading-relaxed tracking-normal overflow-x-auto overflow-y-hidden max-w-full">
                            <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                              {value}
                            </ReactMarkdown>
                          </div>
                        </div>
                        {icon}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Solution Section */}
              {(showResults || showImmediateSolution) && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="border-t border-white/5 bg-indigo-500/[0.03] backdrop-blur-3xl p-6 sm:p-10"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
                    <div className="flex items-center space-x-4">
                      <div className={`flex items-center justify-center w-12 h-12 rounded-2xl ${
                        isCorrect 
                          ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-inset ring-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.1)]' 
                          : 'bg-red-500/20 text-red-400 ring-1 ring-inset ring-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.1)]'
                      }`}>
                        {isCorrect ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                      </div>
                      <div>
                        <h4 className={`text-xl font-bold tracking-tight ${isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isCorrect ? 'Correct!' : 'Incorrect'}
                        </h4>
                        <p className="text-slate-500 text-sm font-medium">Verified by Gemini AI</p>
                      </div>
                    </div>
                    
                    <div className="flex flex-col space-y-4">
                      <AnimatePresence>
                        {isReporting && !flagged[currentQuestionIndex] && (
                          <motion.div 
                            initial={{ opacity: 0, height: 0, y: -10 }}
                            animate={{ opacity: 1, height: 'auto', y: 0 }}
                            exit={{ opacity: 0, height: 0, y: -10 }}
                            className="flex flex-col space-y-3 w-full max-w-md bg-orange-500/5 border border-orange-500/20 p-4 rounded-2xl shadow-lg shadow-orange-500/5"
                          >
                            <div className="flex items-center space-x-2 text-orange-400 text-[10px] font-bold uppercase tracking-widest mb-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>Describe the issue</span>
                            </div>
                            <textarea
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value)}
                              placeholder="e.g., The answer should be B because..."
                              className="w-full px-4 py-3 bg-black/40 border border-white/10 rounded-xl text-sm text-white placeholder-slate-600 focus:ring-1 focus:ring-orange-500/50 focus:border-transparent outline-none transition-all resize-none h-24"
                              autoFocus
                            />
                            <div className="flex space-x-2">
                              <button
                                onClick={handleFlag}
                                disabled={flagging[currentQuestionIndex]}
                                className="flex-1 py-2.5 bg-orange-600 hover:bg-orange-500 disabled:bg-orange-900/50 rounded-xl text-xs font-bold text-white transition-all shadow-md shadow-orange-900/20 flex items-center justify-center"
                              >
                                {flagging[currentQuestionIndex] ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Report'}
                              </button>
                              <button
                                onClick={() => { setIsReporting(false); setReportReason(''); }}
                                className="px-6 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-xs font-medium text-slate-400 transition-colors border border-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="flex items-center space-x-3">
                        {!isReporting && (
                          <button
                            onClick={handleFlag}
                            disabled={flagged[currentQuestionIndex] || flagging[currentQuestionIndex]}
                            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                              flagged[currentQuestionIndex]
                                ? 'bg-orange-500/10 border-orange-500/20 text-orange-400'
                                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                            }`}
                          >
                            {flagging[currentQuestionIndex] ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Flag className={`w-4 h-4 ${flagged[currentQuestionIndex] ? 'fill-orange-400' : ''}`} />
                            )}
                            <span>{flagged[currentQuestionIndex] ? 'Reported' : 'Report Error'}</span>
                          </button>
                        )}

                        <div className="flex items-center space-x-3 bg-white/5 px-5 py-3 rounded-2xl border border-white/10 shadow-inner">
                          <span className="text-slate-400 text-sm font-semibold uppercase tracking-widest">Correct Answer</span>
                          <span className={`flex items-center justify-center w-8 h-8 rounded-lg text-sm font-black ${
                            isCorrect ? 'bg-emerald-500 text-white' : 'bg-white/10 text-white'
                          }`}>
                            {currentQuestion.correctOption}
                          </span>
                        </div>
                      </div>
                    </div>                  </div>

                  <div className="relative group">
                    <div className="absolute -left-4 top-0 bottom-0 w-1 bg-gradient-to-b from-indigo-500/50 via-blue-500/50 to-transparent rounded-full opacity-50 group-hover:opacity-100 transition-opacity" />
                    <div className="prose prose-invert max-w-none prose-headings:text-white prose-p:text-slate-300 prose-strong:text-indigo-300 prose-strong:font-bold prose-ul:list-disc prose-li:marker:text-indigo-500">
                      <div className="flex items-center text-indigo-300 text-sm font-bold uppercase tracking-[0.2em] mb-6">
                        <Sparkles className="w-4 h-4 mr-2" />
                        Step-by-Step Logic
                      </div>
                      <div className="text-base sm:text-lg leading-relaxed space-y-4 overflow-x-auto overflow-y-hidden max-w-full pb-2">
                        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                          {currentQuestion.solution}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        )}

        {/* Navigation */}
        {quizMode && (
          <div className="flex flex-col sm:flex-row items-center justify-between mt-10 gap-4 tracking-normal">
            <button
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0}
              className="w-full sm:w-auto px-8 py-4 rounded-xl font-medium text-slate-300 bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              Previous Question
            </button>
            
            <button
              onClick={handleNext}
              className="w-full sm:w-auto flex items-center justify-center px-8 py-4 rounded-xl font-medium text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/20"
            >
              {showResults && currentQuestionIndex === questions.length - 1 ? (
                'Return to Home'
              ) : !showResults && currentQuestionIndex === questions.length - 1 ? (
                <span className="flex items-center">
                  Submit Quiz <Sparkles className="w-5 h-5 ml-2" />
                </span>
              ) : (
                <span className="flex items-center">
                  Next Question <ArrowRight className="w-5 h-5 ml-2" />
                </span>
              )}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
