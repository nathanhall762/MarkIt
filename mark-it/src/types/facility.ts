export type BillingModelId =
  | 'MODEL_A_FREE_TROJAN_HORSE'
  | 'MODEL_B_WHOLESALE_VAR_MARKUP'
  | 'MODEL_C_DIRECT_BILL_VAR_REVSHARE'
  | 'MODEL_D_HYBRID_WAIVED';

export type UnitOccupancyStatus = 'Occupied' | 'Vacant' | 'Past Due';

export type OperatorRole = 'REGIONAL_MANAGER' | 'STORE_ASSOCIATE';

export type MidRailStatus =
  | 'LIVE_TSYS'
  | 'LIVE_FISERV'
  | 'UNDERWRITING'
  | 'PENDING_BOARDING';

export type DealStage =
  | 'LEAD'
  | 'DEAL_REGISTERED'
  | 'MID_UNDERWRITING'
  | 'PMS_IMPORTED'
  | 'GATE_LINKED'
  | 'LIVE';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface BuildingTrace {
  buildingId: string;
  label: string;
  vertices: LatLngPoint[];
}

export interface SiteCalibration {
  lat: number;
  lng: number;
  rotation: number;
  scale: number;
  opacity: number;
  traces?: Record<string, BuildingTrace>;
}

export interface Facility {
  id: string;
  name: string;
  brand: string;
  city: string;
  region?: string;
  address?: string;
  lat: number;
  lng: number;
  resellerId: string | null;
  billingModel: BillingModelId | null;
  customRetailPrice?: number | null;
  monthlyCardVolume: number;
  totalUnits: number;
  occupiedUnits: number;
  midStatus?: MidRailStatus;
  stripeConnectActive?: boolean;
  lastPmsSync?: string;
  lockerHeartbeat?: 'ONLINE' | 'DEGRADED' | 'NOT_INSTALLED';
  tenantProCount?: number;
  monthlyMarketplaceGmv?: number;
  authorizedEmails?: string[];
  siteCalibration?: SiteCalibration;
}

export interface FacilityUnit {
  id: string;
  facilityId: string;
  building: string;
  floor?: number;
  unitNumber: string;
  sizeCode: string;
  sqft: number;
  unitType: string;
  status: UnitOccupancyStatus;
  tenantName: string;
  tenantEmail: string;
  tenantPhone: string;
  gatePin?: string;
  gatePinStatus: string;
  monthlyRent: number;
  streetRate: number;
  autopayEnabled: boolean;
  paidThrough: string;
  protectionPlan: string;
}

export interface ResellerPartner {
  id: string;
  name: string;
  region: string;
  processingRevSharePct: number;
  wholesaleFloor: number;
  retailPrice: number;
  authorizedModels?: BillingModelId[];
  subAgentSplitPct?: number;
  defaultRepName?: string;
  contactEmail?: string;
}

export interface EconomicsBreakdown {
  facilitySaasFee: number;
  effectiveRetailPrice: number;
  resellerSaasCut: number;
  markitSaasCut: number;
  resellerProcCut: number;
  markitProcCut: number;
  tenantProRevenue: number;
  marketplaceFeeRevenue: number;
  markitCoreTotal: number;
  markitFullStackTotal: number;
  resellerTotal: number;
  markitTotal: number;
  note: string;
}

export interface DelinquencyRule {
  id: string;
  title: string;
  daysLate: number;
  sendSms: boolean;
  sendEmail: boolean;
  autoRun: boolean;
  autoLockGate: boolean;
  managedBy: 'Operator' | 'VAR Default' | 'Operator / VAR';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  facilityId: string;
  actorName: string;
  actorRole: string;
  category:
    | 'LEASE'
    | 'PAYMENT'
    | 'GATE'
    | 'NOTICE'
    | 'BILLING'
    | 'IMPORT'
    | 'LOCKER';
  summary: string;
}

export interface ConciergeLockerTicket {
  id: string;
  facilityId: string;
  unitNumber: string;
  lockerId: 'L-01' | 'L-02' | 'L-03' | 'L-04';
  handoffMode: 'TENANT_SELF_DROP' | 'STAFF_SEALED_BIN_PULL';
  status: 'AWAITING_DROP' | 'LOCKER_SEALED_BUYER_NOTIFIED' | 'PICKED_UP';
  pickupPinMasked: string;
  slaDue: string;
  escrowOrderRef: string;
}

export interface PartnerDealRegistration {
  id: string;
  resellerId: string;
  facilityName: string;
  brand: string;
  city: string;
  totalUnits: number;
  estMonthlyVolume: number;
  proposedModel: BillingModelId;
  proposedRetailPrice: number;
  salesRep: string;
  stage: DealStage;
  createdAt: string;
}

export interface PmsPreset {
  id: 'SITELINK' | 'STOREDGE' | 'YARDI' | 'HUMMINGBIRD';
  name: string;
  marketShare: string;
  exportPath: string;
  headers: string;
  sampleCsv: string;
}

export interface CsvImportSummary {
  vendor: string;
  importedCount: number;
  units: FacilityUnit[];
}
