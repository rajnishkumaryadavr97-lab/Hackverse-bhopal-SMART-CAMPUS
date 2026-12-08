import { useEffect, useState, type FormEvent } from 'react';
import { Calendar, Check, MapPin, Plus, Sparkles } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { CampusEvent } from '../types';

export function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [recommendedIds, setRecommendedIds] = useState<string[]>([]);
  const [rationale, setRationale] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Workshop');
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('03:00 PM - 05:00 PM');
  const [venue, setVenue] = useState('Atrium Innovation Hall');
  const [capacity, setCapacity] = useState('120');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const loadEvents = async () => {
    try {
      const [evRes, recRes] = await Promise.all([
        api.get<{ events: CampusEvent[] }>('/events'),
        api.get<{ recommendedEventIds: string[]; rationale: string }>('/events/recommendations'),
      ]);
      setEvents(evRes.data.events);
      setRecommendedIds(recRes.data.recommendedEventIds || []);
      setRationale(recRes.data.rationale || '');
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void loadEvents();
  }, []);

  const handleToggleRegistration = async (ev: CampusEvent) => {
    setError('');
    setFeedback('');
    try {
      if (ev.isRegistered) {
        await api.delete(`/events/${ev.id}/register`);
        setFeedback(`Cancelled registration for ${ev.title}.`);
      } else {
        await api.post(`/events/${ev.id}/register`, { reminderEnabled: true });
        setFeedback(`Registered for ${ev.title}. Reminder enabled.`);
      }
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/events', {
        title,
        description,
        category,
        eventDate,
        eventTime,
        venue,
        capacity: Number(capacity),
      });
      setTitle('');
      setDescription('');
      setFeedback(
        user?.role === 'admin'
          ? 'Event published and approved.'
          : 'Event proposed and queued for administrator approval.'
      );
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleApproval = async (eventId: string, approvalStatus: 'approved' | 'rejected') => {
    try {
      await api.patch(`/events/${eventId}/approval`, { approvalStatus });
      await loadEvents();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const categories = ['All', ...new Set(events.map((e) => e.category))];
  const filtered = events.filter((e) => (categoryFilter === 'All' ? true : e.category === categoryFilter));

  return (
    <AppLayout title="Campus Event Buddy">
      <div className="space-y-6">
        {/* Gemini Event Recommendation Bar */}
        {rationale && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-violet-700 dark:text-violet-400">
                Gemini Event Buddy Recommendations
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-200 mt-1">{rationale}</p>
            </div>
          </div>
        )}

        {feedback && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
            {feedback}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                categoryFilter === cat ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${user?.role === 'teacher' || user?.role === 'admin' ? 'lg:col-span-8' : 'lg:col-span-12'} grid grid-cols-1 md:grid-cols-2 gap-5`}>
            {filtered.map((ev) => {
              const isRec = recommendedIds.includes(ev.id);
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
                >
                  {ev.bannerUrl && (
                    <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800">
                      <img
                        src={ev.bannerUrl}
                        alt={ev.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {ev.category} · {ev.approvalStatus.toUpperCase()}
                        </span>
                        {isRec && <span className="text-violet-700 dark:text-violet-400 font-semibold">Recommended</span>}
                      </div>
                      <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">{ev.title}</h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{ev.aiSummary || ev.description}</p>
                      <div className="pt-2 space-y-1 text-xs text-slate-500 font-mono">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {ev.eventDate} · {ev.eventTime}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            {ev.venue} · {ev.registeredCount || 0}/{ev.capacity} seats
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      {ev.approvalStatus === 'approved' && (
                        <button
                          onClick={() => void handleToggleRegistration(ev)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold whitespace-nowrap ${
                            ev.isRegistered
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-900 dark:bg-cyan-600 text-white hover:bg-slate-800'
                          }`}
                        >
                          {ev.isRegistered && <Check className="w-3.5 h-3.5" />}
                          <span>{ev.isRegistered ? 'Registered (Click to Cancel)' : 'Register & Set Reminder'}</span>
                        </button>
                      )}
                      {user?.role === 'admin' && ev.approvalStatus === 'pending' && (
                        <>
                          <button
                            onClick={() => void handleApproval(ev.id, 'approved')}
                            className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => void handleApproval(ev.id, 'rejected')}
                            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {(user?.role === 'teacher' || user?.role === 'admin') && (
            <form
              onSubmit={handleCreateEvent}
              className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-600" />
                <span>Create Campus Event</span>
              </h3>
              <input
                required
                placeholder="Event Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                required
                placeholder="Category (Workshop, Seminar...)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
                <input
                  type="number"
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="Capacity"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <input
                required
                placeholder="Time (e.g. 03:00 PM - 05:00 PM)"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <input
                required
                placeholder="Venue"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Event agenda & details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold">
                {user.role === 'admin' ? 'Publish Event' : 'Submit for Admin Approval'}
              </button>
            </form>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
