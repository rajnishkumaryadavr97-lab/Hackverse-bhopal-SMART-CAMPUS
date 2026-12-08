import { useEffect, useState, type FormEvent } from 'react';
import { Flag, Search, Send, ShoppingBag, Trash2 } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { MarketplaceListing } from '../types';

export function MarketplacePage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'Textbook' | 'Notes' | 'Lab Kit' | 'Hardware' | 'Other'>('Textbook');
  const [department, setDepartment] = useState('Computer Science & Engineering');
  const [price, setPrice] = useState('450');
  const [condition, setCondition] = useState('Good');

  const [inquiries, setInquiries] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadListings = async () => {
    try {
      const res = await api.get<{ listings: MarketplaceListing[] }>('/marketplace', {
        params: { q: search, department: deptFilter },
      });
      setListings(res.data.listings);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void loadListings();
  }, [search, deptFilter]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/marketplace', {
        title,
        description,
        category,
        department,
        price: Number(price),
        condition,
      });
      setTitle('');
      setDescription('');
      setFeedback('Resource listing published.');
      await loadListings();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleInquire = async (id: string) => {
    const msg = (inquiries[id] || '').trim();
    if (!msg) return;
    setError('');
    try {
      await api.post(`/marketplace/${id}/inquire`, { message: msg });
      setInquiries((p) => ({ ...p, [id]: '' }));
      await loadListings();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const toggleSold = async (item: MarketplaceListing) => {
    try {
      const next = item.status === 'sold' ? 'available' : 'sold';
      await api.patch(`/marketplace/${item.id}/status`, { status: next });
      await loadListings();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const reportListing = async (id: string) => {
    try {
      const res = await api.post<{ message: string }>(`/marketplace/${id}/report`);
      setFeedback(res.data.message);
      await loadListings();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const removeListing = async (id: string) => {
    try {
      await api.delete(`/marketplace/${id}`);
      await loadListings();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <AppLayout title="Student Marketplace">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
        >
          <h2 className="font-display font-bold text-base flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-cyan-600" />
            <span>List Study Resource</span>
          </h2>
          <input
            required
            placeholder="Title (e.g. Operating Systems Textbook)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            >
              <option>Textbook</option>
              <option>Notes</option>
              <option>Lab Kit</option>
              <option>Hardware</option>
              <option>Other</option>
            </select>
            <input
              type="number"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Price (₹)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
            />
          </div>
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          >
            <option>Computer Science & Engineering</option>
            <option>Electronics & Communication</option>
            <option>Mechanical Engineering</option>
            <option>Management & Innovation</option>
          </select>
          <input
            required
            placeholder="Condition (Like New, Good, Mint)"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Edition, included notes, or pickup preference..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold">
            Publish Listing
          </button>
          {feedback && <p className="text-xs text-emerald-700 dark:text-emerald-400">{feedback}</p>}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search textbooks, notes, lab kits..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="All">All Departments</option>
              <option>Computer Science & Engineering</option>
              <option>Electronics & Communication</option>
              <option>Mechanical Engineering</option>
              <option>Management & Innovation</option>
            </select>
          </div>

          <div className="space-y-4">
            {listings.map((item) => {
              const isOwner = item.sellerId === user?.id || user?.role === 'admin';
              return (
                <div
                  key={item.id}
                  className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        {item.category} · {item.department} · {item.condition} · Seller: {item.sellerName}
                      </p>
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1">{item.title}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xl font-bold tabular-nums">₹{item.price}</p>
                      <p className="text-xs font-mono uppercase text-slate-500">{item.status}</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{item.description}</p>

                  {item.inquiries.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {item.inquiries.map((inq) => (
                        <div key={inq.id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-950">
                          <span className="font-semibold">{inq.buyerAlias}: </span>
                          <span className="text-slate-600 dark:text-slate-300">{inq.message}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {item.status === 'available' && (
                      <div className="flex-1 flex gap-2 min-w-[200px]">
                        <input
                          value={inquiries[item.id] || ''}
                          onChange={(e) => setInquiries((p) => ({ ...p, [item.id]: e.target.value }))}
                          placeholder="Ask seller via protected in-app chat..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                        <button
                          onClick={() => void handleInquire(item.id)}
                          className="p-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white"
                          title="Send inquiry"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {isOwner && (
                      <button
                        onClick={() => void toggleSold(item)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                      >
                        {item.status === 'sold' ? 'Mark Available' : 'Mark Sold'}
                      </button>
                    )}
                    <button
                      onClick={() => void reportListing(item.id)}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-amber-600"
                      title="Report listing"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                    {user?.role === 'admin' && (
                      <button
                        onClick={() => void removeListing(item.id)}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600"
                        title="Remove listing"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
