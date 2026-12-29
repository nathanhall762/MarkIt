# Gate Controller API Adapter Spec (`gatePin`-Preserving Architecture)

> **Status:** R&D Lab Spec / Prototype Contract (not yet wired into `mark-it/src/`)  
> **Scope:** Unified adapter layer for **PTI StorLogix (Cloud / On-Prem)**, **OpenTech Alliance INSOMNIAC CIA**, and **Nokē Smart Entry**  
> **Design Anchor:** Preserves MarkIt's separated `FacilityUnit.gatePin` and `FacilityUnit.gatePinStatus` model (`mark-it/src/types/facility.ts` & `mark-it/src/lib/platformStore.ts`)

---

## 1. Why This Spec Exists

In `platformStore.ts`, MarkIt already enforces a critical invariant on `recordPayment`, `toggleUnitGateLock`, and debt-cure flows:

- **`gatePin`** stores the canonical credential (`#1000`–`#999999`) independently of access state.
- **`gatePinStatus`** stores the human-readable access state (`"#4821 Active"`, `"Suspended (Overlocked)"`, `"Unassigned"`).

Overlocking suspends access **without** erasing or regenerating `gatePin`. Unlocking or recording a payment restores `"${gatePin} Active"`. Real gate hardware controllers diverge sharply in how they model credentials, locks, and offline sync—so this adapter layer normalizes all three vendors into one idempotent TypeScript contract that never clobbers `gatePin`.

---

## 2. Canonical Adapter Contract

```ts
import type { AuditLogEntry, DelinquencyRule, FacilityUnit } from '../../mark-it/src/types/facility';

export type GateVendorId = 'PTI_STORLOGIX' | 'OPENTECH_CIA' | 'NOKE_SMART_ENTRY' | 'SIMULATED_LOCAL';

export type GateSyncState = 'SYNCED' | 'PENDING_HARDWARE' | 'FAILED_RETRYABLE' | 'FAILED_TERMINAL';

export type GateAccessMode = 'ACTIVE' | 'OVERLOCKED' | 'UNASSIGNED';

export interface GateCredentialSnapshot {
  unitId: string;
  facilityId: string;
  vendor: GateVendorId;
  externalUnitRef: string;
  /** Canonical PIN formatted as `#\d{4,6}` when present; never cleared by overlock. */
  gatePin?: string;
  /** Normalized state mapped directly to MarkIt's `gatePinStatus`. */
  accessMode: GateAccessMode;
  gatePinStatus: string;
  /** Optional vendor-specific mobile/BLE key handle (e.g., Nokē Smart Entry). */
  mobileKeyId?: string;
  syncState: GateSyncState;
  lastSyncedAt: string;
}

export interface GateCommandContext {
  facilityId: string;
  actorName: string;
  actorRole: string;
  reason: 'MANUAL_LOCK' | 'MANUAL_UNLOCK' | 'PAYMENT_RESTORE' | 'MOVE_IN' | 'MOVE_OUT' | 'DELINQUENCY_RULE';
  idempotencyKey: string;
  ruleId?: DelinquencyRule['id'];
}

export interface GateCommandResult {
  ok: boolean;
  snapshot: GateCredentialSnapshot;
  auditEntry: Omit<AuditLogEntry, 'id' | 'timestamp'>;
  vendorRequestId?: string;
  errorCode?:
    | 'AUTH_FAILED'
    | 'SITE_OFFLINE'
    | 'UNIT_NOT_MAPPED'
    | 'PIN_COLLISION'
    | 'RATE_LIMITED'
    | 'VENDOR_ERROR';
  retryable: boolean;
  message?: string;
}

export interface GateControllerAdapter {
  readonly vendor: GateVendorId;

  /** Health probe for facility heartbeat & reseller onboarding checks. */
  ping(facilityId: string): Promise<{ online: boolean; latencyMs: number; firmware?: string }>;

  /** Pull current state for reconciliation without overwriting MarkIt `gatePin` unless vendor holds truth. */
  fetchUnitState(unit: FacilityUnit): Promise<GateCredentialSnapshot>;

  /** Assign or rotate a tenant keypad PIN on move-in (never called during overlock/restore). */
  provisionAccess(
    unit: FacilityUnit,
    pin: string,
    ctx: GateCommandContext
  ): Promise<GateCommandResult>;

  /** Suspend gate entry while preserving `unit.gatePin` verbatim. */
  suspendAccess(unit: FacilityUnit, ctx: GateCommandContext): Promise<GateCommandResult>;

  /** Restore gate entry using the preserved `unit.gatePin`. */
  restoreAccess(unit: FacilityUnit, ctx: GateCommandContext): Promise<GateCommandResult>;

  /** Revoke credentials on move-out. */
  revokeAccess(unit: FacilityUnit, ctx: GateCommandContext): Promise<GateCommandResult>;

  /** Optional webhook/event parser for door-forced, tailgating, or offline-reconnected events. */
  parseWebhook?(payload: unknown, headers: Record<string, string>): GateWebhookEvent | null;
}

