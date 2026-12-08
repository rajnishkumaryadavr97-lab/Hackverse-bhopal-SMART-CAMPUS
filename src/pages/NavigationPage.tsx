import { useEffect, useState, type FormEvent } from 'react';
import { Compass, MapPin, Navigation, Plus, Search } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { CampusLocation } from '../types';

interface DirectionsResult {
  from: CampusLocation;
  to: CampusLocation;
  approxMeters: number;
  walkMinutes: number;
  steps: string[];
}

export function NavigationPage() {
  const { user } = useAuth();
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<CampusLocation | null>(null);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [directions, setDirections] = useState<DirectionsResult | null>(null);

  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newCategory, setNewCategory] = useState('Classroom');
  const [newBuilding, setNewBuilding] = useState('');
  const [newFloor, setNewFloor] = useState('1st Floor');
  const [newDesc, setNewDesc] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadLocations = async () => {
    try {
      const res = await api.get<{ locations: CampusLocation[] }>('/navigation/locations', {
        params: { q: query, category },
      });
      setLocations(res.data.locations);
      if (!selected && res.data.locations.length > 0) {
        setSelected(res.data.locations[0]);
      }
      if (!fromId && res.data.locations.length > 1) {
        setFromId(res.data.locations[0].id);
        setToId(res.data.locations[2]?.id || res.data.locations[1].id);
      }
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void loadLocations();
  }, [query, category]);

  const handleGetDirections = async () => {
    if (!fromId || !toId) return;
    setError('');
    try {
      const res = await api.get<DirectionsResult>('/navigation/directions', {
        params: { from: fromId, to: toId },
      });
      setDirections(res.data);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleAddLocation = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await api.post('/navigation/locations', {
        name: newName,
        code: newCode,
        category: newCategory,
        building: newBuilding,
        floor: newFloor,
        description: newDesc,
        x: Math.floor(20 + Math.random() * 65),
        y: Math.floor(20 + Math.random() * 65),
      });
      setNewName('');
      setNewCode('');
      setNewBuilding('');
      setNewDesc('');
      setFeedback('Campus location added to directory.');
      await loadLocations();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <AppLayout title="Smart Campus Navigation">
      <div className="space-y-6">
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search classrooms, computer labs, faculty offices, exam hall..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="All">All Categories</option>
            <option>Library</option>
            <option>Canteen</option>
            <option>Laboratory</option>
            <option>Classroom</option>
            <option>Faculty Office</option>
            <option>Administration</option>
            <option>Auditorium</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Campus Demo Map */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-cyan-600" />
                  <span>Interactive Campus Schematic (Demo Campus Map)</span>
                </span>
                <span>Click any pin to inspect</span>
              </div>

              <div className="relative aspect-[16/10] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 overflow-hidden">
                {/* Campus Pathways Grid */}
                <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <rect x="8" y="10" width="84" height="80" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="0.4" />
                  <line x1="10" y1="50" x2="90" y2="50" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.2" strokeDasharray="2 1.5" />
                  <line x1="50" y1="12" x2="50" y2="88" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.2" strokeDasharray="2 1.5" />
                  {directions && (
                    <line
                      x1={directions.from.coordinates.x}
                      y1={directions.from.coordinates.y}
                      x2={directions.to.coordinates.x}
                      y2={directions.to.coordinates.y}
                      stroke="#0891b2"
                      strokeWidth="1.2"
                      strokeDasharray="2 1"
                    />
                  )}
                </svg>

                {locations.map((loc) => {
                  const isActive = selected?.id === loc.id;
                  return (
                    <button
                      key={loc.id}
                      onClick={() => setSelected(loc)}
                      style={{ left: `${loc.coordinates.x}%`, top: `${loc.coordinates.y}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded-md text-[11px] font-mono font-semibold transition-transform whitespace-nowrap ${
                        isActive
                          ? 'bg-cyan-600 text-white scale-110 z-20 shadow-md'
                          : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:scale-105 z-10'
                      }`}
                    >
                      {loc.code}
                    </button>
                  );
                })}
              </div>

              {selected && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono">{selected.code} · {selected.category}</span>
                    <span>{selected.hours}</span>
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{selected.name}</h3>
                  <p className="text-xs text-slate-500">
                    {selected.building} · {selected.floor}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">{selected.description}</p>
                  {selected.walkingNotes && (
                    <p className="text-xs text-cyan-700 dark:text-cyan-400 pt-1">Access: {selected.walkingNotes}</p>
                  )}
                </div>
              )}
            </div>

            {/* Walking Directions Builder */}
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <Navigation className="w-4 h-4 text-cyan-600" />
                <span>Walking Route Finder</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={fromId}
                  onChange={(e) => setFromId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      From: {l.name}
                    </option>
                  ))}
                </select>
                <select
                  value={toId}
                  onChange={(e) => setToId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      To: {l.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => void handleGetDirections()}
                  className="py-2 px-4 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold"
                >
                  Get Route
                </button>
              </div>

              {directions && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-mono text-cyan-700 dark:text-cyan-400">
                    ~{directions.approxMeters}m · {directions.walkMinutes} min walk
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    {directions.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>

          {/* Location Directory & Admin Add */}
          <div className="lg:col-span-5 space-y-4">
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 max-h-[460px] overflow-y-auto">
              <h3 className="font-display font-bold text-base">Campus Directory ({locations.length})</h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {locations.map((loc) => (
                  <button
                    key={loc.id}
                    onClick={() => setSelected(loc)}
                    className="w-full text-left py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono text-cyan-700 dark:text-cyan-400">{loc.code}</span>
                      <span>{loc.category}</span>
                    </div>
                    <p className="font-medium text-sm text-slate-900 dark:text-white flex items-center gap-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{loc.name}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {loc.building} · {loc.floor}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {user?.role === 'admin' && (
              <form
                onSubmit={handleAddLocation}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
              >
                <h3 className="font-display font-bold text-sm flex items-center gap-2">
                  <Plus className="w-4 h-4 text-cyan-600" />
                  <span>Add Campus Location (Admin)</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <input
                    required
                    placeholder="Code (LAB-105)"
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  >
                    <option>Classroom</option>
                    <option>Laboratory</option>
                    <option>Faculty Office</option>
                    <option>Department</option>
                    <option>Administration</option>
                  </select>
                  <input
                    required
                    placeholder="Building"
                    value={newBuilding}
                    onChange={(e) => setNewBuilding(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <input
                    placeholder="Floor"
                    value={newFloor}
                    onChange={(e) => setNewFloor(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
                <input
                  placeholder="Short description"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
                <button type="submit" className="w-full py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold">
                  Save Location
                </button>
                {feedback && <p className="text-xs text-emerald-600">{feedback}</p>}
                {error && <p className="text-xs text-red-600">{error}</p>}
              </form>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
