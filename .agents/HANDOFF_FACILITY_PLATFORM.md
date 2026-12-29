# Branch Handoff: `feature/facility-platform`

This document summarizes everything implemented on the local `feature/facility-platform` branch (branched from `main` at `f151cfa`) for review with Nathan, along with deployment notes and future roadmap options.

---

## 1. Phase 0 — Security, Privacy & QR Fixes

| Area | Change | File |
| :--- | :--- | :--- |
| **Firestore Rules** | Replaced expired `2024-03-31` rule with production rules enforcing `store` item privacy, QR claim protection (`create` only if unused), and zero-knowledge isolation between `Items` and `Facilities/{id}/Units`. | [`mark-it/firestore.rules`](mark-it/firestore.rules) |
| **QR Label Generator** | Fixed broken label URL (`/app/?=uuid` → `/qr/${uuid}`) and upgraded IDs from 6-hex `Math.random` to 12-hex `crypto.randomBytes`. | [`qr-code-generator/generateNewQRCodeSheet.js`](qr-code-generator/generateNewQRCodeSheet.js) |
| **Item Builder Submit** | Added `getDoc` existence check before `setDoc` so an already-claimed QR code cannot be overwritten. | [`mark-it/src/ItemBuilderSubmit.tsx`](mark-it/src/ItemBuilderSubmit.tsx) |
| **StateStore Cleanup** | Removed stray module-level `getUserCollections('uid')` call on import. | [`mark-it/src/StateStore.tsx`](mark-it/src/StateStore.tsx) |

---

## 2. New Portals & Enterprise Shell

### Shared Persisted State & Production Header
- **Unified Persisted Platform Store** ([`platformStore.ts`](mark-it/src/lib/platformStore.ts)): Zustand store (`markit-enterprise-platform-v1`) synchronizing facilities, units, resellers, delinquency rules/VAR templates, smart-locker tickets, partner deal registrations, RBAC state, and audit logs across `/facility`, `/admin`, and `/reseller`.
- **Production Header & Demo Switcher** ([`MarkItUnifiedShell.tsx`](mark-it/src/components/shell/MarkItUnifiedShell.tsx), [`PortalHeaderBar.tsx`](mark-it/src/components/portal/PortalHeaderBar.tsx)): The unified shell provides global navigation and theme controls; portal headers add an Operator RBAC toggle (`Regional Manager` vs `Store Associate`) and a top-right **Demo Switcher** popover (including partner org switching and demo reset).

### `/facility` — Storage Operator CRM & 3D Architectural Site Model
- **Portfolio & Searchable Site Selector** ([`FacilityPortal.tsx`](mark-it/src/components/facility/FacilityPortal.tsx)): Multi-site **All Locations** rollup table, searchable region-grouped location dropdown, operational rent roll & ECRI KPIs, and walk-in move-in flow.
- **3D Isometric & 2D Top-Down Facility Map** ([`FacilityBlueprint3D.tsx`](mark-it/src/components/facility/FacilityBlueprint3D.tsx)):
  - True isometric 3D volumetric units with heights (`8'`–`11'`), corrugated roll-up doors, drive aisles, interior climate hallways, Leasing Office & Smart Lockers, Keypad Gate #1, and a **3-story Building B + Freight Elevator** with an in-depth **Building Cross-Section** view.
  - Optional **Satellite Overlay** tab ([`SatelliteSiteMap.tsx`](mark-it/src/components/facility/SatelliteSiteMap.tsx)) using Leaflet + Esri imagery, address lookup, calibration sliders, and polygonal **Trace Building** mode.
