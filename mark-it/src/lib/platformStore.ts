import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AuditLogEntry,
  BillingModelId,
  ConciergeLockerTicket,
  DealStage,
  DelinquencyRule,
  Facility,
  FacilityUnit,
  OperatorRole,
  PartnerDealRegistration,
  ResellerPartner,
  SiteCalibration,
} from '../types/facility';
import {
  BILLING_MODEL_BADGES,
  DEFAULT_DELINQUENCY_RULES,
  SEED_AUDIT_LOGS,
  SEED_DEAL_REGISTRATIONS,
  SEED_FACILITIES,
  SEED_LOCKER_TICKETS,
  SEED_RESELLERS,
  SEED_UNITS,
  createStarterUnitsForFacility,
} from './facilityEngine';

function nowStamp(): string {
  return new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneDefaultRules(managedByOverride?: DelinquencyRule['managedBy']): DelinquencyRule[] {
  return DEFAULT_DELINQUENCY_RULES.map((r) => ({
    ...r,
    managedBy: managedByOverride ?? r.managedBy,
  }));
}

function buildInitialFacilityRules(): Record<string, DelinquencyRule[]> {
  const map: Record<string, DelinquencyRule[]> = {};
  for (const f of SEED_FACILITIES) {
    map[f.id] = cloneDefaultRules();
  }
  return map;
}

function buildInitialVarRules(): Record<string, DelinquencyRule[]> {
  const map: Record<string, DelinquencyRule[]> = {};
  for (const v of SEED_RESELLERS) {
    map[v.id] = cloneDefaultRules('VAR Default');
  }
  return map;
}

export interface LeaseUpdatePayload {
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
  monthlyRent: number;
  streetRate: number;
  autopayEnabled: boolean;
  paidThrough: string;
  gatePinStatus: string;
  protectionPlan: string;
}

export interface NewDealInput {
  resellerId: string;
  facilityName: string;
  brand: string;
  city: string;
  totalUnits: number;
  estMonthlyVolume: number;
  proposedModel: BillingModelId;
  proposedRetailPrice: number;
  salesRep: string;
}

interface PlatformState {
  facilities: Facility[];
  units: FacilityUnit[];
  resellers: ResellerPartner[];
  facilityRules: Record<string, DelinquencyRule[]>;
  varDefaultRules: Record<string, DelinquencyRule[]>;
  lockerTickets: ConciergeLockerTicket[];
  dealRegistrations: PartnerDealRegistration[];
  auditLogs: AuditLogEntry[];
  operatorRole: OperatorRole;
  operatorScope: 'SINGLE_SITE' | 'PORTFOLIO';
  selectedFacilityId: string;
  activeResellerId: string;

  setOperatorRole: (role: OperatorRole) => void;
  setOperatorScope: (scope: 'SINGLE_SITE' | 'PORTFOLIO') => void;
  setSelectedFacilityId: (facilityId: string) => void;
  setActiveResellerId: (resellerId: string) => void;
  hydrateFirestoreFacilities: (facilities: Facility[], units?: FacilityUnit[]) => void;

  saveLease: (unitId: string, leaseData: LeaseUpdatePayload, isNewMoveIn: boolean) => void;
  vacateUnit: (unitId: string) => void;
  recordPayment: (unitId: string, waiveLateFee: boolean) => void;
  toggleUnitGateLock: (unitId: string) => void;
  toggleUnitAutopay: (unitId: string) => void;
  setUnitPastDue: (unitId: string) => void;
  sendTenantNotice: (unitId: string, channel: 'SMS' | 'Email' | 'Both') => void;
  importCsvUnits: (facilityId: string, importedUnits: FacilityUnit[], vendorName: string) => void;
  saveFacilityCalibration: (facilityId: string, cal: SiteCalibration) => void;
  setFacilityRules: (facilityId: string, rules: DelinquencyRule[], sourceLabel: string) => void;
  advanceLockerTicket: (ticketId: string) => void;

  saveFacilityContract: (facilityId: string, patch: Partial<Facility>) => void;
  applyGlobalBillingModel: (modelId: BillingModelId) => void;
  provisionFacility: (facility: Facility, createStarterUnits: boolean) => void;
  onboardReseller: (reseller: ResellerPartner) => void;

  updateResellerSettings: (resellerId: string, patch: Partial<ResellerPartner>) => void;
  saveVarTemplate: (resellerId: string, rules: DelinquencyRule[]) => void;
  pushVarTemplateToFacilities: (resellerId: string, facilityIds: string[]) => void;
  registerPartnerDeal: (dealInput: NewDealInput) => void;
  advancePartnerDeal: (dealId: string) => DealStage | null;

  createMarketplaceLockerOrder: (
    facilityId: string,
    unitNumber: string,
    orderRef?: string,
  ) => ConciergeLockerTicket;
  payUnitViaTenantPass: (
    unitId: string,
    creditUsed: number,
    cardPaid: number,
  ) => void;

  resetDemoPlatform: () => void;
}

const ROLE_DISPLAY: Record<OperatorRole, string> = {
  REGIONAL_MANAGER: 'Regional Manager',
  STORE_ASSOCIATE: 'Store Associate',
};

const DEAL_STAGE_ORDER: DealStage[] = [
  'LEAD',
  'DEAL_REGISTERED',
  'MID_UNDERWRITING',
  'PMS_IMPORTED',
  'GATE_LINKED',
  'LIVE',
];

export const usePlatformStore = create<PlatformState>()(
  persist(
    (set, get) => ({
      facilities: SEED_FACILITIES,
      units: SEED_UNITS,
      resellers: SEED_RESELLERS,
      facilityRules: buildInitialFacilityRules(),
      varDefaultRules: buildInitialVarRules(),
      lockerTickets: SEED_LOCKER_TICKETS,
      dealRegistrations: SEED_DEAL_REGISTRATIONS,
      auditLogs: SEED_AUDIT_LOGS,
      operatorRole: 'REGIONAL_MANAGER',
      operatorScope: 'SINGLE_SITE',
      selectedFacilityId: SEED_FACILITIES[0].id,
      activeResellerId: SEED_RESELLERS[0].id,

      setOperatorRole: (role) => set({ operatorRole: role }),
      setOperatorScope: (scope) => set({ operatorScope: scope }),
      setSelectedFacilityId: (facilityId) => set({ selectedFacilityId: facilityId }),
      setActiveResellerId: (resellerId) => set({ activeResellerId: resellerId }),

      hydrateFirestoreFacilities: (facilities, units) =>
        set((s) => ({
          facilities: facilities.length ? facilities : s.facilities,
          selectedFacilityId: facilities.length ? facilities[0].id : s.selectedFacilityId,
          units: units && units.length ? units : s.units,
        })),

      saveLease: (unitId, leaseData, isNewMoveIn) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  ...leaseData,
                  status:
                    u.status === 'Past Due' && !isNewMoveIn
                      ? u.status
                      : ('Occupied' as const),
                }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'LEASE',
            summary: isNewMoveIn
              ? `Moved in ${leaseData.tenantName} to Unit ${target.unitNumber} at $${leaseData.monthlyRent}/mo (Gate ${leaseData.gatePinStatus}).`
              : `Updated lease terms for Unit ${target.unitNumber} (${leaseData.tenantName}, $${leaseData.monthlyRent}/mo).`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      vacateUnit: (unitId) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const prevTenant = target.tenantName;
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  status: 'Vacant' as const,
                  tenantName: 'Available for Lease',
                  tenantEmail: '—',
                  tenantPhone: '—',
                  gatePinStatus: 'Unassigned',
                  autopayEnabled: false,
                  paidThrough: '—',
                  protectionPlan: 'Unassigned',
                  monthlyRent: u.streetRate,
                }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'LEASE',
            summary: `Completed move-out for Unit ${target.unitNumber} (${prevTenant}); gate PIN revoked & unit reset to street rate ($${target.streetRate}/mo).`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      recordPayment: (unitId, waiveLateFee) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const wasLocked =
            target.gatePinStatus.toLowerCase().includes('suspended') ||
            target.gatePinStatus.toLowerCase().includes('overlock');
          const existingCode =
            target.gatePin ||
            (target.gatePinStatus.match(/#\d{4,6}/)?.[0] ??
              `#${Math.floor(1000 + Math.random() * 8999)}`);
          const restoredPin = wasLocked
            ? `${existingCode} Active`
            : target.gatePinStatus;
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  status: 'Occupied' as const,
                  gatePin: existingCode,
                  gatePinStatus: restoredPin,
                  paidThrough: 'Dec 31, 2026',
                }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'PAYMENT',
            summary: `Recorded $${target.monthlyRent}.00 payment for Unit ${target.unitNumber} (${target.tenantName})${waiveLateFee ? ' with Late Fee Waived' : ''}${wasLocked ? '; gate unlocked' : ''}.`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      toggleUnitGateLock: (unitId) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const isLocked =
            target.gatePinStatus.toLowerCase().includes('suspended') ||
            target.gatePinStatus.toLowerCase().includes('overlock');
          const existingCode =
            target.gatePin ||
            (target.gatePinStatus.match(/#\d{4,6}/)?.[0] ??
              `#${Math.floor(1000 + Math.random() * 8999)}`);
          const nextPin = isLocked
            ? `${existingCode} Active`
            : 'Suspended (Overlocked)';
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? { ...u, gatePin: existingCode, gatePinStatus: nextPin }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'GATE',
            summary: isLocked
              ? `Manually unlocked gate keypad PIN (${nextPin}) for Unit ${target.unitNumber}.`
              : `Suspended gate keypad access (Overlocked) for Unit ${target.unitNumber}.`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      toggleUnitAutopay: (unitId) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const nextAuto = !target.autopayEnabled;
          const nextUnits = s.units.map((u) =>
            u.id === unitId ? { ...u, autopayEnabled: nextAuto } : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'PAYMENT',
            summary: `${nextAuto ? 'Enabled' : 'Disabled'} monthly AutoPay on Unit ${target.unitNumber}.`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      setUnitPastDue: (unitId) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  status: 'Past Due' as const,
                  autopayEnabled: false,
                }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'PAYMENT',
            summary: `Flagged Unit ${target.unitNumber} (${target.tenantName}) as Past Due.`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      sendTenantNotice: (unitId, channel) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'NOTICE',
            summary: `Dispatched ${channel} payment link ($${target.monthlyRent}.00) to ${target.tenantName} for Unit ${target.unitNumber}.`,
          };
          return {
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      importCsvUnits: (facilityId, importedUnits, vendorName) =>
        set((s) => {
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'IMPORT',
            summary: `Imported ${importedUnits.length} units from ${vendorName} into floor plan & rent roll.`,
          };
          return {
            units: [...s.units, ...importedUnits],
            facilities: s.facilities.map((f) =>
              f.id === facilityId
                ? { ...f, lastPmsSync: `Just now (${vendorName.split(' ')[0]})` }
                : f,
            ),
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      saveFacilityCalibration: (facilityId, cal) =>
        set((s) => ({
          facilities: s.facilities.map((f) =>
            f.id === facilityId ? { ...f, siteCalibration: cal } : f,
          ),
        })),

      setFacilityRules: (facilityId, rules, sourceLabel) =>
        set((s) => {
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId,
            actorName: sourceLabel,
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'GATE',
            summary: `Updated past-due & gate lockout schedule (${rules.length} automation rules).`,
          };
          return {
            facilityRules: {
              ...s.facilityRules,
              [facilityId]: rules,
            },
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      advanceLockerTicket: (ticketId) =>
        set((s) => {
          const target = s.lockerTickets.find((t) => t.id === ticketId);
          if (!target) return s;
          let nextStatus = target.status;
          let nextPin = target.pickupPinMasked;
          let summary = '';
          if (target.status === 'AWAITING_DROP') {
            nextStatus = 'LOCKER_SEALED_BUYER_NOTIFIED';
            nextPin = `#••${Math.floor(10 + Math.random() * 89)}`;
            summary = `Sealed Locker ${target.lockerId} for Unit ${target.unitNumber} (${target.escrowOrderRef}) and texted pickup PIN to buyer.`;
          } else if (target.status === 'LOCKER_SEALED_BUYER_NOTIFIED') {
            nextStatus = 'PICKED_UP';
            nextPin = 'Released';
            summary = `Buyer retrieved sealed parcel from Locker ${target.lockerId} (${target.escrowOrderRef}); escrow payout released.`;
          } else {
            return s;
          }
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: ROLE_DISPLAY[s.operatorRole],
            actorRole: ROLE_DISPLAY[s.operatorRole],
            category: 'LOCKER',
            summary,
          };
          return {
            lockerTickets: s.lockerTickets.map((t) =>
              t.id === ticketId
                ? { ...t, status: nextStatus, pickupPinMasked: nextPin }
                : t,
            ),
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      saveFacilityContract: (facilityId, patch) =>
        set((s) => {
          const prevFac = s.facilities.find((f) => f.id === facilityId);
          if (!prevFac) return s;
          const badge =
            patch.billingModel && BILLING_MODEL_BADGES[patch.billingModel]
              ? BILLING_MODEL_BADGES[patch.billingModel].shortLabel
              : undefined;
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId,
            actorName: 'MarkIt HQ / Channel Admin',
            actorRole: 'Admin',
            category: 'BILLING',
            summary: `Saved contract update for ${prevFac.city}${badge ? ` → ${badge}` : ''}${patch.customRetailPrice !== undefined ? ` (Retail $${patch.customRetailPrice ?? 'Default'}/mo)` : ''}.`,
          };
          return {
            facilities: s.facilities.map((f) =>
              f.id === facilityId ? { ...f, ...patch } : f,
            ),
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      applyGlobalBillingModel: (modelId) =>
        set((s) => {
          const badge = BILLING_MODEL_BADGES[modelId].shortLabel;
          const entries: AuditLogEntry[] = s.facilities.map((f) => ({
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: f.id,
            actorName: 'MarkIt HQ SuperAdmin',
            actorRole: 'HQ Admin',
            category: 'BILLING',
            summary: `Bulk portfolio contract transition → ${badge}.`,
          }));
          return {
            facilities: s.facilities.map((f) => ({ ...f, billingModel: modelId })),
            auditLogs: [...entries, ...s.auditLogs],
          };
        }),

      provisionFacility: (facility, createStarterUnits) =>
        set((s) => {
          const starterUnits = createStarterUnits
            ? createStarterUnitsForFacility(facility.id)
            : [];
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: facility.id,
            actorName: 'MarkIt HQ Provisioning',
            actorRole: 'HQ Admin',
            category: 'BILLING',
            summary: `Provisioned new facility "${facility.name}" (${facility.city}) with ${starterUnits.length} starter map units.`,
          };
          return {
            facilities: [...s.facilities, facility],
            units: [...s.units, ...starterUnits],
            facilityRules: {
              ...s.facilityRules,
              [facility.id]: cloneDefaultRules(),
            },
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      onboardReseller: (reseller) =>
        set((s) => ({
          resellers: [...s.resellers, reseller],
          varDefaultRules: {
            ...s.varDefaultRules,
            [reseller.id]: cloneDefaultRules('VAR Default'),
          },
        })),

      updateResellerSettings: (resellerId, patch) =>
        set((s) => ({
          resellers: s.resellers.map((r) =>
            r.id === resellerId ? { ...r, ...patch } : r,
          ),
        })),

      saveVarTemplate: (resellerId, rules) =>
        set((s) => ({
          varDefaultRules: {
            ...s.varDefaultRules,
            [resellerId]: rules.map((r) => ({ ...r, managedBy: 'VAR Default' })),
          },
        })),

      pushVarTemplateToFacilities: (resellerId, facilityIds) =>
        set((s) => {
          const varPartner = s.resellers.find((r) => r.id === resellerId);
          const template =
            s.varDefaultRules[resellerId] || cloneDefaultRules('VAR Default');
          const nextFacilityRules = { ...s.facilityRules };
          const newLogs: AuditLogEntry[] = [];
          for (const fid of facilityIds) {
            nextFacilityRules[fid] = template.map((r) => ({
              ...r,
              managedBy: 'VAR Default',
            }));
            newLogs.push({
              id: makeId('aud'),
              timestamp: nowStamp(),
              facilityId: fid,
              actorName: varPartner?.name || 'Partner VAR',
              actorRole: 'VAR Template Push',
              category: 'GATE',
              summary: `Applied VAR Default Gate & Delinquency Template (${template[0]?.daysLate ?? 5}+ day lockout policy).`,
            });
          }
          return {
            facilityRules: nextFacilityRules,
            auditLogs: [...newLogs, ...s.auditLogs],
          };
        }),

      registerPartnerDeal: (dealInput) =>
        set((s) => {
          const newDeal: PartnerDealRegistration = {
            id: `DEAL-${Math.floor(810 + Math.random() * 180)}`,
            ...dealInput,
            stage: 'DEAL_REGISTERED',
            createdAt: 'Today',
          };
          return {
            dealRegistrations: [newDeal, ...s.dealRegistrations],
          };
        }),

      advancePartnerDeal: (dealId) => {
        const s = get();
        const deal = s.dealRegistrations.find((d) => d.id === dealId);
        if (!deal) return null;
        const idx = DEAL_STAGE_ORDER.indexOf(deal.stage);
        if (idx < 0 || idx >= DEAL_STAGE_ORDER.length - 1) return deal.stage;
        const nextStage = DEAL_STAGE_ORDER[idx + 1];

        set((curr) => {
          const nextDeals = curr.dealRegistrations.map((d) =>
            d.id === dealId ? { ...d, stage: nextStage } : d,
          );
          if (nextStage !== 'LIVE') {
            return { dealRegistrations: nextDeals };
          }
          const alreadyExists = curr.facilities.some(
            (f) => f.name.toLowerCase() === deal.facilityName.toLowerCase(),
          );
          if (alreadyExists) {
            return { dealRegistrations: nextDeals };
          }
          const newFacId = `${deal.city
            .split(',')[0]
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
          const varObj = curr.resellers.find((r) => r.id === deal.resellerId);
          const varTemplate =
            curr.varDefaultRules[deal.resellerId] ||
            cloneDefaultRules('VAR Default');

          const newFacility: Facility = {
            id: newFacId,
            name: deal.facilityName,
            brand: deal.brand,
            city: deal.city,
            region: varObj?.region || 'Partner Territory',
            lat: 35.4676,
            lng: -97.5164,
            resellerId: deal.resellerId,
            billingModel: deal.proposedModel,
            customRetailPrice:
              deal.proposedModel === 'MODEL_B_WHOLESALE_VAR_MARKUP'
                ? deal.proposedRetailPrice
                : null,
            monthlyCardVolume: deal.estMonthlyVolume,
            totalUnits: deal.totalUnits,
            occupiedUnits: Math.round(deal.totalUnits * 0.86),
            midStatus: 'LIVE_TSYS',
            stripeConnectActive: true,
            lastPmsSync: 'Just onboarded (CSV)',
            lockerHeartbeat: 'ONLINE',
            tenantProCount: 12,
            monthlyMarketplaceGmv: 1800,
          };
          const starterUnits = createStarterUnitsForFacility(newFacId);
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: newFacId,
            actorName: varObj?.name || 'VAR Boarding',
            actorRole: 'Channel Onboarding',
            category: 'BILLING',
            summary: `Promoted deal ${deal.id} (${deal.facilityName}) to LIVE with TSYS MID & VAR default gate rules.`,
          };
          return {
            dealRegistrations: nextDeals,
            facilities: [...curr.facilities, newFacility],
            units: [...curr.units, ...starterUnits],
            facilityRules: {
              ...curr.facilityRules,
              [newFacId]: varTemplate.map((r) => ({ ...r })),
            },
            auditLogs: [entry, ...curr.auditLogs],
          };
        });

        return nextStage;
      },

      createMarketplaceLockerOrder: (facilityId, unitNumber, orderRef) => {
        const s = get();
        const bays: ConciergeLockerTicket['lockerId'][] = [
          'L-01',
          'L-02',
          'L-03',
          'L-04',
        ];
        const busyBays = new Set(
          s.lockerTickets
            .filter(
              (t) => t.facilityId === facilityId && t.status !== 'PICKED_UP',
            )
            .map((t) => t.lockerId),
        );
        const openBay = bays.find((b) => !busyBays.has(b)) || 'L-03';
        const ticket: ConciergeLockerTicket = {
          id: makeId('lck'),
          facilityId,
          unitNumber: unitNumber || 'B-104',
          lockerId: openBay,
          handoffMode: 'TENANT_SELF_DROP',
          status: 'AWAITING_DROP',
          pickupPinMasked: 'Pending Seal',
          slaDue: 'Today • 6:00 PM',
          escrowOrderRef:
            orderRef || `ESC-${Math.floor(9100 + Math.random() * 899)}`,
        };
        const entry: AuditLogEntry = {
          id: makeId('aud'),
          timestamp: nowStamp(),
          facilityId,
          actorName: 'Marketplace Escrow',
          actorRole: 'Zero-Knowledge Handoff',
          category: 'LOCKER',
          summary: `Reserved Smart Locker ${ticket.lockerId} for Unit ${ticket.unitNumber} (${ticket.escrowOrderRef}).`,
        };
        set((curr) => ({
          lockerTickets: [ticket, ...curr.lockerTickets],
          auditLogs: [entry, ...curr.auditLogs],
        }));
        return ticket;
      },

      payUnitViaTenantPass: (unitId, creditUsed, cardPaid) =>
        set((s) => {
          const target = s.units.find((u) => u.id === unitId);
          if (!target) return s;
          const wasLocked =
            target.gatePinStatus.toLowerCase().includes('suspended') ||
            target.gatePinStatus.toLowerCase().includes('overlock');
          const existingCode =
            target.gatePin ||
            (target.gatePinStatus.match(/#\d{4,6}/)?.[0] ??
              `#${Math.floor(1000 + Math.random() * 8999)}`);
          const restoredPin = wasLocked
            ? `${existingCode} Active`
            : target.gatePinStatus;
          const nextUnits = s.units.map((u) =>
            u.id === unitId
              ? {
                  ...u,
                  status: 'Occupied' as const,
                  gatePin: existingCode,
                  gatePinStatus: restoredPin,
                  paidThrough: 'Dec 31, 2026',
                }
              : u,
          );
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: nowStamp(),
            facilityId: target.facilityId,
            actorName: target.tenantName,
            actorRole: 'Tenant /pay Pass',
            category: 'PAYMENT',
            summary: `Tenant paid $${cardPaid.toFixed(2)} via /pay pass${creditUsed > 0 ? ` + $${creditUsed.toFixed(2)} /shop rent credit` : ''} for Unit ${target.unitNumber}${wasLocked ? `; gate auto-unlocked (${restoredPin})` : ''}.`,
          };
          return {
            units: nextUnits,
            auditLogs: [entry, ...s.auditLogs],
          };
        }),

      resetDemoPlatform: () =>
        set({
          facilities: SEED_FACILITIES,
          units: SEED_UNITS,
          resellers: SEED_RESELLERS,
          facilityRules: buildInitialFacilityRules(),
          varDefaultRules: buildInitialVarRules(),
          lockerTickets: SEED_LOCKER_TICKETS,
          dealRegistrations: SEED_DEAL_REGISTRATIONS,
          auditLogs: SEED_AUDIT_LOGS,
          operatorRole: 'REGIONAL_MANAGER',
          operatorScope: 'SINGLE_SITE',
          selectedFacilityId: SEED_FACILITIES[0].id,
          activeResellerId: SEED_RESELLERS[0].id,
        }),
    }),
    {
      name: 'markit-enterprise-platform-v1',
    },
  ),
);
