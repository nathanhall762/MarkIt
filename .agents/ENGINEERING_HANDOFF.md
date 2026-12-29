# MarkIt Storage — Engineering Handoff Guide

**Branch:** `feature/facility-platform`  
**Local Dev Server:** `http://127.0.0.1:4321/`  
**Companion Docs:**
- [DEV_HANDOFF_PLAN.md](./DEV_HANDOFF_PLAN.md) — Full tool synopsis, readiness gaps, zero-cost AI/LLM training strategy, and Phases 0–4 roadmap
- [BUSINESS_MODEL_AND_PRICING.md](./BUSINESS_MODEL_AND_PRICING.md) — Service pricing tiers, worker payout/margin model, SaaS Models A–D, and per-transaction revenue stack
- [HANDOFF_FACILITY_PLATFORM.md](./HANDOFF_FACILITY_PLATFORM.md) — Historical enterprise CRM / portal build notes

---

## 1. Quick Start (60 Seconds)

```powershell
cd mark-it
npm install
npm run dev -- --host 127.0.0.1 --port 4321
```

Typecheck + production build (fixed `tsconfig.json` excludes `dist/` and `node_modules/`):

```powershell
cd mark-it
npm run build   # runs: astro check && astro build
```

All 6 interactive portals run inside one unified client-side shell (`MarkItUnifiedShell`) so switching routes is instant with zero reloads:

| Route | Role View / Tool | Key Entry Component |
| :--- | :--- | :--- |
| `/` → `/app` | **Client View · My Storage Unit** (drill-down `Unit › Tote › Items › Detail`) | `src/components/MyApp.tsx`, `src/components/CardList.tsx`, `src/components/app/VaultLayouts.tsx` |
| `/pay` | **Client View · Pay & Gate Pass** | `src/components/pay/TenantPayPass.tsx`, `src/components/pay/PayPassLayouts.tsx` |
| `/shop` | **Client View · Shop** (`Unit Hidden` privacy) | `src/components/ShopMarketplace.tsx`, `src/components/shop/ShopLayouts.tsx` |
| `/facility` | **Storage Owner View** (CRM & Satellite/3D Map) | `src/components/facility/FacilityPortal.tsx` |
| `/reseller` | **Partner View** (ISO / VAR Deals & Residuals) | `src/components/reseller/ResellerPortal.tsx` |
| `/admin` | **Admin View** (HQ Economics & Provisioning) | `src/components/admin/AdminPortal.tsx` |

Additional routes: `/shop/[id]` (item detail), `/qr/[qr]` (public QR lookup), `/colors` (theme token preview). Note: `/` now renders `UnifiedPlatformLayout` (`initialRoute="/app"`) and the top-left MarkIt logo navigates directly to `/app`.

---

## 2. State & Architecture Contracts (Replace These First in Phase 1)

Today, the prototype uses **two persisted Zustand stores** so the entire consumer ↔ enterprise flywheel works offline in demos:

### A. Consumer Store (`mark-it/src/lib/vaultStore.ts` — key: `markit-tenant-vault-v1`)
- `demoUserActive` (**currently defaults to `true`** — gate behind `?demo=1` or dev flag for production!)
- `vaultProActive` (`$9.99/mo` subscription flag)
- `payoutMode` (`'RENT_CREDIT_0_FEE' | ...`)
- `rentCreditBalance` (`number`, default `45`)
- `collections: Collection[]` (`id`, `ownerId`, `collectionName`, `description`, optional `facilityId`, `facilityName`, `unitNumber`)
- `vaultItems: Item[]` (`actionType: 'store' | 'sell' | 'rent'`, `itemDetails`)
- Layout toggles: `appLayout`, `payLayout`, `shopLayout` (`'A' | 'B' | 'C'`)
- Key actions: `setItemActionType`, `addRentCredit`, `spendRentCredit`, `upsertVaultItem`, `deleteVaultItem`, `resetDemoVault`

