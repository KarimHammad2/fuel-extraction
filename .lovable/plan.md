
# Fuel Receipt Scanner PWA — Build Plan

## Stack note
The project runs on **TanStack Start** (not Next.js — that framework isn't supported here). Everything else from your spec maps cleanly: TypeScript, Tailwind, shadcn/ui, Supabase (via Lovable Cloud), Lovable AI Gateway for Vision, IndexedDB for offline, Zustand, React Hook Form + Zod, Recharts, installable PWA. I'll use **Gemini 3 Flash** for vision extraction via the Lovable AI Gateway (faster + cheaper than GPT-4o, accepts images, and is the platform default — swap is trivial if you prefer GPT-5).

No auth, no landing — opens directly to the dashboard.

## Routes
- `/` — Dashboard (KPIs, recent receipts, quick actions)
- `/scan` — Full-screen camera + capture + AI extract
- `/review/:localId` — Edit extracted data, confirm/save
- `/receipts` — History with search, filters, sort, pagination
- `/receipts/:id` — Receipt detail (image, fields, actions)
- `/sync` — Sync center (pending/failed/synced, retry, clear)
- `/settings` — Camera quality, auto-sync, dark mode, AI toggle, storage usage

## Backend (Lovable Cloud / Supabase)
- Table `receipts` with all spec fields + `sync_status`, `image_url`, `confidence_score`, `local_id`, timestamps.
- Storage bucket `receipts` (public read of image URLs).
- Since there's no auth, the table is single-tenant and policies allow full anon read/write (operational internal tool per spec). I'll flag this in the security memory.
- Server function `extractReceipt` — accepts base64 image, calls Lovable AI Gateway with structured-output schema, returns typed JSON.

## Offline architecture
- **IndexedDB** (via `idb`) stores: local receipt records, captured image blobs, sync queue.
- Every scan writes to IndexedDB first → optimistic UI → background sync uploads image to Storage then inserts row in DB → updates local status.
- Online/offline detection via `navigator.onLine` + `online`/`offline` events; auto-trigger sync on reconnect.
- Zustand store exposes sync state to all screens.

## PWA
- `vite-plugin-pwa` with manifest + service worker (guarded per Lovable preview rules — only active in production builds, never in preview iframe).
- Installable on iOS/Android home screen, offline shell cached.

## Camera capture
- Native `<input type="file" accept="image/*" capture="environment">` for max device compatibility (works on iOS Safari + Android Chrome, gets full-res rear camera, autofocus, flash via OS UI). Fallback "Upload existing" button uses same input without `capture`.
- Client-side image enhancement: downscale to max 2000px, JPEG compress to ~85%, basic auto-contrast via canvas before sending to AI.

## Design
Clean white enterprise SaaS feel (Ramp/Brex/Fleetio inspired): neutral palette with a single accent blue, generous spacing, large 44px+ tap targets, bottom tab nav on mobile, KPI cards with subtle borders, monospaced numerals for amounts.

## Technical details
- `src/lib/db/idb.ts` — IndexedDB wrapper (receipts store, queue store, image blob store).
- `src/lib/sync/syncEngine.ts` — uploads image → DB row → updates status; retries with backoff.
- `src/lib/ai/extract.functions.ts` — server fn calling AI Gateway with `Output.object` Zod schema.
- `src/integrations/supabase/client.ts` already exists (Lovable Cloud).
- Zustand stores: `useSyncStore`, `useSettingsStore` (settings persisted to localStorage).
- Bottom nav component on mobile, top nav on desktop.

## Build order
1. Enable Lovable Cloud + create `receipts` table + storage bucket
2. Design system (styles.css tokens, enterprise white theme)
3. App shell + bottom nav + routes scaffolding
4. IndexedDB layer + Zustand stores
5. Dashboard with KPIs (computed from IDB + DB)
6. Scan screen (camera capture + preview)
7. AI extraction server fn + review screen
8. Sync engine + Sync center
9. History (list, filters, search) + Detail page
10. Settings page
11. PWA manifest + service worker + install prompt
12. Final pass: offline test, mobile viewport screenshot QA

Heads up: this is a large build (~25–30 files). I'll execute it end-to-end in this session; expect several tool batches.