- **Searchable Rent Roll Table, Unit Inspector & Lease Modal** ([`UnitInspector.tsx`](mark-it/src/components/facility/UnitInspector.tsx), [`LeaseModal.tsx`](mark-it/src/components/facility/LeaseModal.tsx)): Filterable/sortable Rent Roll table with CSV export, Move-In / Edit Lease modal, guarded 2-step Move-Out confirmation, `Record Payment` with manager-gated Late Fee Waiver, and role-enforced past-due gate controls.
- **Zero-Knowledge Lockers, Past Due Automation, PMS Import & Audit Trail** ([`facilityEngine.ts`](mark-it/src/lib/facilityEngine.ts)):
  - **Smart Locker Queue**: Manage sealed locker handoffs (`L-01`–`L-04`) by Order Ref & Unit without exposing tenant item vaults.
  - **Past Due & Tasks**: Configurable day-late thresholds (`Lock Gate`, `SMS`, `Email`, `Auto`) plus **1-Click PMS CSV Auto-Mapper** (**SiteLink**, **storEDGE**, **Yardi Breeze**, **Hummingbird / Cubby / ESS**).
  - **Audit & Settings**: Filterable activity trail (`GATE`, `LEASE`, `PAYMENT`, `NOTICE`, `LOCKER`, `IMPORT`, `BILLING`) and manager-only gateway/billing settings.

### `/admin` — MarkIt HQ Commercial Strategy & Site Provisioning
- **Full-Stack Unit Economics & Guarded Bulk Actions** ([`AdminPortal.tsx`](mark-it/src/components/admin/AdminPortal.tsx)): Tracks SaaS + card processing spread alongside `$9.99/mo` Tenant Vault Pro and `5%` `/shop` escrow fees; displays clean human-readable model badges and requires confirmation with `+/−$/mo` revenue preview before bulk contract updates.
- **Filterable Portfolio Ledger, Staged Configurator & Onboarding Modals**: Search/filter by billing model, VAR, and MID status; preview volume via a separate **What-If Simulator** before saving contract changes; `+ Provision Facility` and `+ Onboard VAR / ISO` wizards.

### `/reseller` — Reseller / ISO Partner Portal
- **Isolated Partner Console** ([`ResellerPortal.tsx`](mark-it/src/components/reseller/ResellerPortal.tsx)): Scoped to the active partner organization (`Heartland`, `LoneStar`, `Rocky Mountain`) across 4 tabs:
  - **Merchant Portfolio & Pricing**: Per-facility Model B custom retail pricing overrides and contract-authorized model guardrails (`HQ Approval Req.` on unauthorized `$0` tiers).
  - **Deal Reg & MID Boarding**: Lead-to-Live pipeline (`Lead → Deal Registered → MID Underwriting → PMS Imported → Gate Linked → Live`) that auto-provisions newly promoted live sites.
  - **Residual Statements & Rep Splits**: Sub-agent commission split controls and itemized CSV payout statement export.
  - **Gate & Delinquency Templates**: Standardized VAR gate lockout and PayLink automation templates pushed directly to partner facilities.

---

