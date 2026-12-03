import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { StudyDocument, StudySummary } from '../types';
import { Skeleton } from '../components/ui/Skeleton';

export function SummarizerPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [summaries, setSummaries] = useState<StudySummary[]>([]);
  const [activeSummary, setActiveSummary] = useState<StudySummary | null>(null);

  const [sourceMode, setSourceMode] = useState<'document' | 'paste' | 'file'>('document');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'short' | 'detailed' | 'bullets'>('detailed');
  const [language, setLanguage] = useState<'en' | 'so'>(settings?.language || 'en');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [docsRes, sumRes] = await Promise.all([
        apiRequest<{ documents: StudyDocument[] }>('/api/documents'),
        apiRequest<{ summaries: StudySummary[] }>('/api/summaries'),
      ]);
      setDocuments(docsRes.documents);
      setSummaries(sumRes.summaries);
      if (docsRes.documents.length > 0) {
        setSelectedDocId(docsRes.documents[0]._id);
      } else {
        setSourceMode('file');
      }
      if (sumRes.summaries.length > 0) setActiveSummary(sumRes.summaries[0]);
    } catch (err) {
      const msg = (err as Error).message || 'Failed to load summarizer.';
      setError(msg);
      showToast(msg, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
      const msg = 'Please paste at least 30 characters of study material to summarize.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (sourceMode === 'file' && !file) {
      const msg = 'Please select a PDF, TXT, or Markdown file to summarize.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }

    setGenerating(true);
    try {
      let summaryRes: { summary: StudySummary };
      if (sourceMode === 'file' && file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mode', mode);
        formData.append('language', language);
        summaryRes = await apiRequest<{ summary: StudySummary }>('/api/summaries', {
          method: 'POST',
          body: formData,
        });
      } else {
        summaryRes = await apiRequest<{ summary: StudySummary }>('/api/summaries', {
          method: 'POST',
          body: JSON.stringify({
            documentId: sourceMode === 'document' ? selectedDocId : undefined,
            text: sourceMode === 'paste' ? rawText.trim() : undefined,
            mode,
            language,
          }),
        });
      }

      setSummaries((prev) => [summaryRes.summary, ...prev]);
      setActiveSummary(summaryRes.summary);
      showToast('Summary generated from your document.', 'success');
    } catch (err) {
      const msg = (err as Error).message || 'Summarization failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const formatMarkdown = (s: StudySummary) => {
    const concepts = s.keyConcepts.map((c) => `- ${c}`).join('\n');
    const defs = s.definitions.map((d) => `- **${d.term}**: ${d.definition}`).join('\n');
    const rev = s.revisionNotes.map((r) => `- ${r}`).join('\n');
    return `# ${s.title}\n\nSource: ${s.sourceName} (${s.mode} · ${s.language.toUpperCase()})\n\n## Summary\n${s.summary}\n\n## Important Concepts\n${concepts}\n\n## Key Definitions\n${defs}\n\n## Key Points & Revision Notes\n${rev}\n`;
  };

  const handleCopy = async () => {
    if (!activeSummary) return;
    const textToCopy = formatMarkdown(activeSummary);
    let success = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        success = true;
      }
    } catch {
      success = false;
    }

    if (!success) {
      const textarea = document.createElement('textarea');
      textarea.value = textToCopy;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      } finally {
        document.body.removeChild(textarea);
      }
    }

    if (success) {
      setCopied(true);
      showToast('Summary copied to clipboard.', 'success');
      setTimeout(() => setCopied(false), 2000);
    } else {
      showToast('Unable to copy automatically. Try downloading the Markdown file.', 'error');
    }
  };

  const handleDownload = () => {
    if (!activeSummary) return;
    const blob = new Blob([formatMarkdown(activeSummary)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSummary.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexus'}-summary.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Summary downloaded.', 'success');
  };

  const handleDeleteSummary = async (id: string) => {
    try {
      await apiRequest(`/api/summaries/${id}`, { method: 'DELETE' });
      const next = summaries.filter((s) => s._id !== id);
      setSummaries(next);
      if (activeSummary?._id === id) setActiveSummary(next[0] || null);
      showToast('Summary deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message || 'Delete failed.', 'error');
    }
  };

  const modeLabel = (m: StudySummary['mode']) => {
    if (m === 'short') return 'Short';
    if (m === 'bullets') return 'Bullet Points';
    return 'Detailed';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Configuration & History */}
      <div className="lg:col-span-5 space-y-5">
        <form
          onSubmit={handleGenerate}
          className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              AI Study Summarizer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Upload a PDF or text notes to extract grounded summaries, concepts, definitions, and key points.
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
                Select Smart Note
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
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Paste Lecture Text
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste textbook chapters, lecture transcripts, or study notes (min 30 characters)..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm"
              />
            </div>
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

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Summary Style
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#09090E]">
              {([
                { id: 'short', label: 'Short' },
                { id: 'detailed', label: 'Detailed' },
                { id: 'bullets', label: 'Bullet Points' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    mode === opt.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Output Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'en' | 'so')}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3 py-2 text-sm"
            >
              <option value="en">English</option>
              <option value="so">Somali (Af-Soomaali)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{generating ? 'Analyzing Document with Gemini...' : 'Generate Summary'}</span>
          </button>
        </form>

        {/* Saved Summaries List */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Saved Summaries
          </h3>
          {summaries.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generated study guides will be saved here.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {summaries.map((s) => (
                <div
                  key={s._id}
                  onClick={() => setActiveSummary(s)}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition-colors ${
                    activeSummary?._id === s._id
                      ? 'bg-violet-600/12 text-violet-600 dark:text-violet-300 border border-violet-500/25'
                      : 'hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{s.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {modeLabel(s.mode)} · {s.language.toUpperCase()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteSummary(s._id);
                    }}
                    aria-label="Delete summary"
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Summary Output */}
      <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-6">
        {generating ? (
          <div className="space-y-6 py-4">
            <div className="flex items-center gap-2.5 text-sm font-medium text-violet-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Extracting text and generating grounded study summary...</span>
            </div>
            <Skeleton className="h-7 w-2/3" />
            <div className="space-y-2.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
            <Skeleton className="h-32 w-full" />
          </div>
        ) : !activeSummary ? (
          <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center px-6">
            <FileText className="w-8 h-8 text-violet-400 mb-3" />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Ready to distill your study material
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Upload a PDF, select a saved note, or paste text on the left to generate short, detailed, or bullet-point summaries grounded in your document.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeSummary.sourceName} · {modeLabel(activeSummary.mode)} · {activeSummary.language.toUpperCase()}
                </p>
                <h3 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeSummary.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .md</span>
                </button>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-500 dark:text-violet-400 mb-2">
                {activeSummary.mode === 'bullets' ? 'Bullet-Point Summary' : 'Document Summary'}
              </h4>
              <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {activeSummary.summary}
              </div>
            </div>

            {activeSummary.keyConcepts.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-blue-500 dark:text-blue-400 mb-2.5">
                  Important Concepts
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeSummary.keyConcepts.map((concept, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200"
                    >
                      {concept}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeSummary.definitions.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-500 dark:text-violet-400 mb-2.5">
                  Key Definitions
                </h4>
                <div className="divide-y divide-slate-200 dark:divide-white/[0.06] rounded-xl border border-slate-200 dark:border-white/[0.08]">
                  {activeSummary.definitions.map((def, idx) => (
                    <div key={idx} className="p-3.5 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">{def.term}: </span>
                      <span className="text-slate-600 dark:text-slate-300">{def.definition}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSummary.revisionNotes.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-500 dark:text-emerald-400 mb-2.5">
                  Key Points & Revision Notes
                </h4>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-disc pl-5">
                  {activeSummary.revisionNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
