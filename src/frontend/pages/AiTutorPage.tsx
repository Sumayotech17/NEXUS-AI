import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Globe,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiRequest } from '../services/api';
import { ChatMessage, Conversation, StudyDocument } from '../types';

const SUGGESTED_QUESTIONS_EN = [
  'Explain cellular respiration step by step with simple analogies.',
  'Compare TCP vs UDP for real-time applications.',
  'How do derivatives and integrals relate in the Fundamental Theorem of Calculus?',
  'Break down supply and demand elasticity with a concrete example.',
];

const SUGGESTED_QUESTIONS_SO = [
  'Si fudud ii sharax sida ay u shaqeyso neefsashada unugyada (Cellular Respiration).',
  'Waa maxay faraqa u dhexeeya TCP iyo UDP?',
  'Igu caawi fahamka farqiga u dhexeeya Microeconomics iyo Macroeconomics.',
  'Sidee loo xalliyaa isku-dheelitirka kiimikada (Chemical Equations)?',
];

export function AiTutorPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [language, setLanguage] = useState<'en' | 'so'>(settings?.language || 'en');
  const [input, setInput] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadInitial = useCallback(async () => {
    try {
      const [convRes, docRes] = await Promise.all([
        apiRequest<{ conversations: Conversation[] }>('/api/tutor/conversations'),
        apiRequest<{ documents: StudyDocument[] }>('/api/documents'),
      ]);
      setConversations(convRes.conversations);
      setDocuments(docRes.documents);
      if (convRes.conversations.length > 0) {
        const first = convRes.conversations[0];
        setActiveConvId(first._id);
        setLanguage(first.language || 'en');
        setSelectedDocId(first.documentId || '');
      }
    } catch (err) {
      setError((err as Error).message || 'Failed to load AI Tutor.');
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const loadMessages = useCallback(async (convId: string) => {
    setLoadingMsgs(true);
    setError('');
    try {
      const res = await apiRequest<{ conversation: Conversation; messages: ChatMessage[] }>(
        `/api/tutor/conversations/${convId}/messages`
      );
      setMessages(res.messages);
      setLanguage(res.conversation.language || 'en');
      setSelectedDocId(res.conversation.documentId || '');
    } catch (err) {
      setError((err as Error).message || 'Could not load conversation.');
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    if (activeConvId) {
      void loadMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewChat = async () => {
    setError('');
    try {
      const res = await apiRequest<{ conversation: Conversation }>('/api/tutor/conversations', {
        method: 'POST',
        body: JSON.stringify({
          title: 'New Study Session',
          language,
          documentId: selectedDocId || null,
        }),
      });
      setConversations((prev) => [res.conversation, ...prev]);
      setActiveConvId(res.conversation._id);
      setMessages([]);
    } catch (err) {
      showToast((err as Error).message || 'Failed to start new chat.', 'error');
    }
  };

  const handleDeleteConv = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await apiRequest(`/api/tutor/conversations/${id}`, { method: 'DELETE' });
      const next = conversations.filter((c) => c._id !== id);
      setConversations(next);
      if (activeConvId === id) {
        setActiveConvId(next[0]?._id || null);
      }
      showToast('Conversation deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message || 'Failed to delete conversation.', 'error');
    }
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    setError('');
    setSending(true);

    try {
      let targetConvId = activeConvId;
      if (!targetConvId) {
        const created = await apiRequest<{ conversation: Conversation }>('/api/tutor/conversations', {
          method: 'POST',
          body: JSON.stringify({
            title: 'New Study Session',
            language,
            documentId: selectedDocId || null,
          }),
        });
        setConversations((prev) => [created.conversation, ...prev]);
        targetConvId = created.conversation._id;
        setActiveConvId(targetConvId);
      }

      const optimisticUser: ChatMessage = {
        _id: `temp-${Date.now()}`,
        userId: '',
        conversationId: targetConvId,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);
      setInput('');

      const res = await apiRequest<{
        conversation: Conversation;
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
      }>(`/api/tutor/conversations/${targetConvId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          content: trimmed,
          language,
          documentId: selectedDocId || null,
        }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m._id !== optimisticUser._id),
        res.userMessage,
        res.assistantMessage,
      ]);

      setConversations((prev) =>
        [res.conversation, ...prev.filter((c) => c._id !== res.conversation._id)]
      );
    } catch (err) {
      setError((err as Error).message || 'AI Tutor could not respond.');
      showToast((err as Error).message || 'AI Tutor error.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const suggested = language === 'so' ? SUGGESTED_QUESTIONS_SO : SUGGESTED_QUESTIONS_EN;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Conversation History Panel */}
      <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => void handleNewChat()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loadingInit ? (
            <div className="p-4 text-xs text-slate-400">Loading history...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
              Your tutoring conversations will appear here.
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv._id}
                onClick={() => setActiveConvId(conv._id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setActiveConvId(conv._id);
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm cursor-pointer transition-colors ${
                  activeConvId === conv._id
                    ? 'bg-violet-600/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-200 border border-violet-500/25'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{conv.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {conv.language === 'so' ? 'Somali' : 'English'}
                    {conv.documentTitle ? ` · ${conv.documentTitle}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => void handleDeleteConv(conv._id, e)}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-500 transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Active Chat Workspace */}
      <section className="lg:col-span-9 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#111118] flex flex-col overflow-hidden">
        {/* Chat Controls Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-500 dark:text-violet-400" />
            <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              NEXUS AI Tutor
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Grounding Document Selector */}
            <div className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <select
                aria-label="Attach lecture note context"
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="max-w-[200px] rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
              >
                <option value="">General Academic Mode</option>
                {documents.map((d) => (
                  <option key={d._id} value={d._id}>
                    Note: {d.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Switch */}
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#09090E] border border-slate-200 dark:border-white/10">
              <Globe className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-1" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  language === 'en'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage('so')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  language === 'so'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Somali
              </button>
            </div>
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loadingMsgs ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading conversation...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-8 text-center">
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                {language === 'so'
                  ? 'Waydii su’aal waxbarasho ama ku xir qoraalladaada'
                  : 'Ask any academic question or attach your lecture notes'}
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {language === 'so'
                  ? 'NEXUS AI waxay kaa caawinaysaa fahamka mowduucyada adag adigoo adeegsanaya Af-Soomaali ama Ingiriisi.'
                  : 'Simplify dense textbook chapters, verify problem-solving steps, or study directly from your uploaded PDFs.'}
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {suggested.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendPrompt(q)}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] hover:border-violet-500/40 p-3.5 text-xs text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg._id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-violet-600 text-white'
                      : 'border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#171722] text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#171722] px-4 py-3 text-xs text-slate-500 dark:text-slate-300">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />
                <span>{language === 'so' ? 'Waan ka fikirayaa...' : 'Thinking through your question...'}</span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-white/[0.08] flex items-end gap-3"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendPrompt(input);
              }
            }}
            placeholder={
              language === 'so'
                ? 'Qor su’aashaada waxbarasho halkan...'
                : 'Ask a question, paste a concept to simplify, or reference your attached PDF...'
            }
            className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#09090E] px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500/60"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            aria-label="Send message"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
