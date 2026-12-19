# MarkIt Storage — Business Model, Pricing & Unit Economics Evaluation

**Purpose:** Evaluate how to price, pay workers, charge customers, and stack recurring + transactional revenue across MarkIt's **service**, **SaaS**, and **marketplace** layers—aligned with the existing models in `mark-it/src/lib/facilityEngine.ts` (`MODEL_A`–`MODEL_D`, `\$9.99/mo` Vault Pro, `5%` marketplace fee).

> **Note:** The service rates, worker payouts, and conversion assumptions below are **recommended benchmark ranges** for U.S. self-storage pilots (Midwest / South Central baseline like Tulsa, OK) — not live market guarantees. Validate with a 10–20 unit pilot before locking public pricing.

---

## 1. The 4-Layer Revenue Stack

MarkIt works best when **physical cataloging services act as a profitable acquisition wedge**, not just a one-off labor business:

```mermaid
flowchart TB
  L1["Layer 1: Cataloging & Organization Service (One-time cash + acquisition wedge)"]
  L2["Layer 2: Consumer & B2B SaaS (Vault Pro + Facility CRM Models A–D)"]
  L3["Layer 3: Per-Transaction & Escrow (Processing + Marketplace + Locker + Debt-Cure)"]
  L4["Layer 4: Ancillary / Ecosystem (Insurance, Supplies, Moving/Haul-Away Partners)"]
  L1 --> L2 --> L3 --> L4
```

**Strategic goal:** Every organized unit increases **Vault Pro attach rate**, **marketplace supply** (items flipped to Sell/Rent), and **rent-credit retention** (lower delinquency and longer tenant lifetime value).

---

## 2. Storage Unit Organization & Cataloging Service — Retail Pricing

### Core Tiered Pricing (Flat Base + Density Multiplier)

Flat pricing by **unit size** sells far better than open-ended hourly billing because customers hate surprise bills. Add a simple **density surcharge** (`+25%`–`+50%` or extra tote/hour cap) only when a unit is floor-to-ceiling packed.

| Unit Size | Typical Items / Totes | Est. Time (1 Worker) | **Light Catalog Only** *(QR tag + photo + digital vault, no repacking)* | **Full Organize & Catalog** *(sort, box/zone, QR tag, photo, AI valuation)* | **Estate / Liquidation Turnkey** *(organize + Sell/Rent listing + haul/donate triage)* |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`5×5`** *(25 sq ft)* | 8–15 totes | 1.5–2 hrs | **\$129** | **\$199** | **\$299** |
| **`5×10`** *(50 sq ft)* | 15–30 totes | 2.5–3.5 hrs | **\$199** | **\$299** | **\$449** |
| **`10×10`** *(100 sq ft)* | 30–55 totes | 4–5 hrs | **\$299** | **\$449** | **\$649** |
| **`10×15`** *(150 sq ft)* | 55–80 totes | 5.5–7 hrs | **\$399** | **\$599** | **\$849** |
| **`10×20+`** *(200+ sq ft)* | 80–120+ totes | 7–10 hrs *(2 workers recommended)* | **\$549** | **\$799–\$999** | **\$1,149+** |

* **Heavy-pack / hoist / attic-stack surcharge:** `+25%` for ceiling-high, disorganized loose piles, or `\$45/hr` after the quoted time cap (pre-approved by photo intake).
* **Over-cap QR stickers:** Include 25–100 printed MarkIt QR stickers per tier; charge **`\$15` per extra 25-sticker pack** (or bundle into supplies).

