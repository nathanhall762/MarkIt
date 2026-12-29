import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { db, firebaseApp } from '../../firebase';
import type {
  AuditLogEntry,
  DelinquencyRule,
  Facility,
  FacilityUnit,
  PmsPreset,
  SiteCalibration,
} from '../../types/facility';
import {
  BILLING_MODEL_BADGES,
  COMPETITOR_PMS_PRESETS,
  DEFAULT_DELINQUENCY_RULES,
  evaluateFacilityEconomics,
  parseCompetitorStorageCsv,
} from '../../lib/facilityEngine';
import { usePlatformStore } from '../../lib/platformStore';
import { SatelliteSiteMap } from './SatelliteSiteMap';
import { FacilityBlueprint3D } from './FacilityBlueprint3D';
import { UnitInspector } from './UnitInspector';
import { LeaseModal } from './LeaseModal';
import { FacilityLayoutBuilder } from './FacilityLayoutBuilder';

type CrmTab =
  | 'blueprint'
  | 'roster'
  | 'delinquency'
  | 'lockers'
  | 'import'
  | 'layout-builder'
  | 'audit'
  | 'satellite';

type RosterSort = 'unit' | 'rent-desc' | 'ecri-desc' | 'status';

export const FacilityPortal: React.FC = () => {
  const {
    facilities,
    units,
    resellers,
    facilityRules,
    lockerTickets,
    auditLogs,
    operatorRole,
    operatorScope,
    selectedFacilityId,
    setOperatorScope,
    setSelectedFacilityId,
    hydrateFirestoreFacilities,
    saveLease,
    vacateUnit,
    recordPayment,
    toggleUnitGateLock,
    toggleUnitAutopay,
    setUnitPastDue,
    sendTenantNotice,
    importCsvUnits,
    saveFacilityCalibration,
    setFacilityRules,
    advanceLockerTicket,
  } = usePlatformStore();

  const [activeTab, setActiveTab] = useState<CrmTab>('layout-builder');
  const [drillDown, setDrillDown] = useState<'none' | 'occupancy' | 'revenue'>(
    'none',
  );
  const [sizeFilter, setSizeFilter] = useState<string>('All');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('u-a101');
  const [layoutInspectorOpen, setLayoutInspectorOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [userUid, setUserUid] = useState<string | null>(null);

  // Searchable Location Dropdown
  const [siteMenuOpen, setSiteMenuOpen] = useState(false);
  const [siteSearch, setSiteSearch] = useState('');
  const siteMenuRef = useRef<HTMLDivElement>(null);
  const siteTriggerRef = useRef<HTMLButtonElement>(null);

  // Portfolio search
  const [portfolioSearch, setPortfolioSearch] = useState('');

  // Rent Roll table filters
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterStatus, setRosterStatus] = useState<
    'All' | FacilityUnit['status']
  >('All');
  const [rosterBuilding, setRosterBuilding] = useState<string>('All');
  const [rosterSize, setRosterSize] = useState<string>('All');
  const [rosterSort, setRosterSort] = useState<RosterSort>('unit');

  // Lease Modal
  const [leaseModalState, setLeaseModalState] = useState<{
    open: boolean;
    unit: FacilityUnit | null;
    isNewMoveIn: boolean;
  }>({ open: false, unit: null, isNewMoveIn: false });

  // CSV Import state
  const [selectedPreset, setSelectedPreset] =
    useState<PmsPreset['id']>('SITELINK');
  const [csvText, setCsvText] = useState<string>(
    COMPETITOR_PMS_PRESETS.SITELINK.sampleCsv,
  );
  const [lastImportMsg, setLastImportMsg] = useState<string | null>(null);

  // Audit Log filter
  const [auditFilter, setAuditFilter] = useState<
    'ALL' | AuditLogEntry['category']
  >('ALL');

  const isManager = operatorRole === 'REGIONAL_MANAGER';

  const notify = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    const auth = getAuth(firebaseApp);
    return onAuthStateChanged(auth, async (u) => {
      setUserUid(u ? u.uid : null);
      if (!u) return;
      try {
        const facSnap = await getDocs(
          query(
            collection(db, 'Facilities'),
            where('memberUids', 'array-contains', u.uid),
          ),
        );
        if (!facSnap.empty) {
          const loaded = facSnap.docs.map(
            (d) => ({ id: d.id, ...d.data() }) as Facility,
          );
          const unitSnap = await getDocs(
            collection(db, 'Facilities', loaded[0].id, 'Units'),
          );
          const loadedUnits = !unitSnap.empty
            ? unitSnap.docs.map(
                (d) => ({ id: d.id, ...d.data() }) as FacilityUnit,
              )
            : undefined;
          hydrateFirestoreFacilities(loaded, loadedUnits);
        }
      } catch {
        // Fallback cleanly to local persisted store if Firestore records are not provisioned
      }
    });
  }, [hydrateFirestoreFacilities]);

  useEffect(() => {
    if (!siteMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        siteMenuRef.current &&
        !siteMenuRef.current.contains(e.target as Node)
      ) {
        setSiteMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSiteMenuOpen(false);
        siteTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [siteMenuOpen]);

  const activeFacility =
    facilities.find((f) => f.id === selectedFacilityId) || facilities[0];

  const facUnits = useMemo(
    () => units.filter((u) => u.facilityId === activeFacility.id),
    [units, activeFacility.id],
  );

  useEffect(() => {
    if (facUnits.length && !facUnits.some((u) => u.id === selectedUnitId)) {
      setSelectedUnitId(facUnits[0].id);
    }
  }, [facUnits, selectedUnitId]);

  const selectedUnit =
    facUnits.find((u) => u.id === selectedUnitId) || facUnits[0];

  const occUnits = facUnits.filter((u) => u.status !== 'Vacant');
  const occCount = occUnits.length;
  const occPct = Math.round((occCount / Math.max(1, facUnits.length)) * 100);
  const actualBilledRent = occUnits.reduce((s, u) => s + u.monthlyRent, 0);
  const ecriUpside = occUnits.reduce(
    (s, u) => s + Math.max(0, u.streetRate - u.monthlyRent),
    0,
  );
  const pastDueUnits = facUnits.filter((u) => u.status === 'Past Due');
  const pastDueAmount = pastDueUnits.reduce((s, u) => s + u.monthlyRent, 0);
  const lockedPastDueCount = pastDueUnits.filter(
    (u) =>
      u.gatePinStatus.toLowerCase().includes('suspended') ||
      u.gatePinStatus.toLowerCase().includes('overlock'),
  ).length;

  const taskRules: DelinquencyRule[] =
    facilityRules[activeFacility.id] || DEFAULT_DELINQUENCY_RULES;

  const siteLockerTickets = lockerTickets.filter(
    (t) => t.facilityId === activeFacility.id,
  );
  const openLockerCount = siteLockerTickets.filter(
    (t) => t.status !== 'PICKED_UP',
  ).length;

  const siteAuditLogs = auditLogs.filter(
    (l) =>
      l.facilityId === activeFacility.id &&
      (auditFilter === 'ALL' || l.category === auditFilter),
  );

  // Portfolio metrics
  const portfolioStats = useMemo(() => {
    const totalCapacity = facilities.reduce((s, f) => s + f.totalUnits, 0);
    const totalOccupied = facilities.reduce((s, f) => s + f.occupiedUnits, 0);
    const allBilled = units
      .filter((u) => u.status !== 'Vacant')
      .reduce((s, u) => s + u.monthlyRent, 0);
    const allPastDueUnits = units.filter((u) => u.status === 'Past Due');
    const allPastDueAmt = allPastDueUnits.reduce(
      (s, u) => s + u.monthlyRent,
      0,
    );
    const allEcri = units
      .filter((u) => u.status !== 'Vacant')
      .reduce((s, u) => s + Math.max(0, u.streetRate - u.monthlyRent), 0);
    return {
      totalCapacity,
      totalOccupied,
      occPct: Math.round((totalOccupied / Math.max(1, totalCapacity)) * 100),
      allBilled,
      pastDueCount: allPastDueUnits.length,
      allPastDueAmt,
      allEcri,
    };
  }, [facilities, units]);

  // Grouped facilities for searchable selector
  const filteredDropdownSites = useMemo(() => {
    const q = siteSearch.trim().toLowerCase();
    return facilities.filter(
      (f) =>
        !q ||
        f.name.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        f.brand.toLowerCase().includes(q) ||
        (f.region || '').toLowerCase().includes(q),
    );
  }, [facilities, siteSearch]);

  const groupedDropdownSites = useMemo(() => {
    const groups: Record<string, Facility[]> = {};
    for (const f of filteredDropdownSites) {
      const reg = f.region || 'Managed Properties';
      if (!groups[reg]) groups[reg] = [];
      groups[reg].push(f);
    }
    return groups;
  }, [filteredDropdownSites]);

  // Rent roll filtered & sorted rows
  const filteredRosterUnits = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    const list = facUnits.filter((u) => {
      if (rosterStatus !== 'All' && u.status !== rosterStatus) return false;
      if (rosterBuilding !== 'All' && u.building !== rosterBuilding)
        return false;
      if (rosterSize !== 'All' && u.sizeCode !== rosterSize) return false;
      if (!q) return true;
      return (
        u.unitNumber.toLowerCase().includes(q) ||
        u.tenantName.toLowerCase().includes(q) ||
        u.tenantEmail.toLowerCase().includes(q) ||
        u.tenantPhone.toLowerCase().includes(q) ||
        u.gatePinStatus.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (rosterSort === 'rent-desc') return b.monthlyRent - a.monthlyRent;
      if (rosterSort === 'ecri-desc') {
        return (
          b.streetRate -
          b.monthlyRent -
          (a.streetRate - a.monthlyRent)
        );
      }
      if (rosterSort === 'status') return a.status.localeCompare(b.status);
      return a.unitNumber.localeCompare(b.unitNumber, undefined, {
        numeric: true,
      });
    });
    return sorted;
  }, [
    facUnits,
    rosterSearch,
    rosterStatus,
    rosterBuilding,
    rosterSize,
    rosterSort,
  ]);

  const sizeOptions = [
    'All',
    "10'×30'",
    "10'×20'",
    "10'×15'",
    "10'×10'",
    "5'×10'",
    "5'×5'",
  ];

  const handleOpenWalkInMoveIn = () => {
    const targetUnit =
      (selectedUnit && selectedUnit.status === 'Vacant'
        ? selectedUnit
        : facUnits.find((u) => u.status === 'Vacant')) || facUnits[0];
    if (!targetUnit) {
      notify('No units available at this property.');
      return;
    }
    if (operatorScope === 'PORTFOLIO') {
      setOperatorScope('SINGLE_SITE');
    }
    setSelectedUnitId(targetUnit.id);
    setLeaseModalState({
      open: true,
      unit: targetUnit,
      isNewMoveIn: targetUnit.status === 'Vacant',
    });
  };

  const handleExportRosterCsv = () => {
    const header =
      'Unit,Building,Floor,Size,Type,Status,Tenant,Phone,Email,MonthlyRent,StreetRate,PaidThrough,AutoPay,GatePIN\n';
    const rows = filteredRosterUnits
      .map((u) =>
        [
          u.unitNumber,
          u.building,
          u.floor || 1,
          u.sizeCode,
          `"${u.unitType}"`,
          u.status,
          `"${u.tenantName}"`,
          `"${u.tenantPhone}"`,
          `"${u.tenantEmail}"`,
          u.monthlyRent,
          u.streetRate,
          `"${u.paidThrough}"`,
          u.autopayEnabled ? 'Yes' : 'No',
          `"${u.gatePinStatus}"`,
        ].join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeFacility.id.toLowerCase()}-rent-roll.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(
      `⬇ Exported ${filteredRosterUnits.length} rows to ${activeFacility.id.toLowerCase()}-rent-roll.csv`,
    );
  };

  const handleCsvImport = async () => {
    const result = parseCompetitorStorageCsv(csvText, activeFacility.id);
    if (result.importedCount === 0) {
      notify('Could not parse units — check CSV header and data rows.');
      return;
    }
    importCsvUnits(activeFacility.id, result.units, result.vendor);
    setSelectedUnitId(result.units[0].id);
    setLastImportMsg(
      `Imported ${result.importedCount} units from ${result.vendor}: ${result.units.map((u) => `${u.unitNumber} (${u.sizeCode})`).join(', ')}`,
    );
    setActiveTab('layout-builder');
    notify(
      `✅ Auto-mapped ${result.importedCount} units from ${result.vendor} onto the floor plan & rent roll.`,
    );

    if (userUid) {
      try {
        await Promise.all(
          result.units.map((u) =>
            setDoc(
              doc(db, 'Facilities', activeFacility.id, 'Units', u.id),
              u,
            ),
          ),
        );
      } catch {
        // Local store remains updated even if Firestore facility doc isn't seeded
      }
    }
  };

  const handleCalibrationSave = async (cal: SiteCalibration) => {
    saveFacilityCalibration(activeFacility.id, cal);
    if (userUid) {
      try {
        await updateDoc(doc(db, 'Facilities', activeFacility.id), {
          siteCalibration: cal,
        });
      } catch {
        // Local persisted store remains saved
      }
    }
  };

  const updateRule = (ruleId: string, patch: Partial<DelinquencyRule>) => {
    if (!isManager) {
      notify(
        'Regional Manager role required to change automated past-due thresholds.',
      );
      return;
    }
    const next = taskRules.map((r) =>
      r.id === ruleId ? { ...r, ...patch } : r,
    );
    setFacilityRules(activeFacility.id, next, 'Regional Manager');
  };

  const activeVar = resellers.find(
    (v) => v.id === activeFacility.resellerId,
  );
  const economics = evaluateFacilityEconomics(activeFacility, resellers);
  const badge = activeFacility.billingModel
    ? BILLING_MODEL_BADGES[activeFacility.billingModel]
    : null;

  return (
    <div className="space-y-5">
      {toast && (
        <div className="bg-surface border border-success rounded-xl px-4 py-3 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <span className="h-2.5 w-2.5 rounded-full bg-success shrink-0" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Property Bar & KPI / Portfolio Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              {operatorScope === 'PORTFOLIO'
                ? 'Regional Operations • Multi-Site Rollup'
                : `Storage Operator CRM • ${activeFacility.brand}`}
            </span>
            <h1 className="text-xl font-bold text-primary mt-0.5">
              {operatorScope === 'PORTFOLIO'
                ? `All Managed Locations (${facilities.length})`
                : activeFacility.name}
            </h1>
            <p className="text-xs text-secondary">
              {operatorScope === 'PORTFOLIO'
                ? `${portfolioStats.totalOccupied} of ${portfolioStats.totalCapacity} units leased across ${facilities.length} active facilities`
                : `${activeFacility.address || activeFacility.city} • ${activeFacility.totalUnits} Total Units (${activeFacility.occupiedUnits} Leased)`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Single Store vs All Locations Scope Toggle */}
            <div className="inline-flex bg-surface-subtle p-1 rounded-xl border border-border gap-1">
              <button
                type="button"
                onClick={() => setOperatorScope('SINGLE_SITE')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  operatorScope === 'SINGLE_SITE'
                    ? 'bg-action-primary text-on-action-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                🏢 Single Store
              </button>
              <button
                type="button"
                onClick={() => setOperatorScope('PORTFOLIO')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  operatorScope === 'PORTFOLIO'
                    ? 'bg-action-primary text-on-action-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                📊 All Locations ({facilities.length})
              </button>
            </div>

            {/* Searchable Location Dropdown */}
            <div className="relative" ref={siteMenuRef}>
              <button
                ref={siteTriggerRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={siteMenuOpen}
                aria-controls="facility-site-menu"
                onClick={() => setSiteMenuOpen((o) => !o)}
                className="px-3.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer flex items-center gap-2"
              >
                <span>📍 {activeFacility.city}</span>
                <span className="text-[11px] text-secondary">
                  ({occPct}% occ)
                </span>
                <span className="text-[10px] text-secondary" aria-hidden="true">
                  {siteMenuOpen ? '▲' : '▾'}
                </span>
              </button>

              {siteMenuOpen && (
                <div
                  id="facility-site-menu"
                  role="listbox"
                  aria-label="Select facility location"
                  className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-2xl shadow-2xl p-3 space-y-2.5 z-50"
                >
                  <input
                    type="text"
                    autoFocus
                    aria-label="Search city, store name, or brand"
                    placeholder="Search city, store name, or brand..."
                    value={siteSearch}
                    onChange={(e) => setSiteSearch(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
                  />
                  <div className="max-h-72 overflow-y-auto space-y-2.5 pr-0.5">
                    {Object.entries(groupedDropdownSites).map(
                      ([region, sites]) => (
                        <div key={region} className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-secondary px-1">
                            {region}
                          </div>
                          {sites.map((f) => {
                            const fOccPct = Math.round(
                              (f.occupiedUnits / Math.max(1, f.totalUnits)) *
                                100,
                            );
                            const isSelected = f.id === activeFacility.id;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  setSelectedFacilityId(f.id);
                                  setOperatorScope('SINGLE_SITE');
                                  setDrillDown('none');
                                  setSiteMenuOpen(false);
                                  setSiteSearch('');
                                }}
                                className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-action-primary text-on-action-primary border-action-primary'
                                    : 'bg-surface-subtle border-border text-primary hover:border-brand-primary'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 font-bold">
                                  <span className="truncate">{f.city}</span>
                                  <span className="text-[11px] shrink-0">
                                    {fOccPct}% occ
                                  </span>
                                </div>
                                <div
                                  className={`text-[11px] truncate ${
                                    isSelected ? 'opacity-90' : 'text-secondary'
                                  }`}
                                >
                                  {f.name}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ),
                    )}
                    {filteredDropdownSites.length === 0 && (
                      <p className="text-xs text-secondary px-1 py-2">
                        No properties match &ldquo;{siteSearch}&rdquo;.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenWalkInMoveIn}
              className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm transition cursor-pointer"
            >
              + Walk-In Move-In
            </button>
          </div>
        </div>

        {/* Operational KPIs (Single Site) */}
        {operatorScope === 'SINGLE_SITE' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() =>
                  setDrillDown((d) =>
                    d === 'occupancy' ? 'none' : 'occupancy',
                  )
                }
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  drillDown === 'occupancy'
                    ? 'bg-surface-brand border-action-primary'
                    : 'bg-surface-subtle border-border hover:border-brand-primary'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-secondary font-medium">
                  <span>Physical Occupancy</span>
                  <span className="text-brand-primary font-bold">
                    Buildings A–D ▾
                  </span>
                </div>
                <div className="text-xl font-bold text-primary mt-1">
                  {occCount} / {facUnits.length} ({occPct}%)
                </div>
                <div className="text-xs text-secondary mt-0.5">
                  Click for wing-by-wing breakdown
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setDrillDown((d) => (d === 'revenue' ? 'none' : 'revenue'))
                }
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                  drillDown === 'revenue'
                    ? 'bg-surface-brand border-action-primary'
                    : 'bg-surface-subtle border-border hover:border-brand-primary'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-secondary font-medium">
                  <span>Monthly Rent Roll &amp; ECRI</span>
                  <span className="text-brand-primary font-bold">
                    Rate Variance ▾
                  </span>
                </div>
                <div className="text-xl font-bold text-primary mt-1">
                  ${actualBilledRent.toLocaleString()}/mo
                </div>
                <div className="text-xs text-secondary mt-0.5">
                  AutoPay {facUnits.filter((u) => u.autopayEnabled).length}/
                  {occCount} • +${ecriUpside.toLocaleString()}/mo ECRI upside
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('delinquency')}
                className="text-left p-3.5 rounded-xl bg-surface-subtle border border-border hover:border-danger transition cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs text-secondary font-medium">
                  <span>Past Due &amp; Overlocks</span>
                  <span className="text-danger font-bold">Manage Queue ▸</span>
                </div>
                <div className="text-xl font-bold text-danger mt-1">
                  {pastDueUnits.length} Past Due ($
                  {pastDueAmount.toLocaleString()}/mo)
                </div>
                <div className="text-xs text-secondary mt-0.5">
                  {lockedPastDueCount} Locked •{' '}
                  {Math.max(0, pastDueUnits.length - lockedPastDueCount)} Gate
                  Active
                </div>
              </button>
            </div>

            {drillDown === 'occupancy' && (
              <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary">
                    Building-by-Building Occupancy Drill-Down
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrillDown('none')}
                    className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
                  >
                    Close ✕
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {['A', 'B', 'C', 'D'].map((b) => {
                    const bUnits = facUnits.filter((u) => u.building === b);
                    if (!bUnits.length) return null;
                    const bOcc = bUnits.filter(
                      (u) => u.status !== 'Vacant',
                    ).length;
                    const bPct = Math.round((bOcc / bUnits.length) * 100);
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => {
                          setSelectedUnitId(bUnits[0].id);
                          if (
                            activeTab !== 'layout-builder' &&
                            activeTab !== 'blueprint' &&
                            activeTab !== 'satellite' &&
                            activeTab !== 'roster'
                          ) {
                            setActiveTab('layout-builder');
                          }
                        }}
                        className="p-3 rounded-xl bg-surface border border-border text-left hover:border-action-primary transition cursor-pointer space-y-1.5"
                      >
                        <div className="flex justify-between text-xs font-bold text-primary">
                          <span>Building {b}</span>
                          <span>{bPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className="h-full bg-success"
                            style={{ width: `${bPct}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-secondary">
                          {bOcc}/{bUnits.length} leased • Jump to{' '}
                          {bUnits[0].unitNumber}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {drillDown === 'revenue' && (
              <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-primary">
                    Rent Roll &amp; Street-Rate Variance Drill-Down
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrillDown('none')}
                    className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
                  >
                    Close ✕
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-surface border border-border">
                    <div className="text-secondary">Actual Billed Rent</div>
                    <div className="text-base font-bold text-primary mt-0.5">
                      ${actualBilledRent.toLocaleString()}/mo
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-surface border border-border">
                    <div className="text-secondary">
                      ECRI Upside (vs Street Rate)
                    </div>
                    <div className="text-base font-bold text-warning mt-0.5">
                      +${ecriUpside.toLocaleString()}/mo
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-surface border border-border">
                    <div className="text-secondary">AutoPay Enrollment</div>
                    <div className="text-base font-bold text-success mt-0.5">
                      {facUnits.filter((u) => u.autopayEnabled).length} /{' '}
                      {occCount} leased units
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* PORTFOLIO VIEW */}
      {operatorScope === 'PORTFOLIO' ? (
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <div className="text-xs text-secondary font-medium">
                Portfolio Occupancy
              </div>
              <div className="text-xl font-bold text-primary mt-1">
                {portfolioStats.occPct}% ({portfolioStats.totalOccupied}/
                {portfolioStats.totalCapacity})
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <div className="text-xs text-secondary font-medium">
                Tracked Unit Rent Roll
              </div>
              <div className="text-xl font-bold text-primary mt-1">
                ${portfolioStats.allBilled.toLocaleString()}/mo
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <div className="text-xs text-secondary font-medium">
                Total Past Due Exposure
              </div>
              <div className="text-xl font-bold text-danger mt-1">
                {portfolioStats.pastDueCount} units ($
                {portfolioStats.allPastDueAmt.toLocaleString()})
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
              <div className="text-xs text-secondary font-medium">
                Portfolio ECRI Opportunity
              </div>
              <div className="text-xl font-bold text-warning mt-1">
                +${portfolioStats.allEcri.toLocaleString()}/mo
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-sm font-bold text-primary">
              Regional Store Comparison
            </h2>
            <input
              type="text"
              placeholder="Filter portfolio by city, brand, or region..."
              value={portfolioSearch}
              onChange={(e) => setPortfolioSearch(e.target.value)}
              className="w-full sm:w-72 px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-secondary">
                  <th className="py-2.5 px-3 font-bold">Store &amp; Brand</th>
                  <th className="py-2.5 px-3 font-bold">City / Region</th>
                  <th className="py-2.5 px-3 font-bold">Occupancy</th>
                  <th className="py-2.5 px-3 font-bold">Tracked Rent Roll</th>
                  <th className="py-2.5 px-3 font-bold">Past Due / Overlock</th>
                  <th className="py-2.5 px-3 font-bold">Lockers</th>
                  <th className="py-2.5 px-3 font-bold">ECRI Upside</th>
                  <th className="py-2.5 px-3 font-bold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {facilities
                  .filter((f) => {
                    const q = portfolioSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      f.name.toLowerCase().includes(q) ||
                      f.city.toLowerCase().includes(q) ||
                      f.brand.toLowerCase().includes(q) ||
                      (f.region || '').toLowerCase().includes(q)
                    );
                  })
                  .map((f) => {
                    const fUnits = units.filter((u) => u.facilityId === f.id);
                    const fOcc = fUnits.filter((u) => u.status !== 'Vacant');
                    const fRent = fOcc.reduce((s, u) => s + u.monthlyRent, 0);
                    const fPastDue = fUnits.filter(
                      (u) => u.status === 'Past Due',
                    );
                    const fLocked = fPastDue.filter(
                      (u) =>
                        u.gatePinStatus.toLowerCase().includes('suspended') ||
                        u.gatePinStatus.toLowerCase().includes('overlock'),
                    ).length;
                    const fEcri = fOcc.reduce(
                      (s, u) => s + Math.max(0, u.streetRate - u.monthlyRent),
                      0,
                    );
                    const fLockers = lockerTickets.filter(
                      (t) =>
                        t.facilityId === f.id && t.status !== 'PICKED_UP',
                    ).length;
                    const pct = Math.round(
                      (f.occupiedUnits / Math.max(1, f.totalUnits)) * 100,
                    );
                    return (
                      <tr
                        key={f.id}
                        className="hover:bg-surface-subtle transition-colors"
                      >
                        <td className="py-3 px-3">
                          <div className="font-bold text-primary">{f.name}</div>
                          <div className="text-[11px] text-secondary">
                            {f.brand}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-primary">
                            {f.city}
                          </div>
                          <div className="text-[11px] text-secondary">
                            {f.region || 'Standard'}
                          </div>
                        </td>
                        <td className="py-3 px-3 min-w-[130px]">
                          <div className="font-bold text-primary">
                            {pct}% ({f.occupiedUnits}/{f.totalUnits})
                          </div>
                          <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden mt-1">
                            <div
                              className="h-full bg-success"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-3 font-bold text-primary">
                          ${fRent.toLocaleString()}/mo
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-danger">
                            {fPastDue.length} Past Due
                          </span>
                          <div className="text-[11px] text-secondary">
                            {fLocked} overlocked
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-surface-subtle border border-border text-[11px] font-semibold text-primary">
                            {fLockers} active
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-warning">
                          +${fEcri.toLocaleString()}/mo
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFacilityId(f.id);
                              setOperatorScope('SINGLE_SITE');
                              setActiveTab('layout-builder');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-semibold transition cursor-pointer"
                          >
                            Open Store ▸
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* SINGLE-STORE WORKSPACE */
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-5">
          {/* Site-Level Daily Activity Strip (Storable Edge / myHub-style) */}
          {(() => {
            const occupiedList = facUnits.filter((u) => u.status === 'Occupied');
            const vacantCount = facUnits.filter((u) => u.status === 'Vacant').length;
            const autopayCount = occupiedList.filter((u) => u.autopayEnabled).length;
            const autopayPct =
              occupiedList.length > 0
                ? Math.round((autopayCount / occupiedList.length) * 100)
                : 0;
            const collectedMo = occupiedList.reduce((s, u) => s + u.monthlyRent, 0);
            return (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className="p-2.5 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border text-left cursor-pointer"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                    Occupied Doors
                  </div>
                  <div className="text-base font-bold text-primary mt-0.5">
                    {occupiedList.length} / {facUnits.length}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('layout-builder')}
                  className="p-2.5 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border text-left cursor-pointer"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                    Vacant Ready
                  </div>
                  <div className="text-base font-bold text-brand-primary mt-0.5">
                    {vacantCount} Units
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('delinquency')}
                  className="p-2.5 rounded-xl bg-danger-background/60 hover:bg-danger-background border border-border text-left cursor-pointer"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-danger">
                    Past Due Balance
                  </div>
                  <div className="text-base font-bold text-danger mt-0.5">
                    {pastDueUnits.length} (${pastDueAmount.toLocaleString()})
                  </div>
                </button>
                <div className="p-2.5 rounded-xl bg-success-background/60 border border-border text-left">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-success">
                    Active Rent Roll
                  </div>
                  <div className="text-base font-bold text-success mt-0.5">
                    ${collectedMo.toLocaleString()}/mo
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('lockers')}
                  className="p-2.5 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border text-left cursor-pointer col-span-2 md:col-span-1"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                    AutoPay · Lockers
                  </div>
                  <div className="text-base font-bold text-primary mt-0.5">
                    {autopayPct}% · {openLockerCount} Open
                  </div>
                </button>
              </div>
            );
          })()}

          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-border">
            <div className="inline-flex flex-wrap bg-surface-subtle p-1 rounded-xl border border-border gap-1">
              {(
                [
                  { id: 'layout-builder', label: '🏗️ Layout Builder' },
                  { id: 'roster', label: '📋 Rent Roll' },
                  { id: 'delinquency', label: '⚠️ Past Due & Tasks' },
                  {
                    id: 'lockers',
                    label: `📦 Lockers${openLockerCount ? ` (${openLockerCount})` : ''}`,
                  },
                  { id: 'import', label: '📥 PMS Import' },
                  { id: 'audit', label: '📜 Audit & Settings' },
                  { id: 'satellite', label: '🛰️ Satellite Overlay' },
                  { id: 'blueprint', label: '🧊 Legacy 3D Blueprint' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeTab === t.id
                      ? 'bg-action-primary text-on-action-primary shadow-sm'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Size Filter strictly scoped to Map tabs */}
            {(activeTab === 'blueprint' || activeTab === 'satellite') && (
              <div className="flex flex-wrap items-center gap-1.5">
                {sizeOptions.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSizeFilter(sz)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      sizeFilter === sz
                        ? 'bg-neutral-dark text-neutral-light border-neutral-dark'
                        : 'bg-surface-subtle border-border text-secondary hover:text-primary'
                    }`}
                  >
                    {sz === 'All' ? 'All Sizes' : sz}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeTab === 'satellite' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8">
                <SatelliteSiteMap
                  facility={activeFacility}
                  units={facUnits}
                  selectedUnitId={selectedUnit?.id}
                  sizeFilter={sizeFilter}
                  onSelectUnit={setSelectedUnitId}
                  onNotify={notify}
                  onSaveCalibrationToCloud={handleCalibrationSave}
                />
              </div>
              <div className="lg:col-span-4">
                <UnitInspector
                  unit={selectedUnit}
                  operatorRole={operatorRole}
                  onOpenLeaseModal={(u, isNew) =>
                    setLeaseModalState({
                      open: true,
                      unit: u,
                      isNewMoveIn: isNew,
                    })
                  }
                  onRecordPayment={(uid, waive) => {
                    recordPayment(uid, waive);
                    notify(
                      `✓ Recorded payment${waive ? ' (late fee waived)' : ''}.`,
                    );
                  }}
                  onSendPayLink={(uid, channel) => {
                    sendTenantNotice(uid, channel);
                    notify(`📲 Sent ${channel} PayLink notice.`);
                  }}
                  onToggleGateLock={(uid) => {
                    toggleUnitGateLock(uid);
                    notify('Updated gate keypad lock status.');
                  }}
                  onToggleAutopay={(uid) => {
                    toggleUnitAutopay(uid);
                    notify('Updated unit AutoPay status.');
                  }}
                  onVacateUnit={(uid) => {
                    vacateUnit(uid);
                    notify('Unit moved out and reset to street rate.');
                  }}
                  onFlagPastDue={(uid) => {
                    setUnitPastDue(uid);
                    notify('Unit marked Past Due.');
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === 'blueprint' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8">
                <FacilityBlueprint3D
                  facility={activeFacility}
                  units={facUnits}
                  selectedUnitId={selectedUnit?.id}
                  sizeFilter={sizeFilter}
                  onSelectUnit={setSelectedUnitId}
                />
              </div>
              <div className="lg:col-span-4">
                <UnitInspector
                  unit={selectedUnit}
                  operatorRole={operatorRole}
                  onOpenLeaseModal={(u, isNew) =>
                    setLeaseModalState({
                      open: true,
                      unit: u,
                      isNewMoveIn: isNew,
                    })
                  }
                  onRecordPayment={(uid, waive) => {
                    recordPayment(uid, waive);
                    notify(
                      `✓ Recorded payment${waive ? ' (late fee waived)' : ''}.`,
                    );
                  }}
                  onSendPayLink={(uid, channel) => {
                    sendTenantNotice(uid, channel);
                    notify(`📲 Sent ${channel} PayLink notice.`);
                  }}
                  onToggleGateLock={(uid) => {
                    toggleUnitGateLock(uid);
                    notify('Updated gate keypad lock status.');
                  }}
                  onToggleAutopay={(uid) => {
                    toggleUnitAutopay(uid);
                    notify('Updated unit AutoPay status.');
                  }}
                  onVacateUnit={(uid) => {
                    vacateUnit(uid);
                    notify('Unit moved out and reset to street rate.');
                  }}
                  onFlagPastDue={(uid) => {
                    setUnitPastDue(uid);
                    notify('Unit marked Past Due.');
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === 'roster' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'All', count: facUnits.length },
                        {
                          id: 'Occupied',
                          count: facUnits.filter(
                            (u) => u.status === 'Occupied',
                          ).length,
                        },
                        {
                          id: 'Vacant',
                          count: facUnits.filter((u) => u.status === 'Vacant')
                            .length,
                        },
                        {
                          id: 'Past Due',
                          count: facUnits.filter(
                            (u) => u.status === 'Past Due',
                          ).length,
                        },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setRosterStatus(st.id)}
                        className={`px-3 py-1 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          rosterStatus === st.id
                            ? 'bg-action-primary text-on-action-primary border-action-primary'
                            : 'bg-surface-subtle border-border text-secondary hover:text-primary'
                        }`}
                      >
                        {st.id} ({st.count})
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportRosterCsv}
                    className="px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary cursor-pointer"
                  >
                    ⬇ Export CSV
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Search unit #, tenant, email, phone, or PIN..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="sm:col-span-5 px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
                  />
                  <select
                    value={rosterBuilding}
                    onChange={(e) => setRosterBuilding(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                  >
                    <option value="All">All Bldgs</option>
                    {['A', 'B', 'C', 'D'].map((b) => (
                      <option key={b} value={b}>
                        Bldg {b}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rosterSize}
                    onChange={(e) => setRosterSize(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                  >
                    {sizeOptions.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz === 'All' ? 'All Sizes' : sz}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rosterSort}
                    onChange={(e) =>
                      setRosterSort(e.target.value as RosterSort)
                    }
                    className="sm:col-span-3 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                  >
                    <option value="unit">Sort: Unit #</option>
                    <option value="rent-desc">Sort: Rent High → Low</option>
                    <option value="ecri-desc">Sort: ECRI Upside</option>
                    <option value="status">Sort: Status</option>
                  </select>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-surface-subtle border-b border-border text-secondary">
                        <th className="py-2.5 px-3 font-bold">Unit</th>
                        <th className="py-2.5 px-3 font-bold">Size &amp; Type</th>
                        <th className="py-2.5 px-3 font-bold">Leaseholder</th>
                        <th className="py-2.5 px-3 font-bold">Rent / Street</th>
                        <th className="py-2.5 px-3 font-bold">Paid Thru</th>
                        <th className="py-2.5 px-3 font-bold">Gate / AutoPay</th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredRosterUnits.map((u) => {
                        const isSel = selectedUnit?.id === u.id;
                        const statusPill =
                          u.status === 'Occupied'
                            ? 'bg-success-background text-success'
                            : u.status === 'Past Due'
                              ? 'bg-danger-background text-danger'
                              : 'bg-surface-brand text-brand-primary';
                        return (
                          <tr
                            key={u.id}
                            onClick={() => setSelectedUnitId(u.id)}
                            className={`cursor-pointer transition-colors ${
                              isSel
                                ? 'bg-surface-selected'
                                : 'hover:bg-surface-subtle'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-bold text-primary whitespace-nowrap">
                              <div>{u.unitNumber}</div>
                              <div className="text-[10px] font-normal text-secondary">
                                Bldg {u.building} • F{u.floor || 1}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-primary">
                                {u.sizeCode}
                              </div>
                              <div className="text-[10px] text-secondary truncate max-w-[130px]">
                                {u.unitType}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-primary">
                                {u.tenantName}
                              </div>
                              <div className="text-[10px] text-secondary">
                                {u.tenantPhone}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-bold text-primary">
                                ${u.monthlyRent}/mo
                              </div>
                              <div className="text-[10px] text-secondary">
                                Street ${u.streetRate}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-secondary">
                              {u.paidThrough}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-mono text-[11px] text-primary">
                                {u.gatePinStatus}
                              </div>
                              <div className="text-[10px] text-secondary">
                                AutoPay: {u.autopayEnabled ? 'ON' : 'OFF'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border border-border ${statusPill}`}
                                >
                                  {u.status}
                                </span>
                                {u.status === 'Vacant' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedUnitId(u.id);
                                      setLeaseModalState({
                                        open: true,
                                        unit: u,
                                        isNewMoveIn: true,
                                      });
                                    }}
                                    className="px-2 py-0.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-[10px] font-bold cursor-pointer"
                                  >
                                    Move-In
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredRosterUnits.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 text-center text-xs text-secondary"
                          >
                            No units match your active Rent Roll filters.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4">
                <UnitInspector
                  unit={selectedUnit}
                  operatorRole={operatorRole}
                  onOpenLeaseModal={(u, isNew) =>
                    setLeaseModalState({
                      open: true,
                      unit: u,
                      isNewMoveIn: isNew,
                    })
                  }
                  onRecordPayment={(uid, waive) => {
                    recordPayment(uid, waive);
                    notify(
                      `✓ Recorded payment${waive ? ' (late fee waived)' : ''}.`,
                    );
                  }}
                  onSendPayLink={(uid, channel) => {
                    sendTenantNotice(uid, channel);
                    notify(`📲 Sent ${channel} PayLink notice.`);
                  }}
                  onToggleGateLock={(uid) => {
                    toggleUnitGateLock(uid);
                    notify('Updated gate keypad lock status.');
                  }}
                  onToggleAutopay={(uid) => {
                    toggleUnitAutopay(uid);
                    notify('Updated unit AutoPay status.');
                  }}
                  onVacateUnit={(uid) => {
                    vacateUnit(uid);
                    notify('Unit moved out and reset to street rate.');
                  }}
                  onFlagPastDue={(uid) => {
                    setUnitPastDue(uid);
                    notify('Unit marked Past Due.');
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === 'delinquency' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-primary">
                    Past Due Accounts &amp; Operator Task Manager
                  </h2>
                  <p className="text-xs text-secondary">
                    Configure day-late thresholds for automated SMS, Email, and Gate Lockout tasks, or dispatch notices below.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-danger-background text-danger border border-border">
                  {pastDueUnits.length} Units Past Due ($
                  {pastDueAmount.toLocaleString()}/mo At Risk)
                </span>
              </div>

              {!isManager && (
                <div className="px-3.5 py-2.5 rounded-xl bg-warning-background border border-border text-xs font-medium text-warning">
                  Store Associate view: Automated lockout thresholds and unpaid manual gate unlocks are read-only. You can still send SMS/Email PayLinks and record payments.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {taskRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3.5 rounded-xl bg-surface-subtle border border-border space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-warning">
                        Day {rule.daysLate}+ Late
                      </span>
                      <label className="flex items-center gap-1 text-[11px] font-semibold text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!isManager}
                          checked={rule.autoRun}
                          onChange={(e) =>
                            updateRule(rule.id, { autoRun: e.target.checked })
                          }
                        />
                        Auto
                      </label>
                    </div>
                    <div className="text-sm font-bold text-primary">
                      {rule.title}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-secondary">Trigger at</span>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        disabled={!isManager}
                        value={rule.daysLate}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            daysLate: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-14 px-2 py-1 rounded-lg border border-border bg-surface text-xs font-bold text-primary text-center disabled:opacity-60"
                      />
                      <span className="text-secondary">days</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary pt-1 border-t border-border">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!isManager}
                          checked={rule.sendSms}
                          onChange={(e) =>
                            updateRule(rule.id, { sendSms: e.target.checked })
                          }
                        />
                        SMS
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!isManager}
                          checked={rule.sendEmail}
                          onChange={(e) =>
                            updateRule(rule.id, { sendEmail: e.target.checked })
                          }
                        />
                        Email
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!isManager}
                          checked={rule.autoLockGate}
                          onChange={(e) =>
                            updateRule(rule.id, {
                              autoLockGate: e.target.checked,
                            })
                          }
                        />
                        Lock Gate
                      </label>
                    </div>
                    <div className="text-[10px] text-secondary">
                      Template Owner: <strong>{rule.managedBy}</strong>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                {pastDueUnits.map((u) => {
                  const isGateLocked =
                    u.gatePinStatus.toLowerCase().includes('suspended') ||
                    u.gatePinStatus.toLowerCase().includes('overlock');
                  const unlockRestricted = isGateLocked && !isManager;
                  return (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl bg-surface-subtle border border-danger flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-danger-background text-danger border border-danger text-xs font-bold">
                            {u.unitNumber}
                          </span>
                          <span className="text-xs font-bold text-primary">
                            {u.tenantName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isGateLocked
                                ? 'bg-danger-background text-danger border-danger'
                                : 'bg-warning-background text-warning border-border'
                            }`}
                          >
                            {isGateLocked
                              ? '🔒 Past Due & Locked'
                              : '⚠️ Past Due (Gate Active)'}
                          </span>
                        </div>
                        <div className="text-xs text-secondary">
                          {u.tenantEmail} • {u.tenantPhone} • Paid Thru:{' '}
                          <strong className="text-danger">{u.paidThrough}</strong>{' '}
                          • Balance:{' '}
                          <strong className="text-primary">
                            ${u.monthlyRent}.00
                          </strong>{' '}
                          • Gate: <strong>{u.gatePinStatus}</strong>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            sendTenantNotice(u.id, 'SMS');
                            notify(
                              `📲 Sent SMS PayLink ($${u.monthlyRent}.00) to ${u.tenantName}`,
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-semibold cursor-pointer"
                        >
                          📲 Send SMS
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sendTenantNotice(u.id, 'Email');
                            notify(
                              `✉️ Sent Email PayLink to ${u.tenantEmail}`,
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-surface border border-border text-primary text-xs font-semibold cursor-pointer"
                        >
                          ✉️ Send Email
                        </button>
                        <button
                          type="button"
                          disabled={unlockRestricted}
                          onClick={() => {
                            toggleUnitGateLock(u.id);
                            notify(`Updated gate status for ${u.unitNumber}.`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-surface border border-border text-primary text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {unlockRestricted
                            ? '🔓 Unlock (Mgr)'
                            : isGateLocked
                              ? '🔓 Unlock Gate'
                              : '🔒 Lock Gate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            recordPayment(u.id, false);
                            notify(
                              `✓ Payment posted and ${u.unitNumber} restored to Occupied.`,
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
                        >
                          {isGateLocked
                            ? '✓ Mark Paid & Unlock'
                            : '✓ Mark Paid'}
                        </button>
                        <a
                          href={`/pay?unit=${encodeURIComponent(u.id)}`}
                          className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-brand-primary text-xs font-semibold hover:border-brand-primary"
                        >
                          🎫 /pay Pass
                        </a>
                        <a
                          href={`/app?cureUnit=${encodeURIComponent(u.id)}`}
                          className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-warning text-xs font-semibold hover:border-warning"
                        >
                          🤝 Debt-Cure
                        </a>
                      </div>
                    </div>
                  );
                })}
                {pastDueUnits.length === 0 && (
                  <div className="p-6 rounded-xl bg-success-background border border-border text-xs font-semibold text-success text-center">
                    ✓ Zero delinquent accounts at {activeFacility.name}.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'lockers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-primary">
                    Concierge Smart Locker Queue (Bays L-01 – L-04)
                  </h2>
                  <p className="text-xs text-secondary">
                    Manage sealed buyer handoffs and pickup PINs by Unit &amp; Order Ref without exposing stored unit contents.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    activeFacility.lockerHeartbeat === 'ONLINE'
                      ? 'bg-success-background text-success border-border'
                      : 'bg-warning-background text-warning border-border'
                  }`}
                >
                  Hardware Hub: {activeFacility.lockerHeartbeat || 'ONLINE'}
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {(['L-01', 'L-02', 'L-03', 'L-04'] as const).map((bayId) => {
                  const ticket = siteLockerTickets.find(
                    (t) => t.lockerId === bayId && t.status !== 'PICKED_UP',
                  );
                  const stateLabel = ticket
                    ? ticket.status === 'LOCKER_SEALED_BUYER_NOTIFIED'
                      ? 'SEALED • PIN Sent'
                      : 'RESERVED • Pending Drop'
                    : 'AVAILABLE';
                  const tone = ticket
                    ? ticket.status === 'LOCKER_SEALED_BUYER_NOTIFIED'
                      ? 'bg-surface-brand border-action-primary'
                      : 'bg-warning-background border-border'
                    : 'bg-surface-subtle border-border';
                  return (
                    <div
                      key={bayId}
                      className={`p-3.5 rounded-xl border ${tone} space-y-1`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-primary">
                          Bay {bayId}
                        </span>
                        <span className="text-[11px] font-bold text-brand-primary">
                          {stateLabel}
                        </span>
                      </div>
                      <div className="text-xs text-secondary">
                        {ticket
                          ? `Unit ${ticket.unitNumber} • ${ticket.escrowOrderRef}`
                          : 'Ready for next handoff'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {siteLockerTickets.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-action-primary text-on-action-primary font-bold">
                          {t.lockerId}
                        </span>
                        <span className="font-bold text-primary">
                          Unit {t.unitNumber} • {t.escrowOrderRef}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-surface border border-border font-semibold text-secondary">
                          {t.handoffMode === 'STAFF_SEALED_BIN_PULL'
                            ? 'Staff Sealed Bin Pull'
                            : 'Tenant Self-Drop'}
                        </span>
                      </div>
                      <div className="text-secondary">
                        SLA: <strong className="text-primary">{t.slaDue}</strong>{' '}
                        • Masked Buyer PIN:{' '}
                        <strong className="font-mono text-primary">
                          {t.pickupPinMasked}
                        </strong>{' '}
                        • Status:{' '}
                        <strong className="text-primary">{t.status}</strong>
                      </div>
                    </div>
                    <div>
                      {t.status !== 'PICKED_UP' ? (
                        <button
                          type="button"
                          onClick={() => {
                            advanceLockerTicket(t.id);
                            notify(
                              t.status === 'AWAITING_DROP'
                                ? `🔒 Sealed Locker ${t.lockerId} and texted pickup PIN to buyer.`
                                : `✓ Marked ${t.escrowOrderRef} picked up.`,
                            );
                          }}
                          className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                        >
                          {t.status === 'AWAITING_DROP'
                            ? '🔒 Seal Locker & Notify Buyer'
                            : '✓ Confirm Buyer Pickup'}
                        </button>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-success-background text-success border border-border font-bold">
                          ✓ Handoff Complete
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {siteLockerTickets.length === 0 && (
                  <div className="p-6 rounded-xl bg-surface-subtle border border-border text-xs text-secondary text-center">
                    No active concierge locker handoffs scheduled at this store.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'import' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-primary">
                  1-Click Competitor Software CSV Auto-Mapper
                </h2>
                <p className="text-xs text-secondary">
                  Select a PMS export preset or paste any Rent Roll / Walk-Thru CSV to populate the Blueprint, Satellite Map, and Rent Roll automatically.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {Object.values(COMPETITOR_PMS_PRESETS).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(p.id);
                      setCsvText(p.sampleCsv);
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      selectedPreset === p.id
                        ? 'bg-action-primary text-on-action-primary border-action-primary'
                        : 'bg-surface-subtle border-border text-primary'
                    }`}
                  >
                    <div className="text-xs font-bold">{p.name}</div>
                    <div className="text-xs opacity-80 mt-0.5">
                      {p.marketShare}
                    </div>
                    <div className="text-[11px] opacity-75 mt-1 truncate">
                      {p.exportPath}
                    </div>
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-primary">
                  Paste or Edit Competitor CSV Export:
                </label>
                <textarea
                  rows={5}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-subtle border border-border font-mono text-xs text-primary"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-secondary">
                  Imports unit dimensions, occupancy, lease rate, and gate PIN status directly into your active site layout.
                </div>
                <button
                  type="button"
                  onClick={handleCsvImport}
                  className="px-4 py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
                >
                  🚀 Auto-Map &amp; Import CSV onto Site Map
                </button>
              </div>

              {lastImportMsg && (
                <div className="p-3 rounded-xl bg-success-background border border-border text-xs font-semibold text-success">
                  ✅ {lastImportMsg}
                </div>
              )}
            </div>
          )}

          {activeTab === 'layout-builder' && (
            <div className="space-y-4">
              <FacilityLayoutBuilder
                facilityId={activeFacility.id}
                facilityName={activeFacility.name}
                crmUnits={facUnits}
                onInspectCrmUnit={(unit) => {
                  setSelectedUnitId(unit.id);
                  setLayoutInspectorOpen(true);
                }}
                onImportUnits={(newUnits, label) => {
                  importCsvUnits(activeFacility.id, newUnits, label);
                }}
              />
              {layoutInspectorOpen && selectedUnit && (
                <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 p-4">
                  <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-surface border border-border shadow-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-bold text-primary">
                        Live Unit Inspector · {selectedUnit.unitNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLayoutInspectorOpen(false)}
                        className="px-2.5 py-1 rounded-lg bg-surface-subtle border border-border text-xs font-semibold text-primary hover:bg-surface-secondary"
                      >
                        Close ✕
                      </button>
                    </div>
                    <UnitInspector
                      unit={selectedUnit}
                      operatorRole={operatorRole}
                      onOpenLeaseModal={(u, isNew) =>
                        setLeaseModalState({
                          open: true,
                          unit: u,
                          isNewMoveIn: isNew,
                        })
                      }
                      onRecordPayment={(uid, waive) => {
                        recordPayment(uid, waive);
                        notify(
                          `✓ Recorded payment${waive ? ' (late fee waived)' : ''}.`,
                        );
                      }}
                      onSendPayLink={(uid, channel) => {
                        sendTenantNotice(uid, channel);
                        notify(`📲 Sent ${channel} PayLink notice.`);
                      }}
                      onToggleGateLock={(uid) => {
                        toggleUnitGateLock(uid);
                        notify('Updated gate keypad lock status.');
                      }}
                      onToggleAutopay={(uid) => {
                        toggleUnitAutopay(uid);
                        notify('Updated unit AutoPay status.');
                      }}
                      onVacateUnit={(uid) => {
                        vacateUnit(uid);
                        notify('Unit moved out and reset to street rate.');
                      }}
                      onFlagPastDue={(uid) => {
                        setUnitPastDue(uid);
                        notify('Unit marked Past Due.');
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-primary">
                      Role Access Controls (RBAC)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-surface-brand text-brand-primary font-bold border border-border">
                      {isManager ? 'Regional Manager' : 'Store Associate'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-surface border border-border">
                      <div className="font-semibold text-success">
                        ✓ Allowed Now
                      </div>
                      <ul className="mt-1 space-y-0.5 text-secondary">
                        <li>• Move-in walk-ins &amp; edit contact info</li>
                        <li>• Record rent payments &amp; PayLinks</li>
                        <li>• Manage concierge smart lockers</li>
                        {isManager && (
                          <>
                            <li>• Waive late fees &amp; edit street rates</li>
                            <li>• Modify automated gate rules</li>
                          </>
                        )}
                      </ul>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface border border-border">
                      <div className="font-semibold text-primary">
                        {isManager
                          ? '✓ Full Manager Override'
                          : '🔒 Manager Only'}
                      </div>
                      <ul className="mt-1 space-y-0.5 text-secondary">
                        <li>• Unpaid manual past-due gate unlock</li>
                        <li>• Late-fee waivers &amp; street-rate edits</li>
                        <li>• Gateway MID &amp; channel plan view</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {isManager ? (
                  <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary">
                        Site Gateway, Sync &amp; Billing Settings (Manager Only)
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-success-background text-success border border-border font-bold">
                        {activeFacility.midStatus || 'LIVE_TSYS'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="p-2.5 rounded-lg bg-surface border border-border">
                        <div className="text-secondary">Commercial Plan</div>
                        <div className="font-bold text-primary mt-0.5">
                          {badge ? badge.shortLabel : 'Direct'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-surface border border-border">
                        <div className="text-secondary">Monthly CRM Fee</div>
                        <div className="font-bold text-primary mt-0.5">
                          ${economics.facilitySaasFee}/mo
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-surface border border-border">
                        <div className="text-secondary">Channel Partner</div>
                        <div className="font-bold text-primary mt-0.5 truncate">
                          {activeVar?.name || 'Direct'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-surface border border-border">
                        <div className="text-secondary">
                          Last PMS / Escrow Sync
                        </div>
                        <div className="font-bold text-primary mt-0.5 truncate">
                          {activeFacility.lastPmsSync || 'Active'}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-warning-background border border-border flex items-center justify-center text-center text-xs text-warning font-semibold">
                    🔒 Gateway MID settings, fee waivers, and billing plan terms are restricted to Regional Managers.
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-primary">
                    Property Gate, Lease &amp; Operational Audit Trail
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        'ALL',
                        'GATE',
                        'LEASE',
                        'PAYMENT',
                        'NOTICE',
                        'LOCKER',
                        'IMPORT',
                        'BILLING',
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAuditFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          auditFilter === cat
                            ? 'bg-action-primary text-on-action-primary border-action-primary'
                            : 'bg-surface-subtle border-border text-secondary hover:text-primary'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-surface-subtle border-b border-border text-secondary">
                        <th className="py-2 px-3 font-bold">Time</th>
                        <th className="py-2 px-3 font-bold">Category</th>
                        <th className="py-2 px-3 font-bold">Actor</th>
                        <th className="py-2 px-3 font-bold">Event Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {siteAuditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-3 whitespace-nowrap text-secondary">
                            {log.timestamp}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full bg-surface-subtle border border-border text-[10px] font-bold text-primary">
                              {log.category}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-primary">
                            {log.actorName}
                          </td>
                          <td className="py-2.5 px-3 text-primary">
                            {log.summary}
                          </td>
                        </tr>
                      ))}
                      {siteAuditLogs.length === 0 && (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-6 text-center text-secondary"
                          >
                            No audit events recorded for this category yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <LeaseModal
        open={leaseModalState.open}
        unit={leaseModalState.unit}
        isNewMoveIn={leaseModalState.isNewMoveIn}
        operatorRole={operatorRole}
        onClose={() =>
          setLeaseModalState({ open: false, unit: null, isNewMoveIn: false })
        }
        onSave={(uid, payload, isNew) => {
          saveLease(uid, payload, isNew);
          notify(
            isNew
              ? `✓ Completed move-in for ${payload.tenantName} and activated gate PIN.`
              : `✓ Updated lease terms for ${payload.tenantName}.`,
          );
        }}
      />
    </div>
  );
};
