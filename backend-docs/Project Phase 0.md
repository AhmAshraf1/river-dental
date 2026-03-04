# Phase 0 — Backend Skeleton Setup

## Goal
Working Express server connected to Supabase with a health check endpoint you can hit in the browser.

---

## Step 1 — Create the Supabase Project

1. Go to [supabase.com](https://supabase.com) → New Project
2. Name it `river-dental`, choose a strong DB password, pick the closest region
3. Wait ~2 minutes for it to provision
4. Go to **Project Settings → API**
5. Copy and save:
   - `Project URL` → this is your `SUPABASE_URL`
   - `anon / public` key → `SUPABASE_ANON_KEY` (frontend only)
   - `service_role` key → `SUPABASE_SERVICE_KEY` (backend only, never expose)

---

## Step 2 — Run the Database Schema

1. In Supabase dashboard → **SQL Editor → New Query**
2. Paste the entire schema SQL from the earlier artifact
3. Click **Run**
4. Verify in **Table Editor** that all 16 tables appear

---

## Step 3 — Scaffold the Node Project

Run these commands in your terminal from your repo root:

```bash
mkdir server
cd server
npm init -y
```

Install all dependencies:

```bash
npm install express @supabase/supabase-js zod cors dotenv resend
npm install -D typescript ts-node nodemon @types/express @types/cors @types/node
```

Generate tsconfig:

```bash
npx tsc --init
```

---

## Step 4 — tsconfig.json

Replace the generated `tsconfig.json` with:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

---

## Step 5 — package.json scripts

Add to `package.json`:

```json
"scripts": {
  "dev": "nodemon --watch src --ext ts --exec ts-node src/index.ts",
  "build": "tsc",
  "start": "node dist/index.js"
}
```

---

## Step 6 — Folder Structure

Create these folders and files:

```
server/
├── src/
│   ├── index.ts
│   ├── lib/
│   │   ├── supabase.ts
│   │   └── email.ts
│   ├── middleware/
│   │   ├── auth.ts
│   │   └── requireRole.ts
│   └── routes/
│       └── health.ts
├── .env
├── .env.example
├── .gitignore
├── tsconfig.json
└── package.json
```

Create the folders:
```bash
mkdir -p src/lib src/middleware src/routes
```

---

## Step 7 — .gitignore

```
node_modules/
dist/
.env
*.js.map
```

---

## Step 8 — .env

```env
PORT=3001
CLIENT_URL=http://localhost:5173

SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

RESEND_API_KEY=re_placeholder_for_now
ADMIN_EMAIL=admin@riverdental.com
FROM_EMAIL=no-reply@riverdental.com
```

---

## Step 9 — src/lib/supabase.ts

```typescript
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;

if (!url || !key) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in .env");
}

export const supabase = createClient(url, key);
```

---

## Step 10 — src/lib/email.ts

```typescript
import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(payload: EmailPayload) {
  try {
    const result = await resend.emails.send({
      from: process.env.FROM_EMAIL ?? "no-reply@riverdental.com",
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });
    return result;
  } catch (err) {
    // Non-fatal — log but don't crash the request
    console.error("[Email error]", err);
    return null;
  }
}
```

---

## Step 11 — src/middleware/auth.ts

```typescript
import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid authorization header" });
    return;
  }

  const token = authHeader.split("Bearer ")[1];

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  req.user = {
    id: user.id,
    email: user.email ?? "",
    role: profile?.role ?? "dentist",
  };

  next();
}
```

---

## Step 12 — src/middleware/requireRole.ts

```typescript
import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";

export function requireRole(...roles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden. Required role: ${roles.join(" or ")}`,
      });
      return;
    }
    next();
  };
}
```

---

## Step 13 — src/routes/health.ts

```typescript
import { Router } from "express";
import { supabase } from "../lib/supabase";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    // Ping the DB — if this works, Supabase connection is good
    const { error } = await supabase.from("users").select("id").limit(1);

    if (error) throw error;

    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      database: "connected",
      environment: process.env.NODE_ENV ?? "development",
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      database: "disconnected",
      message: err instanceof Error ? err.message : "Unknown error",
    });
  }
});
```

---

## Step 14 — src/index.ts

```typescript
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { healthRouter } from "./routes/health";

dotenv.config();

const app = express();
const PORT = process.env.PORT ?? 3001;

