import React, { useEffect, useMemo, useState } from 'react';
import type { Facility, ResellerPartner } from '../../types/facility';
import {
  BILLING_MODEL_BADGES,
  evaluateFacilityEconomics,
} from '../../lib/facilityEngine';

type AccountingSubTab = 'pnl' | 'coa' | 'ledger';
type PeriodMode = 'monthly' | 'quarterly' | 'annual';

interface OperatingExpense {
  id: string;
  code: string;
  name: string;
  monthlyAmount: number;
}

interface AccountingLedgerProps {
  facilities: Facility[];
  resellers: ResellerPartner[];
}

const PERIOD_MULT: Record<PeriodMode, number> = {
  monthly: 1,
  quarterly: 3,
  annual: 12,
};

const PERIOD_LABEL: Record<PeriodMode, string> = {
  monthly: 'Monthly Run-Rate',
  quarterly: 'Quarterly (×3)',
  annual: 'Annualized (×12)',
};

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;

const COA_ACCOUNTS = {
  cash: { code: '1000', name: 'Operating Cash (Stripe / Treasury)' },
  ar: { code: '1200', name: 'Accounts Receivable (Open SaaS Invoices)' },
  varPayable: { code: '2100', name: 'VAR / ISO Residuals Payable' },
  deferredRev: { code: '2200', name: 'Deferred Revenue (Prepaid Credits)' },
  procSpread: { code: '4010', name: 'Payment Processing Spread (135 bps)' },
  saasSub: { code: '4020', name: 'Facility SaaS Subscriptions (B/C/D)' },
  tenantPro: { code: '4030', name: 'Tenant Vault Pro ($9.99/mo)' },
  marketplace: { code: '4040', name: '/shop Marketplace Escrow Fees (5%)' },
  varProc: { code: '5010', name: 'VAR Processing Residuals Paid' },
  varSaas: { code: '5020', name: 'VAR SaaS Rev-Share & Markup Paid' },
} as const;

const coaLabel = (acct: { code: string; name: string }) =>
  `${acct.code} ${acct.name}`;