### B. Enterprise Store (`mark-it/src/lib/platformStore.ts` — key: `markit-enterprise-platform-v1`)
- Holds seeded `facilities`, `units`, `resellers`, `lockerTickets`, `auditLogs`, `delinquencyRules`, `deals`
- Key flywheel bridge actions:
  - `createMarketplaceLockerOrder(...)` (called from `/shop` `EscrowFulfillmentPanel`)
  - `payUnitViaTenantPass(unitId, creditUsed, netPaid)` (called from `/pay` & `Ask MarkIt Bot`)
  - `toggleUnitAutopay(unitId)`

### C. Unified Shell & Navigation (`mark-it/src/components/shell/MarkItUnifiedShell.tsx`, `mark-it/src/components/Header.tsx`)
- Manages client-side routing via `history.pushState` + `popstate` + global same-origin `<a>` click interception across the 6 platform routes.
- Two-tier fixed header organized into **4 role views**: **`Client View`** (`/app`, `/pay`, `/shop`), **`Storage Owner View`** (`/facility`), **`Partner View`** (`/reseller`), and **`Admin View`** (`/admin`).
- Inside **`Client View`**, a secondary sub-bar exposes **`My Storage Unit`**, **`Pay & Gate Pass`**, **`Shop`**, and the pinned **`Layout A | B | C`** switcher.
- Lazy-loads `/facility`, `/admin`, and `/reseller` with `React.lazy` + `Suspense`.
- Mounts the persistent floating **`Ask MarkIt` Bot Drawer** (`src/components/bot/MarkItBotDrawer.tsx`) across all 6 routes with mobile clearance (`bottom-20 sm:bottom-5`) above `#Nav`.

### D. Styling Rules (`mark-it/src/index.css`)
- **Source of truth:** semantic CSS variables in `:root` / `.dark` mapped via `@theme inline` + `@utility text-primary | text-secondary | text-disabled`.
- Use **only valid tokens** (`bg-page`, `bg-surface`, `bg-surface-subtle`, `bg-surface-brand`, `bg-surface-selected`, `bg-surface-secondary`, `border-border`, `text-primary`, `text-secondary`, `text-disabled`, `text-brand-primary`, `border-brand-primary`, `bg-action-primary`, `hover:bg-action-primary-hover`, `text-on-action-primary`, `bg-success-background`, `text-success`, `bg-warning-background`, `text-warning`, `bg-danger-background`, `text-danger`).
- **Never** use `bg-success text-white` in `.dark` mode (`--status-success` is bright `#4ade80`).

---

## 3. Recommended Server API Surface to Build (Phases 1–3)

Astro is already configured with `output: 'hybrid'` and `@astrojs/node` (`astro.config.mjs`). Add server routes (`export const prerender = false;`) under `mark-it/src/pages/api/`:

| Endpoint | Purpose | Notes |
| :--- | :--- | :--- |
| `POST /api/payments/intent` | Create rent payment or marketplace escrow intent | Idempotency key required; ACH preferred (`$0`–`$1.50`), Card (`2.9% + $0.30`) |
| `POST /api/webhooks/payments` | Signed payment processor webhook | Updates unit status, immutable rent-credit ledger, triggers gate unlock |
| `POST /api/gate/pulse` | Provider-agnostic gate relay adapter | Writes immutable `auditLogs` entry; verify tenant auth & current balance |
| `POST /api/lockers/reserve` | Reserve Smart Locker bay + issue time-bound PIN | Never expose seller `unitNumber` to buyer responses |
| `POST /api/imports/pms` | Server-side PMS CSV import (`SiteLink`, `storEDGE`, `Yardi`, `Hummingbird`) | Return dry-run diff preview before commit |
| `GET / POST /api/bot` | **Already scaffolded** (`src/pages/api/bot.ts`, `.env.example`) | Zero-cost provider adapter: `auto` tries local **Ollama** (`http://127.0.0.1:11434`) → **Gemini API free tier** (`GEMINI_API_KEY`) → instant `MarkItBotEngine.ts` fallback. Next step: add Zod validation, rate-limiting, anonymized eval logging, and confirmation cards before financial/gate mutations. |

---

## 4. Critical Security & Privacy Requirements

1. **Zero-Knowledge Tenant Isolation (Non-Negotiable):**
   - Facility operators, HQ admins, resellers, and marketplace buyers must **never** be able to query private tenant `actionType === 'store'` items or correlate a `/shop` listing to a tenant `unitNumber`.
   - Enforce in `mark-it/firestore.rules` (and/or server APIs) with automated emulator tests.
