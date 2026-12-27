# MarkIt Storage — Visual Component Tree & How the Tool Works

Generated directly from `mark-it/src/` on **branch `feature/facility-platform`**. Edit freely to plan refactors, v2 features, or dev handoff scope.

---

## 1. Visual System Architecture (Mermaid)

```mermaid
flowchart TD
    Root["UnifiedPlatformLayout.astro + MarkItUnifiedShell.tsx<br/>(2-tier SPA shell, history.pushState, global link interception)"]

    Root --> Header["PortalHeaderBar.tsx<br/>(4 Role Views + Demo Switcher + Theme)"]
    Root --> Bot["MarkItBotDrawer.tsx<br/>(Floating AI Assistant)"]
    Bot --> BotAPI["pages/api/bot.ts<br/>(Ollama -> Gemini Free Tier -> MarkItBotEngine.ts)"]

    Root --> Client["1. Client View (/app, /pay, /shop)"]
    Root --> Owner["2. Storage Owner View (/facility)"]
    Root --> Partner["3. Partner / VAR View (/reseller)"]
    Root --> Admin["4. Admin HQ View (/admin)"]

    Client --> AppPage["MyApp.tsx (/app — My Storage Unit)"]
    AppPage --> VaultL["VaultLayouts.tsx<br/>(A | B | C + Unit > Tote > Item drill-down)"]
    AppPage --> Interior["UnitInteriorPlanner.tsx<br/>(5x5 to 10x20 tote & shelf planner)"]
    AppPage --> ItemTools["ItemBuilder* / CameraDrawer / QRScanner / ItemPage"]
    Client --> PayPage["TenantPayPass.tsx (/pay)<br/>+ PayPassLayouts.tsx (Rent, Credits, Gate PIN)"]
    Client --> ShopPage["ShopMarketplace.tsx (/shop)<br/>+ ShopLayouts.tsx + EscrowFulfillmentPanel.tsx"]

    Owner --> FacPortal["FacilityPortal.tsx (/facility)<br/>(Daily Activity Strip + Multi-Site Portfolio)"]
    FacPortal --> Builder["FacilityLayoutBuilder.tsx (Default Tab)<br/>+ layoutBuilderTypes.ts (2D Grid, Door-Aligned Aisles, Trace Roof, Live Status Map, Public Preview)"]
    FacPortal --> Inspector["UnitInspector.tsx<br/>(Slide-over / Inline + Activity Timeline + Gate PIN On/Off)"]
    FacPortal --> FacExtras["LeaseModal.tsx · SatelliteSiteMap.tsx · FacilityBlueprint3D.tsx (Legacy)"]

    Partner --> ResPortal["ResellerPortal.tsx (/reseller)<br/>(Your Buy Rates · Guarded 2-Step Contract Change · Portfolio Table · Deals · Statements · Gate Templates)"]

    Admin --> AdmPortal["AdminPortal.tsx (/admin)<br/>(Headline Counts · VAR Rollup Table · Bulk Model Guard · Staged Configurator · Volume Simulator)"]
    AdmPortal --> Acct["AccountingLedger.tsx<br/>(QuickBooks-Style P&L · Chart of Accounts 1000-6040 · General Ledger · QuickBooks CSV)"]

    Stores["Shared State & Engines (mark-it/src/lib/)"]
    Stores --> PStore["platformStore.ts (Zustand + persist: facilities, units, resellers, deals, rules, auditLogs, preserved gatePin)"]
    Stores --> FEngine["facilityEngine.ts (evaluateFacilityEconomics, CSV importers, seed data)"]
    Stores --> VStore["vaultStore.ts + demoVaultItems.ts + aiValuationEngine.ts + escrowEngine.ts"]

    Client -.-> Stores
    Owner -.-> Stores
    Partner -.-> Stores
    Admin -.-> Stores
```

---

## 2. How Each Layer Works (Business Context Included)

### A. Unified Shell & Navigation (`shell/` + `portal/` + `bot/`)
- **`MarkItUnifiedShell.tsx`** mounts all 6 routes inside one persistent SPA container so switching between **Client**, **Storage Owner**, **Partner**, and **Admin** never reloads or loses state.
- **`PortalHeaderBar.tsx`** provides the top role switcher.
- **`MarkItBotDrawer.tsx` → `/api/bot`** gives contextual help across every view with zero forced API cost (`Ollama` local → `Gemini` free tier → deterministic `MarkItBotEngine.ts` fallback).

### B. Client View — *The "Inside the Unit" Flywheel*
- **Business Role:** What separates MarkIt from SiteLink/Edge/Cubby — **monetizing the tenant and buyer, not just the landlord**.
- **`/app` (`MyApp.tsx` + `VaultLayouts.tsx` + `UnitInteriorPlanner.tsx`):** Tenants organize `Unit › Tote › Item`, attach QR stickers, view AI valuation comps, and plan where totes fit inside `5×5`–`10×20` units. Drives **`$9.99/mo` Vault Pro** subscriptions.
- **`/pay` (`TenantPayPass.tsx`):** Tenants pay monthly rent, see their active **gate keypad PIN**, and apply **Rent Credits** earned from selling stored items.
- **`/shop` (`ShopMarketplace.tsx` + `EscrowFulfillmentPanel.tsx`):** P2P marketplace with **Smart Locker** pickup & escrow. `0%` seller fee when settled as **Rent Credit**; **5%** escrow fee on buyer/cash-out flows. Includes **Debt-Cure** flow for past-due units.

