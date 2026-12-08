import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Bot, Send, Trash2 } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { AppLayout } from '../components/AppLayout';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedLinks?: Array<{ label: string; path: string }>;
  createdAt: string;
}

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<{ messages: ChatMessage[]; suggestedQuestions: string[] }>('/ai/history').then((res) => {
      setMessages(res.data.messages || []);
      setSuggestedQuestions(res.data.suggestedQuestions || []);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setError('');
    setInput('');
    setSending(true);

    const optimisticUser: ChatMessage = {
      id: `tmp_${Date.now()}`,
      role: 'user',
      content: q,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await api.post<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>('/ai/chat', {
        question: q,
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.data.userMessage,
        res.data.assistantMessage,
      ]);
    } catch (err) {
      setError(extractApiError(err, 'Could not reach AI Campus Assistant.'));
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const clearHistory = async () => {
    await api.delete('/ai/history');
    setMessages([]);
  };

  return (
    <AppLayout title="AI Campus Assistant">
      <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-11rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 flex items-center justify-center text-cyan-700 dark:text-cyan-400">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                CampusOne Gemini Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded in live library seat counts, canteen queue, campus map, and approved events
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button
              onClick={clearHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Messages Viewport */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="py-10 space-y-6">
              <div className="max-w-lg">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Ask anything about campus services
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  Answers read directly from the live campus database so seat availability, events, and directions stay factual.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => void sendQuestion(q)}
                    className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-cyan-500 text-sm text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white dark:bg-cyan-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.suggestedLinks && msg.suggestedLinks.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700">
                      {msg.suggestedLinks.map((lnk) => (
                        <Link
                          key={lnk.path}
                          to={lnk.path}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-cyan-700 dark:text-cyan-400 hover:border-cyan-500"
                        >
                          <span>{lnk.label}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="text-xs text-slate-500 dark:text-slate-400">Checking live campus records...</div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about library seats, canteen orders, labs, events, or maintenance..."
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
