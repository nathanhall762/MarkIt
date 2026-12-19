# MarkIt Storage — Full Tool Synopsis, Readiness Evaluation & Dev-Handoff Plan

**Date:** 2026-12-19  
**Repository:** `C:\Users\Tech\.gemini\antigravity\scratch\MarkIt`  
**Active Branch:** `feature/facility-platform` (latest commit: `f151cfa readme`, with uncommitted feature work across `mark-it/` and `qr-code-generator/`)  
**Stack:** Astro 4.16 (`output: 'hybrid'`, `@astrojs/node`), React 18, TypeScript 5.3, Tailwind CSS v4 (`@tailwindcss/vite`), Zustand 4.5 (persisted local stores), Leaflet 1.9, Firebase 10 (Auth / Firestore / Storage), `qr-scanner`  
**Size:** `84` source files under `mark-it/src/`, `10` Astro route files  

---

## 1. Executive Summary

MarkIt has evolved from a QR-tagged storage inventory prototype into a **unified 6-portal storage commerce prototype** connected by a single client-side shell (`MarkItUnifiedShell`) and an interactive local assistant (**Ask MarkIt Bot**).

- **What works right now (Demo / Prototype Ready):**
  - Seamless zero-reload navigation across all 6 core tools (`/app`, `/pay`, `/shop`, `/facility`, `/admin`, `/reseller`) with dark/light theme support.
  - **9 selectable consumer UI paradigms** (`A | B | C` switchers persisted per route) across `/app`, `/pay`, and `/shop`.
  - Live client-side **flywheel state sync** between tenant actions (`/app` listing/selling/renting), rent/gate settlement (`/pay`), marketplace locker orders (`/shop`), and operator views (`/facility`, `/admin`, `/reseller`) via two persisted Zustand stores.
  - Working floating **Ask MarkIt Bot** powered by a zero-cost, instant local command engine that renders live interactive cards and executes real store mutations.
  - Zero TypeScript errors (`npx tsc --noEmit --skipLibCheck` exits `0`).
- **What is NOT yet production-ready:**
  - All enterprise CRM, payment, gate, Smart Locker, escrow, and Bot workflows run on **client-side simulated state (`localStorage`)** — not backed by server APIs, webhooks, or live payment/gate hardware.
  - Real authentication/RBAC, hardened production Firestore rules, server-side secret handling, automated tests, and CI/CD pipelines still need to be built during engineering handoff.

---

## 2. Platform Architecture

```mermaid
flowchart LR
  subgraph Shell["MarkItUnifiedShell (Client SPA Shell + history.pushState)"]
    Header["Fixed Top Bar (6 Routes + Layout A/B/C + Theme)"]
    Bot["Ask MarkIt Bot Drawer (Local Intent Engine)"]
  end

  subgraph Consumer["Consumer Flywheel"]
    App["/app Tenant Vault (A: Bins, B: Ledger, C: Lens)"]
    Pay["/pay Unit & Gate Pass (A: Wallet, B: IoT, C: RCS)"]
    Shop["/shop Marketplace (A: Hub Split, B: Buy/Rent, C: Dept)"]
  end

  subgraph Enterprise["Enterprise Portals"]
    Facility["/facility Storage CRM & Satellite Map"]
    Admin["/admin MarkIt HQ Console"]
    Reseller["/reseller ISO / VAR Partner Portal"]
  end

  subgraph State["Client Persisted Stores (Today)"]
    VS["vaultStore (markit-tenant-vault-v1)"]
    PS["platformStore (markit-enterprise-platform-v1)"]
  end

  Header --> Consumer
  Header --> Enterprise
  Bot --> VS
  Bot --> PS
  Bot --> Header
  Consumer <--> VS
  Consumer <--> PS
  Enterprise <--> PS
```

---

## 3. Full Synopsis of All Tools & Current Status

### A. Consumer Flywheel Tools

