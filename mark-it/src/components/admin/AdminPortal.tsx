import React, { useEffect, useMemo, useState } from 'react';
import type {
  BillingModelId,
  Facility,
  MidRailStatus,
  ResellerPartner,
} from '../../types/facility';
import {
  BILLING_MODELS,
  BILLING_MODEL_BADGES,
  evaluateFacilityEconomics,
} from '../../lib/facilityEngine';
import { usePlatformStore } from '../../lib/platformStore';

type ModelMeta = {
  whoPays: string;
  facilityFee: string;
  varShare: string;
  bestFor: string;
};

const MODEL_COMPARISON_META: Record<BillingModelId, ModelMeta> = {
  MODEL_A_FREE_TROJAN_HORSE: {
    whoPays: 'Processing Only',
    facilityFee: '$0/mo',
    varShare: '75–85% Card Spread',
    bestFor: 'Fastest facility signups',
  },
  MODEL_B_WHOLESALE_VAR_MARKUP: {
    whoPays: 'Reseller ($49/mo)',
    facilityFee: '$149–$299/mo (VAR sets)',
    varShare: '100% Markup + Card',
    bestFor: 'ISO / VAR partner channel',
  },
  MODEL_C_DIRECT_BILL_VAR_REVSHARE: {
    whoPays: 'Facility ($199/mo)',
    facilityFee: '$199/mo',
    varShare: '40% SaaS + Card',
    bestFor: 'Direct enterprise sales',
  },
  MODEL_D_HYBRID_WAIVED: {
    whoPays: 'Waived >= $10k vol',
    facilityFee: '$0 or $199/mo',
    varShare: '40% SaaS (if billed)',
    bestFor: 'Driving payment adoption',
  },
};

const MID_BADGE_MAP: Record<MidRailStatus, string> = {
  LIVE_TSYS: 'TSYS Live',
  LIVE_FISERV: 'Fiserv Live',
  UNDERWRITING: 'Underwriting',
  PENDING_BOARDING: 'Pending Boarding',
};