export interface GateWebhookEvent {
  vendor: GateVendorId;
  facilityId: string;
  externalUnitRef?: string;
  type: 'ACCESS_GRANTED' | 'ACCESS_DENIED' | 'OVERLOCK_CONFIRMED' | 'CONTROLLER_OFFLINE' | 'CONTROLLER_ONLINE' | 'BATTERY_LOW';
  occurredAt: string;
  rawSummary: string;
}
```

### Status Mapping Helper (Matches `platformStore.ts`)

```ts
export function toGatePinStatus(mode: GateAccessMode, gatePin?: string): string {
  if (mode === 'UNASSIGNED') return 'Unassigned';
  if (mode === 'OVERLOCKED') return 'Suspended (Overlocked)';
  const normalized = gatePin?.startsWith('#') ? gatePin : gatePin ? `#${gatePin}` : undefined;
  return normalized ? `${normalized} Active` : 'Active';
}
```

---

## 3. Vendor Adapter Matrix

| Capability | PTI StorLogix | OpenTech INSOMNIAC CIA | Nokē Smart Entry |
|---|---|---|---|
| **Transport / Auth** | Cloud REST API (API Key / OAuth) or local site bridge agent for on-prem StorLogix | REST API + OAuth2 client credentials (site-scoped) | Cloud REST API + Bearer token + signed webhooks |
| **PIN Format** | Keypad numeric string (4–6 digits, strip leading `#` on wire) | Numeric access code (4–6 digits, strip leading `#` on wire) | App/BLE mobile credential primary; optional fallback keypad PIN where hardware supports |
| **Overlock Behavior** | Sets unit/tenant `LockedOut = true` / access group disabled; PIN field stays intact on controller | Sets gate/unit access flag `suspended` / delinquency hold; code remains retained | Revokes active unlock permission on smart lock/gate (`access_suspended`); preserves `mobileKeyId` + fallback PIN |
| **Restore Behavior** | Clears lockout flag (`LockedOut = false`); verifies existing PIN matches `unit.gatePin` | Removes delinquency hold; code reactivates immediately | Re-enables `mobileKeyId` + fallback PIN in cloud & syncs to gateway |
| **Offline Handling** | On-prem panels buffer last-known state; queue mutations as `PENDING_HARDWARE` | Edge gateway caches schedules; webhook notifies reconnect | BLE locks enforce cached permissions via tenant phone; battery telemetry via gateway |
| **Special Events** | Keypad deny, door ajar, anti-passback | Gate forced, after-hours deny, kiosk tie-in | Smart lock tamper, `BATTERY_LOW`, BLE unlock audit |

---

## 4. State Machine & `gatePin` Preservation Rules

```text
  UNASSIGNED ──provisionAccess(pin)──► ACTIVE ("#4821 Active", gatePin="#4821")
      ▲                                  │   ▲
      │                                  │   │
  revokeAccess()                suspendAccess()   restoreAccess()
      │                       (keeps gatePin!)   (uses gatePin!)
      │                                  ▼   │
      └────────────────────────────── OVERLOCKED ("Suspended (Overlocked)", gatePin="#4821")
```

**Hard Invariants:**
1. **`suspendAccess` must never mutate `gatePin`:** Only `accessMode` (`OVERLOCKED`) and `gatePinStatus` (`"Suspended (Overlocked)"`) change.
2. **`restoreAccess` must assert `unit.gatePin` exists:** If missing, fall back to regex extraction from `gatePinStatus` (`/#\d{4,6}/`) before refusing with `UNIT_NOT_MAPPED`. Never silently mint a random PIN during payment unlock.
3. **Idempotency first:** Every command passes `idempotencyKey` (e.g., `${facilityId}:${unitId}:${reason}:${timestampBucket}`) so webhook retries or double-clicks in `UnitInspector` never cause duplicate audit rows or lock-state flapping.
4. **Optimistic local state, explicit hardware sync:** If a site controller is offline, store `syncState: 'PENDING_HARDWARE'` and retry with exponential backoff; do **not** block `recordPayment` from marking the tenant paid.
5. **No secrets in frontend state:** API keys, OAuth secrets, and webhook signing secrets live server-side (future `/api/gate/*` endpoints), never in `platformStore.ts` Zustand `persist`.

---

## 5. Facility Config & Rollout Path

Add an optional config block on `Facility` (deferred until integration phase):

```ts
export interface FacilityGateConfig {
  vendor: GateVendorId;
  externalSiteId: string;
  unitMapSource: 'UNIT_NUMBER' | 'CUSTOM_TABLE';
  autoSyncOnPayment: boolean;
  autoSyncOnDelinquencyRule: boolean;
  webhookEnabled: boolean;
  lastHeartbeatAt?: string;
}
```

### Recommended Implementation Phases
1. **Phase 0 (Today — Zero Risk):** Implement `SimulatedLocalAdapter` wrapping current `platformStore.ts` logic behind `GateControllerAdapter` so `UnitInspector.tsx` and `recordPayment` speak the unified contract.
2. **Phase 1 (Read-Only Reconciliation):** Add server-side `/api/gate/health` and `fetchUnitState` to compare vendor state vs. MarkIt `gatePin`/`gatePinStatus` and flag drift in `AdminPortal` / `FacilityPortal`.
3. **Phase 2 (Write Commands + Retry Queue):** Wire `suspendAccess` / `restoreAccess` for **one pilot vendor first** (recommended: OpenTech CIA or PTI StorLogix Cloud, matching existing VAR installer relationships).
4. **Phase 3 (Webhooks + Nokē BLE):** Add signed webhook receiver feeding `AuditLogEntry` (`category: 'GATE'`) and surface `BATTERY_LOW` / `CONTROLLER_OFFLINE` badges in the Daily Activity Strip.

---

## 6. Minimal Test Checklist (Before Enabling Live Writes)

- [ ] `suspendAccess` followed by `restoreAccess` returns exact original `gatePin` across all 3 vendors.
- [ ] `recordPayment` while controller is offline still marks unit `Occupied` and enqueues `PENDING_HARDWARE` retry.
- [ ] Duplicate `idempotencyKey` returns cached `GateCommandResult` with zero duplicate vendor calls or audit entries.
- [ ] PIN normalization strips `#` for vendor wire payloads and restores `#` in `FacilityUnit.gatePin`.
- [ ] `PIN_COLLISION` surfaces an actionable error in `UnitInspector` without overwriting another tenant's unit.