## 3. `/app`, `/pay`, and `/shop` Consumer Vault & Flywheel Ecosystem
- **Unified MarkIt Vault Emerald & Slate Theme** ([`index.css`](mark-it/src/index.css), [`MarkItLogo.tsx`](mark-it/src/components/shared/MarkItLogo.tsx), [`Header.tsx`](mark-it/src/components/shell/Header.tsx), [`LayoutWebsite.astro`](mark-it/src/layouts/LayoutWebsite.astro), [`Layout.astro`](mark-it/src/layouts/Layout.astro)): WCAG AA contrast tokens across light & dark themes, fixed `LayoutWebsite` theme-clearing bug, and clean header links (`/shop`, `/pay`, `/app`, `/facility`).
- **Persisted Tenant Vault Store & Interactive Demo Mode** ([`vaultStore.ts`](mark-it/src/lib/vaultStore.ts), [`Login.tsx`](mark-it/src/components/Login.tsx), [`CardList.tsx`](mark-it/src/components/CardList.tsx), [`ItemCard.tsx`](mark-it/src/components/ItemCard.tsx), [`ListItem.tsx`](mark-it/src/components/ListItem.tsx)): Fixed Firebase v10 `auth/invalid-credential` handling, added 1-click **Explore Interactive Demo Vault (Unit B-104)**, vault search & `All | Stored | Selling | Renting` filter pills, `Vault Pro ($9.99/mo)` toggle, and `${rentCreditBalance}` rent-credit pill.
- **QR Onboarding & Item Builder UX Fixes** ([`MyApp.tsx`](mark-it/src/components/MyApp.tsx), [`DropDownSelector.tsx`](mark-it/src/components/DropDownSelector.tsx), [`CameraInput.tsx`](mark-it/src/components/CameraInput.tsx), [`ActionTypeSelector.tsx`](mark-it/src/components/ActionTypeSelector.tsx), [`PriceSlider.tsx`](mark-it/src/components/PriceSlider.tsx), [`Nav.tsx`](mark-it/src/components/Nav.tsx), [`InputDrawer.tsx`](mark-it/src/components/InputDrawer.tsx), [`ItemBuilderSubmit.tsx`](mark-it/src/ItemBuilderSubmit.tsx)):
  - Fixed unused QR scan step routing in `MyApp.tsx` (`take-photo` instead of skipping past `photo1`), fixed dark-mode contrast on `InputDrawer`, replaced browser `prompt()`/`alert()` dialogs, upgraded `CameraInput` to 3 clickable photo slots + contextual `PriceSlider` headers, and added `Step X of 7` progress + clean bottom action buttons.
  - Added deep-link handlers for `?facility=...&unit=...` (QR Starter Sheet move-in auto-pairing from [`LeaseModal.tsx`](mark-it/src/components/facility/LeaseModal.tsx)) and `?cureUnit=...` (private **Debt-Cure Vault** banner).
- **Magic-Link Tenant Unit & Gate Pass (`/pay`)** ([`TenantPayPass.tsx`](mark-it/src/components/pay/TenantPayPass.tsx), [`pay.astro`](mark-it/src/pages/pay.astro)): Displays live Gate Keypad PIN, AutoPay toggle, `0%`-fee `/shop` rent-credit offset, and 1-tap Card/ACH rent pay that syncs live to [`platformStore.ts`](mark-it/src/lib/platformStore.ts) and unlocks suspended gates in `/facility`.
- **1-Tap Liquidity, Zero-Access Escrow & Live `/shop` ↔ `/facility` Lockers** ([`ItemPage.tsx`](mark-it/src/components/ItemPage.tsx), [`ItemPageContainer.tsx`](mark-it/src/components/ItemPageContainer.tsx), [`EscrowFulfillmentPanel.tsx`](mark-it/src/components/EscrowFulfillmentPanel.tsx), [`ShopMarketplace.tsx`](mark-it/src/components/ShopMarketplace.tsx), [`shop/[id].astro`](mark-it/src/pages/shop/%5Bid%5D.astro)):
  - Owners can flip any item between `Private Vault`, `Sell on /shop`, and `Rent` in 1 tap, pick **Storage Rent Credit (`0%` fee)** vs. **Bank Payout (`5%` fee)**, or cure overdue rent privately.
  - Items flipped to `sell`/`rent` appear live on `/shop`, and buyer **Reserve in Smart Locker** actions create live zero-knowledge `ConciergeLockerTicket` rows inside `/facility` → **Lockers**.

---

## 4. Action Items for Nathan (Firebase / Auth)
1. **Deploy `firestore.rules`** to `markit-a6d25` after confirming whether any existing production collections differ from the checked-in rules.
2. **Admin Custom Claim**: Grant `admin: true` via Firebase Admin SDK for HQ accounts that should access `/admin` live data.
3. **Closed-Beta Gate**: `Login.tsx` still uses `BETA_PASSWORD = 'TulsaTime'` for `Sign Up`; move to env config or remove before public launch.

---

## 5. Down-the-Road Roadmap Options