### High-Margin Add-Ons
| Add-On | Recommended Price | Why It Converts |
| :--- | :---: | :--- |
| **Heavy-Duty Tote Starter Bundle** *(e.g., 5 lidded bins + 100 QR labels)* | **\$65–\$85** *(~40% margin)* | Customers don't want to shop separately before the visit |
| **Marketplace Staging Pack** *(clean, multi-angle photos, comps, live `/shop` listing)* | **\$49–\$99** or **\$5/item** | Unlocks immediate cash / Rent Credits |
| **Haul-Away / Donation Drop** | **\$75–\$149** + dump fee pass-through | High willingness to pay on declutter/estate units |
| **Move-In Express Pair** *(partner facility upsell at lease signing)* | **\$49–\$79** *(light 15-min digital starter kit)* | Low-friction wedge to activate Vault Pro & QR habit day 1 |
| **Re-Visit / Quarterly Refresh** | **\$79–\$129** | Converts one-time job into recurring service revenue |

### How to Charge Customers (Billing Options)
1. **50% Deposit to Book / 50% on Digital Vault Delivery** *(recommended default)* — lowers no-shows and gives customers confidence that every QR tag and photo is delivered before final capture.
2. **"Pay Later from Proceeds" Option (Debt-Cure / Estate Hook):** For liquidation units with `>\$500` in marketable gear, charge a **\$99–\$149 upfront intake deposit** and deduct the balance from the first `/shop` payouts (zero risk if collateral covers it; cap at trusted/verified units).
3. **Facility-Bundled Lease Upsell:** Offer the first month of **Vault Pro (`\$9.99`) free** + `\$20–\$50` off cataloging when booked through a partner facility's lease flow (replaces paid ad CAC!).

---

## 3. Worker Pay Structure & Service Gross Margin

### Recommended Pay Model: Hybrid Base + Per-Completed-QR/Job Bonus
Pure hourly pay rewards moving slowly; pure piece-rate risks rushed, blurry photos. The sweet spot:

