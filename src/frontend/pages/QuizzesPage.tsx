import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { Quiz, QuizResult, StudyDocument } from '../types';
import { Skeleton } from '../components/ui/Skeleton';

const QUESTION_COUNTS = [5, 10, 15, 20] as const;

export function QuizzesPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [results, setResults] = useState<QuizResult[]>([]);
  const [loading, setLoading] = useState(true);

  // Generator form
  const [sourceMode, setSourceMode] = useState<'document' | 'paste' | 'file'>('document');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [questionTypes, setQuestionTypes] = useState<'mcq' | 'tf' | 'mixed'>('mcq');
  const [count, setCount] = useState<number>(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);
  const [language, setLanguage] = useState<'en' | 'so'>(settings?.language || 'en');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Active Quiz Runner
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<QuizResult | null>(null);
  const autoSubmittedRef = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const [docsRes, quizRes] = await Promise.all([
        apiRequest<{ documents: StudyDocument[] }>('/api/documents'),
        apiRequest<{ quizzes: Quiz[]; results: QuizResult[] }>('/api/quizzes'),
      ]);
      setDocuments(docsRes.documents);
      setQuizzes(quizRes.quizzes);
      setResults(quizRes.results);
      if (docsRes.documents.length > 0) {
        setSelectedDocId(docsRes.documents[0]._id);
      } else {
        setSourceMode('file');
      }
    } catch (err) {
      const msg = (err as Error).message || 'Failed to load quizzes.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitQuiz = useCallback(async () => {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    setError('');
    const totalSeconds = activeQuiz.timeLimitMinutes * 60;
    const durationSeconds = Math.max(5, totalSeconds - secondsLeft);

    try {
      const res = await apiRequest<{ result: QuizResult }>(`/api/quizzes/${activeQuiz._id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers, durationSeconds }),
      });
      setLatestResult(res.result);
      setResults((prev) => [res.result, ...prev]);
      showToast(`Quiz graded: ${res.result.score}/${res.result.totalQuestions} (${res.result.percentage}%)`, 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Failed to grade quiz.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }, [activeQuiz, answers, secondsLeft, showToast, submitting]);

  // Countdown timer when taking a quiz
  useEffect(() => {
    if (!activeQuiz || latestResult) return;
    if (secondsLeft <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void handleSubmitQuiz();
      }
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, latestResult, secondsLeft, handleSubmitQuiz]);

  const startQuiz = (quiz: Quiz) => {
    autoSubmittedRef.current = false;
    setError('');
    setActiveQuiz(quiz);
    setAnswers({});
    setLatestResult(null);
    setSecondsLeft(quiz.timeLimitMinutes * 60);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (sourceMode === 'document' && !selectedDocId) {
      const msg = 'Please select a saved note, or switch to Upload PDF / Paste Text.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (sourceMode === 'paste' && rawText.trim().length < 30) {
      const msg = 'Please paste at least 30 characters of study material to generate a quiz.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (sourceMode === 'file' && !file) {
      const msg = 'Please select a PDF, TXT, or Markdown file.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

    setGenerating(true);
    try {
      let res: { quiz: Quiz };
      if (sourceMode === 'file' && file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('difficulty', difficulty);
        formData.append('questionTypes', questionTypes);
        formData.append('count', String(count));
        formData.append('timeLimitMinutes', String(timeLimitMinutes));
        formData.append('language', language);
        res = await apiRequest<{ quiz: Quiz }>('/api/quizzes/generate', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await apiRequest<{ quiz: Quiz }>('/api/quizzes/generate', {
          method: 'POST',
          body: JSON.stringify({
            documentId: sourceMode === 'document' ? selectedDocId : undefined,
            text: sourceMode === 'paste' ? rawText.trim() : undefined,
            difficulty,
            questionTypes,
            count,
            timeLimitMinutes,
            language,
          }),
        });
      }

      setQuizzes((prev) => [res.quiz, ...prev]);
      startQuiz(res.quiz);
      showToast(`Generated ${res.quiz.questions.length}-question quiz.`, 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Quiz generation failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteQuiz = async (id: string) => {
    try {
      await apiRequest(`/api/quizzes/${id}`, { method: 'DELETE' });
      setQuizzes((prev) => prev.filter((q) => q._id !== id));
      if (activeQuiz?._id === id) {
        setActiveQuiz(null);
        setLatestResult(null);
      }
      showToast('Quiz deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message || 'Delete failed.', 'error');
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(Math.max(0, secs) / 60);
    const s = Math.max(0, secs) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Active Quiz Taking or Review Mode
  if (activeQuiz) {
    const answeredCount = Object.keys(answers).length;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeQuiz.sourceLabel} · {activeQuiz.difficulty} · {activeQuiz.questions.length} questions
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
              {activeQuiz.title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {!latestResult ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-violet-500/30 bg-violet-500/10 font-mono text-sm font-semibold text-violet-600 dark:text-violet-300 tabular-nums">
                <Clock className="w-4 h-4" />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums">
                <span>
                  Score: {latestResult.score}/{latestResult.totalQuestions} ({latestResult.percentage}%)
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setLatestResult(null);
                setError('');
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5"
            >
              Exit Quiz
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {latestResult && (
          <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-950/35 to-blue-950/25 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-violet-300">Assessment Results</p>
              <h3 className="font-display text-lg font-bold text-white mt-0.5 tabular-nums">
                You scored {latestResult.score} out of {latestResult.totalQuestions} ({latestResult.percentage}%)
              </h3>
              <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                Completed in {Math.floor(latestResult.durationSeconds / 60)}m {latestResult.durationSeconds % 60}s · Saved to quiz history
              </p>
            </div>
            <button
              type="button"
              onClick={() => startQuiz(activeQuiz)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
          </div>
        )}

        <div className="space-y-4">
          {activeQuiz.questions.map((q, idx) => {
            const selected = answers[q.id] || '';
            const graded = latestResult?.answers.find((a) => a.questionId === q.id);

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                    <span className="font-mono text-violet-500 mr-2">{idx + 1}.</span>
                    {q.question}
                  </p>
                  {graded &&
                    (graded.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const isSelected = selected === opt;
                    const isCorrectOption = latestResult && opt === q.correctAnswer;
                    const isWrongSelected = latestResult && isSelected && opt !== q.correctAnswer;

                    let styleClass =
                      'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] text-slate-700 dark:text-slate-200 hover:border-violet-500/40';
                    if (isCorrectOption) {
                      styleClass =
                        'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 font-medium';
                    } else if (isWrongSelected) {
                      styleClass =
                        'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                    } else if (isSelected) {
                      styleClass =
                        'border-violet-500 bg-violet-600/15 text-violet-700 dark:text-violet-200 font-medium';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(latestResult)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`text-left px-4 py-3 rounded-xl border text-sm transition-colors ${styleClass}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {latestResult && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#09090E] border border-slate-200 dark:border-white/[0.08] p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
                    {!graded?.isCorrect && (
                      <p className="text-emerald-500 dark:text-emerald-400 font-medium">
                        Correct answer: {q.correctAnswer}
                        {selected ? ` · Your selection: ${selected}` : ' · Unanswered'}
                      </p>
                    )}
                    <p>
                      <span className="font-semibold text-slate-900 dark:text-white">Explanation: </span>
                      {q.explanation}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {!latestResult ? (
            <>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {answeredCount} of {activeQuiz.questions.length} answered
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitQuiz()}
                className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold disabled:opacity-60"
              >
                {submitting ? 'Grading...' : 'Submit & Grade Quiz'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => startQuiz(activeQuiz)}
              className="ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retake Quiz</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Quiz Builder */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4 h-fit"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            AI Quiz Generator
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Generate document-grounded quizzes with instant scoring and explanations.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-500 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#09090E]">
          {(['document', 'paste', 'file'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setSourceMode(tab);
                setError('');
              }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                sourceMode === tab ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {tab === 'document' ? 'Saved Note' : tab === 'paste' ? 'Paste Text' : 'Upload PDF'}
            </button>
          ))}
        </div>

        {sourceMode === 'document' && (
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Select Study Note
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
            >
              {documents.length === 0 && <option value="">No saved notes yet — upload a PDF or paste text</option>}
              {documents.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.title} ({d.folder})
                </option>
              ))}
            </select>
          </div>
        )}

        {sourceMode === 'paste' && (
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste lecture notes or study material (min 30 characters)..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
          />
        )}

        {sourceMode === 'file' && (
          <div className="space-y-2">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-white/15 hover:border-violet-500/50 p-5 cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-violet-400 mb-1.5" />
              <span className="text-xs font-medium text-center">
                {file ? file.name : 'Choose PDF, TXT, or MD file (max 10 MB)'}
              </span>
              {file && (
                <span className="text-[11px] text-slate-400 mt-1 font-mono">
                  {(file.size / 1024).toFixed(1)} KB
                </span>
              )}
              <input
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  e.target.value = '';
                  setError('');
                }}
              />
            </label>
            {file && (
              <button
                type="button"
                onClick={() => setFile(null)}
                className="text-xs text-slate-400 hover:text-rose-400 transition-colors"
              >
                Clear selected file
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Difficulty
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2 text-sm"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Question Format
            </label>
            <select
              value={questionTypes}
              onChange={(e) => setQuestionTypes(e.target.value as typeof questionTypes)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2 text-sm"
            >
              <option value="mcq">Multiple Choice (4 options)</option>
              <option value="mixed">Mixed (MCQ + T/F)</option>
              <option value="tf">True / False</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Number of Questions
          </label>
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#09090E]">
            {QUESTION_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={`py-1.5 rounded-lg font-mono text-xs font-medium transition-colors tabular-nums ${
                  count === n
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Timer (minutes)
            </label>
            <input
              type="number"
              min={2}
              max={60}
              value={timeLimitMinutes}
              onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'so')}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2 text-sm"
            >
              <option value="en">English</option>
              <option value="so">Somali</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={generating}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
          <span>{generating ? 'Generating Quiz with Gemini...' : 'Generate & Start Quiz'}</span>
        </button>
      </form>

      {/* Right: Saved Quizzes & History */}
      <div className="lg:col-span-7 space-y-6">
        {generating && (
          <div className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#111118] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-sm font-medium text-violet-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Building {count} {difficulty} questions from your document...</span>
            </div>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Available Quizzes
          </h3>
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : quizzes.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Generate your first quiz on the left to practice with instant grading and explanations.
            </p>
          ) : (
            <div className="space-y-3">
              {quizzes.map((q) => (
                <div
                  key={q._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/[0.08] p-4"
                >
                  <div className="min-w-0">
                    <h4 className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {q.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {q.questions.length} questions · {q.difficulty} · {q.timeLimitMinutes} min · {q.language.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startQuiz(q)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Start</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuiz(q._id)}
                      aria-label="Delete quiz"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quiz History */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Quiz Attempt History
          </h3>
          {results.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Completed quiz scores will appear here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/[0.08] text-xs text-slate-500 dark:text-slate-400">
                    <th className="pb-2.5 font-medium">Quiz</th>
                    <th className="pb-2.5 font-medium">Difficulty</th>
                    <th className="pb-2.5 font-medium text-right">Score</th>
                    <th className="pb-2.5 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                  {results.map((r) => (
                    <tr key={r._id}>
                      <td className="py-3 pr-3 font-medium text-slate-900 dark:text-white">
                        {r.quizTitle}
                      </td>
                      <td className="py-3 pr-3 text-xs capitalize text-slate-500 dark:text-slate-400">
                        {r.difficulty}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-xs font-semibold tabular-nums text-violet-600 dark:text-violet-300">
                        {r.score}/{r.totalQuestions} ({r.percentage}%)
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {new Date(r.completedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