### C. Storage Owner View — *The Operational Wedge (`/facility`)*
- **Business Role:** Free or low-cost CRM (`Model A` / `Model D`) replacing clunky desktop tools so gate dealers can onboard facilities rapidly.
- **`FacilityPortal.tsx`:** Starts on a **Daily Activity Strip** (`Occupied Doors`, `Vacant Ready`, `Past Due Balance`, `Active Rent Roll`, `AutoPay · Lockers`), plus multi-site Portfolio comparison.
- **`FacilityLayoutBuilder.tsx` + `layoutBuilderTypes.ts` (Default Tab):**
  - **`🛠️ Builder Mode`:** Stamp unit rows (`5 ft` snap), smart open-space placement, `Undo/Redo`, row helpers (`Align Top/Left`, `Snap Flush`, `Mirror Row`), `Prefix/Start/End/Step/Skip` auto-numbering, **door-aligned Center Drive Aisles**, **5 ft blocked-door checks**, **`🛰️ Trace Image`** (+ rotation/opacity), and **`✏️ Trace Roof`** auto-fill.
  - **`🟢 Live Status Map`:** Color-coded **filter pills** (`All`, `Vacant`, `Occupied`, `Past Due`, `Overlocked`) + click any door to open **`UnitInspector`**.
  - **`🌐 Public Rental Preview`:** Embed-style `"Pick Your Unit"` view for vacant doors.
- **`UnitInspector.tsx`:** Lease terms, Record Payment (auto-unlocks gate & restores **original `gatePin`**), SMS PayLink, RBAC-guarded Gate Lock/Unlock, and **Cubby-style Activity Timeline + staff notes**.
- **`FacilityBlueprint3D.tsx`:** Kept as **`🧊 Legacy 3D Blueprint`** while multistory units are on hold.

### D. Partner / VAR View — *The Low-CAC Distribution Channel (`/reseller`)*
- **Business Role:** Gate installers and POS resellers already visit storage facilities — give them transparent buy rates and recurring residuals so they sell MarkIt for you.
- **`ResellerPortal.tsx`:**
  - Inline **`Partner Org`** switcher (`name · X sites · $Y/mo`).
  - **5-card KPI strip** (`Partner Sites Live/Pending`, `Open Deal Pipeline`, `Gross Partner Payout/mo`, `Residuals vs. SaaS`, `Net House Retention`).
  - **`Your Buy Rates` strip** (`Keep 75–85% of 135 bps`, `$49/mo` Model B floor, `40%` Models C/D split, `Rep Split %`).
  - **Single-source-of-truth Portfolio Table** with search, status/model pills, and `Open CRM ▸`.
  - **Locked Active Contract + 2-Step Staged `Change Contract / Pricing`** with live **Before → After payout delta** (prevents accidental 1-click plan flips).
  - **`Deal Reg & MID Boarding`** with projected **`Est. Payout: +$X/mo`**.
  - **`Residual Statements & Rep Splits`** (`Monthly / Quarterly / Annual` + CSV export).
  - **`Gate & Delinquency Templates`** pushable to selected facilities.

### E. Admin HQ View — *Portfolio Economics & Bookkeeping (`/admin`)*
- **Business Role:** Commercial command center for MarkIt leadership — unit economics, partner payouts, provisioning, and clean accounting.
- **`AdminPortal.tsx`:**
  - **Headline Counts Strip** (`Total Facilities`, `Active VARs`, `Partner Residuals/mo`, `Settled Card Vol`).
  - **Partner / VAR Rollup Table** with 1-click **`View Sites →`** filtering.
  - **Billing Model Comparison Table** with guarded **`Apply to All...`** delta preview.
  - **Staged Site Contract Configurator** (supports **`Direct (No VAR)`**) + **What-If Volume Simulator**.
- **`AccountingLedger.tsx` (QuickBooks-Style Tab):**
  - **`📊 Profit & Loss (P&L)`** (`Monthly / Quarterly / Annual`, editable OpEx, NOI).
  - **`📒 Chart of Accounts`** (`1000`–`6040+`, including editable **`2200 Deferred Revenue`**).
  - **`🧾 General Ledger`** (searchable facility accrual entries).
  - **`⬇ Export P&L CSV`** & **`⬇ QuickBooks CSV`** journal-import export.

---

## 3. Annotated File Tree (`mark-it/src/`)