2. **Replace UI-Only Auth & RBAC:**
   - Remove default `demoUserActive: true` outside explicit demo mode (`?demo=1` or dev env).
   - Enforce `tenant`, `store_associate`, `regional_manager`, `reseller`, and `hq_admin` via verified Firebase Auth custom claims (or server session cookies).
3. **Immutable Financial Ledger:**
   - Treat `rentCreditBalance` as a **derived sum of append-only ledger transactions**, never a mutable client-side counter.
4. **QR Tag Security:**
   - `qr-code-generator/generateNewQRCodeSheet.js` now generates cryptographically random 12-char hex IDs (`crypto.randomBytes(6)`) targeting `https://markitstorage.com/qr/${uuid}`.
5. **Trust, Liability & Chain-of-Custody (`Job Proof & Sign-Off` MVP):**
   - Avoid building custom live video streaming in v1. Implement a **`JobProof` record** linked to each cataloging job and `auditLogs`:
     - `jobId`, `facilityId`, `unitId`, `workerId`, `sealNumbers: string[]`
     - `doorOpenClipUrl`, `closeOutClipUrl` (short 2-min review summaries)
     - `shiftVideoArchiveKey` (private object key in Cloudflare R2 / S3 — **never public**, served via short-lived signed URLs)
     - `retentionExpiresAt` (`+30 days` TTL; automatically flipped to **`legalHold: true`** if a dispute is filed)
     - `recordingConsentAt` (signed digital waiver timestamp; **audio muted by default** to reduce all-party consent risk)
     - `payoutStatus`: `'PENDING_HOLD' | 'APPROVED' | 'DISPUTE_FROZEN'` (`48–72 hr` review hold before releasing worker payout)
   - Surface a **`Job Proof & Sign-Off`** card in `/app` with two buttons: **`Approve & Release Worker Payout`** and **`Flag Missing / Damaged Item`** (freezes video TTL + holds payout + opens ticket in `/facility` CRM).
   - Add API routes in Phase 2: `POST /api/jobs/:id/proof-upload-url`, `POST /api/jobs/:id/approve`, `POST /api/jobs/:id/dispute`.
   - *Legal prerequisite:* Counsel review of state-specific audio/video recording consent waivers, IC agreements, Fidelity Bond, and Care/Custody/Control (CCC) liability caps prior to pilot launch.

---

## 5. Known Warnings / Minor Cleanup Backlog

- Pre-existing unused-symbol warnings (`ts(6133)` / `ts(6192)` / `ts(80001)`): `functions/index.js`, `src/components/CameraDrawer.tsx`, `src/components/ItemVerificationPage.tsx`, `src/components/QRScanner.tsx`, `src/pages/colors.astro`, `src/pages/qr/[qr].astro`. (`astro check` exits `0` with `0 errors, 0 warnings` and `18 hints`.)
- Firebase offline console notice during static prerender of `/shop/[id].astro` when offline/sandboxed (`RESOURCE_EXHAUSTED` / `unavailable`); client falls back gracefully to local demo listings.
- **No automated test suite yet:** First sprint should add Vitest unit tests (`facilityEngine.ts`, `MarkItBotEngine.ts`, `ItemBuilderValidation.ts`) + Playwright smoke tests covering `/app → /shop → /facility → /pay`.

---

## 6. First-Sprint Engineering Checklist

- [ ] Review & lock default consumer layouts (`A | B | C`) for `/app`, `/pay`, and `/shop`
- [ ] Confirm primary DB for financial/enterprise tables (**Firestore** vs. **Postgres**)
- [ ] Confirm pilot facility gate controller & Smart Locker vendors
- [ ] Gate `demoUserActive` behind explicit `?demo=1` flag & add Firebase Auth custom claims
- [ ] Add `firestore.rules` emulator tests covering zero-knowledge privacy rules
- [ ] Scaffold `POST /api/bot` using `MarkItBotEngine.ts` as offline fallback
- [ ] Set up GitHub Actions CI (`npx tsc --noEmit`, `npm run build`, Vitest)