// ── Middleware ──
app.use(cors({
  origin: process.env.CLIENT_URL ?? "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());

// ── Routes ──
app.use("/health", healthRouter);

// ── 404 fallback ──
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Global error handler ──
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Unhandled error]", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`✅ River Dental API running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/health`);
});
```

---

## Step 15 — Seed Destinations & Programs

In Supabase SQL Editor, run this to seed your initial data:

```sql
-- Destinations
INSERT INTO destinations (country, city, flag, focus, description, image_url) VALUES
('Egypt',    'Cairo',        '🇪🇬', 'High Volume Implantology',        'Our primary hub for volume. The regulatory framework allows for extensive patient treatment, making it ideal for foundational immersion weeks.',  'https://images.unsplash.com/photo-1667765460178-db9eae077f00?q=80&w=800'),
('Morocco',  'Marrakech',    '🇲🇦', 'Advanced Esthetics & Zygomatics', 'Home to some of the world''s finest cosmetic dentists. Focuses on full-arch rehabilitation, zygomatic implants, and advanced bone grafting.', 'https://images.unsplash.com/photo-1714268752727-2b93526ece94?q=80&w=800'),
('Turkey',   'Istanbul',     '🇹🇷', 'Sinus Lift & Soft Tissue',        'A bridge between Europe and Asia. Our Istanbul facility focuses on sinus lifts and soft tissue management.',                                  'https://images.unsplash.com/photo-1682599655712-bd7d7dd45699?q=80&w=800'),
('UAE',      'Dubai',        '🇦🇪', 'Digital Dentistry & Planning',     'Our center of excellence for digital workflows. Learn exocad, photogrammetry, and 3D printing in a futuristic clinical setting.',               'https://images.unsplash.com/photo-1689074016328-c5449fb50764?q=80&w=800'),
('Malaysia', 'Kuala Lumpur', '🇲🇾', 'Digital Dentistry & Planning',     'Our center of excellence for digital workflows. Learn exocad, photogrammetry, and 3D printing in a futuristic clinical setting.',               'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?q=80&w=800');

-- Programs (after destinations are inserted, grab the Cairo ID for destination_id)
-- Run: SELECT id FROM destinations WHERE city = 'Cairo'; then substitute below
INSERT INTO programs (title, subtitle, description, instructor, duration, level, price, case_minimum, badge, next_date) VALUES
('Full Arch Rehabilitation',        'All-on-4 / All-on-6 Mastery',                  'Immersive hands-on certification covering the complete full-arch implant workflow.',         'Dr. Ricardo Salinas, DDS, PhD',  '5 Days', 'Advanced',     5800, 4, 'Most Popular', 'March 10–14, 2026'),
('Implant Placement Intensive',     'Surgical Foundations & Advanced Placement',     'Rigorous placement-focused program covering single, multiple, and full-arch placement.',     'Dr. Valentina Restrepo, DDS, MSc','4 Days', 'Intermediate',  4200, 6, '',             'April 7–10, 2026'),
('Periodontal Surgery Certification','Resective & Regenerative Techniques',          'Clinical deep-dive into osseous surgery, GTR, root coverage, and crown lengthening.',       'Dr. Andrés Morales, DMD, FIPP',  '3 Days', 'Intermediate',  3400, 8, 'High Volume',  'May 18–20, 2026'),
('Oral Surgery Advanced',           'Complex Extractions, Grafting & Pathology',     'High-volume oral surgery training in a real hospital-grade setting.',                        'Dr. Carlos Vega, DDS, FACS',     '4 Days', 'Advanced',      3900, 10,'',             'June 2–5, 2026'),
('Aesthetic & Restorative Certification','Veneers, Composite Art & Digital Smile Design','Curated aesthetic dentistry experience focusing on porcelain veneers and DSD workflows.','Dr. Isabella Fuentes, DDS, CDT',  '3 Days', 'All Levels',    3200, 5, 'New',          'July 14–16, 2026');
```

---

## Step 16 — Start the Server

```bash
cd server
npm run dev
```

Expected output:
```
✅ River Dental API running on http://localhost:3001
   Health check: http://localhost:3001/health
```

---

## ✅ Phase 0 Test Checklist

Test each of these before moving to Phase 1:

**1. Health endpoint returns OK**
```
GET http://localhost:3001/health
```
Expected:
```json
{
  "status": "ok",
  "timestamp": "2026-02-26T...",
  "database": "connected",
  "environment": "development"
}
```

**2. Unknown route returns 404**
```
GET http://localhost:3001/anything
```
Expected:
```json
{ "error": "Route not found" }
```

**3. Tables exist in Supabase**
- Open Supabase Table Editor
- Confirm all 16 tables are visible
- Confirm `destinations` has 5 rows
- Confirm `programs` has 5 rows

**4. No TypeScript errors**
```bash
npx tsc --noEmit
```
Should output nothing (no errors).

---

## Common Issues

| Problem | Fix |
|---|---|
| `Cannot find module` errors | Run `npm install` again |
| `Missing SUPABASE_URL` error | Check `.env` file is in `/server` not root |
| Health returns `database: disconnected` | Double-check service key in `.env` — must be `service_role` not `anon` |
| CORS error from frontend | Check `CLIENT_URL` matches your Vite dev server port exactly |
| `users table doesn't exist` | Re-run the schema SQL in Supabase SQL Editor |
