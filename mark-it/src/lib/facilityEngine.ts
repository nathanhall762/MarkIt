import type {
  AuditLogEntry,
  BillingModelId,
  ConciergeLockerTicket,
  CsvImportSummary,
  DelinquencyRule,
  EconomicsBreakdown,
  Facility,
  FacilityUnit,
  PartnerDealRegistration,
  PmsPreset,
  ResellerPartner,
  UnitOccupancyStatus,
} from '../types/facility';

export const BILLING_MODEL_BADGES: Record<
  BillingModelId,
  { shortLabel: string; code: string; summary: string }
> = {
  MODEL_A_FREE_TROJAN_HORSE: {
    code: 'Model A',
    shortLabel: 'Model A • $0 Free CRM',
    summary: 'Processing + Tenant Pro flywheel',
  },
  MODEL_B_WHOLESALE_VAR_MARKUP: {
    code: 'Model B',
    shortLabel: 'Model B • $49 Wholesale',
    summary: 'VAR sets retail & keeps 100% markup',
  },
  MODEL_C_DIRECT_BILL_VAR_REVSHARE: {
    code: 'Model C',
    shortLabel: 'Model C • $199 Direct (40% VAR)',
    summary: 'Direct bill • 40% SaaS rev-share',
  },
  MODEL_D_HYBRID_WAIVED: {
    code: 'Model D',
    shortLabel: 'Model D • Waived ≥$10k Vol',
    summary: '$199/mo waived at ≥$10k card vol',
  },
};

export const BILLING_MODELS: {
  id: BillingModelId;
  name: string;
  shortDesc: string;
}[] = [
  {
    id: 'MODEL_A_FREE_TROJAN_HORSE',
    name: 'Model A: Free SaaS ("Trojan Horse")',
    shortDesc:
      '$0 CRM to Facility, $0 to Reseller. Monetize via payment processing residuals + $9.99 Tenant Pro.',
  },
  {
    id: 'MODEL_B_WHOLESALE_VAR_MARKUP',
    name: 'Model B: Charge Reseller Wholesale ($49/mo)',
    shortDesc:
      'MarkIt bills Reseller $49/mo wholesale per facility. Reseller sets retail ($149–$299/mo) & keeps 100% markup.',
  },
  {
    id: 'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
    name: 'Model C: Charge Facility Directly ($199/mo) + 40% VAR Cut',
    shortDesc:
      'MarkIt bills Facility $199/mo directly and pays Reseller a 40% recurring SaaS commission ($79.60/mo) + processing.',
  },
  {
    id: 'MODEL_D_HYBRID_WAIVED',
    name: 'Model D: Hybrid $199/mo (Waived at >=$10k/mo Volume)',
    shortDesc:
      '$199/mo retail CRM fee is automatically WAIVED ($0) when the facility processes >= $10,000/mo on MarkIt rails.',
  },
];

export const SEED_RESELLERS: ResellerPartner[] = [
  {
    id: 'VAR-HEARTLAND-ISO',
    name: 'Heartland Storage POS & Security',
    region: 'Midwest / South Central',
    processingRevSharePct: 85,
    wholesaleFloor: 49,
    retailPrice: 199,
    authorizedModels: [
      'MODEL_B_WHOLESALE_VAR_MARKUP',
      'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
      'MODEL_D_HYBRID_WAIVED',
    ],
    subAgentSplitPct: 25,
    defaultRepName: 'K. Callahan',
    contactEmail: 'channel@heartlandstoragepos.com',
  },
  {
    id: 'VAR-LONESTAR-POS',
    name: 'LoneStar Gate & Merchant Solutions',
    region: 'Texas / Southwest',
    processingRevSharePct: 80,
    wholesaleFloor: 49,
    retailPrice: 229,
    authorizedModels: [
      'MODEL_B_WHOLESALE_VAR_MARKUP',
      'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
      'MODEL_D_HYBRID_WAIVED',
    ],
    subAgentSplitPct: 30,
    defaultRepName: 'M. Delgado',
    contactEmail: 'ops@lonestargates.io',
  },
  {
    id: 'VAR-ROCKY-ISO',
    name: 'Rocky Mountain Access & Payments',
    region: 'Mountain West',
    processingRevSharePct: 75,
    wholesaleFloor: 49,
    retailPrice: 199,
    authorizedModels: [
      'MODEL_A_FREE_TROJAN_HORSE',
      'MODEL_B_WHOLESALE_VAR_MARKUP',
      'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
      'MODEL_D_HYBRID_WAIVED',
    ],
    subAgentSplitPct: 20,
    defaultRepName: 'S. Hendricks',
    contactEmail: 'iso@rockymountainaccess.com',
  },
];

export const SEED_FACILITIES: Facility[] = [
  {
    id: 'UHAUL-TULSA-CORE-01',
    name: 'U-Haul Moving & Storage of Midtown',
    brand: 'U-Haul International',
    city: 'Tulsa, OK',
    region: 'South Central',
    address: '3500 S Sheridan Rd, Tulsa, OK 74145',
    lat: 36.111924,
    lng: -95.906393,
    resellerId: 'VAR-HEARTLAND-ISO',
    billingModel: 'MODEL_D_HYBRID_WAIVED',
    monthlyCardVolume: 18420,
    totalUnits: 220,
    occupiedUnits: 198,
    midStatus: 'LIVE_TSYS',
    stripeConnectActive: true,
    lastPmsSync: '4 min ago (SiteLink CSV)',
    lockerHeartbeat: 'ONLINE',
    tenantProCount: 34,
    monthlyMarketplaceGmv: 4200,
    authorizedEmails: ['midtown.mgr@uhaul-demo.com'],
  },
  {
    id: 'UHAUL-AUSTIN-SO-02',
    name: 'U-Haul Moving & Storage at South Congress',
    brand: 'U-Haul International',
    city: 'Austin, TX',
    region: 'Texas / Southwest',
    address: '4101 S Congress Ave, Austin, TX 78745',
    lat: 30.234,
    lng: -97.76,
    resellerId: 'VAR-LONESTAR-POS',
    billingModel: 'MODEL_B_WHOLESALE_VAR_MARKUP',
    customRetailPrice: 249,
    monthlyCardVolume: 24100,
    totalUnits: 260,
    occupiedUnits: 241,
    midStatus: 'LIVE_FISERV',
    stripeConnectActive: true,
    lastPmsSync: '11 min ago (storEDGE)',
    lockerHeartbeat: 'ONLINE',
    tenantProCount: 41,
    monthlyMarketplaceGmv: 5800,
    authorizedEmails: ['soco.ops@uhaul-demo.com'],
  },
  {
    id: 'EXTRASPACE-DALLAS-01',
    name: 'Extra Space Storage - Deep Ellum',
    brand: 'Extra Space Storage',
    city: 'Dallas, TX',
    region: 'Texas / Southwest',
    address: '2800 Canton St, Dallas, TX 75226',
    lat: 32.784,
    lng: -96.782,
    resellerId: 'VAR-LONESTAR-POS',
    billingModel: 'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
    monthlyCardVolume: 31500,
    totalUnits: 310,
    occupiedUnits: 289,
    midStatus: 'LIVE_TSYS',
    stripeConnectActive: true,
    lastPmsSync: '2 min ago (Yardi Voyager)',
    lockerHeartbeat: 'ONLINE',
    tenantProCount: 52,
    monthlyMarketplaceGmv: 7400,
    authorizedEmails: ['deepellum@extraspace-demo.com'],
  },
  {
    id: 'CUBESMART-DENVER-04',
    name: 'CubeSmart Self Storage - LoDo',
    brand: 'CubeSmart',
    city: 'Denver, CO',
    region: 'Mountain West',
    address: '1900 Blake St, Denver, CO 80202',
    lat: 39.753,
    lng: -105.0,
    resellerId: 'VAR-ROCKY-ISO',
    billingModel: 'MODEL_A_FREE_TROJAN_HORSE',
    monthlyCardVolume: 8200,
    totalUnits: 150,
    occupiedUnits: 134,
    midStatus: 'LIVE_FISERV',
    stripeConnectActive: true,
    lastPmsSync: '19 min ago (Hummingbird)',
    lockerHeartbeat: 'DEGRADED',
    tenantProCount: 19,
    monthlyMarketplaceGmv: 2600,
    authorizedEmails: ['lodo@cubesmart-demo.com'],
  },
];