| Tool / Route | Key Files | Capabilities Built | Layout Variants (`A \| B \| C`) | Current State |
| :--- | :--- | :--- | :--- | :--- |
| **1. Tenant Vault** (`/app`) | `pages/app.astro`, `MyApp.tsx`, `CardList.tsx`, `app/VaultLayouts.tsx`, `app/AppDesktopCompanion.tsx`, `ItemBuilderSteps.ts`, `ItemBuilderSubmit.tsx`, `DropDownSelector.tsx`, `ItemPage.tsx` | QR sticker scan → photo → action (`store`/`sell`/`rent`) → title → description → price → review; search & status filter; 1-tap `Keep / Sell / Rent`; `Rent Credit` link; `Vault Pro (\$9.99/mo)` toggle; desktop companion guide panel; magic deep links (`?facility=&unit=`, `?cureUnit=`, `?qrCode=`). Defaults to `demoUserActive: true` (`Unit B-104`). | **`A · Spatial Bins`** (physical tote twin & shelf zones)<br>**`B · Asset Ledger`** (valuation, rent-offset bar, liquidation rows)<br>**`C · Lens Stream`** (camera-first feed with routing dock) | **High-fidelity interactive prototype.** Firestore fallback works when offline; demo data seeded locally. |
| **2. Unit & Gate Pass** (`/pay`) | `pages/pay.astro`, `pay/TenantPayPass.tsx`, `pay/PayPassLayouts.tsx` | Magic-link style unit pass preview (`A-104 Past Due`, `B-103`, `B-101`); Rent Credit offset deduction; `ACH (\$0)` vs `Card` rail switch; `Pay & Unlock Gate`; keypad PIN `Show/Hide`; `Remote BLE Relay` pulse; `Autopay` & `Vault Pro` toggles; facility Smart Locker tickets. | **`A · Wallet Keycard`** (Apple Wallet style pass)<br>**`B · Smart IoT Cockpit`** (2-col telemetry, lockers & offset console)<br>**`C · Concierge Thread`** (SMS/RCS style interactive invoice chat) | **Interactive prototype.** Mutations update `platformStore` + `vaultStore` locally; no live payment/gate API yet. |
| **3. Marketplace** (`/shop`, `/shop/[id]`) | `pages/shop.astro`, `pages/shop/[id].astro`, `ShopMarketplace.tsx`, `shop/ShopLayouts.tsx`, `EscrowFulfillmentPanel.tsx` | Merges live Firestore `sell`/`rent` items with demo catalog & local `/app` Vault flips; **zero-knowledge privacy** (`Unit Hidden` / `Zero Unit # Disclosure`); hoisted `EscrowFulfillmentPanel` checkout that creates anonymous locker tickets in `platformStore`. | **`A · Locker Hub Split`** (facility radar & bay counts `X/4 Free`)<br>**`B · Buy vs. Weekend Rent`** (retail savings vs `Fri–Mon` rental)<br>**`C · Dept Storefront`** (2-level faceted category rail) | **Interactive prototype.** Checkout simulates escrow reservation locally; no live Stripe checkout or locker hardware call. |

### B. Enterprise / B2B Portals

| Tool / Route | Key Files | Capabilities Built | Current State |
| :--- | :--- | :--- | :--- |
| **4. Facility CRM** (`/facility`) | `pages/facility.astro`, `facility/FacilityPortal.tsx`, `SatelliteSiteMap.tsx`, `FacilityBlueprint3D.tsx`, `UnitInspector.tsx`, `LeaseModal.tsx` | Satellite site map (Leaflet) & 3D blueprint view; rent roll & unit roster; delinquency pipeline; Smart Locker concierge ticket queue; 1-click PMS CSV import presets (`SiteLink`, `storEDGE`, `Yardi`, `Hummingbird`); audit log; RBAC toggle (`Regional Manager` / `Store Associate`). | **Rich interactive prototype.** Uses `platformStore` mock data + optional Firestore hooks; CSV import runs client-side. |
| **5. HQ Admin** (`/admin`) | `pages/admin.astro`, `admin/AdminPortal.tsx`, `lib/facilityEngine.ts` | Full-stack commercial billing strategy (`MODEL_A`–`MODEL_D`), unit economics breakdown (SaaS + processing + Tenant Pro + Marketplace 5% fee), facility ledger & provisioning. | **Interactive prototype.** Calculations run in `facilityEngine.ts`; no server persistence or multi-tenant auth yet. |
| **6. Reseller / VAR Portal** (`/reseller`) | `pages/reseller.astro`, `reseller/ResellerPortal.tsx` | Partner channel workspace, deal registrations (`LEAD` → `LIVE`), wholesale-to-retail pricing & processing residual splits (`subAgentSplitPct`), partner org switcher. | **Interactive prototype.** Local persisted state; no partner SSO or commission payout backend. |