- **1099 Local Organizer / Contractor:** **`\$22–\$28/hr` effective**, paid as a **flat job payout** (`~35%–45%` of retail job price) + **`\$5–\$15` bonus** for 5-star photo/QR QA & zero missing tags.
- **W-2 Lead Organizer (if scaling dense metro routes):** **`\$20–\$26/hr` base** (plus payroll taxes/workers' comp `~18%–22%` burden) + **`\$0.25–\$0.40` per verified QR cataloged item** beyond target.
- **On-Site Facility Store Associate *(Strategic Unlock)*:** For partner facilities, pay the facility **`\$15–\$25` referral/bounty** OR let off-duty/authorized staff earn **`\$25–\$35/hr` task payouts** for **zero-travel** jobs (`Move-In Express`, `Staff Sealed Bin Pull`, `Smart Locker Drops`).

### Unit Economics Check — *Full Organize & Catalog Tier*

| Unit Size | Retail Price | Worker Pay *(flat/job)* | Supplies & QR Stickers *(est.)* | Card Fee *(~2.9% + \$0.30)* | Travel / Ops Buffer | **Gross Profit (\$)** | **Gross Margin (%)** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`5×5`** | **\$199** | \$65 *(~2 hrs @ \$32.50 eff.)* | \$12 | \$6.07 | \$15 | **\$100.93** | **50.7%** |
| **`5×10`** | **\$299** | \$105 *(~3 hrs @ \$35 eff.)* | \$18 | \$8.97 | \$20 | **\$147.03** | **49.2%** |
| **`10×10`** | **\$449** | \$165 *(~4.5 hrs @ \$36.67 eff.)* | \$25 | \$13.32 | \$25 | **\$220.68** | **49.1%** |
| **`10×15`** | **\$599** | \$225 *(~6.5 hrs @ \$34.62 eff.)* | \$32 | \$17.67 | \$30 | **\$294.33** | **49.1%** |
| **`10×20`** | **\$849** | \$330 *(2×4.5 hrs @ \$36.67 eff.)* | \$45 | \$24.92 | \$35 | **\$414.08** | **48.8%** |

**Target benchmark:** Keep **direct labor ≤ 38%–40% of retail price** and **total COGS ≤ 52%**, preserving **~48%–50% gross margin** to cover insurance, QA support, software, and customer acquisition.

---

## 4. SaaS Revenue Streams *(Aligned to `facilityEngine.ts`)*

### A. Consumer Subscriptions
| Plan | Price | What's Included | Strategic Role |
| :--- | :---: | :--- | :--- |
| **Free Vault** | **\$0/mo** | Up to 15–25 items, basic QR tagging, `Sell → Rent Credit` access | Viral acquisition & supply generation |
| **Vault Pro** *(already built)* | **\$9.99/mo** *(or \$99/yr)* | Unlimited items & totes, AI pricing comps, replacement-value insurance ledger, priority locker drop alerts, `Ask MarkIt Bot` full history | High-margin recurring consumer ARR |
| **Multi-Unit / Small Biz Pro** | **\$24.99–\$39.99/mo** | Multiple units/locations, contractor/team logins, CSV export, tax/depreciation & COGS ledger | Captures tradespeople, e-commerce sellers, staging companies |
| **Insurance / Appraisal Snapshot** *(one-time)* | **\$19–\$39/report** | Timestamped PDF inventory proof for renters/homeowners claims or divorce/estate attorneys | Pure-margin digital upsell |

### B. Facility / B2B CRM (`MODEL_A`–`MODEL_D` in `facilityEngine.ts`)
| Model | Facility Fee | VAR / Reseller Economics | Best Fit |
| :--- | :---: | :--- | :--- |
| **Model A · Free Trojan Horse** | **\$0/mo** | \$0 SaaS; residual on processing + Tenant Pro share | Fastest land-grab into independent sites |
| **Model B · Wholesale VAR** | **\$149–\$299/mo** *(set by VAR)* | MarkIt bills VAR **\$49/mo** wholesale; VAR keeps 100% markup | Established ISO/VAR gate dealers |
| **Model C · Direct Bill + Rev-Share** | **\$199/mo** *(direct)* | **40% recurring cut** (`\$79.60/mo`) to VAR + processing split | Direct-sales / mid-market chains |
| **Model D · Hybrid Waived** | **\$199/mo** *(waived at `≥\$10k/mo` vol)* | Processing + Tenant Pro + Marketplace flywheel | **Strongest default anchor** — easy "free if you use us for payments" pitch |

### C. B2B Add-On Modules
- **SMS / RCS Delinquency & Magic-Link Pack:** `\$29–\$49/mo` per site (or `\$0.03–\$0.05/msg` overage)
- **Smart Locker Software / Bay Telemetry Fee:** `\$15–\$25/bay/mo` (`\$60–\$100/mo` per 4-bay kiosk)
- **Regional Portfolio / HQ Analytics Seat:** `\$99/mo` extra for multi-site rollups (3+ properties)

---

## 5. Per-Transaction & Marketplace Revenue Generators

| Revenue Line | Recommended Pricing | Who Pays | Margin / Strategic Note |
| :--- | :---: | :---: | :--- |
| **Rent Credit Settlement** *(closed loop)* | **0% seller fee** | Nobody *(loss leader)* | Converts cash into locked-in facility rent; lowers churn & bad debt |
| **Marketplace Cash-Out Fee** *(when seller takes bank payout instead of rent credit)* | **6%–10% seller fee** *(current repo baseline: 5%)* | Seller | Steers sellers to `0%` Rent Credit while monetizing external liquidity |
| **Buyer Escrow & Protection Fee** | **3%–5% + \$1.99** *(cap or min \$2.99)* | Buyer | Covers Smart Locker escrow, dispute reserve, and payment processing |
| **Weekend Rental Fee** (`Fri–Mon`) | **10%–15% take rate** + optional `\$5–\$9` damage waiver | Renter / Owner split | High repeat frequency (coolers, drills, tents, AV gear) |
| **Payment Processing Residuals** *(unit rent on `/pay`)* | **ACH:** \$0–\$1.50 flat *(preferred)*<br>**Card:** `2.9% + \$0.30` (or surcharged convenience fee where legal) | Facility / Tenant *(jurisdiction-dependent)* | Steady monthly recurring basis points on total rent roll |
| **Concierge Smart Locker Pull** *(staff retrieves sealed bin from unit → loads locker)* | **\$9–\$15/pull** | Buyer or Seller | Split e.g. `\$5`–`\$8` to facility staff, `\$4`–`\$7` to MarkIt |
| **Debt-Cure / Lien Liquidation Fee** | **12%–15% of proceeds** *(or \$25 min)* | Past-due tenant (from sale proceeds) | Turns write-offs/auctions into positive recovery for facility + MarkIt |
| **Supplies & Affiliate Upsells** | Locks, totes, boxes, tenant protection insurance (`15%–25%` commission) | Tenant | Zero inventory risk when partner-fulfilled |

---

## 6. Illustrative Monthly Revenue Model

Conservative steady-state example anchored to the repo's seed facility size (**220 units, 90% occupied = 198 tenants**):

| Revenue Stream | Assumptions *(1 Facility — 198 Tenants)* | Monthly Est. |
| :--- | :--- | :---: |
| **Facility CRM SaaS** *(Model D blended)* | `\$0` if `≥\$10k` card volume (conservative baseline) | **\$0** *(or \$199 direct)* |
| **Payment Processing Net** *(MarkIt share)* | `\$18,420/mo` card vol × `0.35%` net residual *(after ISO split)* | **\$64** |
| **Vault Pro (`\$9.99/mo`)** | `18%` attach rate (`36` paying tenants) | **\$360** |
| **Marketplace Take Rate (`5%` blended)** | `\$2,400/mo` GMV (sales + weekend rentals) | **\$120** |
| **Smart Locker / Concierge Pull Fees** | `16` pulls × `\$5` MarkIt net | **\$80** |
| **Cataloging Service Gross Profit** | `6` jobs/mo × `\$200` avg gross profit *(net of labor/supplies)* | **\$1,200** |
| **Debt-Cure / Add-ons / Protection** | `2` cures + totes/insurance commissions | **\$180** |
| **Total Monthly Gross Profit Contribution** | **Per 1 Active Facility** | **~\$2,004/mo** *(**\$24k/yr**)* |

### Scaling Comparison (Same Conservative Per-Site Assumptions)
- **10 Facilities:** ~**\$20k/mo** gross profit (~**\$240k/yr**) — SaaS + Pro + Marketplace = `~\$8k/mo` recurring.
- **25 Facilities:** ~**\$50k/mo** gross profit (~**\$600k/yr**) — SaaS + Pro + Marketplace = `~\$20k/mo` recurring.
- **100 Facilities:** ~**\$200k/mo** gross profit (~**\$2.4M/yr**) — SaaS + Pro + Marketplace = `~\$80k/mo` recurring *(before AI/SMS upsells or increasing Vault Pro attach above 18%)*.

> **Biggest Profit Lever:** The **one-time cataloging service** covers worker payouts and acquisition early (`~\$1,200/mo` net per site), while **Vault Pro (`\$9.99/mo`) + Marketplace GMV + Processing + Locker software** compound into high-margin recurring ARR that scales without adding linear field labor.

---

## 7. Recommended Pilot Pricing Strategy (Next 60 Days)

1. **Test 3 Clean Service Tiers Only** (`5×5/5×10` **\$249**, `10×10` **\$449**, `10×15/10×20` **\$699**) to avoid decision fatigue.
2. **Track Real Minutes per Tote** across your first 10 jobs — if a `10×10` takes `6+` hrs instead of `4.5`, adjust price or cap included items before hiring more workers.
3. **Always Bundle 30–60 Days of Vault Pro (`\$9.99/mo`)** into every cataloging job (default opt-in renewal reminder) to prove long-term SaaS retention.
4. **Keep `0%` Fee on Rent Credit vs. `8%` on Cash-Out** so sellers feel rewarded for staying inside the facility ecosystem.
5. **Pilot One Revenue-Share With a Facility Manager** (`\$20` bounty per booked cataloging job + `\$7` per sealed Smart Locker pull) — this tests the zero-travel workforce model before building a large 1099 crew.

---

## 8. Key Pricing Decisions to Confirm

1. **Take-rate spread on `/shop`:** Raise cash-out seller fee from `5%` to **`8%`** (keeping Rent Credit at **`0%`**) to sharpen the incentive to apply proceeds to rent?
2. **Default B2B pricing model:** Anchor sales demos on **Model D (`\$199/mo`, waived at `≥\$10k/mo` volume)**?
3. **Service payout structure:** Start pilot workers on **flat `40%` job payout + `\$10` QA bonus** (capped hours protection)?
4. **Facility manager bounty:** Test a **`\$20` lease-signing / cataloging referral bounty** on the first pilot facility?

---

## 9. Trust, Liability & Chain-of-Custody Costs *(Theft & Damage Mitigation)*

Body cameras help deter theft and resolve disputes, but work best as **one layer inside a 4-layer trust shield**:

1. **Before Job:** Signed digital waiver (recording consent, damage cap, and excluded high-value items list: cash, jewelry, firearms, meds, heirlooms) + mandatory **360° Door-Open Walkthrough**.
2. **During Job:** **Doorway wide-angle tripod camera** (unobstructed view of everything entering/leaving the unit) + optional bodycam (**video-only by default** to avoid two-party/all-party audio consent risk) + **serialized tamper-evident QR tote seals** + facility gate PIN/CCTV correlation + **2-person rule** on high-value/estate jobs (`>\$1,000`).
3. **Worker Vetting & Payout Holdback:** ID + criminal background check (e.g., Checkr), zero-tolerance clause, and **`48–72 hr` payout holdback** until customer approves delivery in `/app` (preferring background-checked W-2 facility staff for on-site Smart Locker pulls).
4. **Insurance Stack (Critical):** Standard **General Liability does NOT cover worker theft**. Budget specifically for a **Fidelity / Employee Dishonesty Bond** (theft) + **Care, Custody & Control (CCC) / Bailee coverage** (accidental breakage).

### Estimated Per-Worker / Per-Job Trust Overhead *(Planning Estimates)*

| Cost Item | Typical Est. | Frequency | Impact on Unit Economics |
| :--- | :---: | :---: | :--- |
| **ID + Background Check** *(e.g., Checkr)* | **\$25–\$40** | One-time per worker | Amortizes to `<\$2/job` after 20 jobs |
| **Wide-Angle Tripod Cam + Mount** *(+ optional bodycam)* | **\$40–\$120** | One-time hardware kit | Durable reusable asset per worker |
| **Tamper-Evident Serialized QR Seals** | **\$0.15–\$0.35 / seal** | Per sealed tote | `~\$3–\$8` per `10×10` job (fits inside supplies budget) |
| **Cold Video Storage** *(Cloudflare R2 / S3, `30-day` auto-delete)* | **\$0.15–\$0.50 / job** | Per job *(10–20 GB HD)* | Negligible unless flagged for dispute hold |
| **Fidelity Bond + CCC / Bailee Insurance** | **Quote-dependent** | Annual / monthly *(scales with crew & payroll)* | Build **`2%–4%` risk reserve** per service job until policy quote is locked |

> **Margin Takeaway:** Adding tamper seals, cold video storage, and a risk reserve keeps the `48%–50%` service gross margin largely intact while unlocking a strong conversion differentiator (**"Bonded, Background-Checked & Video-Documented"**). Always have legal counsel review state-specific recording-consent waivers and liability caps before pilot launch.
