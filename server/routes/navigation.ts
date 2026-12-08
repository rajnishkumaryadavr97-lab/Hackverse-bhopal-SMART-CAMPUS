import { Router } from 'express';
import { getDb, makeId, withDbLock } from '../config/store.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

const router = Router();

router.get('/locations', (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();

  const locations = db.campusLocations
    .filter((loc) => (!category || category === 'All' ? true : loc.category === category))
    .filter((loc) =>
      !q
        ? true
        : `${loc.name} ${loc.code} ${loc.building} ${loc.description} ${loc.category}`.toLowerCase().includes(q)
    );

  res.json({
    locations,
    mapsApiKeyConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
  });
});

router.get('/directions', (req, res) => {
  const db = getDb();
  const fromId = String(req.query.from || '');
  const toId = String(req.query.to || '');

  const from = db.campusLocations.find((l) => l.id === fromId || l.code === fromId);
  const to = db.campusLocations.find((l) => l.id === toId || l.code === toId);

  if (!from || !to) {
    res.status(404).json({ error: 'Select both origin and destination campus locations.' });
    return;
  }

  const dx = to.coordinates.x - from.coordinates.x;
  const dy = to.coordinates.y - from.coordinates.y;
  const approxMeters = Math.max(40, Math.round(Math.hypot(dx, dy) * 6.5));
  const walkMinutes = Math.max(1, Math.round(approxMeters / 75));

  const horizontal = dx > 5 ? 'east' : dx < -5 ? 'west' : '';
  const vertical = dy > 5 ? 'south' : dy < -5 ? 'north' : '';
  const cardinal = [vertical, horizontal].filter(Boolean).join('-') || 'across the quad';

  const steps = [
    `Exit ${from.name} (${from.building}, ${from.floor}).`,
    `Head ${cardinal} along the central pedestrian walkway for ~${approxMeters} meters.`,
    to.walkingNotes || `Arrive at ${to.building} (${to.floor}).`,
    `Destination: ${to.name} (${to.code}) · Open ${to.hours}.`,
  ];

  res.json({
    from,
    to,
    approxMeters,
    walkMinutes,
    steps,
  });
});

router.post('/locations', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const category = String(req.body?.category || 'Classroom');
    const building = String(req.body?.building || '').trim();
    const floor = String(req.body?.floor || '1st Floor').trim();
    const description = String(req.body?.description || '').trim();
    const walkingNotes = String(req.body?.walkingNotes || '').trim();
    const hours = String(req.body?.hours || '08:00 AM - 08:00 PM').trim();
    const x = Number(req.body?.x ?? 50);
    const y = Number(req.body?.y ?? 50);

    if (!name || !code || !building) {
      res.status(400).json({ error: 'Location name, code, and building are required.' });
      return;
    }

    const location = await withDbLock((db) => {
      if (db.campusLocations.some((l) => l.code === code)) {
        throw Object.assign(new Error(`Location code ${code} already exists.`), { statusCode: 409 });
      }
      const created = {
        id: makeId('loc'),
        name,
        code,
        category: category as (typeof db.campusLocations)[0]['category'],
        building,
        floor,
        description: description || `${building} campus facility.`,
        coordinates: { x: Math.min(92, Math.max(8, x)), y: Math.min(92, Math.max(8, y)), lat: 37.4275, lng: -122.1697 },
        hours,
        walkingNotes,
      };
      db.campusLocations.push(created);
      return created;
    });

    res.status(201).json({ location });
  } catch (err) {
    next(err);
  }
});

export default router;
