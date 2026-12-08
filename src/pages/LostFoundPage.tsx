import { useEffect, useState, type FormEvent } from 'react';
import { Check, MessageSquare, Search, Send, Trash2, Upload } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { LostFoundItem } from '../types';

export function LostFoundPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [reportType, setReportType] = useState<'lost' | 'found'>('lost');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [location, setLocation] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [messageInputs, setMessageInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadItems = async () => {
    try {
      const res = await api.get<{ items: LostFoundItem[] }>(`/lost-found?type=${filter}`);
      setItems(res.data.items);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void loadItems();
  }, [filter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('reportType', reportType);
      form.append('title', title);
      form.append('description', description);
      form.append('category', category);
      form.append('location', location);
      if (photo) form.append('photo', photo);

      const res = await api.post<{ item: LostFoundItem; aiPowered: boolean }>('/lost-found', form);
      setTitle('');
      setDescription('');
      setLocation('');
      setPhoto(null);
      setFeedback(
        res.data.aiPowered
          ? 'Report submitted and analyzed by Gemini Vision for potential matches.'
          : 'Report submitted and indexed for matching.'
      );
      await loadItems();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendMessage = async (itemId: string) => {
    const msg = (messageInputs[itemId] || '').trim();
    if (!msg) return;
    setError('');
    try {
      await api.post(`/lost-found/${itemId}/messages`, { message: msg });
      setMessageInputs((prev) => ({ ...prev, [itemId]: '' }));
      await loadItems();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleResolve = async (itemId: string, matchedItemId?: string) => {
    setError('');
    try {
      await api.patch(`/lost-found/${itemId}/resolve`, { status: 'resolved', matchedItemId: matchedItemId || null });
      await loadItems();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleArchive = async (itemId: string) => {
    try {
      await api.delete(`/lost-found/${itemId}`);
      await loadItems();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredItems = normalizedSearch
    ? items.filter((item) => {
        const haystack = [
          item.title,
          item.description,
          item.category,
          item.location,
          ...(item.aiAnalysis?.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedSearch);
      })
    : items;

  return (
    <AppLayout title="AI Lost & Found">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Report Composer */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
        >
          <div>
            <h2 className="font-display font-bold text-base">Submit Lost or Found Report</h2>
            <p className="text-xs text-slate-500 mt-1">
              Upload a photo for Gemini Vision analysis and automatic candidate matching. Contact details remain hidden.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['lost', 'found'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setReportType(t)}
                className={`py-1.5 rounded-md text-xs font-semibold capitalize ${
                  reportType === t ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t} Item
              </button>
            ))}
          </div>

          <input
            required
            placeholder="Item Title (e.g. Navy Backpack)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          >
            <option>Electronics</option>
            <option>Bags & Accessories</option>
            <option>ID Cards & Keys</option>
            <option>Books & Notes</option>
            <option>Other</option>
          </select>
          <input
            required
            placeholder="Campus Location (e.g. Library Floor 1)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Distinctive markers, brand, color, stickers..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs cursor-pointer hover:border-cyan-500">
            <Upload className="w-4 h-4" />
            <span>{photo ? photo.name : 'Attach Item Photograph (Optional)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? 'Analyzing with Gemini...' : 'Publish Report'}
          </button>

          {feedback && <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedback}</p>}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>

        {/* Reports Feed */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['all', 'lost', 'found'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap ${
                      filter === f ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">{filteredItems.length} reports</span>
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lost or found items..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <div className="space-y-4">
            {filteredItems.map((item) => {
              const canResolve = item.reporterId === user?.id || user?.role === 'admin';
              const matchedCandidates = items.filter((c) => item.aiAnalysis?.suggestedMatches?.includes(c.id));

              return (
                <div
                  key={item.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full sm:w-40 h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-800 shrink-0"
                      />
                    ) : (
                      <div className="w-full sm:w-40 h-32 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <Search className="w-6 h-6" />
                      </div>
                    )}

                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {item.reportType.toUpperCase()} · {item.category} · {item.location}
                        </span>
                        <span className="font-mono uppercase">{item.status}</span>
                      </div>
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">{item.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{item.description}</p>

                      {item.aiAnalysis && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 space-y-1">
                          <p>
                            <span className="font-semibold text-cyan-700 dark:text-cyan-400">Gemini Analysis:</span>{' '}
                            {item.aiAnalysis.summary}
                          </p>
                          {item.aiAnalysis.tags.length > 0 && (
                            <p className="font-mono">Keywords: {item.aiAnalysis.tags.join(' · ')}</p>
                          )}
                        </div>
                      )}

                      {matchedCandidates.length > 0 && (
                        <div className="p-3 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900 text-xs space-y-1">
                          <p className="font-semibold text-cyan-900 dark:text-cyan-200">Potential AI-Suggested Matches:</p>
                          {matchedCandidates.map((m) => (
                            <p key={m.id} className="text-cyan-800 dark:text-cyan-300">
                              {m.reportType.toUpperCase()}: {m.title} ({m.location})
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Protected In-App Relay Chat */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {item.messages.length > 0 && (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {item.messages.map((m) => (
                          <div key={m.id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-950">
                            <span className="font-semibold">{m.senderAlias}: </span>
                            <span className="text-slate-600 dark:text-slate-300">{m.body}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex-1 flex items-center gap-2 min-w-[200px]">
                        <MessageSquare className="w-4 h-4 text-slate-400 shrink-0" />
                        <input
                          value={messageInputs[item.id] || ''}
                          onChange={(e) => setMessageInputs((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          placeholder="Send protected message without sharing contact info..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                        <button
                          onClick={() => void handleSendMessage(item.id)}
                          className="p-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white"
                          title="Send message"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {canResolve && item.status === 'open' && (
                        <button
                          onClick={() => void handleResolve(item.id, matchedCandidates[0]?.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Confirm Resolved</span>
                        </button>
                      )}
                      {user?.role === 'admin' && (
                        <button
                          onClick={() => void handleArchive(item.id)}
                          className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600"
                          title="Archive report"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
