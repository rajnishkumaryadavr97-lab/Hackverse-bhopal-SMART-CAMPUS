# CampusOne AI

**One Campus. One Platform. Smarter Experiences.**

CampusOne AI is a full-stack Smart Campus Management Web Application connecting Students, Teachers, Campus Workers, and Administrators in a unified ecosystem powered by Google Gemini AI (`@google/genai`), Socket.IO real-time updates, QR workflows, and role-based access control.

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Light & Dark mode), React Router, Axios, Lucide React, Recharts, Socket.IO Client
- **Backend**: Node.js, Express.js (`server.ts`), Socket.IO, JWT (`jsonwebtoken`), `bcryptjs`, Zod validation, Helmet, Express Rate Limit, Multer, QRCode, Nodemailer
- **Database**: Mongoose schemas (`/server/models/schemas.ts`) for MongoDB Atlas (`MONGODB_URI`) plus an atomic persistent JSON store (`/server/config/store.ts`) for immediate zero-config execution
- **AI Service**: Dedicated server-side `@google/genai` service (`/server/services/geminiService.ts`) using `gemini-4-hydrogen`

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `.env` (see `.env.example`):
   - `GEMINI_API_KEY`: Required for live Gemini AI responses (keep server-side only).
   - `MONGODB_URI`: Optional MongoDB Atlas connection string (automatically uses persistent local store when omitted).
   - `JWT_SECRET`: Optional JWT signing key.
   - `ADMIN_PROVISION_PASSCODE`: Optional passcode required to create the first administrator account.
   - `CLOUDINARY_*`, `SMTP_*`, `VITE_GOOGLE_MAPS_API_KEY`: Optional external integrations.
3. Run development server:
   ```bash
   npm run dev
   ```
4. Build & run production:
   ```bash
   npm run build
   npm start
   ```

## Core Modules & API Endpoints

- **Authentication & Verification** (`/api/auth/*`): Student, Teacher, and Worker registration against official college records, First-Run Admin Provisioning (`/api/auth/admin-provision`), login, session hydration, password reset.
- **Admin Console** (`/api/admin/*`): Account approvals, CSV official college record import, department management, campus analytics, demo data restore.
- **AI Campus Assistant** (`/api/ai/*`): Live database-grounded Q&A with persistent chat history.
- **Smart Library** (`/api/library/*`): Entrance & seat QR check-in, atomic seat locking, automatic timeout expiration, Socket.IO occupancy updates.
- **Smart Canteen & Rush Predictor** (`/api/canteen/*`): Table QR ordering, live staff kitchen queue, order tracking, and queue-based wait forecasting with Gemini explanation.
- **AI Lost & Found** (`/api/lost-found/*`): Photo upload, Gemini multimodal matching, protected in-app messaging.
- **Campus Event Buddy** (`/api/events/*`): Event discovery, Gemini recommendations, registration & reminders, teacher proposals, admin approval.
- **Student Marketplace** (`/api/marketplace/*`): Textbooks, notes, lab kits, department filters, protected buyer-seller chat, moderation.
- **Smart Complaints** (`/api/complaints/*`): Photo upload, Gemini auto-categorization & priority triage, staff assignment, resolution tracking.
- **Campus Navigation & Notifications** (`/api/navigation/*`, `/api/hub/*`): Interactive campus map, walking directions, real-time notifications, and Gemini-summarized announcements.
