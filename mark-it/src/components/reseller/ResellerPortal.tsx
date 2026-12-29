import React, { useEffect, useMemo, useState } from 'react';
import type {
  BillingModelId,
  DealStage,
  DelinquencyRule,
} from '../../types/facility';
import {
  BILLING_MODELS,
  BILLING_MODEL_BADGES,
  DEFAULT_DELINQUENCY_RULES,
  evaluateFacilityEconomics,
} from '../../lib/facilityEngine';
import { usePlatformStore } from '../../lib/platformStore';

type ResellerTab = 'portfolio' | 'deals' | 'statements' | 'templates';

const DEAL_STAGES: { id: DealStage; label: string }[] = [
  { id: 'LEAD', label: 'Lead' },
  { id: 'DEAL_REGISTERED', label: 'Deal Registered' },
  { id: 'MID_UNDERWRITING', label: 'MID Underwriting' },
  { id: 'PMS_IMPORTED', label: 'PMS Imported' },
  { id: 'GATE_LINKED', label: 'Gate Linked' },
  { id: 'LIVE', label: 'Live' },
];

export const ResellerPortal: React.FC = () => {
  const {
    resellers,
    facilities,
    varDefaultRules,
    dealRegistrations,
    activeResellerId,
    setActiveResellerId,
    setSelectedFacilityId,
    updateResellerSettings,
    saveFacilityContract,
    saveVarTemplate,
    pushVarTemplateToFacilities,
    registerPartnerDeal,
    advancePartnerDeal,
  } = usePlatformStore();

  const [activeTab, setActiveTab] = useState<ResellerTab>('portfolio');
  const [toast, setToast] = useState<string | null>(null);
  const [portfolioSearch, setPortfolioSearch] = useState('');
  const [portfolioFilter, setPortfolioFilter] = useState<'ALL' | 'LIVE' | 'PENDING' | BillingModelId>('ALL');
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [contractEditOpen, setContractEditOpen] = useState(false);
  const [draftContractModel, setDraftContractModel] = useState<BillingModelId>('MODEL_B_WHOLESALE_VAR_MARKUP');
  const [draftContractRetail, setDraftContractRetail] = useState<string>('199');
  const [statementPeriod, setStatementPeriod] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const stmtMult = statementPeriod === 'annual' ? 12 : statementPeriod === 'quarterly' ? 3 : 1;

  const activeVar =
    resellers.find((v) => v.id === activeResellerId) || resellers[0];
  const varFacilities = useMemo(
    () => facilities.filter((f) => f.resellerId === activeVar.id),
    [facilities, activeVar.id],
  );
  const filteredVarFacilities = useMemo(() => {
    const q = portfolioSearch.trim().toLowerCase();
    return varFacilities.filter((f) => {
      const isPending =
        f.midStatus === 'UNDERWRITING' || f.midStatus === 'PENDING_BOARDING';
      if (portfolioFilter === 'LIVE' && isPending) return false;
      if (portfolioFilter === 'PENDING' && !isPending) return false;
      if (
        portfolioFilter !== 'ALL' &&
        portfolioFilter !== 'LIVE' &&
        portfolioFilter !== 'PENDING' &&
        f.billingModel !== portfolioFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q) ||
        f.brand.toLowerCase().includes(q)
      );
    });
  }, [varFacilities, portfolioSearch, portfolioFilter]);
  const editingFacility = useMemo(
    () => filteredVarFacilities.find((f) => f.id === editingSiteId) || filteredVarFacilities[0] || null,
    [filteredVarFacilities, editingSiteId],
  );
  const varDeals = useMemo(
    () => dealRegistrations.filter((d) => d.resellerId === activeVar.id),
    [dealRegistrations, activeVar.id],
  );

  const authorizedModels: BillingModelId[] = activeVar.authorizedModels || [
    'MODEL_B_WHOLESALE_VAR_MARKUP',
    'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
    'MODEL_D_HYBRID_WAIVED',
  ];

  // Custom default retail baseline input
  const [defaultRetailInput, setDefaultRetailInput] = useState<string>(
    String(activeVar.retailPrice),
  );
  useEffect(() => {
    setDefaultRetailInput(String(activeVar.retailPrice));
  }, [activeVar.id, activeVar.retailPrice]);

  // Deal Registration modal/panel state
  const [showDealForm, setShowDealForm] = useState(false);
  const [dealFacilityName, setDealFacilityName] = useState('');
  const [dealBrand, setDealBrand] = useState('Independent Operator');
  const [dealCity, setDealCity] = useState('Springfield, MO');
  const [dealUnits, setDealUnits] = useState(175);
  const [dealVol, setDealVol] = useState(18500);
  const [dealModel, setDealModel] = useState<BillingModelId>(
    authorizedModels[0] || 'MODEL_B_WHOLESALE_VAR_MARKUP',
  );
  const [dealRetail, setDealRetail] = useState(activeVar.retailPrice);
  const [dealRep, setDealRep] = useState(
    activeVar.defaultRepName || 'Channel Rep',
  );

  // Template push target facility checkboxes
  const [templateTargetIds, setTemplateTargetIds] = useState<string[]>(() =>
    varFacilities.map((f) => f.id),
  );
  useEffect(() => {
    setTemplateTargetIds(varFacilities.map((f) => f.id));
  }, [activeVar.id, varFacilities]);

  // Template draft rules synced to store
  const currentVarRules: DelinquencyRule[] =
    varDefaultRules[activeVar.id] || DEFAULT_DELINQUENCY_RULES;
  const [draftRules, setDraftRules] =
    useState<DelinquencyRule[]>(currentVarRules);
  useEffect(() => {
    setDraftRules(
      (varDefaultRules[activeVar.id] || DEFAULT_DELINQUENCY_RULES).map((r) => ({
        ...r,
      })),
    );
  }, [activeVar.id, varDefaultRules]);

  const repSplitPct = activeVar.subAgentSplitPct ?? 25;

  // Keep dealModel valid whenever switching partner orgs
  useEffect(() => {
    const allowed = activeVar.authorizedModels || [
      'MODEL_B_WHOLESALE_VAR_MARKUP',
      'MODEL_C_DIRECT_BILL_VAR_REVSHARE',
      'MODEL_D_HYBRID_WAIVED',
    ];
    if (!allowed.includes(dealModel)) {
      setDealModel(allowed[0]);
    }
    setDealRetail(activeVar.retailPrice);
    setDealRep(activeVar.defaultRepName || 'Channel Rep');
  }, [activeVar.id]);

  // Partner dropdown summaries (site count + monthly gross payout per partner)
  const partnerSummaries = useMemo(() => {
    return resellers.map((r) => {
      const sites = facilities.filter((f) => f.resellerId === r.id);
      const payout = sites.reduce(
        (sum, f) => sum + evaluateFacilityEconomics(f, resellers).resellerTotal,
        0,
      );
      return { id: r.id, name: r.name, siteCount: sites.length, payout: +payout.toFixed(2) };
    });
  }, [resellers, facilities]);

  const partnerTotals = useMemo(() => {
    const base = varFacilities.reduce(
      (acc, f) => {
        const ec = evaluateFacilityEconomics(f, resellers);
        const gross = ec.resellerTotal;
        const repCut = +(gross * (repSplitPct / 100)).toFixed(2);
        const isPending =
          f.midStatus === 'UNDERWRITING' || f.midStatus === 'PENDING_BOARDING';
        return {
          liveCount: acc.liveCount + (isPending ? 0 : 1),
          pendingCount: acc.pendingCount + (isPending ? 1 : 0),
          totalUnits: acc.totalUnits + f.totalUnits,
          cardVol: acc.cardVol + f.monthlyCardVolume,
          procCut: +(acc.procCut + ec.resellerProcCut).toFixed(2),
          saasCut: +(acc.saasCut + ec.resellerSaasCut).toFixed(2),
          grossCut: +(acc.grossCut + gross).toFixed(2),
          repCut: +(acc.repCut + repCut).toFixed(2),
          houseNet: +(acc.houseNet + (gross - repCut)).toFixed(2),
        };
      },
      {
        liveCount: 0,
        pendingCount: 0,
        totalUnits: 0,
        cardVol: 0,
        procCut: 0,
        saasCut: 0,
        grossCut: 0,
        repCut: 0,
        houseNet: 0,
      },
    );
    const openDeals = varDeals.filter((d) => d.stage !== 'LIVE');
    const pipelineVol = openDeals.reduce((s, d) => s + d.estMonthlyVolume, 0);
    return {
      ...base,
      openDealCount: openDeals.length,
      pipelineVol,
    };
  }, [varFacilities, varDeals, resellers, repSplitPct]);

  const applyDefaultRetailPrice = (price: number) => {
    const clean = Math.max(activeVar.wholesaleFloor, Math.round(price));
    updateResellerSettings(activeVar.id, { retailPrice: clean });
    setDefaultRetailInput(String(clean));
    setToast(
      `Updated default Model B retail CRM price to $${clean}/mo ($${clean - activeVar.wholesaleFloor}/mo partner margin).`,
    );
  };

  const handleDealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealFacilityName.trim()) return;
    registerPartnerDeal({
      resellerId: activeVar.id,
      facilityName: dealFacilityName.trim(),
      brand: dealBrand.trim() || 'Independent Operator',
      city: dealCity.trim() || 'Tulsa, OK',
      totalUnits: Number(dealUnits) || 150,
      estMonthlyVolume: Number(dealVol) || 15000,
      proposedModel: dealModel,
      proposedRetailPrice: Math.max(
        activeVar.wholesaleFloor,
        Number(dealRetail) || activeVar.retailPrice,
      ),
      salesRep: dealRep.trim() || 'Partner Rep',
    });
    setDealFacilityName('');
    setShowDealForm(false);
    setActiveTab('deals');
    setToast(`✓ Registered deal "${dealFacilityName.trim()}" under ${activeVar.name}.`);
  };

  const handleExportStatementCsv = () => {
    const header =
      'Facility,City,BillingPlan,CardVolume,Spread135bps,PartnerResidual,SaaSMargin,GrossPartnerPayout,RepSplitPct,RepCommission,NetHouseRetention,Status\n';
    const rows = varFacilities
      .map((f) => {
        const ec = evaluateFacilityEconomics(f, resellers);
        const spread = +(f.monthlyCardVolume * 0.0135).toFixed(2);
        const repAmt = +(ec.resellerTotal * (repSplitPct / 100)).toFixed(2);
        const houseAmt = +(ec.resellerTotal - repAmt).toFixed(2);
        const badge = f.billingModel
          ? BILLING_MODEL_BADGES[f.billingModel].code
          : 'Direct';
        const status =
          f.midStatus === 'UNDERWRITING' || f.midStatus === 'PENDING_BOARDING'
            ? 'Pending MID'
            : 'Settled';
        return [
          `"${f.name}"`,
          `"${f.city}"`,
          badge,
          f.monthlyCardVolume,
          spread.toFixed(2),
          ec.resellerProcCut.toFixed(2),
          ec.resellerSaasCut.toFixed(2),
          ec.resellerTotal.toFixed(2),
          repSplitPct,
          repAmt.toFixed(2),
          houseAmt.toFixed(2),
          status,
        ].join(',');
      })
      .join('\n');
    const blob = new Blob([header + rows], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeVar.id.toLowerCase()}-residual-statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(
      `⬇ Downloaded ${activeVar.id.toLowerCase()}-residual-statement.csv`,
    );
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="bg-surface border border-success rounded-xl px-4 py-3 shadow-sm flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-primary">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Partner Executive Header & KPIs */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-success">
              Reseller / ISO Partner Workspace
            </span>
            <h1 className="text-xl font-bold text-primary mt-0.5">
              {activeVar.name}
            </h1>
            <p className="text-xs text-secondary">
              Territory: {activeVar.region} • Processing Split:{' '}
              {activeVar.processingRevSharePct}% • Wholesale SaaS Floor: $
              {activeVar.wholesaleFloor}/mo • Rep Commission: {repSplitPct}%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
              <span>Partner Org</span>
              <select
                value={activeVar.id}
                onChange={(e) => setActiveResellerId(e.target.value)}
                aria-label="Select partner organization"
                className="px-2.5 py-1.5 rounded-xl bg-surface-subtle border border-border text-xs font-bold text-primary cursor-pointer"
              >
                {partnerSummaries.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.siteCount} {p.siteCount === 1 ? 'site' : 'sites'} · ${p.payout.toFixed(0)}/mo
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setActiveTab('deals');
                setShowDealForm(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm cursor-pointer"
            >
              + Register Facility Deal
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary font-medium">
              Partner Sites
            </div>
            <div className="text-lg font-bold text-primary mt-0.5">
              {partnerTotals.liveCount} Live
              {partnerTotals.pendingCount > 0 && (
                <span className="text-xs font-semibold text-warning ml-1.5">
                  +{partnerTotals.pendingCount} Pending
                </span>
              )}
            </div>
            <div className="text-[11px] text-secondary">
              {partnerTotals.totalUnits.toLocaleString()} units • ${partnerTotals.cardVol.toLocaleString()}/mo vol
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary font-medium">
              Open Deal Pipeline
            </div>
            <div className="text-lg font-bold text-primary mt-0.5">
              {partnerTotals.openDealCount}{' '}
              {partnerTotals.openDealCount === 1 ? 'Deal' : 'Deals'}
            </div>
            <div className="text-[11px] text-secondary">
              ${partnerTotals.pipelineVol.toLocaleString()}/mo est. card vol
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-success-background border border-success">
            <div className="text-[11px] text-secondary font-semibold">
              Gross Partner Payout/mo
            </div>
            <div className="text-lg font-bold text-success mt-0.5">
              ${partnerTotals.grossCut.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-success">
              ${Math.round(partnerTotals.grossCut * 12).toLocaleString()}/yr annualized
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary font-medium">
              Residuals vs. SaaS
            </div>
            <div className="text-sm font-bold text-primary mt-1">
              ${partnerTotals.procCut.toFixed(2)} bps • ${partnerTotals.saasCut.toFixed(2)} SaaS
            </div>
            <div className="text-[11px] text-secondary">
              {activeVar.processingRevSharePct}% of 135 bps + B/C/D cut
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-border col-span-2 md:col-span-1">
            <div className="text-[11px] text-secondary font-medium">
              Net House Retention
            </div>
            <div className="text-lg font-bold text-primary mt-0.5">
              ${partnerTotals.houseNet.toFixed(2)}/mo
            </div>
            <div className="text-[11px] text-secondary">
              After ${partnerTotals.repCut.toFixed(2)} rep split ({repSplitPct}
              %)
            </div>
          </div>
        </div>

        {/* Simple Buy Rates Card (ISO / VAR Reference) */}
        <div className="p-3 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
            Your Buy Rates ({activeVar.name})
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span>
              <strong className="text-primary">Processing:</strong>{' '}
              Keep <strong className="text-success">{activeVar.processingRevSharePct}%</strong>{' '}
              <span className="text-secondary">
                ({((135 * activeVar.processingRevSharePct) / 100).toFixed(1)} / 135 bps)
              </span>
            </span>
            <span>
              <strong className="text-primary">Model B SaaS Floor:</strong>{' '}
              <strong className="text-primary">${activeVar.wholesaleFloor}/mo</strong>{' '}
              <span className="text-secondary">(keep 100% markup)</span>
            </span>
            <span>
              <strong className="text-primary">Models C/D Split:</strong>{' '}
              <strong className="text-primary">40%</strong>{' '}
              <span className="text-secondary">($79.60/mo when billed)</span>
            </span>
            <span>
              <strong className="text-primary">Rep Split:</strong>{' '}
              <strong className="text-primary">{repSplitPct}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Partner Tabs */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-5">
        <div className="inline-flex flex-wrap bg-surface-subtle p-1 rounded-xl border border-border gap-1">
          {(
            [
              {
                id: 'portfolio',
                label: `🏢 Merchant Portfolio (${varFacilities.length})`,
              },
              {
                id: 'deals',
                label: `🚀 Deal Reg & MID Boarding (${varDeals.length})`,
              },
              { id: 'statements', label: '💵 Residual Statements & Rep Splits' },
              { id: 'templates', label: '🔐 Gate & Delinquency Templates' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: MERCHANT PORTFOLIO & PER-FACILITY PRICING */}
        {activeTab === 'portfolio' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-surface-subtle border border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-primary">
                  Default Model B Wholesale-to-Retail Baseline
                </div>
                <div className="text-xs text-secondary">
                  Wholesale floor is ${activeVar.wholesaleFloor}/mo. Applies to Model B accounts using partner default pricing (you can override per site below).
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[149, 199, 229, 299].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyDefaultRetailPrice(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      activeVar.retailPrice === p
                        ? 'bg-action-primary text-on-action-primary'
                        : 'bg-surface border border-border text-primary'
                    }`}
                  >
                    ${p}/mo (+${p - activeVar.wholesaleFloor})
                  </button>
                ))}
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={activeVar.wholesaleFloor}
                    value={defaultRetailInput}
                    onChange={(e) => setDefaultRetailInput(e.target.value)}
                    className="w-20 px-2 py-1.5 rounded-lg border border-border bg-surface text-xs font-bold text-primary"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      applyDefaultRetailPrice(
                        Number(defaultRetailInput) || activeVar.retailPrice,
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-primary hover:border-brand-primary cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>

            {/* Search & Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                placeholder="Search merchant name, city, or brand..."
                value={portfolioSearch}
                onChange={(e) => setPortfolioSearch(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-primary"
              />
              {(
                [
                  { id: 'ALL', label: `All (${varFacilities.length})` },
                  { id: 'LIVE', label: `Live (${partnerTotals.liveCount})` },
                  { id: 'PENDING', label: `Pending (${partnerTotals.pendingCount})` },
                  { id: 'MODEL_B_WHOLESALE_VAR_MARKUP', label: 'Model B' },
                  { id: 'MODEL_C_DIRECT_BILL_VAR_REVSHARE', label: 'Model C' },
                  { id: 'MODEL_D_HYBRID_WAIVED', label: 'Model D' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setPortfolioFilter(pill.id)}
                  className={`px-2.5 py-1 rounded-full border font-bold cursor-pointer ${
                    portfolioFilter === pill.id
                      ? 'bg-action-primary text-on-action-primary border-action-primary'
                      : 'bg-surface-subtle text-secondary hover:text-primary border-border'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Single-Source-of-Truth Portfolio Table (Click Row to Edit) */}
            {filteredVarFacilities.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border text-secondary">
                      <th className="py-2 px-3 font-bold">Site</th>
                      <th className="py-2 px-3 font-bold">Plan</th>
                      <th className="py-2 px-3 font-bold">MID</th>
                      <th className="py-2 px-3 font-bold text-right">Card Vol</th>
                      <th className="py-2 px-3 font-bold text-right">Residual</th>
                      <th className="py-2 px-3 font-bold text-right">SaaS Cut</th>
                      <th className="py-2 px-3 font-bold text-right">Gross/mo</th>
                      <th className="py-2 px-3 font-bold text-right">Net House</th>
                      <th className="py-2 px-3 font-bold text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredVarFacilities.map((f) => {
                      const ec = evaluateFacilityEconomics(f, resellers);
                      const repCut = +(ec.resellerTotal * (repSplitPct / 100)).toFixed(2);
                      const houseNet = +(ec.resellerTotal - repCut).toFixed(2);
                      const isPending =
                        f.midStatus === 'UNDERWRITING' ||
                        f.midStatus === 'PENDING_BOARDING';
                      const code = f.billingModel
                        ? BILLING_MODEL_BADGES[f.billingModel].code
                        : 'Direct';
                      const isSelected = editingFacility?.id === f.id;
                      return (
                        <tr
                          key={`sum-${f.id}`}
                          onClick={() => {
                            setEditingSiteId(f.id);
                            setContractEditOpen(false);
                          }}
                          className={`cursor-pointer ${
                            isSelected ? 'bg-surface-brand' : 'hover:bg-surface-subtle'
                          }`}
                        >
                          <td className="py-2 px-3">
                            <div className="font-bold text-primary">{f.name}</div>
                            <div className="text-[11px] text-secondary">
                              {f.city} • {f.totalUnits} units
                            </div>
                          </td>
                          <td className="py-2 px-3 font-semibold text-primary">{code}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-border ${
                                isPending
                                  ? 'bg-warning-background text-warning'
                                  : 'bg-success-background text-success'
                              }`}
                            >
                              {isPending ? 'Pending' : 'Live'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-primary">
                            ${f.monthlyCardVolume.toLocaleString()}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-primary">
                            ${ec.resellerProcCut.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-primary">
                            ${ec.resellerSaasCut.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-success">
                            ${ec.resellerTotal.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-primary">
                            ${houseNet.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <a
                              href="/facility"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedFacilityId(f.id);
                              }}
                              className="px-2 py-1 rounded-lg bg-surface border border-border text-[10px] font-bold text-primary hover:border-brand-primary"
                            >
                              Open CRM ▸
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-secondary rounded-xl bg-surface-subtle border border-border">
                {varFacilities.length === 0
                  ? `No live facilities assigned to ${activeVar.name} yet. Promote a deal in Deal Reg & MID Boarding to onboard a merchant.`
                  : 'No merchant sites match your active search/filter.'}
              </div>
            )}

            {/* Selected Site Plan & Pricing Drawer (replaces duplicated stacked cards) */}
            {editingFacility && (() => {
              const f = editingFacility;
              const ec = evaluateFacilityEconomics(f, resellers);
              const badge = f.billingModel
                ? BILLING_MODEL_BADGES[f.billingModel]
                : BILLING_MODEL_BADGES.MODEL_B_WHOLESALE_VAR_MARKUP;
              return (
                <div
                  key={f.id}
                  className="p-4 rounded-2xl bg-surface-subtle border-2 border-brand-primary/40 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                          Selected Merchant Controls
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-brand text-brand-primary border border-border">
                          {badge.shortLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-success-background text-success border border-border">
                          {f.midStatus || 'LIVE_TSYS'}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-primary">{f.name}</div>
                      <div className="text-xs text-secondary">
                        {f.city} • Card Vol:{' '}
                        <strong className="text-primary">
                          ${f.monthlyCardVolume.toLocaleString()}/mo
                        </strong>{' '}
                        • {ec.note}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right text-xs">
                        <div className="font-bold text-success text-sm">
                          ${ec.resellerTotal.toFixed(2)}/mo Partner Cut
                        </div>
                        <div className="text-secondary">
                          Residual: ${ec.resellerProcCut.toFixed(2)} + SaaS Margin: ${ec.resellerSaasCut.toFixed(2)}
                        </div>
                      </div>
                      <a
                        href="/facility"
                        onClick={() => setSelectedFacilityId(f.id)}
                        className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold"
                      >
                        Open Store CRM ▸
                      </a>
                    </div>
                  </div>

                  {/* Locked Contract Summary vs. Staged 2-Step Change Editor */}
                  {!contractEditOpen ? (
                    <div className="p-3 rounded-xl bg-surface border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-primary">
                          🔒 Active Contract: {badge.shortLabel}
                          {f.billingModel === 'MODEL_B_WHOLESALE_VAR_MARKUP' && (
                            <span className="ml-2 text-secondary font-semibold">
                              (Buy Rate ${activeVar.wholesaleFloor}/mo → Retail ${ec.effectiveRetailPrice}/mo)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-secondary">
                          Plan changes are locked against accidental clicks. Use Change Contract to preview margin impact before saving.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftContractModel(
                            f.billingModel || 'MODEL_B_WHOLESALE_VAR_MARKUP',
                          );
                          setDraftContractRetail(
                            String(f.customRetailPrice ?? activeVar.retailPrice),
                          );
                          setContractEditOpen(true);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border font-bold text-primary cursor-pointer shrink-0"
                      >
                        ✏️ Change Contract / Pricing
                      </button>
                    </div>
                  ) : (() => {
                    const isModelB = draftContractModel === 'MODEL_B_WHOLESALE_VAR_MARKUP';
                    const parsedDraftRetail = Number(draftContractRetail);
                    const isDraftRetailValid =
                      !isModelB ||
                      (draftContractRetail.trim() !== '' &&
                        Number.isFinite(parsedDraftRetail) &&
                        parsedDraftRetail >= activeVar.wholesaleFloor);
                    const previewRetailPrice = isDraftRetailValid
                      ? Math.round(parsedDraftRetail)
                      : activeVar.wholesaleFloor;
                    const nextEcon = evaluateFacilityEconomics(
                      {
                        ...f,
                        billingModel: draftContractModel,
                        customRetailPrice: isModelB ? previewRetailPrice : null,
                      },
                      resellers,
                    );
                    const delta = +(nextEcon.resellerTotal - ec.resellerTotal).toFixed(2);
                    const isNoChange =
                      draftContractModel === (f.billingModel || 'MODEL_B_WHOLESALE_VAR_MARKUP') &&
                      (!isModelB || previewRetailPrice === ec.effectiveRetailPrice);
                    const canConfirm = isDraftRetailValid && !isNoChange;
                    return (
                      <div className="p-3.5 rounded-xl bg-surface border-2 border-warning space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-warning">
                            Stage Contract Change — Review Before Confirming
                          </span>
                          <button
                            type="button"
                            onClick={() => setContractEditOpen(false)}
                            className="text-secondary hover:text-primary font-bold cursor-pointer"
                          >
                            Cancel ✕
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {BILLING_MODELS.map((bm) => {
                            const allowed = authorizedModels.includes(bm.id);
                            const picked = draftContractModel === bm.id;
                            return (
                              <button
                                key={bm.id}
                                type="button"
                                disabled={!allowed}
                                onClick={() => setDraftContractModel(bm.id)}
                                className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition ${
                                  picked
                                    ? 'border-action-primary bg-surface-brand text-primary cursor-pointer'
                                    : allowed
                                      ? 'border-border bg-surface-subtle text-secondary hover:text-primary cursor-pointer'
                                      : 'border-border bg-surface-subtle text-text-disabled opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span>
                                    {picked ? '● ' : '○ '}
                                    {BILLING_MODEL_BADGES[bm.id].code}
                                  </span>
                                  {!allowed && (
                                    <span className="text-[10px] font-bold text-warning">
                                      HQ Only
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-normal mt-0.5 truncate">
                                  {BILLING_MODEL_BADGES[bm.id].summary}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {isModelB && (
                          <div className="space-y-1 pt-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <label
                                htmlFor={`draft-retail-${f.id}`}
                                className="font-bold text-primary"
                              >
                                Retail SaaS Price (Buy Rate ${activeVar.wholesaleFloor}/mo):
                              </label>
                              <input
                                id={`draft-retail-${f.id}`}
                                type="number"
                                min={activeVar.wholesaleFloor}
                                step={1}
                                value={draftContractRetail}
                                aria-invalid={!isDraftRetailValid}
                                aria-describedby={
                                  !isDraftRetailValid
                                    ? `draft-retail-error-${f.id}`
                                    : undefined
                                }
                                onChange={(e) => setDraftContractRetail(e.target.value)}
                                className={`w-24 px-2.5 py-1 rounded-lg border bg-surface-subtle font-bold text-primary ${
                                  isDraftRetailValid
                                    ? 'border-border'
                                    : 'border-danger focus:outline-danger'
                                }`}
                              />
                              <span className="text-secondary">
                                (Margin: +$
                                {isDraftRetailValid
                                  ? Math.max(0, previewRetailPrice - activeVar.wholesaleFloor)
                                  : 0}
                                /mo)
                              </span>
                            </div>
                            {!isDraftRetailValid && (
                              <div
                                id={`draft-retail-error-${f.id}`}
                                role="alert"
                                className="text-[11px] font-semibold text-danger"
                              >
                                Enter a retail price of at least ${activeVar.wholesaleFloor}/mo (your wholesale floor) to confirm.
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                          <div>
                            <span className="text-secondary">Partner Payout Impact: </span>
                            <strong className="text-primary">
                              ${ec.resellerTotal.toFixed(2)} → ${nextEcon.resellerTotal.toFixed(2)}/mo
                            </strong>{' '}
                            <span
                              className={`font-bold ${
                                delta >= 0 ? 'text-success' : 'text-danger'
                              }`}
                            >
                              ({delta >= 0 ? '+' : ''}${delta.toFixed(2)}/mo)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setContractEditOpen(false)}
                              className="px-3 py-1.5 rounded-lg bg-surface-subtle border border-border font-semibold text-primary cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!canConfirm}
                              onClick={() => {
                                if (!canConfirm) return;
                                saveFacilityContract(f.id, {
                                  billingModel: draftContractModel,
                                  customRetailPrice: isModelB ? previewRetailPrice : null,
                                });
                                setContractEditOpen(false);
                                setToast(
                                  `✓ Confirmed contract update for ${f.name} → ${BILLING_MODEL_BADGES[draftContractModel].shortLabel}.`,
                                );
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {isNoChange ? 'No Changes to Confirm' : 'Confirm Contract Change'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 2: DEAL REG & MID BOARDING */}
        {activeTab === 'deals' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-primary">
                  Sub-Merchant Boarding &amp; Territory Deal Registration
                </h2>
                <p className="text-xs text-secondary">
                  Lock territory attribution, track TSYS/Fiserv MID underwriting, and promote boarded facilities directly to Live CRM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDealForm((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
              >
                {showDealForm ? 'Close Form' : '+ New Deal Registration'}
              </button>
            </div>

            {/* Stage Funnel Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {DEAL_STAGES.map((st) => {
                const cnt = varDeals.filter((d) => d.stage === st.id).length;
                return (
                  <div
                    key={st.id}
                    className="p-2.5 rounded-xl bg-surface-subtle border border-border text-xs"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                      {st.label}
                    </div>
                    <div className="text-base font-bold text-primary mt-0.5">
                      {cnt}
                    </div>
                  </div>
                );
              })}
            </div>

            {showDealForm && (
              <form
                onSubmit={handleDealSubmit}
                className="p-4 rounded-xl bg-surface-subtle border border-border space-y-3 text-xs"
              >
                <div className="font-bold text-primary">
                  Register Protected Facility Lead ({activeVar.name})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Facility Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Ozark Climate Vaults"
                      value={dealFacilityName}
                      onChange={(e) => setDealFacilityName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Operator / Brand
                    </label>
                    <input
                      type="text"
                      value={dealBrand}
                      onChange={(e) => setDealBrand(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      City, State
                    </label>
                    <input
                      type="text"
                      value={dealCity}
                      onChange={(e) => setDealCity(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Unit Count
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={dealUnits}
                      onChange={(e) => setDealUnits(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Est. Card Volume ($)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      step={500}
                      value={dealVol}
                      onChange={(e) => setDealVol(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Sales Rep
                    </label>
                    <input
                      type="text"
                      value={dealRep}
                      onChange={(e) => setDealRep(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-primary mb-1">
                      Proposed Plan
                    </label>
                    <select
                      value={dealModel}
                      onChange={(e) =>
                        setDealModel(e.target.value as BillingModelId)
                      }
                      className="w-full px-2.5 py-1.5 rounded-xl border border-border bg-surface font-semibold text-primary"
                    >
                      {authorizedModels.map((m) => (
                        <option key={m} value={m}>
                          {BILLING_MODEL_BADGES[m].shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  {dealModel === 'MODEL_B_WHOLESALE_VAR_MARKUP' && (
                    <div>
                      <label className="block font-bold text-primary mb-1">
                        Proposed Retail Price ($)
                      </label>
                      <input
                        type="number"
                        min={activeVar.wholesaleFloor}
                        value={dealRetail}
                        onChange={(e) => setDealRetail(Number(e.target.value))}
                        className="w-full px-3 py-1.5 rounded-xl border border-border bg-surface text-primary"
                      />
                    </div>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDealForm(false)}
                    className="px-3 py-1.5 rounded-xl bg-surface border border-border font-semibold text-primary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                  >
                    ✓ Register Deal
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {varDeals.map((d) => {
                const stIdx = DEAL_STAGES.findIndex((s) => s.id === d.stage);
                const nextLabel =
                  stIdx >= 0 && stIdx < DEAL_STAGES.length - 1
                    ? DEAL_STAGES[stIdx + 1].label
                    : null;
                return (
                  <div
                    key={d.id}
                    className="p-4 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-surface border border-border font-mono font-bold text-primary">
                          {d.id}
                        </span>
                        <span className="text-sm font-bold text-primary">
                          {d.facilityName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-surface-brand text-brand-primary border border-border font-semibold">
                          {BILLING_MODEL_BADGES[d.proposedModel].shortLabel}
                        </span>
                      </div>
                      <div className="text-secondary">
                        {d.city} • {d.totalUnits} units • Est. Vol:{' '}
                        <strong className="text-primary">
                          ${d.estMonthlyVolume.toLocaleString()}/mo
                        </strong>{' '}
                        • Est. Payout:{' '}
                        <strong className="text-success">
                          +$
                          {evaluateFacilityEconomics(
                            {
                              id: d.id,
                              name: d.facilityName,
                              brand: d.brand,
                              city: d.city,
                              region: activeVar.region,
                              lat: 0,
                              lng: 0,
                              resellerId: d.resellerId,
                              billingModel: d.proposedModel,
                              customRetailPrice: d.proposedRetailPrice,
                              monthlyCardVolume: d.estMonthlyVolume,
                              totalUnits: d.totalUnits,
                              occupiedUnits: d.totalUnits,
                            },
                            resellers,
                          ).resellerTotal.toFixed(2)}
                          /mo
                        </strong>{' '}
                        • Rep: <strong className="text-primary">{d.salesRep}</strong>{' '}
                        • Created {d.createdAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full border font-bold ${
                          d.stage === 'LIVE'
                            ? 'bg-success-background text-success border-border'
                            : 'bg-surface text-primary border-border'
                        }`}
                      >
                        {DEAL_STAGES[stIdx]?.label || d.stage}
                      </span>
                      {nextLabel && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = advancePartnerDeal(d.id);
                            setToast(
                              next === 'LIVE'
                                ? `🚀 Deal ${d.id} is LIVE! Created facility in CRM, Admin HQ, and Partner Portfolio with VAR gate defaults.`
                                : `Advanced deal ${d.id} → ${nextLabel}.`,
                            );
                          }}
                          className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                        >
                          Advance → {nextLabel}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: RESIDUAL STATEMENTS & REP SPLITS */}
        {activeTab === 'statements' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-primary">
                  {statementPeriod === 'annual'
                    ? 'Annualized'
                    : statementPeriod === 'quarterly'
                      ? 'Quarterly'
                      : 'Monthly'}{' '}
                  Residual Ledger &amp; Sub-Agent Commission Split
                </div>
                <div className="text-secondary">
                  Adjust house vs. field rep split percentage and export downloadable CSV payout statements.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex bg-surface p-0.5 rounded-lg border border-border gap-0.5">
                  {(['monthly', 'quarterly', 'annual'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setStatementPeriod(p)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold capitalize cursor-pointer ${
                        statementPeriod === p
                          ? 'bg-action-primary text-on-action-primary'
                          : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <span className="font-semibold text-primary">
                  Rep Commission ({activeVar.defaultRepName || 'Field Rep'}):
                </span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={repSplitPct}
                  onChange={(e) =>
                    updateResellerSettings(activeVar.id, {
                      subAgentSplitPct: Math.min(
                        60,
                        Math.max(0, Number(e.target.value) || 0),
                      ),
                    })
                  }
                  className="w-16 px-2 py-1 rounded-lg border border-border bg-surface text-center font-bold text-primary"
                />
                <span className="text-secondary">%</span>
                <button
                  type="button"
                  onClick={handleExportStatementCsv}
                  className="px-3.5 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
                >
                  ⬇ Export Statement CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-secondary">
                    <th className="py-2.5 px-3 font-bold">Merchant</th>
                    <th className="py-2.5 px-3 font-bold">Plan</th>
                    <th className="py-2.5 px-3 font-bold">Card Volume</th>
                    <th className="py-2.5 px-3 font-bold">
                      Residual ({activeVar.processingRevSharePct}%)
                    </th>
                    <th className="py-2.5 px-3 font-bold">SaaS Margin</th>
                    <th className="py-2.5 px-3 font-bold">Gross Partner</th>
                    <th className="py-2.5 px-3 font-bold">
                      Rep Cut ({repSplitPct}%)
                    </th>
                    <th className="py-2.5 px-3 font-bold">Net House</th>
                    <th className="py-2.5 px-3 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {varFacilities.map((f) => {
                    const ec = evaluateFacilityEconomics(f, resellers);
                    const repCut = +(
                      ec.resellerTotal *
                      (repSplitPct / 100)
                    ).toFixed(2);
                    const houseNet = +(ec.resellerTotal - repCut).toFixed(2);
                    const badge = f.billingModel
                      ? BILLING_MODEL_BADGES[f.billingModel].code
                      : 'Direct';
                    const isSettled =
                      f.midStatus !== 'UNDERWRITING' &&
                      f.midStatus !== 'PENDING_BOARDING';
                    return (
                      <tr key={f.id}>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-primary">{f.name}</div>
                          <div className="text-[11px] text-secondary">
                            {f.city}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-primary">
                          {badge}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-primary">
                          ${(f.monthlyCardVolume * stmtMult).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-primary">
                          ${(ec.resellerProcCut * stmtMult).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-primary">
                          ${(ec.resellerSaasCut * stmtMult).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-success">
                          ${(ec.resellerTotal * stmtMult).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-secondary">
                          -${(repCut * stmtMult).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-primary">
                          ${(houseNet * stmtMult).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-border ${
                              isSettled
                                ? 'bg-success-background text-success'
                                : 'bg-warning-background text-warning'
                            }`}
                          >
                            {isSettled ? 'Settled' : 'Pending MID'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-subtle border-t border-border font-bold text-primary">
                    <td className="py-2.5 px-3" colSpan={3}>
                      {statementPeriod === 'annual'
                        ? 'Annualized'
                        : statementPeriod === 'quarterly'
                          ? 'Quarterly'
                          : 'Monthly'}{' '}
                      Partner Total ({varFacilities.length} merchants)
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      ${(partnerTotals.procCut * stmtMult).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      ${(partnerTotals.saasCut * stmtMult).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-success">
                      ${(partnerTotals.grossCut * stmtMult).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-secondary">
                      -${(partnerTotals.repCut * stmtMult).toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      ${(partnerTotals.houseNet * stmtMult).toFixed(2)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: VAR DEFAULT GATE & DELINQUENCY TEMPLATES */}
        {activeTab === 'templates' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-primary">
                  VAR Default Gate &amp; Past-Due Automation Template
                </h2>
                <p className="text-xs text-secondary">
                  Standardize your bundled gate-controller lockout thresholds and SMS/Email PayLink rules, then push to selected operator facilities.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  saveVarTemplate(activeVar.id, draftRules);
                  setToast(
                    `✓ Saved ${activeVar.name} default gate & delinquency template.`,
                  );
                }}
                className="px-3.5 py-2 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-bold text-primary cursor-pointer"
              >
                Save Default Template
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {draftRules.map((rule) => (
                <div
                  key={rule.id}
                  className="p-3.5 rounded-xl bg-surface-subtle border border-border space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-warning">
                      Day {rule.daysLate}+ Late
                    </span>
                    <label className="flex items-center gap-1 text-[11px] font-semibold text-primary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.autoRun}
                        onChange={(e) =>
                          setDraftRules((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, autoRun: e.target.checked }
                                : r,
                            ),
                          )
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
                      value={rule.daysLate}
                      onChange={(e) =>
                        setDraftRules((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? {
                                  ...r,
                                  daysLate: Math.max(
                                    1,
                                    Number(e.target.value) || 1,
                                  ),
                                }
                              : r,
                          ),
                        )
                      }
                      className="w-14 px-2 py-1 rounded-lg border border-border bg-surface text-xs font-bold text-primary text-center"
                    />
                    <span className="text-secondary">days</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary pt-1 border-t border-border">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.sendSms}
                        onChange={(e) =>
                          setDraftRules((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, sendSms: e.target.checked }
                                : r,
                            ),
                          )
                        }
                      />
                      SMS
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.sendEmail}
                        onChange={(e) =>
                          setDraftRules((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, sendEmail: e.target.checked }
                                : r,
                            ),
                          )
                        }
                      />
                      Email
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.autoLockGate}
                        onChange={(e) =>
                          setDraftRules((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, autoLockGate: e.target.checked }
                                : r,
                            ),
                          )
                        }
                      />
                      Lock Gate
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 rounded-xl bg-surface-subtle border border-border space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-primary">
                  Select Partner Facilities to Update ({templateTargetIds.length}{' '}
                  selected)
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTemplateTargetIds(
                      templateTargetIds.length === varFacilities.length
                        ? []
                        : varFacilities.map((f) => f.id),
                    )
                  }
                  className="text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
                >
                  {templateTargetIds.length === varFacilities.length
                    ? 'Deselect All'
                    : 'Select All Partner Sites'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {varFacilities.map((f) => {
                  const checked = templateTargetIds.includes(f.id);
                  return (
                    <label
                      key={f.id}
                      className={`px-3 py-1.5 rounded-xl border cursor-pointer flex items-center gap-2 font-semibold ${
                        checked
                          ? 'bg-surface-brand border-action-primary text-primary'
                          : 'bg-surface border-border text-secondary'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setTemplateTargetIds((prev) =>
                            e.target.checked
                              ? [...prev, f.id]
                              : prev.filter((id) => id !== f.id),
                          )
                        }
                      />
                      <span>
                        {f.name} ({f.city})
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={templateTargetIds.length === 0}
                  onClick={() => {
                    saveVarTemplate(activeVar.id, draftRules);
                    pushVarTemplateToFacilities(
                      activeVar.id,
                      templateTargetIds,
                    );
                    setToast(
                      `🚀 Pushed VAR Gate & Delinquency Template to ${templateTargetIds.length} facility(s) — live in /facility Past Due & Tasks.`,
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  🚀 Push Template to Selected Facilities (
                  {templateTargetIds.length})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
