# MarkIt FE/BE Review & Strategy Checkpoint

**Run Timestamp:** 2026-12-28 15:45 CT (Product & Architecture Strategist pass)  
**Branch:** `feature/facility-platform` (HEAD: `b8d1a4e`)  
**Working Tree (`git status -s`):** 44 paths in flight — 5 modified React components (`AccountingLedger.tsx`, `AppDesktopCompanion.tsx`, `FacilityPortal.tsx`, `TenantPayPass.tsx`, `ResellerPortal.tsx`), 5 paths in `mark-it/` (`agents.astro`, `api/agents.ts`, `api/agents-diff.ts`, `public/agents/`, `scripts/`), 33 paths in `markit-blueprint/` (`agent-activity-tree.md`, 5 `agent-log-*.md`, 4 `innovations-*.md`, `review-checkpoint-latest.md`, `lab/INDEX.md`, and 21 `lab/*-spec.md` files), plus `scratch/`.  
**Type Check (`npx tsc --noEmit --skipLibCheck` in `mark-it/`):** **PASS** (exit `0`, 0 errors)

---

## Top 3 Highest-ROI Innovations to Build Next

1. **Closed-Loop Delinquency Cure, Lien-to-`/shop` Auction & AR Dunning Engine (`AccountingLedger.tsx` + `/pay` + `/shop` + `FacilityPortal.tsx`)** ([innovations-admin.md](./innovations-admin.md) `13:30` & `14:30` + [innovations-owner.md](./innovations-owner.md) + [innovations-partner.md](./innovations-partner.md) `15:20`) — *Medium effort | Immediate cash recovery & NOI lift*
   - **Why build first:** Pure software with zero hardware CAPEX. Combining automated AR dunning (`1200` AR → `1000` Cash, cutting collection cycles `14 → <4` days toward a `≥ $25,000` cluster float buffer), automated late-stage smart-lockout/self-cure fees, and routing abandoned/lien inventory into `/shop` escrow (`4040`, `10–15%` recovery split + rent-credit retention) turns bad-debt write-offs into liquid recoveries (`≥ 85%` delinquent balance recovery, `+22%` NOI recovery).
2. **Dynamic Interchange Surcharge Routing & Automated `Model B`/`D` NRR Engine (`AccountingLedger.tsx` + `/pay` + `ResellerPortal.tsx`)** ([innovations-admin.md](./innovations-admin.md) `05:30`, `12:30`, `15:30` + [innovations-partner.md](./innovations-partner.md) `14:20`) — *Low-Medium effort | Core margin defense & NRR expansion*
   - **Why build second:** Protects payment and SaaS unit economics before scaling volume. Defends net processing spread at `≥ 115 bps` against rewards/AMEX card creep (`4010` vs `6040` via ACH cash-discount & tiered surcharging), enforces the `$49/mo` `Model B` wholesale floor vs. `$10k/mo` `Model D` waiver automatically (`4020` vs `6020`, `≥ 125%` NRR, `< 1.0%` churn), and automates multi-tier ISO territory commission splits (`+48%` partner conversion).
3. **Unified `GateControllerAdapter` + Self-Service Unit Swap, Proximity Move-In & Battery Guardian (`FacilityPortal.tsx` + `/app` + `/shop` + [lab/gate-api-adapter-spec.md](./lab/gate-api-adapter-spec.md))** ([innovations-owner.md](./innovations-owner.md) + [innovations-client.md](./innovations-client.md) + [lab/storage-core-optimization-spec.md](./lab/storage-core-optimization-spec.md)) — *Medium effort | Operational automation & `/shop` attach*
   - **Why build third:** One software adapter over existing PTI StorLogix, OpenTech CIA, and Nokē hardware (`gatePin`/`gatePinStatus` invariant + delta/batch sync) unlocks three high-margin flows without buying new physical hardware: gate-proximity move-in staging (`+24%` move-in velocity), `<60s` self-service unit swaps (`+31%` Vault Pro annual conversion), and 14-day predictive lock-battery alerts with 1-click `/shop` cartridge orders (`+18%` `/shop` battery sales).

*(Defer CAPEX/hardware-heavy or regulated underwriting specs—LiDAR drones, perimeter thermal/ANPR/Face-ID cameras, voice gate intercoms, autonomous forklifts, solar microgrids, edge surveillance masking, consumer split-deposit lending, tenant insurance risk pools, and property-tax appeals—until these three software + adapter pillars ship.)*

---

## Technical Risks to Watch

- **Unauthenticated & Unvalidated SSR APIs (`mark-it/src/pages/api/`):**
  - `agents-diff.ts` (`prerender = false`): executes `git` (`rev-parse`, `branch`, `status`, `diff`) and reads untracked files with no auth or dev-only guard.
  - `agents.ts` (`prerender = false`): reads `../markit-blueprint` from disk with no auth/dev gate and omits `innovations-partner.md` and `innovations-admin.md` from `innovations` (returning only `client` and `owner`).
  - `bot.ts` (`prerender = false`): validates `payload.prompt` only; `buildSystemPrompt` directly calls `context.vaultItems.slice(...)`, `context.units.slice(...)`, and `context.rentCreditBalance.toFixed(2)` without validating `payload.context` (500 crash risk), and `VALID_ROUTES` omits `/agents`.
- **Statutory Lien Compliance, Card Surcharging & Atomic Lock State:** Automated delinquency lockouts and lien-to-`/shop` auctions must enforce state notice/grace timelines and immutable audit trails; card surcharging must respect state-level restrictions; and unit swaps/lockouts require atomic Firestore + `GateControllerAdapter` rollbacks so partial failures never strand tenants.
- **Blueprint Drift, Duplicate Graph IDs & `tsc`-Only Blind Spots:** `44` uncommitted paths sit in `git status -s`. `markit-blueprint/lab/INDEX.md` indexes `10` of `21` `*-spec.md` files in `lab/`. `agent-activity-tree.md` has duplicate Mermaid IDs (`A18`–`A24`, `L8`–`L20`, `P16`) and duplicate lines (`21`–`47` / `147`–`168`); `innovations-partner.md` has duplicate `Dynamic CapEx` headings and an orphaned GPO bullet block; and `tsc --noEmit --skipLibCheck` does not verify `npm run build` (Astro SSR) or Firestore security rules.

---

## Key Product Lesson

> **Monetize operational friction points—delinquency recovery, card-mix spread, and unit transitions—with software before layering hardware CAPEX.**  
> Across the `13:00–15:30` passes, the highest-leverage wins turn existing cost centers (bad-debt auctions, rewards-card interchange drag, weekend move-in bottlenecks, and lockouts) into closed-loop `4010`/`4020`/`4030`/`4040` revenue on rails MarkIt already controls.