const fmt = (n: number) =>
  n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const AccountingLedger: React.FC<AccountingLedgerProps> = ({
  facilities,
  resellers,
}) => {
  const [subTab, setSubTab] = useState<AccountingSubTab>('pnl');
  const [period, setPeriod] = useState<PeriodMode>('monthly');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<'ALL' | 'INCOME' | 'PAYOUT'>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const ACCT_KEY = 'markit-admin-accounting-v1';
  const defaultExpenses: OperatingExpense[] = [
    { id: 'exp-infra', code: '6010', name: 'Cloud Hosting & Database Infra', monthlyAmount: 450 },
    { id: 'exp-support', code: '6020', name: 'Support & Facility Onboarding', monthlyAmount: 800 },
    { id: 'exp-bond', code: '6030', name: 'Fidelity Bond, Legal & Compliance', monthlyAmount: 350 },
  ];
  const [expenses, setExpenses] = useState<OperatingExpense[]>(() => {
    try {
      const raw = localStorage.getItem(ACCT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { expenses?: OperatingExpense[] };
        if (Array.isArray(parsed.expenses)) return parsed.expenses;
      }
    } catch {
      // ignore storage errors
    }
    return defaultExpenses;
  });
  const [newExpName, setNewExpName] = useState('');
  const [newExpAmt, setNewExpAmt] = useState('');
  const [deferredRevenue, setDeferredRevenue] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(ACCT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { deferredRevenue?: number };
        if (typeof parsed.deferredRevenue === 'number') return parsed.deferredRevenue;
      }
    } catch {
      // ignore storage errors
    }
    return 1250;
  });

  useEffect(() => {
    try {
      localStorage.setItem(ACCT_KEY, JSON.stringify({ expenses, deferredRevenue }));
    } catch {
      // ignore storage errors
    }
  }, [expenses, deferredRevenue]);

  const mult = PERIOD_MULT[period];

  const monthlyTotals = useMemo(() => {
    return facilities.reduce(
      (acc, f) => {
        const ec = evaluateFacilityEconomics(f, resellers);
        const grossSpread = +(f.monthlyCardVolume * 0.0135).toFixed(2);
        return {
          cardVolume: acc.cardVolume + f.monthlyCardVolume,
          grossSpread: +(acc.grossSpread + grossSpread).toFixed(2),
          saasBilled: +(acc.saasBilled + ec.facilitySaasFee).toFixed(2),
          tenantPro: +(acc.tenantPro + ec.tenantProRevenue).toFixed(2),
          marketplaceFees: +(acc.marketplaceFees + ec.marketplaceFeeRevenue).toFixed(2),
          varProcPaid: +(acc.varProcPaid + ec.resellerProcCut).toFixed(2),
          varSaasPaid: +(acc.varSaasPaid + ec.resellerSaasCut).toFixed(2),
        };
      },
      {
        cardVolume: 0,
        grossSpread: 0,
        saasBilled: 0,
        tenantPro: 0,
        marketplaceFees: 0,
        varProcPaid: 0,
        varSaasPaid: 0,
      },
    );
  }, [facilities, resellers]);

  const incomeGrossSpread = monthlyTotals.grossSpread * mult;
  const incomeSaas = monthlyTotals.saasBilled * mult;
  const incomeTenantPro = monthlyTotals.tenantPro * mult;
  const incomeMarketplace = monthlyTotals.marketplaceFees * mult;
  const totalIncome = incomeGrossSpread + incomeSaas + incomeTenantPro + incomeMarketplace;

  const cogsVarProc = monthlyTotals.varProcPaid * mult;
  const cogsVarSaas = monthlyTotals.varSaasPaid * mult;
  const totalCogs = cogsVarProc + cogsVarSaas;

  const grossProfit = totalIncome - totalCogs;
  const grossMarginPct = totalIncome > 0 ? (grossProfit / totalIncome) * 100 : 0;

  const totalOpEx = expenses.reduce((s, e) => s + e.monthlyAmount, 0) * mult;
  const netOperatingIncome = grossProfit - totalOpEx;

  const pendingVarPayable = useMemo(() => {
    return facilities.reduce((sum, f) => {
      const ec = evaluateFacilityEconomics(f, resellers);
      return sum + ec.resellerTotal;
    }, 0);
  }, [facilities, resellers]);

  const accounts = useMemo(
    () => [
      { ...COA_ACCOUNTS.cash, type: 'Asset', balance: Math.max(0, netOperatingIncome) },
      { ...COA_ACCOUNTS.ar, type: 'Asset', balance: incomeSaas },
      { ...COA_ACCOUNTS.varPayable, type: 'Liability', balance: pendingVarPayable * mult },
      { ...COA_ACCOUNTS.deferredRev, type: 'Liability', balance: deferredRevenue },
      { ...COA_ACCOUNTS.procSpread, type: 'Income', balance: incomeGrossSpread },
      { ...COA_ACCOUNTS.saasSub, type: 'Income', balance: incomeSaas },
      { ...COA_ACCOUNTS.tenantPro, type: 'Income', balance: incomeTenantPro },
      { ...COA_ACCOUNTS.marketplace, type: 'Income', balance: incomeMarketplace },
      { ...COA_ACCOUNTS.varProc, type: 'Cost of Revenue', balance: cogsVarProc },
      { ...COA_ACCOUNTS.varSaas, type: 'Cost of Revenue', balance: cogsVarSaas },
      ...expenses.map((e) => ({
        code: e.code,
        name: e.name,
        type: 'Expense',
        balance: e.monthlyAmount * mult,
      })),
    ],
    [
      netOperatingIncome,
      incomeSaas,
      pendingVarPayable,
      mult,
      incomeGrossSpread,
      incomeTenantPro,
      incomeMarketplace,
      cogsVarProc,
      cogsVarSaas,
      expenses,
      deferredRevenue,
    ],
  );

  const journalRows = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const rows: Array<{
      id: string;
      date: string;
      facility: string;
      account: string;
      memo: string;
      kind: 'INCOME' | 'PAYOUT';
      debit: number;
      credit: number;
      status: string;
    }> = [];

    facilities.forEach((f) => {
      const ec = evaluateFacilityEconomics(f, resellers);
      const vp = f.resellerId ? resellers.find((r) => r.id === f.resellerId) : null;
      const badge = f.billingModel ? BILLING_MODEL_BADGES[f.billingModel].code : 'Direct';
      const spread = +(f.monthlyCardVolume * 0.0135).toFixed(2);
      const status =
        f.midStatus === 'UNDERWRITING' || f.midStatus === 'PENDING_BOARDING'
          ? 'Pending MID'
          : 'Posted';

      if (spread > 0) {
        rows.push({
          id: `${f.id}-proc`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.procSpread),
          memo: `135 bps on $${f.monthlyCardVolume.toLocaleString()} card vol`,
          kind: 'INCOME',
          debit: 0,
          credit: spread,
          status,
        });
      }

      if (ec.facilitySaasFee > 0) {
        rows.push({
          id: `${f.id}-saas`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.saasSub),
          memo: `${badge} monthly CRM fee`,
          kind: 'INCOME',
          debit: 0,
          credit: ec.facilitySaasFee,
          status,
        });
      }

      if (ec.tenantProRevenue > 0) {
        rows.push({
          id: `${f.id}-pro`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.tenantPro),
          memo: `${f.tenantProCount ?? 0} active tenants × $9.99`,
          kind: 'INCOME',
          debit: 0,
          credit: ec.tenantProRevenue,
          status,
        });
      }

      if (ec.marketplaceFeeRevenue > 0) {
        rows.push({
          id: `${f.id}-mkt`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.marketplace),
          memo: `5% take rate on $${(f.monthlyMarketplaceGmv ?? 0).toLocaleString()} GMV`,
          kind: 'INCOME',
          debit: 0,
          credit: ec.marketplaceFeeRevenue,
          status,
        });
      }

      if (vp && ec.resellerProcCut > 0) {
        rows.push({
          id: `${f.id}-var-proc`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.varProc),
          memo: `${vp.processingRevSharePct}% processing residual for ${vp.name}`,
          kind: 'PAYOUT',
          debit: ec.resellerProcCut,
          credit: 0,
          status: status === 'Posted' ? 'Accrued' : 'Pending MID',
        });
      }

      if (vp && ec.resellerSaasCut > 0) {
        rows.push({
          id: `${f.id}-var-saas`,
          date: today,
          facility: f.name,
          account: coaLabel(COA_ACCOUNTS.varSaas),
          memo: `${badge} SaaS rev-share / markup for ${vp.name}`,
          kind: 'PAYOUT',
          debit: ec.resellerSaasCut,
          credit: 0,
          status: status === 'Posted' ? 'Accrued' : 'Pending MID',
        });
      }
    });

    const q = ledgerSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (ledgerFilter !== 'ALL' && r.kind !== ledgerFilter) return false;
      if (!q) return true;
      return (
        r.facility.toLowerCase().includes(q) ||
        r.account.toLowerCase().includes(q) ||
        r.memo.toLowerCase().includes(q)
      );
    });
  }, [facilities, resellers, ledgerSearch, ledgerFilter]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newExpName.trim();
    const amt = Math.max(0, Number(newExpAmt) || 0);
    if (!name || amt <= 0) return;
    const nextCode = String(6010 + expenses.length * 10);
    setExpenses((prev) => [
      ...prev,
      { id: `exp-${Date.now()}`, code: nextCode, name, monthlyAmount: amt },
    ]);
    setNewExpName('');
    setNewExpAmt('');
    setToast(`Added "${name}" ($${amt}/mo) to Operating Expenses.`);
  };

  const handleExportPnlCsv = () => {
    const lines = [
      `Section,Account,Line Item,Period,${period.toUpperCase()}`,
      `Income,4010,Payment Processing Spread (135 bps),${period},${incomeGrossSpread.toFixed(2)}`,
      `Income,4020,Facility SaaS Subscriptions,${period},${incomeSaas.toFixed(2)}`,
      `Income,4030,Tenant Vault Pro ($9.99/mo),${period},${incomeTenantPro.toFixed(2)}`,
      `Income,4040,/shop Marketplace Escrow Fees (5%),${period},${incomeMarketplace.toFixed(2)}`,
      `Income,,TOTAL GROSS INCOME,${period},${totalIncome.toFixed(2)}`,
      `Cost of Revenue,5010,VAR Processing Residuals Paid,${period},${cogsVarProc.toFixed(2)}`,
      `Cost of Revenue,5020,VAR SaaS Rev-Share & Markup Paid,${period},${cogsVarSaas.toFixed(2)}`,
      `Cost of Revenue,,TOTAL COST OF REVENUE,${period},${totalCogs.toFixed(2)}`,
      `Summary,,GROSS PROFIT,${period},${grossProfit.toFixed(2)}`,
      ...expenses.map(
        (e) =>
          `Operating Expense,${e.code},${csvCell(e.name)},${period},${(e.monthlyAmount * mult).toFixed(2)}`,
      ),
      `Operating Expense,,TOTAL OPERATING EXPENSES,${period},${totalOpEx.toFixed(2)}`,
      `Summary,,NET OPERATING INCOME (NOI),${period},${netOperatingIncome.toFixed(2)}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markit-pnl-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(`⬇ Downloaded markit-pnl-${period}.csv`);
  };

  const handleExportQuickBooksCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const header = 'JournalNo,JournalDate,AccountName,Debits,Credits,Description,Name';
    const qboRows: string[] = [];
    let totalBalanced = 0;

    journalRows.forEach((r, idx) => {
      const jNo = `MJ-${idx + 1}`;
      const memo = csvCell(r.memo);
      const name = csvCell(r.facility);
      if (r.credit > 0) {
        const amt = r.credit.toFixed(2);
        totalBalanced += r.credit;
        qboRows.push(
          `${jNo},${today},${csvCell(coaLabel(COA_ACCOUNTS.cash))},${amt},,${memo},${name}`,
        );
        qboRows.push(
          `${jNo},${today},${csvCell(r.account)},,${amt},${memo},${name}`,
        );
      } else if (r.debit > 0) {
        const amt = r.debit.toFixed(2);
        totalBalanced += r.debit;
        qboRows.push(
          `${jNo},${today},${csvCell(r.account)},${amt},,${memo},${name}`,
        );
        qboRows.push(
          `${jNo},${today},${csvCell(coaLabel(COA_ACCOUNTS.varPayable))},,${amt},${memo},${name}`,
        );
      }
    });

    if (deferredRevenue > 0) {
      const amt = deferredRevenue.toFixed(2);
      totalBalanced += deferredRevenue;
      const defMemo = csvCell('Prepaid tenant rent / credits liability');
      const defName = csvCell('MarkIt Portfolio');
      qboRows.push(
        `MJ-DEF,${today},${csvCell(coaLabel(COA_ACCOUNTS.cash))},${amt},,${defMemo},${defName}`,
      );
      qboRows.push(
        `MJ-DEF,${today},${csvCell(coaLabel(COA_ACCOUNTS.deferredRev))},,${amt},${defMemo},${defName}`,
      );
    }

    const blob = new Blob([[header, ...qboRows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `markit-quickbooks-journal-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    const isFiltered = ledgerFilter !== 'ALL' || ledgerSearch.trim().length > 0;
    setToast(
      `⬇ Downloaded markit-quickbooks-journal-${today}.csv (${qboRows.length} balanced lines, Dr/Cr $${fmt(totalBalanced)}${isFiltered ? ', filtered view' : ''})`,
    );
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="bg-surface border border-success rounded-xl px-4 py-2.5 shadow-sm flex items-center justify-between text-xs">
          <span className="font-semibold text-primary">✓ {toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-secondary hover:text-primary font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Accounting Header & Period Selector */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              Accounting &amp; Bookkeeping • QuickBooks-Style Ledger
            </span>
            <h2 className="text-lg font-bold text-primary mt-0.5">
              Profit &amp; Loss, Chart of Accounts &amp; Journal Register
            </h2>
            <p className="text-xs text-secondary">
              Pulled live from {facilities.length} facilities and {resellers.length} VAR/ISO partners — adjust operating expenses below to model NOI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-surface-subtle p-1 rounded-xl border border-border gap-1">
              {(['monthly', 'quarterly', 'annual'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                    period === p
                      ? 'bg-action-primary text-on-action-primary'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportPnlCsv}
              className="px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-bold text-primary cursor-pointer"
            >
              ⬇ Export P&amp;L CSV
            </button>
            <button
              type="button"
              onClick={handleExportQuickBooksCsv}
              className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
              title="Download QuickBooks Online journal entry import CSV"
            >
              ⬇ QuickBooks CSV
            </button>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">Gross Income</div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${fmt(totalIncome)}
            </div>
            <div className="text-[11px] text-secondary">{PERIOD_LABEL[period]}</div>
          </div>
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">Cost of Revenue (VARs)</div>
            <div className="text-base font-bold text-primary mt-0.5">
              -${fmt(totalCogs)}
            </div>
            <div className="text-[11px] text-secondary">Residuals + SaaS share</div>
          </div>
          <div className="p-3 rounded-xl bg-surface-subtle border border-border">
            <div className="text-[11px] text-secondary">Gross Profit</div>
            <div className="text-base font-bold text-primary mt-0.5">
              ${fmt(grossProfit)}
            </div>
            <div className="text-[11px] text-secondary">
              {grossMarginPct.toFixed(1)}% gross margin
            </div>
          </div>
          <div
            className={`p-3 rounded-xl border ${
              netOperatingIncome >= 0
                ? 'bg-success-background border-success'
                : 'bg-danger-background border-danger'
            }`}
          >
            <div className="text-[11px] text-secondary font-semibold">
              Net Operating Income (NOI)
            </div>
            <div
              className={`text-base font-bold mt-0.5 ${
                netOperatingIncome >= 0 ? 'text-success' : 'text-danger'
              }`}
            >
              ${fmt(netOperatingIncome)}
            </div>
            <div className="text-[11px] text-secondary">
              After ${fmt(totalOpEx)} OpEx
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="inline-flex flex-wrap bg-surface-subtle p-1 rounded-xl border border-border gap-1">
          {(
            [
              { id: 'pnl', label: '📊 Profit & Loss (P&L)' },
              { id: 'coa', label: `📒 Chart of Accounts (${accounts.length})` },
              { id: 'ledger', label: `🧾 General Ledger (${journalRows.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === t.id
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* SUB-TAB 1: PROFIT & LOSS STATEMENT */}
        {subTab === 'pnl' && (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-secondary">
                    <th className="py-2.5 px-3 font-bold">Account</th>
                    <th className="py-2.5 px-3 font-bold">Line Item</th>
                    <th className="py-2.5 px-3 font-bold text-right">
                      {PERIOD_LABEL[period]}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr className="bg-surface-subtle/60">
                    <td colSpan={3} className="py-2 px-3 font-bold uppercase tracking-wider text-[10px] text-secondary">
                      Income
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">4010</td>
                    <td className="py-2 px-3 text-primary">Payment Processing Spread (135 bps)</td>
                    <td className="py-2 px-3 text-right font-mono text-primary">${fmt(incomeGrossSpread)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">4020</td>
                    <td className="py-2 px-3 text-primary">Facility SaaS Subscriptions (Models B/C/D)</td>
                    <td className="py-2 px-3 text-right font-mono text-primary">${fmt(incomeSaas)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">4030</td>
                    <td className="py-2 px-3 text-primary">Tenant Vault Pro ($9.99/mo)</td>
                    <td className="py-2 px-3 text-right font-mono text-primary">${fmt(incomeTenantPro)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">4040</td>
                    <td className="py-2 px-3 text-primary">/shop Marketplace Escrow Fees (5%)</td>
                    <td className="py-2 px-3 text-right font-mono text-primary">${fmt(incomeMarketplace)}</td>
                  </tr>
                  <tr className="font-bold bg-surface-subtle/40">
                    <td className="py-2 px-3" />
                    <td className="py-2 px-3 text-primary">Total Income</td>
                    <td className="py-2 px-3 text-right font-mono text-primary">${fmt(totalIncome)}</td>
                  </tr>

                  <tr className="bg-surface-subtle/60">
                    <td colSpan={3} className="py-2 px-3 font-bold uppercase tracking-wider text-[10px] text-secondary">
                      Cost of Revenue (Channel Payouts)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">5010</td>
                    <td className="py-2 px-3 text-primary">VAR / ISO Processing Residuals Paid</td>
                    <td className="py-2 px-3 text-right font-mono text-secondary">-${fmt(cogsVarProc)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono text-secondary">5020</td>
                    <td className="py-2 px-3 text-primary">VAR / ISO SaaS Rev-Share &amp; Markup Paid</td>
                    <td className="py-2 px-3 text-right font-mono text-secondary">-${fmt(cogsVarSaas)}</td>
                  </tr>
                  <tr className="font-bold bg-surface-subtle/40">
                    <td className="py-2 px-3" />
                    <td className="py-2 px-3 text-primary">Total Cost of Revenue</td>
                    <td className="py-2 px-3 text-right font-mono text-secondary">-${fmt(totalCogs)}</td>
                  </tr>
                  <tr className="font-bold bg-surface-brand">
                    <td className="py-2.5 px-3" />
                    <td className="py-2.5 px-3 text-primary">
                      Gross Profit ({grossMarginPct.toFixed(1)}% margin)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-primary">${fmt(grossProfit)}</td>
                  </tr>

                  <tr className="bg-surface-subtle/60">
                    <td colSpan={3} className="py-2 px-3 font-bold uppercase tracking-wider text-[10px] text-secondary">
                      Operating Expenses (Editable)
                    </td>
                  </tr>
                  {expenses.map((exp) => (
                    <tr key={exp.id}>
                      <td className="py-2 px-3 font-mono text-secondary">{exp.code}</td>
                      <td className="py-2 px-3 text-primary flex items-center justify-between gap-2">
                        <span>{exp.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpenses((prev) => prev.filter((item) => item.id !== exp.id))
                          }
                          className="text-[11px] text-danger hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-secondary">
                        -${fmt(exp.monthlyAmount * mult)}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-surface-subtle/40">
                    <td className="py-2 px-3" />
                    <td className="py-2 px-3 text-primary">Total Operating Expenses</td>
                    <td className="py-2 px-3 text-right font-mono text-secondary">-${fmt(totalOpEx)}</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr
                    className={`font-bold text-sm border-t-2 border-border ${
                      netOperatingIncome >= 0 ? 'bg-success-background' : 'bg-danger-background'
                    }`}
                  >
                    <td className="py-3 px-3" />
                    <td className="py-3 px-3 text-primary">Net Operating Income (NOI)</td>
                    <td
                      className={`py-3 px-3 text-right font-mono ${
                        netOperatingIncome >= 0 ? 'text-success' : 'text-danger'
                      }`}
                    >
                      ${fmt(netOperatingIncome)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <form
              onSubmit={handleAddExpense}
              className="p-3 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center gap-2 text-xs"
            >
              <span className="font-bold text-primary">Add Operating Expense:</span>
              <input
                type="text"
                placeholder="e.g., Marketing & Trade Shows"
                value={newExpName}
                onChange={(e) => setNewExpName(e.target.value)}
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-border bg-surface text-primary"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="$/mo"
                value={newExpAmt}
                onChange={(e) => setNewExpAmt(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-border bg-surface font-mono text-primary"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
              >
                + Add Expense
              </button>
            </form>
          </div>
        )}

        {/* SUB-TAB 2: CHART OF ACCOUNTS */}
        {subTab === 'coa' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-surface-subtle border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-primary">
                2200 Deferred Revenue (Prepaid Rent / Credits Liability):
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-secondary">$</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={deferredRevenue}
                  onChange={(e) => setDeferredRevenue(Math.max(0, Number(e.target.value) || 0))}
                  className="w-28 px-2 py-1 rounded-lg border border-border bg-surface font-mono font-bold text-primary"
                  aria-label="Deferred revenue liability"
                />
              </div>
            </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-secondary">
                  <th className="py-2.5 px-3 font-bold">Acct #</th>
                  <th className="py-2.5 px-3 font-bold">Account Name</th>
                  <th className="py-2.5 px-3 font-bold">Type</th>
                  <th className="py-2.5 px-3 font-bold text-right">
                    Balance ({period})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {accounts.map((a) => (
                  <tr key={a.code} className="hover:bg-surface-subtle">
                    <td className="py-2 px-3 font-mono font-bold text-secondary">{a.code}</td>
                    <td className="py-2 px-3 font-semibold text-primary">{a.name}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-subtle border border-border text-secondary">
                        {a.type}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-primary">
                      ${fmt(a.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        )}

        {/* SUB-TAB 3: GENERAL LEDGER / JOURNAL */}
        {subTab === 'ledger' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                placeholder="Search facility, account, or memo..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-primary"
              />
              <select
                value={ledgerFilter}
                onChange={(e) =>
                  setLedgerFilter(e.target.value as 'ALL' | 'INCOME' | 'PAYOUT')
                }
                className="px-2.5 py-1.5 rounded-xl border border-border bg-surface-subtle font-semibold text-primary"
              >
                <option value="ALL">All Entries</option>
                <option value="INCOME">Income Credits</option>
                <option value="PAYOUT">VAR Payout Debits</option>
              </select>
            </div>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-secondary">
                    <th className="py-2.5 px-3 font-bold">Date</th>
                    <th className="py-2.5 px-3 font-bold">Facility</th>
                    <th className="py-2.5 px-3 font-bold">Account</th>
                    <th className="py-2.5 px-3 font-bold">Memo</th>
                    <th className="py-2.5 px-3 font-bold text-right">Debit</th>
                    <th className="py-2.5 px-3 font-bold text-right">Credit</th>
                    <th className="py-2.5 px-3 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {journalRows.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-subtle">
                      <td className="py-2 px-3 font-mono text-secondary">{r.date}</td>
                      <td className="py-2 px-3 font-semibold text-primary">{r.facility}</td>
                      <td className="py-2 px-3 text-primary">{r.account}</td>
                      <td className="py-2 px-3 text-secondary">{r.memo}</td>
                      <td className="py-2 px-3 text-right font-mono text-secondary">
                        {r.debit > 0 ? `$${fmt(r.debit)}` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-success">
                        {r.credit > 0 ? `$${fmt(r.credit)}` : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-border ${
                            r.status === 'Pending MID'
                              ? 'bg-warning-background text-warning'
                              : 'bg-success-background text-success'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-subtle border-t-2 border-border font-bold text-xs">
                    <td colSpan={4} className="py-2.5 px-3 text-primary">
                      Totals ({journalRows.length} entries)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-secondary">
                      ${fmt(journalRows.reduce((sum, r) => sum + r.debit, 0))}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-success">
                      ${fmt(journalRows.reduce((sum, r) => sum + r.credit, 0))}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[10px] text-secondary">
                      Monthly
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
