import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, LogOut, Plus, QrCode, Wrench } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { LibrarySeat } from '../types';

interface LibraryStatusResponse {
  library: { id: string; name: string; building: string; entryQrCode: string; reservationTimeoutMinutes: number };
  stats: {
    totalSeats: number;
    availableSeats: number;
    occupiedSeats: number;
    reservedSeats: number;
    occupancyPercent: number;
    activeSessionsCount: number;
  };
  seats: LibrarySeat[];
  entryQrDataUrl: string;
  mySession: { id: string; seatNumber: string | null; checkedInAt: string } | null;
}

export function LibraryPage() {
  const { user } = useAuth();
  const [data, setData] = useState<LibraryStatusResponse | null>(null);
  const [floorFilter, setFloorFilter] = useState<'all' | 1 | 2>('all');
  const [qrInput, setQrInput] = useState('');
  const [selectedSeatQr, setSelectedSeatQr] = useState<{ seatNumber: string; qrDataUrl: string; qrCodeValue: string } | null>(null);
  const [newSeatNumber, setNewSeatNumber] = useState('');
  const [newFloor, setNewFloor] = useState(1);
  const [newSection, setNewSection] = useState('Quiet Study East');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadStatus = async () => {
    try {
      const res = await api.get<LibraryStatusResponse>('/library/status');
      setData(res.data);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  useEffect(() => {
    void loadStatus();
    const sock = getSocket();
    if (sock) {
      const handler = () => {
        void loadStatus();
      };
      sock.on('library:occupancy_updated', handler);
      return () => {
        sock.off('library:occupancy_updated', handler);
      };
    }
  }, []);

  const handleEntranceCheckIn = async (qrCode: string) => {
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ message: string }>('/library/check-in', { qrCode });
      setMessage(res.data.message);
      await loadStatus();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleClaimSeat = async (seatId: string, mode: 'occupy' | 'reserve') => {
    setError('');
    setMessage('');
    try {
      const res = await api.post<{ seat: LibrarySeat }>(`/library/seats/${seatId}/claim`, { mode });
      setMessage(
        mode === 'reserve'
          ? `Reserved seat ${res.data.seat.seatNumber} for ${data?.library.reservationTimeoutMinutes || 15} minutes.`
          : `Checked into seat ${res.data.seat.seatNumber}.`
      );
      await loadStatus();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleCheckout = async () => {
    setError('');
    setMessage('');
    try {
      await api.post('/library/checkout');
      setMessage('Checked out of Central Smart Library. Seat is now available.');
      await loadStatus();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleViewSeatQr = async (seatId: string) => {
    try {
      const res = await api.get<{ seatNumber: string; qrDataUrl: string; qrCodeValue: string }>(`/library/seats/${seatId}/qr`);
      setSelectedSeatQr(res.data);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleAddSeat = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/library/seats', {
        seatNumber: newSeatNumber,
        floor: newFloor,
        section: newSection,
        hasPowerOutlet: true,
      });
      setNewSeatNumber('');
      setMessage('Added new library seat.');
      await loadStatus();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const toggleMaintenance = async (seat: LibrarySeat) => {
    setError('');
    try {
      const next = seat.status === 'maintenance' ? 'available' : 'maintenance';
      await api.patch(`/library/seats/${seat.id}/admin-status`, { status: next });
      await loadStatus();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const isStaff = user?.role === 'admin' || user?.role === 'worker';
  const filteredSeats = (data?.seats || []).filter((s) => (floorFilter === 'all' ? true : s.floor === floorFilter));

  return (
    <AppLayout title="Smart Library">
      <div className="space-y-6">
        {/* Live Stats Strip */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Total Seats</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-1">{data.stats.totalSeats}</p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Available</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-emerald-600 mt-1">{data.stats.availableSeats}</p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Occupied</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-cyan-600 mt-1">{data.stats.occupiedSeats}</p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <p className="text-xs text-slate-500">Reserved</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-amber-600 mt-1">{data.stats.reservedSeats}</p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-500">Occupancy</p>
              <p className="font-mono text-2xl font-bold tabular-nums mt-1">{data.stats.occupancyPercent}%</p>
            </div>
          </div>
        )}

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Entrance QR Check-In & Active Session Bar */}
        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-start sm:items-center gap-5">
              {data.entryQrDataUrl && (
                <img
                  src={data.entryQrDataUrl}
                  alt="Library Entrance QR Code"
                  className="w-28 h-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1 shrink-0"
                />
              )}
              <div className="space-y-3 flex-1">
                <div>
                  <h2 className="font-display font-bold text-base">{data.library.name} · Entrance Check-In</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Scan entrance QR (<span className="font-mono">{data.library.entryQrCode}</span>) or enter a seat QR code to check in.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handleEntranceCheckIn(data.library.entryQrCode)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Scan Entrance QR</span>
                  </button>
                  {data.mySession && (
                    <button
                      onClick={() => void handleCheckout()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Check Out & Release Seat</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
              <h3 className="font-display font-bold text-sm">Scan Individual Seat QR</h3>
              <p className="text-xs text-slate-500">Enter seat QR value (e.g. CAMPUSONE-SEAT-F1-Q01) to occupy directly.</p>
              <div className="flex gap-2">
                <input
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="CAMPUSONE-SEAT-F1-Q01"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
                <button
                  onClick={() => qrInput.trim() && void handleClaimSeat(qrInput.trim(), 'occupy')}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Claim Seat
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floor Filter & Legend */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(['all', 1, 2] as const).map((fl) => (
              <button
                key={String(fl)}
                onClick={() => setFloorFilter(fl)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  floorFilter === fl ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {fl === 'all' ? 'All Floors' : `Floor ${fl}`}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span>Available</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-600 font-medium">Reserved ({data?.library.reservationTimeoutMinutes || 15}m)</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-600 font-medium">Occupied</span>
          </div>
        </div>

        {/* Seat Map Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredSeats.map((seat) => {
            const isMine = seat.currentUserId === user?.id;
            const statusTone =
              seat.status === 'available'
                ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                : seat.status === 'reserved'
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                : seat.status === 'occupied'
                ? 'border-cyan-300 dark:border-cyan-800 bg-cyan-50/50 dark:bg-cyan-950/20'
                : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50 opacity-75';

            return (
              <div key={seat.id} className={`p-4 rounded-xl border ${statusTone} flex flex-col justify-between gap-3`}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">{seat.seatNumber}</span>
                    <button
                      onClick={() => void handleViewSeatQr(seat.id)}
                      title="Show Seat QR"
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Floor {seat.floor} · {seat.section}
                  </p>
                  <p className="text-xs font-medium mt-2 capitalize">
                    Status: {seat.status}
                    {isMine ? ' (Yours)' : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {(seat.status === 'available' || (seat.status === 'reserved' && isMine)) && (
                    <button
                      onClick={() => void handleClaimSeat(seat.id, 'occupy')}
                      className="flex-1 py-1.5 px-2.5 rounded-md bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Occupy
                    </button>
                  )}
                  {seat.status === 'available' && (
                    <button
                      onClick={() => void handleClaimSeat(seat.id, 'reserve')}
                      className="py-1.5 px-2.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium whitespace-nowrap"
                    >
                      Reserve
                    </button>
                  )}
                  {isStaff && (
                    <button
                      onClick={() => void toggleMaintenance(seat)}
                      className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs"
                      title="Toggle maintenance"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Admin / Staff Add Seat */}
        {isStaff && (
          <form
            onSubmit={handleAddSeat}
            className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Seat Number</label>
              <input
                required
                placeholder="F2-R09"
                value={newSeatNumber}
                onChange={(e) => setNewSeatNumber(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Floor</label>
              <select
                value={newFloor}
                onChange={(e) => setNewFloor(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value={1}>Floor 1</option>
                <option value={2}>Floor 2</option>
              </select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium mb-1">Section</label>
              <input
                required
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Seat</span>
            </button>
          </form>
        )}

        {/* Seat QR Modal */}
        {selectedSeatQr && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setSelectedSeatQr(null)}>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-xs w-full text-center space-y-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-display font-bold text-lg">Seat {selectedSeatQr.seatNumber}</h3>
              <img src={selectedSeatQr.qrDataUrl} alt={`QR for ${selectedSeatQr.seatNumber}`} className="w-44 h-44 mx-auto rounded-lg border p-2 bg-white" />
              <p className="font-mono text-xs text-slate-500">{selectedSeatQr.qrCodeValue}</p>
              <button
                onClick={() => setSelectedSeatQr(null)}
                className="w-full py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
