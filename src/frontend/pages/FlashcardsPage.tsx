import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  RefreshCw,
  RotateCw,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { Flashcard, StudyDocument } from '../types';
import { Skeleton } from '../components/ui/Skeleton';

export function FlashcardsPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter, shuffle & study deck state
  const [selectedDeck, setSelectedDeck] = useState('All');
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Generator state
  const [sourceMode, setSourceMode] = useState<'document' | 'paste' | 'file'>('document');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [deckName, setDeckName] = useState('');
  const [count, setCount] = useState(8);
  const [language, setLanguage] = useState<'en' | 'so'>(settings?.language || 'en');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [docsRes, cardsRes] = await Promise.all([
        apiRequest<{ documents: StudyDocument[] }>('/api/documents'),
        apiRequest<{ flashcards: Flashcard[] }>('/api/flashcards'),
      ]);
      setDocuments(docsRes.documents);
      setCards(cardsRes.flashcards);
      if (docsRes.documents.length > 0) {
        setSelectedDocId(docsRes.documents[0]._id);
      } else {
        setSourceMode('file');
      }
    } catch (err) {
      const msg = (err as Error).message || 'Failed to load flashcards.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const decks = useMemo(() => {
    const names = Array.from(new Set(cards.map((c) => c.deckName)));
    return ['All', ...names];
  }, [cards]);

  const activeCards = useMemo(() => {
    const filtered = selectedDeck === 'All' ? cards : cards.filter((c) => c.deckName === selectedDeck);
    if (!shuffledOrder) return filtered;
    const rank = new Map(shuffledOrder.map((id, idx) => [id, idx]));
    return [...filtered].sort((a, b) => {
      const ra = rank.get(a._id);
      const rb = rank.get(b._id);
      if (ra === undefined && rb === undefined) return 0;
      if (ra === undefined) return 1;
      if (rb === undefined) return -1;
      return ra - rb;
    });
  }, [cards, selectedDeck, shuffledOrder]);

  useEffect(() => {
    if (selectedDeck !== 'All' && activeCards.length === 0) {
      setSelectedDeck('All');
      setCurrentIndex(0);
      setFlipped(false);
      return;
    }
    if (currentIndex >= activeCards.length && activeCards.length > 0) {
      setCurrentIndex(activeCards.length - 1);
      setFlipped(false);
    }
  }, [activeCards.length, currentIndex, selectedDeck]);

  const currentCard = activeCards[currentIndex] || null;
  const masteredCount = activeCards.filter((c) => c.status === 'mastered').length;
  const learningCount = activeCards.filter((c) => c.status === 'learning').length;
  const masteryPct = activeCards.length > 0 ? Math.round((masteredCount / activeCards.length) * 100) : 0;

  const handleShuffle = () => {
    if (activeCards.length < 2) return;
    const ids = activeCards.map((c) => c._id);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCurrentIndex(0);
    setFlipped(false);
    showToast('Deck shuffled.', 'info');
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (sourceMode === 'document' && !selectedDocId) {
      const msg = 'Please select a saved note, or switch to PDF / Paste.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (sourceMode === 'paste' && rawText.trim().length < 30) {
      const msg = 'Please paste at least 30 characters of study material to generate flashcards.';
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

    const clampedCount = Math.min(20, Math.max(3, Number(count) || 8));
    setGenerating(true);
    try {
      let res: { flashcards: Flashcard[] };
      if (sourceMode === 'file' && file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('deckName', deckName.trim());
        formData.append('count', String(clampedCount));
        formData.append('language', language);
        res = await apiRequest<{ flashcards: Flashcard[] }>('/api/flashcards/generate', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await apiRequest<{ flashcards: Flashcard[] }>('/api/flashcards/generate', {
          method: 'POST',
          body: JSON.stringify({
            documentId: sourceMode === 'document' ? selectedDocId : undefined,
            text: sourceMode === 'paste' ? rawText.trim() : undefined,
            deckName: deckName.trim() || undefined,
            count: clampedCount,
            language,
          }),
        });
      }

      setCards((prev) => [...res.flashcards, ...prev]);
      setShuffledOrder(null);
      if (res.flashcards[0]) {
        setSelectedDeck(res.flashcards[0].deckName);
        setCurrentIndex(0);
        setFlipped(false);
      }
      setDeckName('');
      showToast(`${res.flashcards.length} flashcards generated from your document.`, 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Flashcard generation failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusUpdate = async (id: string, status: 'mastered' | 'learning') => {
    try {
      const res = await apiRequest<{ flashcard: Flashcard }>(`/api/flashcards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setCards((prev) => prev.map((c) => (c._id === id ? res.flashcard : c)));
      setFlipped(false);
      if (currentIndex < activeCards.length - 1) {
        setCurrentIndex((i) => i + 1);
      }
      showToast(status === 'mastered' ? 'Marked as known / mastered.' : 'Marked for revision.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Failed to update card.', 'error');
    }
  };

  const handleDeleteCard = async (id: string) => {
    try {
      await apiRequest(`/api/flashcards/${id}`, { method: 'DELETE' });
      setCards((prev) => prev.filter((c) => c._id !== id));
      setFlipped(false);
      showToast('Flashcard removed.', 'info');
    } catch (err) {
      showToast((err as Error).message || 'Delete failed.', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Generator */}
      <form
        onSubmit={handleGenerate}
        className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4 h-fit"
      >
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Flashcard Builder
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create active-recall question & answer cards from your study notes.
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
              {tab === 'document' ? 'Note' : tab === 'paste' ? 'Paste' : 'PDF'}
            </button>
          ))}
        </div>

        {sourceMode === 'document' && (
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
          >
            {documents.length === 0 && <option value="">No saved notes yet — upload a PDF or paste text</option>}
            {documents.map((d) => (
              <option key={d._id} value={d._id}>
                {d.title}
              </option>
            ))}
          </select>
        )}

        {sourceMode === 'paste' && (
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste lecture definitions or concepts (min 30 characters)..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
          />
        )}

        {sourceMode === 'file' && (
          <div className="space-y-2">
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-white/15 hover:border-violet-500/50 p-5 cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-violet-400 mb-1.5" />
              <span className="text-xs font-medium text-center">
                {file ? file.name : 'Choose PDF, TXT, or MD (max 10 MB)'}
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

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Deck Name (optional)
          </label>
          <input
            type="text"
            value={deckName}
            onChange={(e) => setDeckName(e.target.value)}
            placeholder="e.g., Neurobiology Midterm"
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Card Count
            </label>
            <input
              type="number"
              min={3}
              max={20}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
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
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
          <span>{generating ? 'Creating Cards with Gemini...' : 'Generate Flashcards'}</span>
        </button>
      </form>

      {/* Right: Interactive 3D Flip Deck */}
      <div className="lg:col-span-8 space-y-5">
        {/* Deck Selector & Progress */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {decks.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDeck(d);
                    setShuffledOrder(null);
                    setCurrentIndex(0);
                    setFlipped(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedDeck === d
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#09090E] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{learningCount} Revision</span>
              <span>
                {masteredCount}/{activeCards.length} Known ({masteryPct}%)
              </span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-600 to-blue-500 transition-all duration-300"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
        </div>

        {generating ? (
          <div className="rounded-2xl border border-violet-500/30 bg-white dark:bg-[#111118] p-8 space-y-5">
            <div className="flex items-center gap-2.5 text-sm font-medium text-violet-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Extracting text and generating active-recall flashcards with Gemini...</span>
            </div>
            <Skeleton className="h-44 w-full" />
            <div className="flex justify-between gap-4">
              <Skeleton className="h-9 w-40" />
              <Skeleton className="h-9 w-56" />
            </div>
          </div>
        ) : loading ? (
          <div className="py-20 text-center text-sm text-slate-400">Loading flashcards...</div>
        ) : !currentCard ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-14 text-center">
            <Layers className="w-8 h-8 text-violet-400 mx-auto mb-3" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              No flashcards in this deck yet
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Upload a PDF, select a Smart Note, or paste lecture text on the left to generate flashcards.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 3D Flip Card */}
            <div
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
              aria-label="Flip flashcard"
              className="perspective-1000 cursor-pointer select-none"
            >
              <div
                className={`relative w-full min-h-[300px] transition-transform duration-500 transform-style-3d ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="absolute inset-0 backface-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111118] p-8 flex flex-col justify-between shadow-lg overflow-y-auto">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {currentCard.deckName} · {currentCard.topic}
                    </span>
                    <span className="font-mono tabular-nums">
                      Card {currentIndex + 1} of {activeCards.length}
                    </span>
                  </div>
                  <div className="my-auto py-6 text-center">
                    <p className="text-xs font-medium text-violet-500 dark:text-violet-400 mb-2">
                      Question
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white leading-snug">
                      {currentCard.question}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="capitalize">
                      Status: {currentCard.status === 'mastered' ? 'Known' : currentCard.status === 'learning' ? 'Needs Revision' : 'New'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <RotateCw className="w-3.5 h-3.5" />
                      Click to reveal answer
                    </span>
                  </div>
                </div>

                {/* Back */}
                <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-950/35 to-[#111118] text-white p-8 flex flex-col justify-between shadow-lg overflow-y-auto">
                  <div className="flex items-center justify-between text-xs text-violet-200/80">
                    <span>{currentCard.deckName}</span>
                    <span className="font-mono tabular-nums">
                      Reviewed {currentCard.reviewCount}x
                    </span>
                  </div>
                  <div className="my-auto py-6 text-center">
                    <p className="text-xs font-medium text-blue-300 mb-2">Answer</p>
                    <p className="text-lg sm:text-xl font-medium text-white leading-relaxed">
                      {currentCard.answer}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-violet-200/70">
                    <span>Click to view question</span>
                    <span className="inline-flex items-center gap-1.5">
                      <RotateCw className="w-3.5 h-3.5" />
                      Flip card
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Study Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => {
                    setCurrentIndex((i) => Math.max(0, i - 1));
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={currentIndex >= activeCards.length - 1}
                  onClick={() => {
                    setCurrentIndex((i) => Math.min(activeCards.length - 1, i + 1));
                    setFlipped(false);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeCards.length < 2}
                  onClick={handleShuffle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-40"
                >
                  <Shuffle className="w-3.5 h-3.5 text-violet-400" />
                  <span>Shuffle</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleStatusUpdate(currentCard._id, 'learning')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-semibold hover:bg-amber-500/20"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Need Revision</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatusUpdate(currentCard._id, 'mastered')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Known</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteCard(currentCard._id)}
                  aria-label="Delete flashcard"
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
