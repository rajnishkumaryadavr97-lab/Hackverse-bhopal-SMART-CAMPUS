import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './server/config/env.ts';
import { connectMongoIfConfigured } from './server/config/db.ts';
import { getDb } from './server/config/store.ts';
import { initSocketServer } from './server/sockets/index.ts';
import { errorHandler } from './server/middleware/error.ts';
import { UPLOADS_DIR } from './server/middleware/upload.ts';

import authRoutes from './server/routes/auth.ts';
import adminRoutes from './server/routes/admin.ts';
import libraryRoutes, { expireAbandonedReservations } from './server/routes/library.ts';
import canteenRoutes from './server/routes/canteen.ts';
import lostFoundRoutes from './server/routes/lostFound.ts';
import eventsRoutes from './server/routes/events.ts';
import marketplaceRoutes from './server/routes/marketplace.ts';
import complaintsRoutes from './server/routes/complaints.ts';
import navigationRoutes from './server/routes/navigation.ts';
import aiRoutes from './server/routes/ai.ts';
import notificationsRoutes from './server/routes/notifications.ts';
import attendanceRoutes from './server/routes/attendance.ts';
import teacherRoutes from './server/routes/teacher.ts';
import workerRoutes from './server/routes/worker.ts';

async function bootstrap() {
  await connectMongoIfConfigured();
  getDb(); // Initialize persistent store & demo catalog

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Rate limiting
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 240,
    standardHeaders: true,
    legacyHeaders: false,
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);

  // Uploaded files
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CampusOne AI',
      geminiConfigured: Boolean(env.geminiApiKey && env.geminiApiKey !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/canteen', canteenRoutes);
  app.use('/api/lost-found', lostFoundRoutes);
  app.use('/api/events', eventsRoutes);
  app.use('/api/marketplace', marketplaceRoutes);
  app.use('/api/complaints', complaintsRoutes);
  app.use('/api/navigation', navigationRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/hub', notificationsRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/teacher', teacherRoutes);
  app.use('/api/worker', workerRoutes);

  // Centralized API error handler
  app.use('/api', errorHandler);

  const server = http.createServer(app);
  initSocketServer(server);

  // Background sweep for abandoned library seat reservations every 60s
  setInterval(() => {
    void expireAbandonedReservations();
  }, 60 * 1000);

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(env.port, '0.0.0.0', () => {
    console.log(`[CampusOne AI] Server running on http://0.0.0.0:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[CampusOne AI] Fatal startup error:', err);
  process.exit(1);
});
