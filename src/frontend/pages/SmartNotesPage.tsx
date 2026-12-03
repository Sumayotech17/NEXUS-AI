import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Eye,
  FileText,
  Folder,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { StudyDocument } from '../types';
import { Modal } from '../components/ui/Modal';

export function SmartNotesPage() {
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeFolder, setActiveFolder] = useState('All');

  // Upload / Create modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTab, setUploadTab] = useState<'file' | 'text'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState('General');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Preview & Rename modals
  const [previewDoc, setPreviewDoc] = useState<StudyDocument | null>(null);
  const [editDoc, setEditDoc] = useState<StudyDocument | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editFolder, setEditFolder] = useState('');

  const loadDocuments = useCallback(async () => {
    try {
      const res = await apiRequest<{ documents: StudyDocument[] }>('/api/documents');
      setDocuments(res.documents);
    } catch (err) {
      showToast((err as Error).message || 'Failed to load documents.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const folders = useMemo(() => {
    const unique = Array.from(new Set(documents.map((d) => d.folder || 'General')));
    return ['All', ...unique];
  }, [documents]);

  const filteredDocs = useMemo(() => {
    return documents.filter((d) => {
      const matchesFolder = activeFolder === 'All' || d.folder === activeFolder;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.folder.toLowerCase().includes(q) ||
        d.extractedText.toLowerCase().includes(q);
      return matchesFolder && matchesSearch;
    });
  }, [documents, activeFolder, search]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (uploadTab === 'file') {
        if (!file) {
          showToast('Please select a PDF, TXT, or Markdown file.', 'error');
          setSubmitting(false);
          return;
        }
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', folder.trim() || 'General');
        if (title.trim()) formData.append('title', title.trim());

        const res = await apiRequest<{ document: StudyDocument }>('/api/documents', {
          method: 'POST',
          body: formData,
        });
        setDocuments((prev) => [res.document, ...prev]);
        showToast('Document processed and added to Smart Notes.', 'success');
      } else {
        if (!title.trim() || !content.trim()) {
          showToast('Please enter both a note title and content.', 'error');
          setSubmitting(false);
          return;
        }
        const res = await apiRequest<{ document: StudyDocument }>('/api/documents', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            folder: folder.trim() || 'General',
            content: content.trim(),
          }),
        });
        setDocuments((prev) => [res.document, ...prev]);
        showToast('Study note saved.', 'success');
      }

      setUploadOpen(false);
      setFile(null);
      setTitle('');
      setContent('');
    } catch (err) {
      showToast((err as Error).message || 'Upload failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadSample = async () => {
    try {
      const res = await apiRequest<{ document: StudyDocument }>('/api/documents/sample', {
        method: 'POST',
      });
      setDocuments((prev) => [res.document, ...prev]);
      showToast('Sample biology lecture note added.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Could not add sample note.', 'error');
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDoc) return;
    try {
      const res = await apiRequest<{ document: StudyDocument }>(`/api/documents/${editDoc._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          folder: editFolder.trim() || 'General',
        }),
      });
      setDocuments((prev) => prev.map((d) => (d._id === res.document._id ? res.document : d)));
      setEditDoc(null);
      showToast('Document updated.', 'success');
    } catch (err) {
      showToast((err as Error).message || 'Update failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/documents/${id}`, { method: 'DELETE' });
      setDocuments((prev) => prev.filter((d) => d._id !== id));
      if (previewDoc?._id === id) setPreviewDoc(null);
      showToast('Document deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message || 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Smart Notes & PDFs
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Upload lecture PDFs or write notes organized by course folder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleLoadSample()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            <span>Add Sample Lecture</span>
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Upload / New Note</span>
          </button>
        </div>
      </div>

      {/* Search & Folder Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setActiveFolder(f)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeFolder === f
                  ? 'bg-violet-600 text-white'
                  : 'bg-white dark:bg-[#111118] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-violet-500/40'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>{f}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes or content..."
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#111118] pl-9 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
          />
        </div>
      </div>

      {/* Documents Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">Loading your library...</div>
      ) : filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white/50 dark:bg-[#111118]/50 p-12 text-center">
          <FileText className="w-8 h-8 text-violet-400 mx-auto mb-3" />
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No study documents found
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Upload a lecture PDF, paste text notes, or load a sample lecture to begin summarizing and quizzing.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold"
            >
              Upload Document
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-sm font-medium"
            >
              Load Sample Note
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map((doc) => (
            <div
              key={doc._id}
              className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] p-5 flex flex-col justify-between hover:border-violet-500/35 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span>{doc.folder} · {doc.fileType.toUpperCase()}</span>
                  <span className="font-mono tabular-nums">{doc.wordCount.toLocaleString()} words</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white line-clamp-1">
                  {doc.title}
                </h3>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {doc.extractedText}
                </p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between">
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    aria-label="Preview document"
                    className="p-2 rounded-lg text-slate-500 hover:text-violet-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditDoc(doc);
                      setEditTitle(doc.title);
                      setEditFolder(doc.folder);
                    }}
                    aria-label="Rename document"
                    className="p-2 rounded-lg text-slate-500 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(doc._id)}
                    aria-label="Delete document"
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Create Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Add Study Material"
        description="Upload a PDF, TXT, or Markdown file (max 10MB) or write a study note directly."
      >
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#09090E] mb-4">
          <button
            type="button"
            onClick={() => setUploadTab('file')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
              uploadTab === 'file' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            Upload File (PDF / TXT / MD)
          </button>
          <button
            type="button"
            onClick={() => setUploadTab('text')}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
              uploadTab === 'text' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            Write / Paste Note
          </button>
        </div>

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Title {uploadTab === 'file' ? '(optional)' : ''}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Microeconomics Week 3"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Course Folder
              </label>
              <input
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="e.g., CS 301"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              />
            </div>
          </div>

          {uploadTab === 'file' ? (
            <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-violet-500/50 p-8 cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-violet-400 mb-2" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {file ? file.name : 'Click to select PDF, TXT, or MD file'}
              </span>
              <span className="text-xs text-slate-400 mt-1">Maximum file size: 10 MB</span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Study Content
              </label>
              <textarea
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste or write your lecture notes here..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? 'Processing...' : 'Save Note'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || 'Document Preview'}
        description={
          previewDoc
            ? `${previewDoc.folder} · ${previewDoc.wordCount.toLocaleString()} words · ${previewDoc.pageCount} pages`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] p-4 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[60vh] overflow-y-auto">
          {previewDoc?.extractedText}
        </div>
      </Modal>

      {/* Rename / Folder Edit Modal */}
      <Modal
        open={Boolean(editDoc)}
        onClose={() => setEditDoc(null)}
        title="Rename & Organize Note"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Document Title
            </label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Course Folder
            </label>
            <input
              type="text"
              required
              value={editFolder}
              onChange={(e) => setEditFolder(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/60"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditDoc(null)}
              className="px-4 py-2 rounded-xl text-sm text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