```text
mark-it/src/
├── pages/
│   ├── index.astro                    # Routes directly to unified /app
│   ├── app.astro                      # Client View: My Storage Unit
│   ├── pay.astro                      # Client View: Pay & Gate Pass
│   ├── shop.astro & shop/[id].astro   # Client View: /shop Escrow Marketplace
│   ├── qr/[qr].astro                  # QR scan deep-link page
│   ├── facility.astro                 # Storage Owner View (CRM + Layout Builder)
│   ├── reseller.astro                 # Partner / VAR View
│   ├── admin.astro                    # Admin HQ View (+ Accounting & P&L)
│   ├── colors.astro                   # Design token preview page
│   └── api/bot.ts                     # Serverless bot endpoint (Ollama/Gemini/Fallback)
├── layouts/
│   ├── UnifiedPlatformLayout.astro    # Shared SPA wrapper
│   ├── Layout.astro                   # Base app layout
│   ├── LayoutWebsite.astro            # Marketing/global CSS layout
│   └── PortalLayout.astro             # Legacy portal wrapper
├── components/
│   ├── shell/
│   │   └── MarkItUnifiedShell.tsx     # Persistent 6-route SPA router
│   ├── portal/
│   │   └── PortalHeaderBar.tsx        # Role switcher, Demo Switcher, theme
│   ├── bot/
│   │   ├── MarkItBotDrawer.tsx        # Floating Ask MarkIt assistant
│   │   └── MarkItBotEngine.ts         # Zero-cost local fallback engine
│   ├── app/
│   │   ├── VaultLayouts.tsx           # Layout A/B/C + Unit > Tote > Item explorer
│   │   ├── UnitInteriorPlanner.tsx    # Inside-unit tote & shelf planner (5x5–10x20)
│   │   └── AppDesktopCompanion.tsx    # Desktop companion panel
│   ├── pay/
│   │   ├── TenantPayPass.tsx          # Rent payment, credits, gate PIN display
│   │   └── PayPassLayouts.tsx         # Layout A/B/C variants
│   ├── shop/
│   │   └── ShopLayouts.tsx            # Layout A/B/C variants
│   ├── facility/
│   │   ├── FacilityPortal.tsx         # Owner workspace, Daily Strip, Multi-Site table
│   │   ├── FacilityLayoutBuilder.tsx  # 2D map builder, Live Map, Public Preview, Trace Roof
│   │   ├── layoutBuilderTypes.ts      # Pure geometry, drive-aisle alignment, roof fill
│   │   ├── UnitInspector.tsx          # Unit drawer, gate PIN on/off, Activity Timeline
│   │   ├── LeaseModal.tsx             # Move-in / lease creation modal
│   │   ├── SatelliteSiteMap.tsx       # Satellite overlay prototype tab
│   │   └── FacilityBlueprint3D.tsx    # Legacy 3D multistory blueprint (on hold)
│   ├── reseller/
│   │   └── ResellerPortal.tsx         # Partner workspace, Buy Rates, 2-step contract change
│   ├── admin/
│   │   ├── AdminPortal.tsx            # HQ economics, VAR rollups, site configurator
│   │   └── AccountingLedger.tsx       # QuickBooks-style P&L, CoA, GL, QBO CSV
│   ├── MyApp.tsx, ShopMarketplace.tsx, EscrowFulfillmentPanel.tsx
│   ├── QRScanner.tsx, QRScannerViewport.tsx, CameraDrawer.tsx, CameraInput.tsx
│   ├── ItemCard.tsx, ItemPage.tsx, ItemPageContainer.tsx, ItemVerificationPage.tsx
│   └── CardList.tsx, Header.tsx, Nav.tsx, Footer.tsx, Login.tsx, Button.tsx, etc.
├── lib/
│   ├── platformStore.ts               # Main Zustand store (persisted, gatePin preserved)
│   ├── facilityEngine.ts              # evaluateFacilityEconomics, seed data, CSV import
│   ├── vaultStore.ts                  # Client vault items store
│   ├── demoVaultItems.ts              # Demo totes/items dataset
│   ├── aiValuationEngine.ts           # Item pricing comps helper
│   └── escrowEngine.ts                # Smart Locker & Rent Credit settlement rules
├── types/
│   ├── facility.ts                    # Facility, FacilityUnit (+ gatePin), ResellerPartner, etc.
│   └── item.ts                        # Inventory item types
├── firebase.ts & auth/logout.ts       # Auth & Firestore helpers
├── ItemBuilder*.{ts,tsx}              # Multi-step item cataloging flow
└── StateStore.tsx                     # Legacy local item state
```

*Separate standalone directory in repo root:* `qr-code-generator/` (crypto 12-char QR sticker sheet generator).

---

## 4. Planned Adjustments & Review Notes

- [ ] Add Tier 1 live address-to-satellite tiles (Mapbox/Esri) under `FacilityLayoutBuilder.tsx`?
- [ ] Replace simulated `toggleUnitGateLock` / `recordPayment` with real gate controller adapter (**PTI StorLogix / OpenTech CIA / Nokē**)?
- [ ] Add matching site-level P&L tab inside **Storage Owner View (`/facility`)**?
- [ ] Keep **multistory units** on hold until single-story launch is complete.