### C. Cross-Cutting Tools & Utilities

| Component / Tool | Location | Purpose & Status |
| :--- | :--- | :--- |
| **Unified Navigation Shell** | `components/shell/MarkItUnifiedShell.tsx`, `layouts/UnifiedPlatformLayout.astro`, `components/Header.tsx` | Persistent top bar across all 6 routes, `history.pushState` / `popstate` client routing with global same-origin link interception, pinned `Layout A \| B \| C` switcher, lazy-loaded enterprise portals (`React.lazy` + `Suspense`), dark/light mode toggle. **Verified zero-reload across all 6 routes.** |
| **Ask MarkIt Bot** | `components/bot/MarkItBotDrawer.tsx`, `components/bot/MarkItBotEngine.ts` | Floating global drawer persisted across routes; deterministic local intent parser; inline interactive cards (`vault_summary`, `item_cards`, `unit_pay_card`, `locker_status_card`, `rent_offset_card`); triggers real store mutations and SPA navigation. **Prototype working locally at \$0 cost.** |
| **QR Code Sheet Generator** | `qr-code-generator/generateNewQRCodeSheet.js` | Standalone Node script producing printable PDF QR sticker sheets (`QRCodeSheet.pdf`). Kept separate from `mark-it/`. |
| **Supporting Routes** | `pages/index.astro`, `pages/qr/[qr].astro`, `pages/colors.astro` | Marketing landing page, public QR tag lookup route, and theme token preview page. |
| **Firebase / Rules Scaffolding** | `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `functions/` | Initial Firebase project config exists; `firestore.rules` has uncommitted edits and needs full multi-tenant security audit & server-side enforcement before production. |
| **Design Review Overlay** | `components/dev/DesignReviewOverlay.tsx` | Dev-only coordinate/element review helper (used on legacy `PortalLayout.astro`). |

---

## 4. Technical Health & Gaps to Address

| Area | Current Status | Gap / Risk for Production |
| :--- | :--- | :--- |
| **Branch & Git Hygiene** | `34` modified + `22` untracked paths on `feature/facility-platform` | Uncommitted work spans consumer, enterprise, and rules; should be broken into clean PRs/commits before team handoff. |
| **Typecheck / Build** | `npx tsc --noEmit --skipLibCheck` exits `0` | `astro check` hit Node's 4 GB heap OOM scanning the previously built `dist/client/_astro/FacilityPortal.*.js` bundle. Add `dist` exclusion / clean step before `astro check` or use `NODE_OPTIONS='--max-old-space-size=4096'`. |
| **Asset Warnings** | Minor Vite warning on `/public/qr-frame.svg` import | Move `qr-frame.svg` to `src/assets/` or reference via URL (`/qr-frame.svg?url`). |
| **State & Persistence** | Zustand `localStorage` (`vaultStore`, `platformStore`) | Not shared across devices/users; no optimistic conflict handling, DB transactions, or audit immutability. |
| **Auth & Privacy Enforcement** | Demo toggle (`demoUserActive: true`) + UI RBAC toggle | Real Firebase Auth custom claims / server-verified roles (`tenant`, `store_associate`, `regional_manager`, `reseller`, `hq_admin`) required so zero-knowledge vault isolation is enforced server-side. |
| **Payments & Hardware** | Simulated `payUnitViaTenantPass` & locker tickets | Needs Stripe Connect / ACH / TSYS / Fiserv rails, idempotent webhooks, real gate controller API (e.g., OpenTech/Noke/PTI), and Smart Locker PIN lifecycle webhooks. |
| **Automated Testing & CI** | No unit/integration/E2E test suite detected | Need Vitest unit tests (`facilityEngine`, `MarkItBotEngine`, `ItemBuilderValidation`), Playwright smoke tests across all 6 routes, and GitHub Actions CI. |
| **AI / Bot Layer** | Deterministic regex/keyword router | Brittle on complex phrasing, multi-turn questions, and photo-based valuation; no logging/feedback loop yet for model improvement or training. |

---

## 5. Zero-Cost AI Testing, Scaling & LLM Training Strategy

You can test a real AI assistant **at \$0 cost right now** and design it cleanly so you can later scale or train a domain-specific model without rewriting the UI.

### Stage 1: Zero-Cost Prototype (Today — \$0)
Keep the existing `MarkItBotDrawer.tsx` UI and `BotCardPayload` contract unchanged. Swap only the brain behind an adapter interface:
- **Option A — Gemini API Free Tier (fastest to test):** Call via a server-side Astro endpoint (`src/pages/api/bot.ts`) using **function calling** mapped to the exact 6 actions in `MarkItBotEngine.ts` (`get_vault_summary`, `find_items`, `set_item_action`, `get_unit_pay_card`, `get_locker_status`, `navigate_route`). Strict rate-limit + prompt caching keeps testing free within free-tier quotas (and zero API keys are exposed to the browser).
- **Option B — 100% Local Model (\$0 forever, zero data leaves machine):** Run a small instruction/tool-calling model via **Ollama** locally (e.g., `Llama 3.2 3B`, `Qwen 2.5 3B/7B`, or `Gemma 3`) behind the exact same `/api/bot` adapter. Great for offline dev testing and privacy verification.
- **Keep `MarkItBotEngine.ts` as instant fallback** whenever offline, rate-limited, or when no API key is configured.

### Stage 2: Production-Grade Tool Calling + RAG (Before Fine-Tuning)
Before spending money training a custom LLM, solve 90% of domain accuracy with:
1. **Strict Function / Tool Calling:** LLM *never* mutates state directly from raw text — it returns structured JSON tool calls (`{ tool, args, requiresConfirmation }`), validated with Zod on the server.
2. **RAG (Retrieval-Augmented Generation):** Feed facility rules, delinquency policies, pricing comps, and locker SOPs into retrieval context rather than baking them into model weights.
3. **Human-in-the-Loop Confirmation:** Financial and destructive actions (`pay_unit`, `unlock_gate`, `delete_item`, `lock_gate`) require explicit confirmation card clicks before executing.

### Stage 3: Collecting Data to Train / Fine-Tune Your Own Small LLM Later
Do **not** train from scratch yet — collect the right structured dataset first so fine-tuning later is cheap, fast, and measurable:
1. **Log scrubbed interaction tuples** (strictly stripping PII / unit numbers / payment tokens):
   - `{ user_prompt, route_context, selected_tool, args_json, accepted_or_edited_by_user, latency_ms }`
2. **Build a golden eval set** (~150–300 real prompts across Tenant, Buyer, Operator, VAR, and HQ Admin intents).
3. **When to fine-tune (LoRA / QLoRA):** Once you have ~1,000+ validated tool-call examples and want:
   - Lower per-request inference cost at high volume (distill from a frontier teacher model into a fast `3B–8B` open-weights model)
   - Lower latency & tighter JSON tool-call reliability
   - MarkIt-specific pricing heuristics & storage domain voice

---

## 6. Phased Dev-Handoff Upgrade Plan

### Phase 0 — Repo Hygiene & Build Reliability *(~1–2 days)*
- Commit and push `feature/facility-platform` into clean logical commits (or split into consumer vs. enterprise PRs).
- Update `tsconfig.json` / `package.json` scripts so `astro check` excludes `dist/` (eliminating the 4 GB heap OOM).
- Fix the Vite `/public/qr-frame.svg` import warning.
- Add basic CI workflow running `tsc --noEmit`, `astro build`, and unit tests.
- Lock **1 winning layout direction** (or keep feature-flagged) from `A | B | C` on `/app`, `/pay`, and `/shop` after internal review.

### Phase 1 — Backend, Auth & Zero-Knowledge Data Layer *(~1–2 weeks)*
- Replace `demoUserActive` bypass with real **Firebase Auth + Custom Claims** behind a dev-only feature flag.
- Finalize and audit **`firestore.rules` & `storage.rules`** using automated emulator tests (guarantee facility staff/buyers can **never** read private tenant `store` items or unit numbers).
- Move `platformStore` entities (`facilities`, `units`, `lockerTickets`, `auditLogs`, `deals`, `delinquencyRules`) to Firestore / Postgres with real multi-tenant org scoping (`facilityId`, `resellerId`).
- Replace client-side `ItemPage` / `CardList` / `ShopMarketplace` mock fallbacks with clean repository services and Zod-validated API endpoints.

### Phase 2 — Real Payments, Gate Access & Smart Lockers *(~2–3 weeks)*
- **Payments & Rent Credit Ledger:** Build an immutable server-side double-entry ledger for `rentCreditBalance`; integrate Stripe Connect (marketplace escrow + payouts) and ACH/Card rails for rent settlement (`idempotency keys` + signed webhooks).
- **Gate & Access Control:** Abstract gate relay behind a provider adapter (`OpenTech / Noke / PTI / Mock`) with audit logging and automatic relock/unlock on payment webhook events.
- **Smart Locker Fulfillment:** Server-generated time-bound pickup PINs, SMS/email notifications (`Twilio` / `Resend`), SLA escalation timers.
- **PMS Import & Sync:** Move CSV parser (`SiteLink`, `storEDGE`, `Yardi`, `Hummingbird`) to server-side import job with dry-run diff preview and rollback.

### Phase 3 — AI Assistant Upgrade (`/api/bot`) *(~1–2 weeks)*
- Create `src/pages/api/bot.ts` with a provider-agnostic interface (`LocalRuleProvider`, `OllamaProvider`, `GeminiFreeTierProvider`).
- Add Zod schemas for every tool call + confirmation gates for financial/gate actions.
- Add **photo-to-listing pipeline** (drop image in `/app` or Bot drawer → vision model suggests title, category, description, condition, and min/max price).
- Wire anonymized interaction logging + 200-prompt eval harness to measure tool-call accuracy before any future LoRA fine-tuning.

### Phase 4 — QA, Security & Pilot Launch *(~1 week)*
- **Playwright E2E suite:** Cover QR scan/demo add → flip to `sell` → `/shop` reserve locker → `/facility` ticket appears → `/pay` credit settles past-due `A-104` → gate unlocks, plus zero-knowledge negative assertions.
- **Observability:** Error tracking (Sentry), structured API logs, webhook dead-letter alerts, rate limiting on `/api/bot` and `/pay`.
- **Single-facility pilot rollout:** Launch with 1 partner facility, measure rent-credit conversion, Vault Pro attach rate (`\$9.99/mo`), and Bot task completion rate.

---

## 7. Key Decisions Needed Before Engineering Kickoff

1. **Consumer Layout Winners:** Which of the `A | B | C` layouts should become the default production design on `/app`, `/pay`, and `/shop` (or keep a toggle for A/B testing during the pilot)?
2. **Primary Database Choice:** Stay fully on **Firebase (Firestore + Functions)** for speed, or migrate enterprise/ledger entities (`units`, `payments`, `auditLogs`, `rentCredits`) to **Postgres** (better suited for financial double-entry & reporting)?
3. **Zero-Cost Bot Provider for Testing:** Start with **Gemini API free tier** (easiest, handles vision + tool calling) or **local Ollama** (100% offline/local)?
4. **First Pilot Hardware Target:** Which gate controller + Smart Locker vendor will the first pilot facility use?
5. **Auth Scope for Demo:** Keep a dedicated `?demo=1` sandbox route for sales demos while locking down `/app`, `/pay`, `/facility`, `/admin`, and `/reseller` behind real auth?