### Option A — Gemini Flash-Lite Vision API (Photo → Auto-Title, Description & Price Comps)
Right now [`aiValuationEngine.ts`](mark-it/src/lib/aiValuationEngine.ts) uses zero-cost local category/brand heuristics + live eBay Sold Comps links. Down the road, we can plug in **Gemini Flash-Lite** (multimodal image-in / JSON-out) directly from the `Take Photo` step:
- **Pricing benchmark**: `~$0.25–$0.30` / 1M input tokens, `~$1.50–$2.50` / 1M output tokens.
- **Per-scan cost**: ~1,300 input tokens (1 photo + prompt) + ~150 output tokens = **~$0.00055–$0.0008 per item scan** (~1,250–1,800 scans per $1).
- **At scale**:
  - 10,000 scans/mo → **~$5.50–$8.00/mo**
  - 100,000 scans/mo → **~$55–$80/mo**
  - 1,000,000 scans/mo → **~$550–$800/mo** (<1% of a `$9.99/mo` Tenant Pro subscription).
- Optional **Gemini Search Grounding** can be enabled only for `sell`/`rent` items to pull live sold comps.

### Option B — Dual-Rail Payments (TSYS/Fiserv ISV + Marketplace Escrow) & Gate Hardware
- **Rail 1 — Facility Monthly Rent & VAR Residuals (TSYS / Fiserv ISV / PayFac)**:
  - Use an Interchange++ / BYO-MID gateway on **TSYS or Fiserv** (e.g., **NMI**, **Fiserv CardConnect ISV**, **Finix**, or **Worldpay for Platforms**) rather than flat-rate Stripe for recurring rent.
  - Preserves existing VAR/ISO underwriting relationships, supports **75%–85% processing residual splits**, and enables low-cost **ACH/eCheck** for monthly unit rent.
- **Rail 2 — `/shop` Marketplace Escrow (P2P Buy & Rent)**:
  - Use **Stripe Connect Express** (or a unified PayFac later) for fast seller KYC/`1099-K`, `manual` capture escrow holds until Buyer QR scan, and split payouts (Seller wallet, MarkIt fee, or **Storage Rent Credit**).
- **Hardware Webhooks**: Connect [`EscrowFulfillmentPanel.tsx`](mark-it/src/components/EscrowFulfillmentPanel.tsx) to facility keypad/smart-locker APIs (PTI, Nokē, OpenTech) for automated PIN issuance and overlock/unlock webhooks.

### Option C — Scheduled Operator Task Runner
- Move [`FacilityPortal.tsx`](mark-it/src/components/facility/FacilityPortal.tsx) threshold rules (`Day 5 / 15 / 30 / 60`) into a scheduled Firebase Cloud Function dispatching Twilio SMS PayLinks and SendGrid/Postmark notices.

### Option D — Multi-Channel Cross-Listing (eBay & Facebook Marketplace)
- **eBay (Official Sell Inventory API)**:
  - Connect a tenant's eBay account via OAuth 2.0 in `/app`.
  - On `sell` publish, a Firebase Cloud Function calls `createOrReplaceInventoryItem` → `createOffer` → `publishOffer` using MarkIt's title, AI description, photos, category, and price.
  - Listen for eBay `ITEM_SOLD` / `ORDER_PAID` webhooks to automatically lock the item in MarkIt (preventing double-sales) and trigger Smart Locker / Concierge pickup or shipping.
- **Facebook Marketplace (No Public Individual API)**:
  - *Tenant C2C*: Add a 1-click **"Copy for FB Marketplace"** payload generator (formatted title, price, category, condition, description + photo pack), optionally paired with a lightweight Chrome extension that auto-fills Facebook's listing form.
  - *Facility Liquidation / Auctions*: Use a verified **Meta Commerce Catalog Feed** (Graph API / CSV) for facility-wide storefront listings.
- **Schema prep**: Add optional `externalListings: { ebayOfferId?: string; fbCopiedAt?: string }` on `Items/{QRCode}` to sync sold/delisted state across channels.