export const SEED_UNITS: FacilityUnit[] = [
  // Building A: Exterior Drive-Up Large Units
  { id: 'u-a101', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-101', sizeCode: "10'×30'", sqft: 300, unitType: 'Commercial Drive-Up', status: 'Occupied', tenantName: 'Marcus Vance', tenantEmail: 'marcus.vance@vancecontracting.com', tenantPhone: '(918) 555-0198', gatePinStatus: '#4829 Active', monthlyRent: 295, streetRate: 310, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-a102', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-102', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Sarah Jenkins', tenantEmail: 's.jenkins@tulsamail.com', tenantPhone: '(918) 555-0244', gatePinStatus: '#9104 Active', monthlyRent: 225, streetRate: 235, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-a103', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-103', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 225, streetRate: 235, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-a104', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-104', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Past Due', tenantName: 'Devon Brooks', tenantEmail: 'devon.brooks@example.com', tenantPhone: '(918) 555-0811', gatePinStatus: 'Suspended (Overlocked)', monthlyRent: 225, streetRate: 235, autopayEnabled: false, paidThrough: 'Oct 01, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-a105', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-105', sizeCode: "10'×15'", sqft: 150, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Red River Audio LLC', tenantEmail: 'ops@redriveraudio.com', tenantPhone: '(918) 555-0412', gatePinStatus: '#3318 Active', monthlyRent: 185, streetRate: 195, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-a106', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-106', sizeCode: "10'×15'", sqft: 150, unitType: 'Exterior Drive-Up', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 185, streetRate: 195, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-a107', facilityId: 'UHAUL-TULSA-CORE-01', building: 'A', unitNumber: 'A-107', sizeCode: "10'×30'", sqft: 300, unitType: 'Commercial Drive-Up', status: 'Occupied', tenantName: 'Tulsa Event Rentals', tenantEmail: 'billing@tulsaevents.com', tenantPhone: '(918) 555-0920', gatePinStatus: '#7741 Active', monthlyRent: 295, streetRate: 310, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },

  // Building B: Climate Controlled Interior Units
  { id: 'u-b101', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-101', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Hannah Cho', tenantEmail: 'hannah.cho@example.com', tenantPhone: '(918) 555-0391', gatePinStatus: '#2190 Active', monthlyRent: 165, streetRate: 175, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b102', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-102', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Carlos Mendez', tenantEmail: 'cmendez@okmail.net', tenantPhone: '(918) 555-0619', gatePinStatus: '#6042 Active', monthlyRent: 165, streetRate: 175, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-b103', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-103', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled', status: 'Past Due', tenantName: 'Trevor K. Miller', tenantEmail: 'trevor.miller@example.com', tenantPhone: '(918) 555-0518', gatePinStatus: 'Suspended (Overlocked)', monthlyRent: 165, streetRate: 175, autopayEnabled: false, paidThrough: 'Oct 05, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-b104', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-104', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Alex Rivera', tenantEmail: 'alex.rivera@example.com', tenantPhone: '(918) 555-0142', gatePinStatus: '#5582 Active', monthlyRent: 165, streetRate: 175, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b105', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-105', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Dr. Hannah Lin', tenantEmail: 'hlin@midtownclinic.org', tenantPhone: '(918) 555-0833', gatePinStatus: '#1184 Active', monthlyRent: 135, streetRate: 145, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b106', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-106', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 135, streetRate: 145, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-b107', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-107', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Midtown Vintage LLC', tenantEmail: 'hello@midtownvintage.co', tenantPhone: '(918) 555-0299', gatePinStatus: '#8830 Active', monthlyRent: 135, streetRate: 145, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b108', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', unitNumber: 'B-108', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled', status: 'Occupied', tenantName: 'Rachel Green', tenantEmail: 'rachel.green@example.com', tenantPhone: '(918) 555-0477', gatePinStatus: '#4091 Active', monthlyRent: 135, streetRate: 145, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },

  // Building B Floor 2 & Floor 3: Multi-Story Indoor Climate Units (Freight Elevator Access)
  { id: 'u-b201', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 2, unitNumber: 'B-201', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (2F)', status: 'Occupied', tenantName: 'Nadia Kowalski', tenantEmail: 'n.kowalski@example.com', tenantPhone: '(918) 555-0211', gatePinStatus: '#4418 Active', monthlyRent: 155, streetRate: 165, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b202', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 2, unitNumber: 'B-202', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (2F)', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 155, streetRate: 165, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-b203', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 2, unitNumber: 'B-203', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (2F)', status: 'Occupied', tenantName: 'Owen Gallagher', tenantEmail: 'owen.g@example.com', tenantPhone: '(918) 555-0349', gatePinStatus: '#7209 Active', monthlyRent: 125, streetRate: 135, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b204', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 2, unitNumber: 'B-204', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (2F)', status: 'Past Due', tenantName: 'Derek Holloway', tenantEmail: 'd.holloway@example.com', tenantPhone: '(918) 555-0788', gatePinStatus: 'Suspended (Overlocked)', monthlyRent: 125, streetRate: 135, autopayEnabled: false, paidThrough: 'Oct 06, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-b205', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 2, unitNumber: 'B-205', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (2F)', status: 'Occupied', tenantName: 'Maya Lin-Park', tenantEmail: 'maya.lp@example.com', tenantPhone: '(918) 555-0677', gatePinStatus: '#5190 Active', monthlyRent: 125, streetRate: 135, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-b301', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 3, unitNumber: 'B-301', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (3F)', status: 'Occupied', tenantName: 'Tulsa Archive Co.', tenantEmail: 'records@tulsaarchive.com', tenantPhone: '(918) 555-0901', gatePinStatus: '#8812 Active', monthlyRent: 145, streetRate: 155, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-b302', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 3, unitNumber: 'B-302', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (3F)', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 119, streetRate: 129, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-b303', facilityId: 'UHAUL-TULSA-CORE-01', building: 'B', floor: 3, unitNumber: 'B-303', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (3F)', status: 'Occupied', tenantName: 'Claire Bennett', tenantEmail: 'cbennett@example.com', tenantPhone: '(918) 555-0442', gatePinStatus: '#3014 Active', monthlyRent: 119, streetRate: 129, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },

  // Building C: Standard 5'×10' Units
  { id: 'u-c101', facilityId: 'UHAUL-TULSA-CORE-01', building: 'C', unitNumber: 'C-101', sizeCode: "5'×10'", sqft: 50, unitType: 'Interior Standard', status: 'Occupied', tenantName: "Liam O'Connor", tenantEmail: 'liam.oconnor@example.com', tenantPhone: '(918) 555-0752', gatePinStatus: '#3092 Active', monthlyRent: 95, streetRate: 100, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-c102', facilityId: 'UHAUL-TULSA-CORE-01', building: 'C', unitNumber: 'C-102', sizeCode: "5'×10'", sqft: 50, unitType: 'Interior Standard', status: 'Past Due', tenantName: 'Trevor Blaine', tenantEmail: 'tblaine@example.com', tenantPhone: '(918) 555-0912', gatePinStatus: 'Suspended (Overlocked)', monthlyRent: 95, streetRate: 100, autopayEnabled: false, paidThrough: 'Oct 03, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-c103', facilityId: 'UHAUL-TULSA-CORE-01', building: 'C', unitNumber: 'C-103', sizeCode: "5'×10'", sqft: 50, unitType: 'Interior Standard', status: 'Occupied', tenantName: 'Priya Patel', tenantEmail: 'priya.patel@example.com', tenantPhone: '(918) 555-0533', gatePinStatus: '#7420 Active', monthlyRent: 95, streetRate: 100, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-c104', facilityId: 'UHAUL-TULSA-CORE-01', building: 'C', unitNumber: 'C-104', sizeCode: "5'×10'", sqft: 50, unitType: 'Interior Standard', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 95, streetRate: 100, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-c105', facilityId: 'UHAUL-TULSA-CORE-01', building: 'C', unitNumber: 'C-105', sizeCode: "5'×10'", sqft: 50, unitType: 'Interior Standard', status: 'Occupied', tenantName: 'Brianna Soto', tenantEmail: 'brianna.soto@example.com', tenantPhone: '(918) 555-0641', gatePinStatus: '#5912 Active', monthlyRent: 95, streetRate: 100, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },

  // Building D: Compact 5'×5' Walk-In Lockers
  { id: 'u-d101', facilityId: 'UHAUL-TULSA-CORE-01', building: 'D', unitNumber: 'D-101', sizeCode: "5'×5'", sqft: 25, unitType: 'Walk-In Locker', status: 'Occupied', tenantName: 'K. Takahashi', tenantEmail: 'k.takahashi@example.com', tenantPhone: '(918) 555-0118', gatePinStatus: '#2811 Active', monthlyRent: 55, streetRate: 60, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-d102', facilityId: 'UHAUL-TULSA-CORE-01', building: 'D', unitNumber: 'D-102', sizeCode: "5'×5'", sqft: 25, unitType: 'Walk-In Locker', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 55, streetRate: 60, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-d103', facilityId: 'UHAUL-TULSA-CORE-01', building: 'D', unitNumber: 'D-103', sizeCode: "5'×5'", sqft: 25, unitType: 'Walk-In Locker', status: 'Occupied', tenantName: 'E. Lindqvist', tenantEmail: 'e.lindqvist@example.com', tenantPhone: '(918) 555-0317', gatePinStatus: '#6419 Active', monthlyRent: 55, streetRate: 60, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-d104', facilityId: 'UHAUL-TULSA-CORE-01', building: 'D', unitNumber: 'D-104', sizeCode: "5'×5'", sqft: 25, unitType: 'Walk-In Locker', status: 'Occupied', tenantName: 'M. Al-Mansoor', tenantEmail: 'm.almansoor@example.com', tenantPhone: '(918) 555-0589', gatePinStatus: '#8321 Active', monthlyRent: 55, streetRate: 60, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-d105', facilityId: 'UHAUL-TULSA-CORE-01', building: 'D', unitNumber: 'D-105', sizeCode: "5'×5'", sqft: 25, unitType: 'Walk-In Locker', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 55, streetRate: 60, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },

  // Austin Demo Units (UHAUL-AUSTIN-SO-02) — Pure Exterior Drive-Up Site (1 Story across Rows A, B, C)
  { id: 'u-aus-a101', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'A', floor: 1, unitNumber: 'A-101', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Elena Rostova', tenantEmail: 'elena.rostova@example.com', tenantPhone: '(512) 555-0430', gatePinStatus: '#7712 Active', monthlyRent: 210, streetRate: 225, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-aus-a102', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'A', floor: 1, unitNumber: 'A-102', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'South Congress Guitars', tenantEmail: 'gear@socoguitars.com', tenantPhone: '(512) 555-0192', gatePinStatus: '#3204 Active', monthlyRent: 215, streetRate: 225, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-aus-a103', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'A', floor: 1, unitNumber: 'A-103', sizeCode: "10'×15'", sqft: 150, unitType: 'Exterior Drive-Up', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 175, streetRate: 185, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-aus-a104', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'A', floor: 1, unitNumber: 'A-104', sizeCode: "10'×30'", sqft: 300, unitType: 'Commercial Drive-Up', status: 'Occupied', tenantName: 'Barton Springs Events', tenantEmail: 'ops@bsevents.io', tenantPhone: '(512) 555-0881', gatePinStatus: '#6140 Active', monthlyRent: 315, streetRate: 330, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-aus-b101', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'B', floor: 1, unitNumber: 'B-101', sizeCode: "10'×20'", sqft: 200, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Mateo Silva', tenantEmail: 'mateo.silva@example.com', tenantPhone: '(512) 555-0644', gatePinStatus: '#8821 Active', monthlyRent: 205, streetRate: 220, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-aus-b102', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'B', floor: 1, unitNumber: 'B-102', sizeCode: "10'×15'", sqft: 150, unitType: 'Exterior Drive-Up', status: 'Past Due', tenantName: 'Liam Mercer', tenantEmail: 'lmercer@example.com', tenantPhone: '(512) 555-0919', gatePinStatus: '#4412 Active', monthlyRent: 175, streetRate: 185, autopayEnabled: false, paidThrough: 'Oct 08, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-aus-b103', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'B', floor: 1, unitNumber: 'B-103', sizeCode: "10'×15'", sqft: 150, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Zilker Design Studio', tenantEmail: 'studio@zilker.co', tenantPhone: '(512) 555-0277', gatePinStatus: '#9012 Active', monthlyRent: 175, streetRate: 185, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-aus-c101', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'C', floor: 1, unitNumber: 'C-101', sizeCode: "10'×10'", sqft: 100, unitType: 'Exterior Drive-Up', status: 'Occupied', tenantName: 'Chloe Nguyen', tenantEmail: 'chloe.n@example.com', tenantPhone: '(512) 555-0311', gatePinStatus: '#5519 Active', monthlyRent: 135, streetRate: 145, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-aus-c102', facilityId: 'UHAUL-AUSTIN-SO-02', building: 'C', floor: 1, unitNumber: 'C-102', sizeCode: "10'×10'", sqft: 100, unitType: 'Exterior Drive-Up', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 135, streetRate: 145, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },

  // Dallas Demo Units (EXTRASPACE-DALLAS-01) — Multi-Story Urban Indoor Tower (3 Floors + Lockers)
  { id: 'u-dal-b101', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 1, unitNumber: 'B-101', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (1F)', status: 'Occupied', tenantName: 'Deep Ellum Stage & AV', tenantEmail: 'av@deepellumstage.com', tenantPhone: '(214) 555-0140', gatePinStatus: '#7001 Active', monthlyRent: 210, streetRate: 225, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-dal-b102', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 1, unitNumber: 'B-102', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (1F)', status: 'Occupied', tenantName: 'Aria Chen', tenantEmail: 'aria.chen@example.com', tenantPhone: '(214) 555-0512', gatePinStatus: '#6620 Active', monthlyRent: 205, streetRate: 220, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-dal-b103', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 1, unitNumber: 'B-103', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (1F)', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 165, streetRate: 175, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-dal-b201', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 2, unitNumber: 'B-201', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (2F)', status: 'Occupied', tenantName: 'Dallas Art Archive', tenantEmail: 'curate@dallasarchive.org', tenantPhone: '(214) 555-0744', gatePinStatus: '#8190 Active', monthlyRent: 195, streetRate: 210, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-dal-b202', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 2, unitNumber: 'B-202', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (2F)', status: 'Past Due', tenantName: 'K. Morales', tenantEmail: 'kmorales@example.com', tenantPhone: '(214) 555-0934', gatePinStatus: 'Suspended (Overlocked)', monthlyRent: 155, streetRate: 165, autopayEnabled: false, paidThrough: 'Oct 02, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-dal-b301', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 3, unitNumber: 'B-301', sizeCode: "10'×15'", sqft: 150, unitType: 'Climate Controlled (3F)', status: 'Occupied', tenantName: 'Noah Brooks', tenantEmail: 'noah.b@example.com', tenantPhone: '(214) 555-0411', gatePinStatus: '#2291 Active', monthlyRent: 185, streetRate: 195, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-dal-b302', facilityId: 'EXTRASPACE-DALLAS-01', building: 'B', floor: 3, unitNumber: 'B-302', sizeCode: "10'×10'", sqft: 100, unitType: 'Climate Controlled (3F)', status: 'Occupied', tenantName: 'Tessa Reed', tenantEmail: 'tessa.reed@example.com', tenantPhone: '(214) 555-0633', gatePinStatus: '#3301 Active', monthlyRent: 145, streetRate: 155, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-dal-d101', facilityId: 'EXTRASPACE-DALLAS-01', building: 'D', floor: 1, unitNumber: 'D-101', sizeCode: "5'×5'", sqft: 25, unitType: 'Indoor Locker', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 65, streetRate: 70, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-dal-d102', facilityId: 'EXTRASPACE-DALLAS-01', building: 'D', floor: 1, unitNumber: 'D-102', sizeCode: "5'×5'", sqft: 25, unitType: 'Indoor Locker', status: 'Occupied', tenantName: 'Deep Ellum Vinyl', tenantEmail: 'shop@deepellumvinyl.com', tenantPhone: '(214) 555-0318', gatePinStatus: '#5129 Active', monthlyRent: 65, streetRate: 70, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },

  // Denver Demo Units (CUBESMART-DENVER-04) — Heated Drive-Up + Ski Lockers
  { id: 'u-den-a101', facilityId: 'CUBESMART-DENVER-04', building: 'A', floor: 1, unitNumber: 'A-101', sizeCode: "10'×20'", sqft: 200, unitType: 'Heated Drive-Up', status: 'Occupied', tenantName: 'Mile High Ski Rentals', tenantEmail: 'fleet@milehighski.com', tenantPhone: '(303) 555-0195', gatePinStatus: '#9920 Active', monthlyRent: 230, streetRate: 245, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $15k Active' },
  { id: 'u-den-a102', facilityId: 'CUBESMART-DENVER-04', building: 'A', floor: 1, unitNumber: 'A-102', sizeCode: "10'×20'", sqft: 200, unitType: 'Heated Drive-Up', status: 'Occupied', tenantName: 'Soren Lindholm', tenantEmail: 'soren@frontrange.io', tenantPhone: '(303) 555-0442', gatePinStatus: '#5120 Active', monthlyRent: 225, streetRate: 240, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $10k Active' },
  { id: 'u-den-a103', facilityId: 'CUBESMART-DENVER-04', building: 'A', floor: 1, unitNumber: 'A-103', sizeCode: "10'×15'", sqft: 150, unitType: 'Heated Drive-Up', status: 'Vacant', tenantName: 'Available for Lease', tenantEmail: '—', tenantPhone: '—', gatePinStatus: 'Unassigned', monthlyRent: 190, streetRate: 200, autopayEnabled: false, paidThrough: '—', protectionPlan: 'Unassigned' },
  { id: 'u-den-a104', facilityId: 'CUBESMART-DENVER-04', building: 'A', floor: 1, unitNumber: 'A-104', sizeCode: "10'×15'", sqft: 150, unitType: 'Heated Drive-Up', status: 'Past Due', tenantName: 'Gabe Thornton', tenantEmail: 'g.thornton@example.com', tenantPhone: '(303) 555-0871', gatePinStatus: '#7302 Active', monthlyRent: 190, streetRate: 200, autopayEnabled: false, paidThrough: 'Oct 09, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-den-d101', facilityId: 'CUBESMART-DENVER-04', building: 'D', floor: 1, unitNumber: 'D-101', sizeCode: "5'×5'", sqft: 25, unitType: 'Ski & Gear Locker', status: 'Occupied', tenantName: 'LoDo Bike Courier', tenantEmail: 'dispatch@lodobike.co', tenantPhone: '(303) 555-0774', gatePinStatus: '#2889 Active', monthlyRent: 60, streetRate: 65, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
  { id: 'u-den-d102', facilityId: 'CUBESMART-DENVER-04', building: 'D', floor: 1, unitNumber: 'D-102', sizeCode: "5'×5'", sqft: 25, unitType: 'Ski & Gear Locker', status: 'Occupied', tenantName: 'Maya Alvarez', tenantEmail: 'maya.a@example.com', tenantPhone: '(303) 555-0338', gatePinStatus: '#6119 Active', monthlyRent: 60, streetRate: 65, autopayEnabled: true, paidThrough: 'Nov 30, 2026', protectionPlan: 'Safestor $2.5k Basic' },
];

export const COMPETITOR_PMS_PRESETS: Record<PmsPreset['id'], PmsPreset> = {
  SITELINK: {
    id: 'SITELINK',
    name: 'SiteLink Web Edition (Storable)',
    marketShare: '~42% US Market Share',
    exportPath: 'Reports → Rent Roll / Walk-Thru List → Export CSV',
    headers:
      'UnitName, Width, Length, UnitType, StreetRate, MonthlyRate, OccupancyStatus, TenantName, Phone, PaidThruDate, BalanceDue, GateKeypadPIN, AutoPay',
    sampleCsv: `UnitName,Width,Length,UnitType,StreetRate,MonthlyRate,OccupancyStatus,TenantName,Phone,PaidThruDate,BalanceDue,GateKeypadPIN,AutoPay
A-108,10,30,Commercial Drive-Up,310,295,Occupied,Apex Plumbing LLC,(918) 555-1904,Nov 30 2026,0,#9041 Active,Yes
B-109,10,15,Climate Controlled,175,165,Past Due,Derrick Vance,(918) 555-3321,Oct 04 2026,165,Suspended (Overlocked),No
C-106,5,10,Interior Standard,95,95,Vacant,Available for Lease,—,—,0,Unassigned,No`,
  },
  STOREDGE: {
    id: 'STOREDGE',
    name: 'storEDGE / Storable Edge',
    marketShare: '~24% Cloud FMS Share',
    exportPath: 'Reports → Occupancy → Comprehensive Rent Roll (.csv)',
    headers:
      'unit_number, dimensions, amenity_group, standard_rate, actual_rent, unit_status, tenant_first_name, tenant_last_name, mobile_phone, autopay_enrolled, paid_through, gate_access_code, balance_due',
    sampleCsv: `unit_number,dimensions,amenity_group,standard_rate,actual_rent,unit_status,tenant_first_name,tenant_last_name,mobile_phone,autopay_enrolled,paid_through,gate_access_code,balance_due
A-109,10x20,Exterior Drive-Up,235,225,Occupied,Monica,Geller,(918) 555-8821,true,Nov 30 2026,#4410 Active,0
B-110,10x10,Climate Controlled,145,135,Occupied,Chandler,Bing,(918) 555-8822,true,Nov 30 2026,#4411 Active,0
D-106,5x5,Walk-In Locker,60,55,Delinquent,Joey,Tribbiani,(918) 555-8823,false,Oct 02 2026,Suspended (Overlocked),55`,
  },
  YARDI: {
    id: 'YARDI',
    name: 'Yardi Breeze / Voyager Self-Storage',
    marketShare: '~18% REIT & Institutional',
    exportPath: 'Reporting → Unit Status & Tenant Directory → CSV',
    headers:
      'UnitCode, UnitSize, SqFt, SpaceType, MarketRent, ActualRent, Status, ResidentName, Phone, PaidToDate, PastDueBalance, AutoPay',
    sampleCsv: `UnitCode,UnitSize,SqFt,SpaceType,MarketRent,ActualRent,Status,ResidentName,Phone,PaidToDate,PastDueBalance,AutoPay
A-110,10'x30',300,Commercial Drive-Up,310,295,Occupied,Sooner HVAC Supply,(918) 555-7100,Nov 30 2026,0,Y
C-107,5'x10',50,Interior Standard,100,95,Vacant,Available for Lease,—,—,0,N`,
  },
  HUMMINGBIRD: {
    id: 'HUMMINGBIRD',
    name: 'Hummingbird (Tenant Inc.) / Cubby / ESS',
    marketShare: '~16% Modern Operators',
    exportPath: 'Data Tools → Universal Tenant & Space Export (.csv)',
    headers:
      'SpaceNumber, Size, Category, BoardRate, RentRate, SpaceStatus, CustomerName, CellPhone, AutoPay, PaidThru, AccessPIN, Balance',
    sampleCsv: `SpaceNumber,Size,Category,BoardRate,RentRate,SpaceStatus,CustomerName,CellPhone,AutoPay,PaidThru,AccessPIN,Balance
B-111,10x15,Climate Controlled,175,165,Rented,Kendra Scott,(918) 555-6012,Active,Nov 30 2026,#7104 Active,0
D-107,5x5,Walk-In Locker,60,55,Available,Available for Lease,—,Inactive,—,Unassigned,0`,
  },
};

export function evaluateFacilityEconomics(
  facility: Facility,
  resellers: ResellerPartner[],
): EconomicsBreakdown {
  const vp = facility.resellerId
    ? resellers.find((v) => v.id === facility.resellerId) || null
    : null;
  const spread = +(facility.monthlyCardVolume * 0.0135).toFixed(2);
  const resellerProcCut = vp
    ? +(spread * (vp.processingRevSharePct / 100)).toFixed(2)
    : 0;
  const markitProcCut = +(spread - resellerProcCut).toFixed(2);

  let facilitySaasFee = 0;
  let resellerSaasCut = 0;
  let markitSaasCut = 0;
  let note = '';

  const baseFloor = vp ? vp.wholesaleFloor : 49;
  const baseRetail = vp ? vp.retailPrice : 199;
  const effectiveRetailPrice = Math.max(
    baseFloor,
    facility.customRetailPrice ?? baseRetail,
  );

  const model = facility.billingModel || 'MODEL_A_FREE_TROJAN_HORSE';

  if (model === 'MODEL_A_FREE_TROJAN_HORSE') {
    note = '$0 Free CRM • Monetized via Processing + Vault Pro';
  } else if (model === 'MODEL_B_WHOLESALE_VAR_MARKUP') {
    facilitySaasFee = effectiveRetailPrice;
    if (vp) {
      markitSaasCut = vp.wholesaleFloor;
      resellerSaasCut = effectiveRetailPrice - vp.wholesaleFloor;
      note = `Facility pays VAR $${facilitySaasFee}/mo • VAR pays MarkIt $${markitSaasCut}/mo wholesale`;
    } else {
      markitSaasCut = effectiveRetailPrice;
      resellerSaasCut = 0;
      note = `Direct site pays MarkIt $${facilitySaasFee}/mo (no VAR assigned)`;
    }
  } else if (model === 'MODEL_C_DIRECT_BILL_VAR_REVSHARE') {
    facilitySaasFee = 199;
    resellerSaasCut = vp ? +(199 * 0.4).toFixed(2) : 0;
    markitSaasCut = +(199 - resellerSaasCut).toFixed(2);
    note = vp
      ? `MarkIt bills Facility $199/mo • VAR gets 40% ($${resellerSaasCut}/mo)`
      : 'MarkIt bills Direct Facility $199/mo (100% MarkIt)';
  } else {
    const waived = facility.monthlyCardVolume >= 10000;
    facilitySaasFee = waived ? 0 : 199;
    resellerSaasCut = waived || !vp ? 0 : +(199 * 0.4).toFixed(2);
    markitSaasCut = waived ? 0 : +(199 - resellerSaasCut).toFixed(2);
    note = waived
      ? 'WAIVED ($0/mo) — Card Volume >= $10,000/mo'
      : '$199/mo Active — Volume < $10,000/mo';
  }

  const tenantProRevenue = +((facility.tenantProCount ?? 0) * 9.99).toFixed(2);
  const marketplaceFeeRevenue = +(
    (facility.monthlyMarketplaceGmv ?? 0) * 0.05
  ).toFixed(2);
  const markitCoreTotal = +(markitSaasCut + markitProcCut).toFixed(2);
  const markitFullStackTotal = +(
    markitCoreTotal +
    tenantProRevenue +
    marketplaceFeeRevenue
  ).toFixed(2);

  return {
    facilitySaasFee,
    effectiveRetailPrice,
    resellerSaasCut,
    markitSaasCut,
    resellerProcCut,
    markitProcCut,
    tenantProRevenue,
    marketplaceFeeRevenue,
    markitCoreTotal,
    markitFullStackTotal,
    resellerTotal: +(resellerSaasCut + resellerProcCut).toFixed(2),
    markitTotal: markitFullStackTotal,
    note,
  };
}

export function parseSizeFt(sizeCode: string): { w: number; d: number } {
  const m = String(sizeCode || '').match(/(\d+)\D+(\d+)/);
  return m ? { w: Number(m[1]), d: Number(m[2]) } : { w: 10, d: 10 };
}

export function parseCompetitorStorageCsv(
  csvText: string,
  facilityId: string,
): CsvImportSummary {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { vendor: 'Invalid CSV (needs header + 1 row)', importedCount: 0, units: [] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  let vendor = 'Universal CSV Auto-Mapper';
  if (headers.includes('unitname') || headers.includes('paidthrudate')) {
    vendor = 'SiteLink Web Edition (Storable)';
  } else if (headers.includes('unit_number') || headers.includes('amenity_group')) {
    vendor = 'storEDGE / Storable Edge';
  } else if (headers.includes('unitcode') || headers.includes('residentname')) {
    vendor = 'Yardi Breeze / Voyager';
  } else if (headers.includes('spacenumber') || headers.includes('boardrate')) {
    vendor = 'Hummingbird / Cubby / ESS';
  }

  const findIdx = (cands: string[]) => headers.findIndex((h) => cands.includes(h));
  const idxUnit = findIdx(['unitname', 'unit_number', 'unitcode', 'spacenumber', 'unit']);
  const idxW = findIdx(['width', 'w']);
  const idxL = findIdx(['length', 'l']);
  const idxDim = findIdx(['dimensions', 'unitsize', 'size']);
  const idxType = findIdx(['unittype', 'amenity_group', 'spacetype', 'category']);
  const idxStreet = findIdx(['streetrate', 'standard_rate', 'marketrent', 'boardrate']);
  const idxRent = findIdx(['monthlyrate', 'actual_rent', 'actualrent', 'rentrate', 'rent']);
  const idxStatus = findIdx(['occupancystatus', 'unit_status', 'status', 'spacestatus']);
  const idxTenant = findIdx(['tenantname', 'residentname', 'customername', 'tenant']);
  const idxFirst = findIdx(['tenant_first_name', 'first_name']);
  const idxLast = findIdx(['tenant_last_name', 'last_name']);
  const idxEmail = findIdx(['email', 'tenant_email', 'customeremail', 'emailaddress', 'e-mail']);
  const idxPhone = findIdx(['phone', 'mobile_phone', 'cellphone']);
  const idxPaid = findIdx(['paidthrudate', 'paid_through', 'paidtodate', 'paidthru']);
  const idxPin = findIdx(['gatekeypadpin', 'gate_access_code', 'accesspin']);
  const idxAuto = findIdx(['autopay', 'autopay_enrolled']);

  const units: FacilityUnit[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 2) continue;

    const unitNumber = (idxUnit >= 0 ? cols[idxUnit] : `IMP-${i}`) || `IMP-${i}`;
    const building = /^[A-D]/i.test(unitNumber) ? unitNumber[0].toUpperCase() : 'A';
    const floorMatch = unitNumber.match(/(\d)\d{2}$/);
    const floor = floorMatch && Number(floorMatch[1]) >= 2 && Number(floorMatch[1]) <= 5 ? Number(floorMatch[1]) : 1;

    let w = 10;
    let l = 15;
    if (idxW >= 0 && idxL >= 0 && Number(cols[idxW]) && Number(cols[idxL])) {
      w = Number(cols[idxW]);
      l = Number(cols[idxL]);
    } else if (idxDim >= 0 && cols[idxDim]) {
      const m = cols[idxDim].match(/(\d+)\D+(\d+)/);
      if (m) {
        w = Number(m[1]);
        l = Number(m[2]);
      }
    }

    const sqft = w * l;
    const sizeCode = `${w}'×${l}'`;
    const rawStatus = (idxStatus >= 0 ? cols[idxStatus] : 'Occupied').toLowerCase();
    const status: UnitOccupancyStatus =
      rawStatus.includes('vacant') || rawStatus.includes('avail')
        ? 'Vacant'
        : rawStatus.includes('past') ||
            rawStatus.includes('delinq') ||
            rawStatus.includes('late')
          ? 'Past Due'
          : 'Occupied';

    let tenantName = 'Available for Lease';
    if (status !== 'Vacant') {
      if (idxTenant >= 0 && cols[idxTenant]) {
        tenantName = cols[idxTenant];
      } else if (idxFirst >= 0 || idxLast >= 0) {
        tenantName = `${cols[idxFirst] || ''} ${cols[idxLast] || ''}`.trim() || 'Tenant';
      }
    }

    const rawAuto = (idxAuto >= 0 ? cols[idxAuto] : '').toLowerCase();
    const autopayEnabled = ['yes', 'y', 'true', '1', 'active'].includes(rawAuto);
    const monthlyRent =
      idxRent >= 0 && Number(cols[idxRent]) ? Number(cols[idxRent]) : 165;
    const streetRate =
      idxStreet >= 0 && Number(cols[idxStreet])
        ? Number(cols[idxStreet])
        : monthlyRent + 10;

    units.push({
      id: `u-imp-${Date.now()}-${i}`,
      facilityId,
      building,
      floor,
      unitNumber,
      sizeCode,
      sqft,
      unitType:
        idxType >= 0 && cols[idxType] ? cols[idxType] : 'Climate Controlled',
      status,
      tenantName,
      tenantEmail:
        status === 'Vacant'
          ? '—'
          : idxEmail >= 0 && cols[idxEmail]
            ? cols[idxEmail]
            : `${tenantName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '')}@example.com`,
      tenantPhone:
        status === 'Vacant'
          ? '—'
          : idxPhone >= 0 && cols[idxPhone]
            ? cols[idxPhone]
            : '(918) 555-0199',
      gatePinStatus:
        status === 'Vacant'
          ? 'Unassigned'
          : idxPin >= 0 && cols[idxPin]
            ? cols[idxPin]
            : '#8104 Active',
      monthlyRent,
      streetRate,
      autopayEnabled: status === 'Vacant' ? false : autopayEnabled,
      paidThrough:
        status === 'Vacant'
          ? '—'
          : idxPaid >= 0 && cols[idxPaid]
            ? cols[idxPaid]
            : 'Nov 30, 2026',
      protectionPlan: status === 'Vacant' ? 'Unassigned' : 'Safestor $10k Active',
    });
  }

  return { vendor, importedCount: units.length, units };
}

export const DEFAULT_DELINQUENCY_RULES: DelinquencyRule[] = [
  {
    id: 'lockout',
    title: 'Gate Keypad Lockout & Late Fee',
    daysLate: 5,
    sendSms: true,
    sendEmail: true,
    autoRun: true,
    autoLockGate: true,
    managedBy: 'Operator / VAR',
  },
  {
    id: 'paylink',
    title: 'Payment Link Follow-Up',
    daysLate: 15,
    sendSms: true,
    sendEmail: true,
    autoRun: true,
    autoLockGate: false,
    managedBy: 'Operator',
  },
  {
    id: 'prelien',
    title: 'Statutory Pre-Lien Notice',
    daysLate: 30,
    sendSms: false,
    sendEmail: true,
    autoRun: false,
    autoLockGate: false,
    managedBy: 'Operator',
  },
  {
    id: 'auction',
    title: 'Lien Auction Review',
    daysLate: 60,
    sendSms: false,
    sendEmail: true,
    autoRun: false,
    autoLockGate: false,
    managedBy: 'Operator',
  },
];

export const SEED_LOCKER_TICKETS: ConciergeLockerTicket[] = [
  {
    id: 'lck-t1',
    facilityId: 'UHAUL-TULSA-CORE-01',
    unitNumber: 'B-101',
    lockerId: 'L-01',
    handoffMode: 'TENANT_SELF_DROP',
    status: 'LOCKER_SEALED_BUYER_NOTIFIED',
    pickupPinMasked: '#••49',
    slaDue: 'Today • 5:30 PM',
    escrowOrderRef: 'ESC-9042',
  },
  {
    id: 'lck-t2',
    facilityId: 'UHAUL-TULSA-CORE-01',
    unitNumber: 'A-105',
    lockerId: 'L-02',
    handoffMode: 'STAFF_SEALED_BIN_PULL',
    status: 'AWAITING_DROP',
    pickupPinMasked: 'Pending Seal',
    slaDue: 'Today • 3:00 PM',
    escrowOrderRef: 'ESC-9048',
  },
  {
    id: 'lck-t3',
    facilityId: 'UHAUL-AUSTIN-SO-02',
    unitNumber: 'A-102',
    lockerId: 'L-01',
    handoffMode: 'TENANT_SELF_DROP',
    status: 'LOCKER_SEALED_BUYER_NOTIFIED',
    pickupPinMasked: '#••81',
    slaDue: 'Today • 6:15 PM',
    escrowOrderRef: 'ESC-9051',
  },
  {
    id: 'lck-t4',
    facilityId: 'EXTRASPACE-DALLAS-01',
    unitNumber: 'B-101',
    lockerId: 'L-03',
    handoffMode: 'STAFF_SEALED_BIN_PULL',
    status: 'AWAITING_DROP',
    pickupPinMasked: 'Pending Seal',
    slaDue: 'Tomorrow • 11:00 AM',
    escrowOrderRef: 'ESC-9060',
  },
];

export const SEED_DEAL_REGISTRATIONS: PartnerDealRegistration[] = [
  {
    id: 'DEAL-801',
    resellerId: 'VAR-HEARTLAND-ISO',
    facilityName: 'Route 66 Climate Storage — Broken Arrow',
    brand: 'Independent Operator',
    city: 'Broken Arrow, OK',
    totalUnits: 185,
    estMonthlyVolume: 16500,
    proposedModel: 'MODEL_B_WHOLESALE_VAR_MARKUP',
    proposedRetailPrice: 219,
    salesRep: 'K. Callahan',
    stage: 'MID_UNDERWRITING',
    createdAt: 'Nov 24, 2026',
  },
  {
    id: 'DEAL-802',
    resellerId: 'VAR-HEARTLAND-ISO',
    facilityName: 'Chisholm Trail Boat & RV Storage',
    brand: 'Chisholm Storage Group',
    city: 'Edmond, OK',
    totalUnits: 140,
    estMonthlyVolume: 21000,
    proposedModel: 'MODEL_D_HYBRID_WAIVED',
    proposedRetailPrice: 199,
    salesRep: 'R. Alvarez',
    stage: 'PMS_IMPORTED',
    createdAt: 'Nov 27, 2026',
  },
  {
    id: 'DEAL-803',
    resellerId: 'VAR-LONESTAR-POS',
    facilityName: 'Hill Country Secure Vaults',
    brand: 'Texas Heritage Storage',
    city: 'San Marcos, TX',
    totalUnits: 240,
    estMonthlyVolume: 28000,
    proposedModel: 'MODEL_B_WHOLESALE_VAR_MARKUP',
    proposedRetailPrice: 249,
    salesRep: 'M. Delgado',
    stage: 'GATE_LINKED',
    createdAt: 'Nov 26, 2026',
  },
  {
    id: 'DEAL-804',
    resellerId: 'VAR-ROCKY-ISO',
    facilityName: 'Front Range Alpine Mini Storage',
    brand: 'Alpine Operators LLC',
    city: 'Boulder, CO',
    totalUnits: 165,
    estMonthlyVolume: 14500,
    proposedModel: 'MODEL_A_FREE_TROJAN_HORSE',
    proposedRetailPrice: 0,
    salesRep: 'S. Hendricks',
    stage: 'DEAL_REGISTERED',
    createdAt: 'Nov 28, 2026',
  },
];

export const SEED_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-1',
    timestamp: 'Nov 30, 10:12 AM',
    facilityId: 'UHAUL-TULSA-CORE-01',
    actorName: 'Regional Ops System',
    actorRole: 'Automation',
    category: 'GATE',
    summary: 'Auto-suspended Gate PIN for Unit A-104 (Devon Brooks) at 5+ days past due.',
  },
  {
    id: 'aud-2',
    timestamp: 'Nov 30, 9:40 AM',
    facilityId: 'UHAUL-TULSA-CORE-01',
    actorName: 'SiteLink Bridge',
    actorRole: 'PMS Sync',
    category: 'IMPORT',
    summary: 'Synced 24 active units and 2 vacant street rates from Midtown Rent Roll.',
  },
  {
    id: 'aud-3',
    timestamp: 'Nov 29, 4:18 PM',
    facilityId: 'UHAUL-TULSA-CORE-01',
    actorName: 'Jordan Lee',
    actorRole: 'Regional Manager',
    category: 'LOCKER',
    summary: 'Sealed Locker L-01 for Unit B-101 concierge order ESC-9042.',
  },
  {
    id: 'aud-4',
    timestamp: 'Nov 29, 2:05 PM',
    facilityId: 'UHAUL-AUSTIN-SO-02',
    actorName: 'LoneStar VAR Desk',
    actorRole: 'Partner Admin',
    category: 'BILLING',
    summary: 'Updated Model B custom facility retail pricing to $249/mo ($200/mo VAR net).',
  },
];

export function createStarterUnitsForFacility(facilityId: string): FacilityUnit[] {
  const slug = facilityId.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  return [
    {
      id: `u-${slug}-a101`,
      facilityId,
      building: 'A',
      floor: 1,
      unitNumber: 'A-101',
      sizeCode: "10'×20'",
      sqft: 200,
      unitType: 'Exterior Drive-Up',
      status: 'Occupied',
      tenantName: 'Apex Moving LLC',
      tenantEmail: 'dispatch@apexmoving.example.com',
      tenantPhone: '(555) 014-2201',
      gatePinStatus: '#4210 Active',
      monthlyRent: 215,
      streetRate: 225,
      autopayEnabled: true,
      paidThrough: 'Nov 30, 2026',
      protectionPlan: 'Safestor $10k Active',
    },
    {
      id: `u-${slug}-a102`,
      facilityId,
      building: 'A',
      floor: 1,
      unitNumber: 'A-102',
      sizeCode: "10'×20'",
      sqft: 200,
      unitType: 'Exterior Drive-Up',
      status: 'Vacant',
      tenantName: 'Available for Lease',
      tenantEmail: '—',
      tenantPhone: '—',
      gatePinStatus: 'Unassigned',
      monthlyRent: 215,
      streetRate: 225,
      autopayEnabled: false,
      paidThrough: '—',
      protectionPlan: 'Unassigned',
    },
    {
      id: `u-${slug}-a103`,
      facilityId,
      building: 'A',
      floor: 1,
      unitNumber: 'A-103',
      sizeCode: "10'×15'",
      sqft: 150,
      unitType: 'Exterior Drive-Up',
      status: 'Past Due',
      tenantName: 'Casey Morgan',
      tenantEmail: 'casey.morgan@example.com',
      tenantPhone: '(555) 014-2299',
      gatePinStatus: 'Suspended (Overlocked)',
      monthlyRent: 175,
      streetRate: 185,
      autopayEnabled: false,
      paidThrough: 'Oct 10, 2026',
      protectionPlan: 'Safestor $2.5k Basic',
    },
    {
      id: `u-${slug}-b101`,
      facilityId,
      building: 'B',
      floor: 1,
      unitNumber: 'B-101',
      sizeCode: "10'×10'",
      sqft: 100,
      unitType: 'Climate Controlled',
      status: 'Occupied',
      tenantName: 'Taylor Grant',
      tenantEmail: 't.grant@example.com',
      tenantPhone: '(555) 014-8820',
      gatePinStatus: '#7732 Active',
      monthlyRent: 145,
      streetRate: 155,
      autopayEnabled: true,
      paidThrough: 'Nov 30, 2026',
      protectionPlan: 'Safestor $10k Active',
    },
    {
      id: `u-${slug}-b102`,
      facilityId,
      building: 'B',
      floor: 1,
      unitNumber: 'B-102',
      sizeCode: "10'×10'",
      sqft: 100,
      unitType: 'Climate Controlled',
      status: 'Vacant',
      tenantName: 'Available for Lease',
      tenantEmail: '—',
      tenantPhone: '—',
      gatePinStatus: 'Unassigned',
      monthlyRent: 145,
      streetRate: 155,
      autopayEnabled: false,
      paidThrough: '—',
      protectionPlan: 'Unassigned',
    },
    {
      id: `u-${slug}-d101`,
      facilityId,
      building: 'D',
      floor: 1,
      unitNumber: 'D-101',
      sizeCode: "5'×5'",
      sqft: 25,
      unitType: 'Walk-In Locker',
      status: 'Occupied',
      tenantName: 'Samira Patel',
      tenantEmail: 's.patel@example.com',
      tenantPhone: '(555) 014-3190',
      gatePinStatus: '#9102 Active',
      monthlyRent: 60,
      streetRate: 65,
      autopayEnabled: true,
      paidThrough: 'Nov 30, 2026',
      protectionPlan: 'Safestor $2.5k Basic',
    },
  ];
}

