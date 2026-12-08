import { useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Clock, Minus, Plus, QrCode, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { AppLayout } from '../components/AppLayout';
import type { CanteenTable, FoodOrder, MenuItem, OrderStatus } from '../types';

interface RushPrediction {
  activeOrdersCount: number;
  pendingCount: number;
  preparingCount: number;
  estimatedWaitMinutes: number;
  crowdLevel: 'Low' | 'Moderate' | 'Busy';
  hourlyBuckets: Array<{ hour: string; orders: number }>;
  explanation: string;
  recommendation: string;
  aiPowered: boolean;
  methodologyNote: string;
}

export function CanteenPage() {
  const { user } = useAuth();
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<CanteenTable[]>([]);
  const [orders, setOrders] = useState<FoodOrder[]>([]);
  const [isStaffView, setIsStaffView] = useState(false);
  const [rush, setRush] = useState<RushPrediction | null>(null);

  const [selectedTable, setSelectedTable] = useState('T01');
  const [seatLabel, setSeatLabel] = useState('Seat 1');
  const [paymentMethod, setPaymentMethod] = useState<'cash_at_counter' | 'campus_wallet_demo'>('cash_at_counter');
  const [notes, setNotes] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<'order' | 'orders' | 'rush' | 'staff'>('order');
  const [tableQrPreview, setTableQrPreview] = useState<CanteenTable | null>(null);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState('Meals');
  const [newPrice, setNewPrice] = useState('120');

  const [menuCategory, setMenuCategory] = useState('All');
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadAll = async () => {
    setError('');
    const [menuRes, ordersRes, rushRes] = await Promise.allSettled([
      api.get<{ menuItems: MenuItem[]; tables: CanteenTable[] }>('/canteen/menu'),
      api.get<{ orders: FoodOrder[]; isStaffView: boolean }>('/canteen/orders'),
      api.get<RushPrediction>('/canteen/rush-predictor'),
    ]);

    if (menuRes.status === 'fulfilled') {
      setMenu(menuRes.value.data.menuItems || []);
      setTables(menuRes.value.data.tables || []);
    } else {
      setError(extractApiError(menuRes.reason, 'Failed to load canteen menu.'));
    }

    if (ordersRes.status === 'fulfilled') {
      setOrders(ordersRes.value.data.orders || []);
      setIsStaffView(Boolean(ordersRes.value.data.isStaffView));
    }

    if (rushRes.status === 'fulfilled') {
      setRush(rushRes.value.data);
    }

    setLoadingMenu(false);
  };

  useEffect(() => {
    void loadAll();
    const sock = getSocket();
    if (sock) {
      const refresh = () => void loadAll();
      sock.on('canteen:order_created', refresh);
      sock.on('canteen:order_updated', refresh);
      return () => {
        sock.off('canteen:order_created', refresh);
        sock.off('canteen:order_updated', refresh);
      };
    }
  }, []);

  const updateCart = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = (prev[itemId] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const cartItems = Object.entries(cart)
    .map(([menuItemId, quantity]) => {
      const item = menu.find((m) => m.id === menuItemId);
      return item ? { item, quantity } : null;
    })
    .filter((x): x is { item: MenuItem; quantity: number } => Boolean(x));

  const cartTotal = cartItems.reduce((sum, x) => sum + x.item.price * x.quantity, 0);

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setError('');
    setFeedback('');
    try {
      const res = await api.post<{ order: FoodOrder }>('/canteen/orders', {
        tableNumber: selectedTable,
        seatLabel,
        paymentMethod,
        notes,
        items: cartItems.map((c) => ({ menuItemId: c.item.id, quantity: c.quantity })),
      });
      setCart({});
      setNotes('');
      setFeedback(`Order ${res.data.order.orderCode} sent to kitchen for Table ${res.data.order.tableNumber}!`);
      setTab('orders');
      await loadAll();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    setError('');
    try {
      await api.patch(`/canteen/orders/${orderId}/status`, { status });
      await loadAll();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const handleAddMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/canteen/menu', {
        name: newName,
        description: newDesc,
        category: newCat,
        price: Number(newPrice),
      });
      setNewName('');
      setNewDesc('');
      setFeedback('Menu item added.');
      await loadAll();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  const currentTableObj = tables.find((t) => t.tableNumber === selectedTable) || null;

  return (
    <AppLayout title="Smart Canteen & Rush Predictor">
      <div className="space-y-6">
        {/* Top Rush Banner */}
        {rush && (
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-700 dark:text-cyan-400">
                <Clock className="w-3.5 h-3.5" />
                <span>Canteen Rush Predictor · {rush.crowdLevel} Kitchen Load</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{rush.explanation}</p>
              <p className="text-xs text-slate-500">{rush.recommendation}</p>
            </div>
            <div className="shrink-0 flex items-center gap-6 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500">Est. Wait</p>
                <p className="font-mono text-2xl font-bold tabular-nums">{rush.estimatedWaitMinutes} min</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Active Queue</p>
                <p className="font-mono text-2xl font-bold tabular-nums">{rush.activeOrdersCount}</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
          <button
            onClick={() => setTab('order')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap ${
              tab === 'order' ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Menu & Table Order
          </button>
          <button
            onClick={() => setTab('orders')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap ${
              tab === 'orders' ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Order Tracker ({orders.length})
          </button>
          <button
            onClick={() => setTab('rush')}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap ${
              tab === 'rush' ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Rush Analytics
          </button>
          {isStaffView && (
            <button
              onClick={() => setTab('staff')}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap ${
                tab === 'staff' ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Kitchen Staff Queue
            </button>
          )}
        </div>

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

        {tab === 'order' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit">
              {['All', ...new Set(menu.map((m) => m.category))].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMenuCategory(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap ${
                    menuCategory === cat ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Menu Grid */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {loadingMenu ? (
                  <div className="sm:col-span-2 p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500">
                    Loading canteen menu...
                  </div>
                ) : menu.length === 0 ? (
                  <div className="sm:col-span-2 p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3">
                    <p className="text-sm text-slate-500">No menu items loaded yet.</p>
                    <button
                      type="button"
                      onClick={() => void loadAll()}
                      className="px-4 py-2 rounded-lg bg-cyan-600 text-white text-xs font-semibold"
                    >
                      Reload Menu
                    </button>
                  </div>
                ) : (
                  menu
                    .filter((m) => (menuCategory === 'All' ? true : m.category === menuCategory))
                    .map((item) => {
                      const qty = cart[item.id] || 0;
                      return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between"
                  >
                    {item.imageUrl ? (
                      <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800">
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-24 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                        <UtensilsCrossed className="w-6 h-6" />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{item.category} · ~{item.prepMinutes}m</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">₹{item.price}</span>
                        </div>
                        <h3 className="font-display font-bold text-base mt-1">{item.name}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.description}</p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        {!item.available ? (
                          <span className="text-xs text-red-600 font-medium">Unavailable</span>
                        ) : qty === 0 ? (
                          <button
                            onClick={() => updateCart(item.id, 1)}
                            className="w-full py-2 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold hover:bg-slate-800"
                          >
                            Add to Table Order
                          </button>
                        ) : (
                          <div className="flex items-center justify-between w-full">
                            <button
                              onClick={() => updateCart(item.id, -1)}
                              className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono text-sm font-bold tabular-nums">{qty}</span>
                            <button
                              onClick={() => updateCart(item.id, 1)}
                              className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
                )}
            </div>

            {/* Table Selector & Cart Checkout */}
            <form
              onSubmit={handlePlaceOrder}
              className="lg:col-span-4 p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 sticky top-24"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-cyan-600" />
                  <span>Your Table Order</span>
                </h3>
                {currentTableObj && (
                  <button
                    type="button"
                    onClick={() => setTableQrPreview(currentTableObj)}
                    className="inline-flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400 hover:underline"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Table QR</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Table</label>
                  <select
                    value={selectedTable}
                    onChange={(e) => setSelectedTable(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                  >
                    {tables.map((t) => (
                      <option key={t.id} value={t.tableNumber}>
                        {t.tableNumber} ({t.zone})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Seat</label>
                  <input
                    value={seatLabel}
                    onChange={(e) => setSeatLabel(e.target.value)}
                    placeholder="Seat 2"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              {cartItems.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center border-t border-b border-slate-100 dark:border-slate-800">
                  Add items from the menu to place a table order.
                </p>
              ) : (
                <div className="space-y-2 border-t border-b border-slate-100 dark:border-slate-800 py-3">
                  {cartItems.map(({ item, quantity }) => (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <span className="truncate pr-2">
                        {quantity}× {item.name}
                      </span>
                      <span className="font-mono tabular-nums font-semibold">₹{item.price * quantity}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between text-sm font-bold pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">₹{cartTotal}</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">Payment Method (Demo)</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  <option value="cash_at_counter">Cash at Canteen Counter</option>
                  <option value="campus_wallet_demo">Campus Wallet (Demo)</option>
                </select>
              </div>

              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preparation note (e.g. less spicy)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />

              <button
                type="submit"
                disabled={cartItems.length === 0}
                className="w-full py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                Place Order · ₹{cartTotal}
              </button>
            </form>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.map((o) => (
              <div
                key={o.id}
                className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{o.orderCode}</span>
                    <span>Table {o.tableNumber} {o.seatLabel ? `· ${o.seatLabel}` : ''}</span>
                    <span>Est. {o.estimatedMinutes} min</span>
                  </div>
                  <p className="text-sm font-medium mt-1">
                    {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold tabular-nums">₹{o.totalAmount}</span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800">
                    {o.status}
                  </span>
                  {o.status === 'Pending' && o.userId === user?.id && (
                    <button
                      onClick={() => void handleStatusChange(o.id, 'Cancelled')}
                      className="text-xs text-red-600 font-medium hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'rush' && rush && (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div>
              <h3 className="font-display font-bold text-base">Hourly Order Distribution & Wait Forecast</h3>
              <p className="text-xs text-slate-500 mt-1">{rush.methodologyNote}</p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rush.hourlyBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#0891b2" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === 'staff' && isStaffView && (
          <div className="space-y-6">
            <div className="space-y-3">
              {orders.map((o) => {
                const nextAction: Partial<Record<OrderStatus, OrderStatus>> = {
                  Pending: 'Accepted',
                  Accepted: 'Preparing',
                  Preparing: 'Ready',
                  Ready: 'Delivered',
                };
                const next = nextAction[o.status];
                return (
                  <div
                    key={o.id}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-mono text-xs text-cyan-700 dark:text-cyan-400">
                        {o.orderCode} · Table {o.tableNumber} · {o.customerName}
                      </p>
                      <p className="text-sm font-medium mt-1">
                        {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </p>
                      {o.notes && <p className="text-xs text-slate-500 mt-1">Note: {o.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold mr-2">{o.status}</span>
                      {next && (
                        <button
                          onClick={() => void handleStatusChange(o.id, next)}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Mark {next}
                        </button>
                      )}
                      {(o.status === 'Pending' || o.status === 'Accepted') && (
                        <button
                          onClick={() => void handleStatusChange(o.id, 'Cancelled')}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleAddMenuItem}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-medium mb-1">Dish Name</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Category</label>
                <input
                  required
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
              <button type="submit" className="py-2 px-4 rounded-lg bg-slate-900 dark:bg-cyan-600 text-white text-xs font-semibold">
                Add Menu Item
              </button>
            </form>
          </div>
        )}

        {tableQrPreview && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" onClick={() => setTableQrPreview(null)}>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-xs w-full text-center space-y-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-display font-bold text-lg">Table {tableQrPreview.tableNumber} QR</h3>
              {tableQrPreview.qrDataUrl && (
                <img src={tableQrPreview.qrDataUrl} alt={`QR for ${tableQrPreview.tableNumber}`} className="w-44 h-44 mx-auto rounded-lg border p-2 bg-white" />
              )}
              <p className="font-mono text-xs text-slate-500">{tableQrPreview.qrCodeValue}</p>
              <button
                onClick={() => setTableQrPreview(null)}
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