export const AdminPortal: React.FC = () => {
  const {
    facilities,
    resellers,
    saveFacilityContract,
    applyGlobalBillingModel,
    provisionFacility,
    onboardReseller,
    setSelectedFacilityId,
  } = usePlatformStore();

  const [selectedSiteId, setSelectedSiteId] = useState<string>(
    facilities[0]?.id || '',
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Portfolio ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<'ALL' | BillingModelId>('ALL');
  const [resellerFilter, setResellerFilter] = useState<string>('ALL');
  const [midFilter, setMidFilter] = useState<'ALL' | MidRailStatus>('ALL');

  // Guarded Bulk Model confirmation
  const [pendingBulkModel, setPendingBulkModel] = useState<{
    id: BillingModelId;
    name: string;
  } | null>(null);

  // Modals
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [showVarModal, setShowVarModal] = useState(false);

  // New Facility form state
  const [newFacName, setNewFacName] = useState('');
  const [newFacBrand, setNewFacBrand] = useState('Independent Operator');
  const [newFacCity, setNewFacCity] = useState('Oklahoma City, OK');
  const [newFacRegion, setNewFacRegion] = useState('South Central');
  const [newFacUnits, setNewFacUnits] = useState(180);
  const [newFacVol, setNewFacVol] = useState(16000);
  const [newFacModel, setNewFacModel] = useState<BillingModelId>(
    'MODEL_D_HYBRID_WAIVED',
  );
  const [newFacVarId, setNewFacVarId] = useState(resellers[0]?.id || '');
  const [newFacStarterUnits, setNewFacStarterUnits] = useState(true);

  // New VAR form state
  const [newVarName, setNewVarName] = useState('');
  const [newVarRegion, setNewVarRegion] = useState('Southeast');
  const [newVarProcPct, setNewVarProcPct] = useState(80);
  const [newVarWholesale, setNewVarWholesale] = useState(49);
  const [newVarRetail, setNewVarRetail] = useState(199);
  const [newVarSubSplit, setNewVarSubSplit] = useState(25);
  const [newVarModels, setNewVarModels] = useState<BillingModelId[]>([
    'MODEL_B_WHOLESALE_VAR_MARKUP',
    'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
    'MODEL_D_HYBRID_WAIVED',
  ]);

  const selectedSite =
    facilities.find((f) => f.id === selectedSiteId) || facilities[0];

  // Staged contract draft (explicit Save / Discard)
  const [draftModel, setDraftModel] = useState<BillingModelId>(
    selectedSite?.billingModel || 'MODEL_D_HYBRID_WAIVED',
  );
  const [draftResellerId, setDraftResellerId] = useState<string>(
    selectedSite?.resellerId || '',
  );
  const [draftMidStatus, setDraftMidStatus] = useState<MidRailStatus>(
    selectedSite?.midStatus || 'LIVE_TSYS',
  );
  const [draftStripeActive, setDraftStripeActive] = useState<boolean>(
    selectedSite?.stripeConnectActive ?? true,
  );
  const [draftSettledVol, setDraftSettledVol] = useState<number>(
    selectedSite?.monthlyCardVolume || 10000,
  );
  const [draftTenantPro, setDraftTenantPro] = useState<number>(
    selectedSite?.tenantProCount ?? 25,
  );
  const [draftGmv, setDraftGmv] = useState<number>(
    selectedSite?.monthlyMarketplaceGmv ?? 3500,
  );
  const [simVolume, setSimVolume] = useState<number>(
    selectedSite?.monthlyCardVolume || 10000,
  );

  useEffect(() => {
    if (!selectedSite) return;
    setDraftModel(selectedSite.billingModel || 'MODEL_A_FREE_TROJAN_HORSE');
    setDraftResellerId(selectedSite.resellerId || resellers[0]?.id || '');
    setDraftMidStatus(selectedSite.midStatus || 'LIVE_TSYS');
    setDraftStripeActive(selectedSite.stripeConnectActive ?? true);
    setDraftSettledVol(selectedSite.monthlyCardVolume);
    setDraftTenantPro(selectedSite.tenantProCount ?? 0);
    setDraftGmv(selectedSite.monthlyMarketplaceGmv ?? 0);
    setSimVolume(selectedSite.monthlyCardVolume);
  }, [selectedSite?.id, selectedSite, resellers]);

  const isDirty = Boolean(
    selectedSite &&
      (draftModel !==
        (selectedSite.billingModel || 'MODEL_A_FREE_TROJAN_HORSE') ||
        draftResellerId !== (selectedSite.resellerId || '') ||
        draftMidStatus !== (selectedSite.midStatus || 'LIVE_TSYS') ||
        draftStripeActive !== (selectedSite.stripeConnectActive ?? true) ||
        draftSettledVol !== selectedSite.monthlyCardVolume ||
        draftTenantPro !== (selectedSite.tenantProCount ?? 0) ||
        draftGmv !== (selectedSite.monthlyMarketplaceGmv ?? 0)),
  );

  // Executive Full-Stack KPIs
  const portfolioSummary = useMemo(() => {
    return facilities.reduce(
      (acc, f) => {
        const ec = evaluateFacilityEconomics(f, resellers);
        return {
          cardVolume: acc.cardVolume + f.monthlyCardVolume,
          varPayout: +(acc.varPayout + ec.resellerTotal).toFixed(2),
          coreNet: +(acc.coreNet + ec.markitCoreTotal).toFixed(2),
          tenantProRev: +(acc.tenantProRev + ec.tenantProRevenue).toFixed(2),
          marketplaceRev: +(
            acc.marketplaceRev + ec.marketplaceFeeRevenue
          ).toFixed(2),
          fullStackNet: +(acc.fullStackNet + ec.markitFullStackTotal).toFixed(2),
          tenantProUsers: acc.tenantProUsers + (f.tenantProCount ?? 0),
        };
      },
      {
        cardVolume: 0,
        varPayout: 0,
        coreNet: 0,
        tenantProRev: 0,
        marketplaceRev: 0,
        fullStackNet: 0,
        tenantProUsers: 0,
      },
    );
  }, [facilities, resellers]);

  const filteredFacilities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return facilities.filter((f) => {
      if (modelFilter !== 'ALL' && f.billingModel !== modelFilter) return false;
      if (resellerFilter !== 'ALL' && f.resellerId !== resellerFilter)
        return false;
      if (midFilter !== 'ALL' && (f.midStatus || 'LIVE_TSYS') !== midFilter)
        return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        f.brand.toLowerCase().includes(q)
      );
    });
  }, [facilities, searchQuery, modelFilter, resellerFilter, midFilter]);

  const previewDraftEcon = useMemo(() => {
    if (!selectedSite) return null;
    return evaluateFacilityEconomics(
      {
        ...selectedSite,
        billingModel: draftModel,
        resellerId: draftResellerId,
        monthlyCardVolume: draftSettledVol,
        tenantProCount: draftTenantPro,
        monthlyMarketplaceGmv: draftGmv,
      },
      resellers,
    );
  }, [
    selectedSite,
    draftModel,
    draftResellerId,
    draftSettledVol,
    draftTenantPro,
    draftGmv,
    resellers,
  ]);

  const simulatorEcon = useMemo(() => {
    if (!selectedSite) return null;
    return evaluateFacilityEconomics(
      {
        ...selectedSite,
        billingModel: draftModel,
        resellerId: draftResellerId,
        monthlyCardVolume: simVolume,
        tenantProCount: draftTenantPro,
        monthlyMarketplaceGmv: draftGmv,
      },
      resellers,
    );
  }, [
    selectedSite,
    draftModel,
    draftResellerId,
    simVolume,
    draftTenantPro,
    draftGmv,
    resellers,
  ]);

  const bulkDelta = useMemo(() => {
    if (!pendingBulkModel) return null;
    const projectedFull = facilities.reduce(
      (s, f) =>
        s +
        evaluateFacilityEconomics(
          { ...f, billingModel: pendingBulkModel.id },
          resellers,
        ).markitFullStackTotal,
      0,
    );
    const changedSites = facilities.filter(
      (f) => f.billingModel !== pendingBulkModel.id,
    ).length;
    return {
      changedSites,
      projectedFull: +projectedFull.toFixed(2),
      delta: +(projectedFull - portfolioSummary.fullStackNet).toFixed(2),
    };
  }, [pendingBulkModel, facilities, resellers, portfolioSummary.fullStackNet]);

  const handleSaveContract = () => {
    if (!selectedSite) return;
    saveFacilityContract(selectedSite.id, {
      billingModel: draftModel,
      resellerId: draftResellerId || null,
      midStatus: draftMidStatus,
      stripeConnectActive: draftStripeActive,
      monthlyCardVolume: draftSettledVol,
      tenantProCount: draftTenantPro,
      monthlyMarketplaceGmv: draftGmv,
    });
    setStatusMsg(
      `Saved contract terms for ${selectedSite.name} (${BILLING_MODEL_BADGES[draftModel].shortLabel}). Synced across portals.`,
    );
  };

  const handleDiscardDraft = () => {
    if (!selectedSite) return;
    setDraftModel(selectedSite.billingModel || 'MODEL_A_FREE_TROJAN_HORSE');
    setDraftResellerId(selectedSite.resellerId || '');
    setDraftMidStatus(selectedSite.midStatus || 'LIVE_TSYS');
    setDraftStripeActive(selectedSite.stripeConnectActive ?? true);
    setDraftSettledVol(selectedSite.monthlyCardVolume);
    setDraftTenantPro(selectedSite.tenantProCount ?? 0);
    setDraftGmv(selectedSite.monthlyMarketplaceGmv ?? 0);
  };

  const handleCreateFacility = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFacName.trim();
    if (!name) return;
    const id = `${newFacCity
      .split(',')[0]
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
    const newFac: Facility = {
      id,
      name,
      brand: newFacBrand.trim() || 'Independent Operator',
      city: newFacCity.trim() || 'Oklahoma City, OK',
      region: newFacRegion.trim() || 'South Central',
      lat: 35.4676,
      lng: -97.5164,
      resellerId: newFacVarId || resellers[0]?.id || null,
      billingModel: newFacModel,
      monthlyCardVolume: Number(newFacVol) || 12000,
      totalUnits: Number(newFacUnits) || 150,
      occupiedUnits: Math.round((Number(newFacUnits) || 150) * 0.82),
      midStatus: 'UNDERWRITING',
      stripeConnectActive: true,
      lastPmsSync: 'Ready for CSV import',
      lockerHeartbeat: 'ONLINE',
      tenantProCount: 8,
      monthlyMarketplaceGmv: 1200,
    };
    provisionFacility(newFac, newFacStarterUnits);
    setSelectedSiteId(id);
    setShowProvisionModal(false);
    setNewFacName('');
    setStatusMsg(
      `Provisioned "${name}" (${newFac.city})${newFacStarterUnits ? ' with starter Blueprint units' : ''}.`,
    );
  };

  const handleCreateVar = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newVarName.trim();
    if (!name) return;
    const id = `VAR-${name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
    const partner: ResellerPartner = {
      id,
      name,
      region: newVarRegion.trim() || 'National',
      processingRevSharePct: Number(newVarProcPct) || 80,
      wholesaleFloor: Number(newVarWholesale) || 49,
      retailPrice: Number(newVarRetail) || 199,
      subAgentSplitPct: Number(newVarSubSplit) || 25,
      defaultRepName: 'Partner Desk',
      authorizedModels:
        newVarModels.length > 0
          ? newVarModels
          : ['MODEL_B_WHOLESALE_VAR_MARKUP'],
    };
    onboardReseller(partner);
    setShowVarModal(false);
    setNewVarName('');
    setStatusMsg(
      `Onboarded ISO / VAR partner "${name}" (${partner.processingRevSharePct}% processing split).`,
    );
  };

  const toggleVarModelOption = (m: BillingModelId) => {
    setNewVarModels((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
    );
  };

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="bg-surface border border-success rounded-xl px-4 py-3 shadow-sm flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-primary">
            ✓ {statusMsg}
          </span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Executive Full-Stack Economics Bar */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              MarkIt HQ • Commercial Strategy &amp; Unit Economics
            </span>
            <h1 className="text-xl font-bold text-primary mt-0.5">
              Full-Stack Portfolio Economics &amp; Site Provisioning
            </h1>
            <p className="text-xs text-secondary">
              Track SaaS billing, TSYS/Fiserv processing spread, Tenant Vault Pro ($9.99/mo), and Marketplace escrow flywheel across all properties.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowVarModal(true)}
              className="px-3.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer"
            >
              + Onboard VAR / ISO
            </button>
            <button
              type="button"
              onClick={() => setShowProvisionModal(true)}
              className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm transition cursor-pointer"
            >
              + Provision Facility
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">Settled Card Vol</div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${portfolioSummary.cardVolume.toLocaleString()}/mo
            </div>
            <div className="text-[11px] text-secondary">
              VAR Payout: ${portfolioSummary.varPayout.toFixed(2)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">
              Core Net (SaaS + Card)
            </div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${portfolioSummary.coreNet.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-secondary">
              Platform wholesale + bps
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">
              Tenant Vault Pro ($9.99)
            </div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${portfolioSummary.tenantProRev.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-secondary">
              {portfolioSummary.tenantProUsers} active tenants
            </div>
          </div>
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">
              /shop Escrow Fees (5%)
            </div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${portfolioSummary.marketplaceRev.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-secondary">
              Verified buyer take rate
            </div>
          </div>
          <div className="p-3 rounded-xl bg-success-background border border-success col-span-2 md:col-span-1">
            <div className="text-[11px] text-secondary font-semibold">
              Total MarkIt Full-Stack Net
            </div>
            <div className="text-base font-bold text-success mt-0.5">
              ${portfolioSummary.fullStackNet.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-success">
              Annualized: $
              {Math.round(portfolioSummary.fullStackNet * 12).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Billing Model Comparison Table */}
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-border text-secondary">
                <th className="py-2.5 px-3 font-bold">Billing Model</th>
                <th className="py-2.5 px-3 font-bold">Who Pays SaaS</th>
                <th className="py-2.5 px-3 font-bold">Facility Fee</th>
                <th className="py-2.5 px-3 font-bold">VAR Partner Cut</th>
                <th className="py-2.5 px-3 font-bold">Best For</th>
                <th className="py-2.5 px-3 font-bold text-right">
                  Portfolio Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {BILLING_MODELS.map((bm) => {
                const meta = MODEL_COMPARISON_META[bm.id];
                const activeCount = facilities.filter(
                  (f) => f.billingModel === bm.id,
                ).length;
                return (
                  <tr
                    key={bm.id}
                    className="hover:bg-surface-subtle transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="font-bold text-primary">{bm.name}</div>
                      <div className="text-[11px] text-secondary mt-0.5">
                        {activeCount} of {facilities.length} sites active
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-primary">
                      {meta.whoPays}
                    </td>
                    <td className="py-3 px-3 font-semibold text-primary">
                      {meta.facilityFee}
                    </td>
                    <td className="py-3 px-3 text-secondary">
                      {meta.varShare}
                    </td>
                    <td className="py-3 px-3 text-secondary">{meta.bestFor}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setPendingBulkModel({ id: bm.id, name: bm.name })
                        }
                        className="px-3 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-semibold transition cursor-pointer"
                      >
                        Apply to All...
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Guarded Bulk Portfolio Confirmation */}
        {pendingBulkModel && bulkDelta && (
          <div className="p-4 rounded-xl bg-warning-background border border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-bold text-warning">
                Confirm Portfolio Contract Change →{' '}
                {BILLING_MODEL_BADGES[pendingBulkModel.id].shortLabel}
              </div>
              <div className="text-primary">
                Updates <strong>{bulkDelta.changedSites}</strong> of{' '}
                {facilities.length} facilities. Projected Full-Stack Net:{' '}
                <strong>${bulkDelta.projectedFull.toFixed(2)}/mo</strong> (
                <span
                  className={
                    bulkDelta.delta >= 0
                      ? 'text-success font-bold'
                      : 'text-danger font-bold'
                  }
                >
                  {bulkDelta.delta >= 0 ? '+' : ''}
                  ${bulkDelta.delta.toFixed(2)}/mo
                </span>{' '}
                impact).
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingBulkModel(null)}
                className="px-3 py-1.5 rounded-lg bg-surface border border-border font-semibold text-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  applyGlobalBillingModel(pendingBulkModel.id);
                  setStatusMsg(
                    `Applied ${BILLING_MODEL_BADGES[pendingBulkModel.id].shortLabel} across ${facilities.length} sites.`,
                  );
                  setPendingBulkModel(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
              >
                Confirm Apply to All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Split View: Filterable Portfolio Ledger + Staged Configurator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary">
              Portfolio Ledger ({filteredFacilities.length} of{' '}
              {facilities.length})
            </h2>
            <span className="text-xs text-secondary">
              Click any property to edit contract &amp; simulate volume
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              placeholder="Search site name, city, or brand..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="sm:col-span-5 px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
            />
            <select
              value={modelFilter}
              onChange={(e) =>
                setModelFilter(e.target.value as 'ALL' | BillingModelId)
              }
              className="sm:col-span-3 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
            >
              <option value="ALL">All Models</option>
              {BILLING_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {BILLING_MODEL_BADGES[m.id].code}
                </option>
              ))}
            </select>
            <select
              value={resellerFilter}
              onChange={(e) => setResellerFilter(e.target.value)}
              className="sm:col-span-2 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
            >
              <option value="ALL">All VARs</option>
              {resellers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name.split(' ')[0]}
                </option>
              ))}
            </select>
            <select
              value={midFilter}
              onChange={(e) =>
                setMidFilter(e.target.value as 'ALL' | MidRailStatus)
              }
              className="sm:col-span-2 px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
            >
              <option value="ALL">All MIDs</option>
              <option value="LIVE_TSYS">TSYS Live</option>
              <option value="LIVE_FISERV">Fiserv Live</option>
              <option value="UNDERWRITING">Underwriting</option>
              <option value="PENDING_BOARDING">Pending</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {filteredFacilities.map((f) => {
              const ec = evaluateFacilityEconomics(f, resellers);
              const vp = resellers.find((v) => v.id === f.resellerId);
              const isSelected = selectedSite && f.id === selectedSite.id;
              const badge = f.billingModel
                ? BILLING_MODEL_BADGES[f.billingModel]
                : BILLING_MODEL_BADGES.MODEL_A_FREE_TROJAN_HORSE;
              const midLabel =
                MID_BADGE_MAP[f.midStatus || 'LIVE_TSYS'] || 'TSYS Live';
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedSiteId(f.id)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition cursor-pointer flex flex-wrap items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-action-primary bg-surface-brand shadow-sm'
                      : 'border-border bg-surface-subtle hover:border-brand-primary'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-primary">
                        {f.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-brand text-brand-primary border border-border">
                        {badge.shortLabel}
                      </span>
                    </div>
                    <div className="text-xs text-secondary">
                      {f.city} • VAR:{' '}
                      <strong className="text-primary">
                        {vp?.name || 'Direct'}
                      </strong>{' '}
                      • Vol:{' '}
                      <strong className="text-primary">
                        ${f.monthlyCardVolume.toLocaleString()}/mo
                      </strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-success-background text-success border border-border font-semibold">
                        MID: {midLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-secondary">
                        PMS: {f.lastPmsSync || 'Synced'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border border-border font-semibold ${
                          f.lockerHeartbeat === 'DEGRADED'
                            ? 'bg-warning-background text-warning'
                            : 'bg-surface text-secondary'
                        }`}
                      >
                        Lockers: {f.lockerHeartbeat || 'ONLINE'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-success">
                      Full-Stack: ${ec.markitFullStackTotal.toFixed(2)}/mo
                    </div>
                    <div className="text-[11px] text-primary">
                      Core: ${ec.markitCoreTotal.toFixed(2)}/mo
                    </div>
                    <div className="text-[11px] text-secondary">
                      VAR: ${ec.resellerTotal.toFixed(2)}/mo
                    </div>
                  </div>
                </button>
              );
            })}
            {filteredFacilities.length === 0 && (
              <div className="p-6 text-center text-xs text-secondary rounded-xl bg-surface-subtle border border-border">
                No properties match your active Admin filters.
              </div>
            )}
          </div>
        </div>

        {/* Right: Staged Site Contract Configurator */}
        {selectedSite && previewDraftEcon && simulatorEcon && (
          <div className="lg:col-span-5 bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4 lg:sticky lg:top-6">
            <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
                  Staged Site Contract Configurator
                </span>
                <h3 className="text-base font-bold text-primary mt-0.5">
                  {selectedSite.name}
                </h3>
                <p className="text-xs text-secondary">
                  {selectedSite.city} • {selectedSite.occupiedUnits}/
                  {selectedSite.totalUnits} units occupied
                </p>
              </div>
              <a
                href="/facility"
                onClick={() => setSelectedFacilityId(selectedSite.id)}
                className="px-2.5 py-1 rounded-lg bg-surface-subtle border border-border text-[11px] font-semibold text-primary hover:border-brand-primary shrink-0"
              >
                Open CRM ▸
              </a>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-primary block mb-1.5">
                  1. Billing Model
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {BILLING_MODELS.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => setDraftModel(bm.id)}
                      className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                        draftModel === bm.id
                          ? 'border-action-primary bg-surface-brand font-bold text-primary'
                          : 'border-border bg-surface-subtle text-secondary hover:text-primary'
                      }`}
                    >
                      {draftModel === bm.id ? '● ' : '○ '}
                      {bm.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-primary block mb-1">
                    2. Assigned VAR Partner
                  </label>
                  <select
                    value={draftResellerId}
                    onChange={(e) => setDraftResellerId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                  >
                    {resellers.map((vp) => (
                      <option key={vp.id} value={vp.id}>
                        {vp.name} ({vp.processingRevSharePct}%)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-primary block mb-1">
                    3. Gateway MID Status
                  </label>
                  <select
                    value={draftMidStatus}
                    onChange={(e) =>
                      setDraftMidStatus(e.target.value as MidRailStatus)
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                  >
                    <option value="LIVE_TSYS">LIVE (TSYS ISV)</option>
                    <option value="LIVE_FISERV">LIVE (Fiserv ISV)</option>
                    <option value="UNDERWRITING">MID Underwriting</option>
                    <option value="PENDING_BOARDING">Pending Boarding</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold text-primary block mb-1">
                    Settled Vol ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={draftSettledVol}
                    onChange={(e) =>
                      setDraftSettledVol(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-mono font-bold text-primary"
                  />
                </div>
                <div>
                  <label className="font-bold text-primary block mb-1">
                    Vault Pro Users
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draftTenantPro}
                    onChange={(e) =>
                      setDraftTenantPro(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-mono font-bold text-primary"
                  />
                </div>
                <div>
                  <label className="font-bold text-primary block mb-1">
                    /shop GMV ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={200}
                    value={draftGmv}
                    onChange={(e) =>
                      setDraftGmv(Math.max(0, Number(e.target.value)))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-mono font-bold text-primary"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 font-semibold text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftStripeActive}
                  onChange={(e) => setDraftStripeActive(e.target.checked)}
                />
                Stripe Connect Express active for /shop P2P escrow payouts
              </label>
            </div>

            {/* Commit / Discard Controls */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
              <span className="text-[11px] font-semibold text-secondary">
                {isDirty ? '● Unsaved contract edits' : '✓ Contract synced'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!isDirty}
                  onClick={handleDiscardDraft}
                  className="px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  Discard
                </button>
                <button
                  type="button"
                  disabled={!isDirty}
                  onClick={handleSaveContract}
                  className="px-3.5 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  Save Contract Changes
                </button>
              </div>
            </div>

            {/* What-If Card Volume Simulator */}
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-primary">
                  🔬 What-If Volume Simulator
                </span>
                <span className="font-mono font-bold text-brand-primary">
                  ${simVolume.toLocaleString()}/mo
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={60000}
                step={500}
                value={simVolume}
                onChange={(e) => setSimVolume(Number(e.target.value))}
                className="w-full"
              />
              <div className="space-y-1 pt-1 border-t border-border">
                <div className="flex justify-between">
                  <span className="text-secondary">Facility SaaS Fee</span>
                  <span className="font-bold text-primary">
                    ${simulatorEcon.facilitySaasFee.toFixed(2)}/mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">VAR Partner Total</span>
                  <span className="font-bold text-primary">
                    ${simulatorEcon.resellerTotal.toFixed(2)}/mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">
                    MarkIt Core (SaaS + Bps)
                  </span>
                  <span className="font-bold text-primary">
                    ${simulatorEcon.markitCoreTotal.toFixed(2)}/mo
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-secondary">
                    Flywheel (Vault Pro + 5% GMV)
                  </span>
                  <span className="font-bold text-primary">
                    $
                    {(
                      simulatorEcon.tenantProRevenue +
                      simulatorEcon.marketplaceFeeRevenue
                    ).toFixed(2)}
                    /mo
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-1.5">
                  <span className="font-bold text-primary">
                    Simulated Full-Stack HQ Net
                  </span>
                  <span className="font-bold text-success text-sm">
                    ${simulatorEcon.markitFullStackTotal.toFixed(2)}/mo
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Provision Facility Modal */}
      {showProvisionModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-surface-subtle flex items-center justify-between">
              <h2 className="text-base font-bold text-primary">
                Provision New Storage Facility
              </h2>
              <button
                type="button"
                onClick={() => setShowProvisionModal(false)}
                className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateFacility} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-primary mb-1">
                  Property Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Midtown Vault Storage — Bricktown"
                  value={newFacName}
                  onChange={(e) => setNewFacName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Brand / Operator
                  </label>
                  <input
                    type="text"
                    value={newFacBrand}
                    onChange={(e) => setNewFacBrand(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    City, State
                  </label>
                  <input
                    type="text"
                    value={newFacCity}
                    onChange={(e) => setNewFacCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Region
                  </label>
                  <input
                    type="text"
                    value={newFacRegion}
                    onChange={(e) => setNewFacRegion(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Total Unit Capacity
                  </label>
                  <input
                    type="number"
                    min={10}
                    value={newFacUnits}
                    onChange={(e) => setNewFacUnits(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Est. Monthly Card Vol ($)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={newFacVol}
                    onChange={(e) => setNewFacVol(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Assigned VAR Partner
                  </label>
                  <select
                    value={newFacVarId}
                    onChange={(e) => setNewFacVarId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-border bg-surface text-primary font-semibold"
                  >
                    {resellers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-primary mb-1">
                  Billing Model
                </label>
                <select
                  value={newFacModel}
                  onChange={(e) =>
                    setNewFacModel(e.target.value as BillingModelId)
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-border bg-surface text-primary font-semibold"
                >
                  {BILLING_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 font-semibold text-primary cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={newFacStarterUnits}
                  onChange={(e) => setNewFacStarterUnits(e.target.checked)}
                />
                Generate starter 3D blueprint &amp; rent roll units immediately
              </label>
              <div className="pt-3 border-t border-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-4 py-2 rounded-xl border border-border bg-surface-subtle font-semibold text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                >
                  ✓ Provision Site
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Onboard VAR Modal */}
      {showVarModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-surface-subtle flex items-center justify-between">
              <h2 className="text-base font-bold text-primary">
                Onboard New Reseller / ISO Partner
              </h2>
              <button
                type="button"
                onClick={() => setShowVarModal(false)}
                className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateVar} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-primary mb-1">
                  Partner / ISO Organization Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Sunbelt Security & Merchant Systems"
                  value={newVarName}
                  onChange={(e) => setNewVarName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Territory / Region
                  </label>
                  <input
                    type="text"
                    value={newVarRegion}
                    onChange={(e) => setNewVarRegion(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Processing Rev-Share (%)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={95}
                    value={newVarProcPct}
                    onChange={(e) => setNewVarProcPct(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Wholesale SaaS Floor ($/mo)
                  </label>
                  <input
                    type="number"
                    min={29}
                    value={newVarWholesale}
                    onChange={(e) => setNewVarWholesale(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Default Retail Price ($/mo)
                  </label>
                  <input
                    type="number"
                    min={99}
                    value={newVarRetail}
                    onChange={(e) => setNewVarRetail(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
                <div>
                  <label className="block font-bold text-primary mb-1">
                    Sub-Agent Rep Split (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={newVarSubSplit}
                    onChange={(e) => setNewVarSubSplit(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-primary"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-primary mb-1">
                  Authorized Billing Models
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {BILLING_MODELS.map((bm) => (
                    <label
                      key={bm.id}
                      className="flex items-center gap-2 text-primary cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={newVarModels.includes(bm.id)}
                        onChange={() => toggleVarModelOption(bm.id)}
                      />
                      <span>{BILLING_MODEL_BADGES[bm.id].shortLabel}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowVarModal(false)}
                  className="px-4 py-2 rounded-xl border border-border bg-surface-subtle font-semibold text-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                >
                  ✓ Create Partner Org
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
