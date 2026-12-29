import React, { useEffect, useState } from 'react';
import { usePlatformStore } from '../../lib/platformStore';
import { useVaultStore } from '../../lib/vaultStore';
import {
  PassLayoutSwitcher,
  PayPassAltView,
} from './PayPassLayouts';

const QUICK_UNITS = [
  { id: 'u-a104', label: 'A-104 (Past Due & Locked)' },
  { id: 'u-b103', label: 'B-103 (Past Due)' },
  { id: 'u-b101', label: 'B-101 (Current & Active)' },
];

export const TenantPayPass: React.FC = () => {
  const {
    units,
    facilities,
    payUnitViaTenantPass,
    lockerTickets,
    toggleUnitAutopay,
  } = usePlatformStore();
  const {
    rentCreditBalance,
    spendRentCredit,
    vaultProActive,
    toggleVaultPro,
    payLayout,
    setPayLayout,
  } = useVaultStore();

  const [activeUnitId, setActiveUnitId] = useState<string>('u-a104');
  const [applyCredits, setApplyCredits] = useState<boolean>(true);
  const [rail, setRail] = useState<'CARD' | 'ACH'>('ACH');
  const [gatePulsed, setGatePulsed] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qUnit = params.get('unit');
    if (qUnit && units.some((u) => u.id === qUnit)) {
      setActiveUnitId(qUnit);
    }
  }, [units]);

  const unit = units.find((u) => u.id === activeUnitId) || units[0];
  const facility =
    facilities.find((f) => f.id === unit?.facilityId) || facilities[0];

  if (!unit || !facility) return null;

  const isGateLocked =
    unit.gatePinStatus.toLowerCase().includes('suspended') ||
    unit.gatePinStatus.toLowerCase().includes('overlock');

  const isDue = unit.status === 'Past Due' || unit.status === 'Occupied';
  const maxCreditApplicable =
    isDue && applyCredits
      ? Math.min(rentCreditBalance, unit.monthlyRent)
      : 0;
  const netDue = +(unit.monthlyRent - maxCreditApplicable).toFixed(2);

  const handlePayNow = () => {
    payUnitViaTenantPass(unit.id, maxCreditApplicable, netDue);
    if (maxCreditApplicable > 0) {
      spendRentCredit(maxCreditApplicable);
    }
    setStatusBanner(
      `✓ Payment posted ($${netDue.toFixed(2)} ${rail}${maxCreditApplicable > 0 ? ` + $${maxCreditApplicable.toFixed(2)} /shop credit` : ''}). ${isGateLocked ? 'Gate keypad access automatically restored!' : 'Receipt synced to Facility CRM.'}`,
    );
  };

  return (
    <div
      className={`${
        payLayout === 'B' ? 'max-w-3xl' : 'max-w-lg'
      } mx-auto px-4 pt-24 pb-16 space-y-5 text-primary transition-all`}
    >
      <PassLayoutSwitcher active={payLayout} onChange={setPayLayout} />

      {/* Quick Unit Switcher for Magic-Link Testing */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-sm space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold text-primary">
            Magic-Link Tenant Pass Preview
          </span>
          <a
            href="/facility"
            className="font-semibold text-brand-primary hover:underline"
          >
            Back to Facility CRM ▸
          </a>
        </div>
        <div role="group" aria-label="Magic-link unit preview selector" className="flex flex-wrap gap-1.5">
          {QUICK_UNITS.filter((q) => units.some((u) => u.id === q.id)).map(
            (q) => (
              <button
                key={q.id}
                type="button"
                aria-pressed={unit.id === q.id}
                onClick={() => {
                  setActiveUnitId(q.id);
                  setStatusBanner(null);
                  setGatePulsed(false);
                }}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  unit.id === q.id
                    ? 'bg-action-primary text-on-action-primary border-action-primary'
                    : 'bg-surface-subtle border-border text-secondary hover:text-primary'
                }`}
              >
                {q.label}
              </button>
            ),
          )}
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-success-background border border-success text-xs font-semibold text-success space-y-1"
        >
          <div>{statusBanner}</div>
          <a href="/facility" className="inline-block underline text-primary">
            Verify live update in /facility Rent Roll &amp; Audit Trail →
          </a>
        </div>
      )}

      {payLayout === 'B' || payLayout === 'C' ? (
        <PayPassAltView
          layout={payLayout}
          unit={unit}
          facility={facility}
          lockerTickets={lockerTickets}
          isGateLocked={isGateLocked}
          isDue={isDue}
          rentCreditBalance={rentCreditBalance}
          maxCreditApplicable={maxCreditApplicable}
          netDue={netDue}
          rail={rail}
          onChangeRail={setRail}
          applyCredits={applyCredits}
          onToggleApplyCredits={() => setApplyCredits((prev) => !prev)}
          vaultProActive={vaultProActive}
          onToggleVaultPro={toggleVaultPro}
          gatePulsed={gatePulsed}
          onPulseGate={() => {
            setGatePulsed(true);
            setStatusBanner(
              `Main gate relay pulsed for Unit ${unit.unitNumber}. Drive through within 5 seconds.`,
            );
          }}
          statusBanner={statusBanner}
          onPayNow={handlePayNow}
          onToggleAutopay={() => toggleUnitAutopay(unit.id)}
        />
      ) : (
      /* Apple Wallet Style Boarding & Gate Pass Card */
      <div className="bg-surface border-2 border-action-primary rounded-3xl overflow-hidden shadow-lg">
        <div
          className={`p-5 space-y-3 ${
            isGateLocked
              ? 'bg-danger-background text-danger border-b border-danger'
              : 'bg-action-primary text-on-action-primary'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold opacity-95">
            <span>{facility.name}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-black/20 text-white font-bold">
              Unit {unit.unitNumber}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-xs opacity-90">
                {isGateLocked
                  ? 'Gate Access Status'
                  : 'Active Gate & Elevator Keypad PIN'}
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono tracking-wider mt-0.5">
                {isGateLocked ? 'LOCKED' : unit.gatePinStatus}
              </div>
            </div>
            {!isGateLocked && (
              <button
                type="button"
                onClick={() => setGatePulsed(true)}
                className="px-3.5 py-2 rounded-xl bg-surface text-primary border border-border text-xs font-bold shadow-sm cursor-pointer shrink-0"
              >
                {gatePulsed ? '✓ Gate Open 15s' : '🔓 Tap to Open'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-current/20">
            <span>
              Leaseholder: <strong>{unit.tenantName}</strong>
            </span>
            <span>
              {unit.sizeCode} • Paid Thru: <strong>{unit.paidThrough}</strong>
            </span>
          </div>
        </div>

        {/* Billing & /shop Rent Credit Offset */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-primary">
              Monthly Lease Balance ({unit.status})
            </span>
            <span className="text-sm font-bold text-primary">
              ${unit.monthlyRent}.00/mo
            </span>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-success-background border border-border cursor-pointer text-xs gap-2">
            <span className="flex items-center gap-2 font-semibold text-primary">
              <input
                type="checkbox"
                checked={applyCredits}
                disabled={rentCreditBalance <= 0}
                onChange={(e) => setApplyCredits(e.target.checked)}
              />
              <span>
                Apply /shop Rent Credit{' '}
                <span className="text-success font-bold">(0% Seller Fee)</span>
              </span>
            </span>
            <span className="font-bold text-success shrink-0">
              {rentCreditBalance > 0
                ? `-$${maxCreditApplicable.toFixed(2)} ($${rentCreditBalance.toFixed(2)} avail)`
                : '$0.00 avail'}
            </span>
          </label>

          <div role="group" aria-label="Payment method" className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              aria-pressed={rail === 'ACH'}
              onClick={() => setRail('ACH')}
              className={`p-2.5 rounded-xl border text-left font-semibold cursor-pointer transition ${
                rail === 'ACH'
                  ? 'border-action-primary bg-surface-brand text-primary'
                  : 'border-border bg-surface-subtle text-secondary'
              }`}
            >
              <div>🏦 Bank ACH / eCheck</div>
              <div className="text-[11px] font-normal text-secondary">
                Interchange++ Direct Rail
              </div>
            </button>
            <button
              type="button"
              aria-pressed={rail === 'CARD'}
              onClick={() => setRail('CARD')}
              className={`p-2.5 rounded-xl border text-left font-semibold cursor-pointer transition ${
                rail === 'CARD'
                  ? 'border-action-primary bg-surface-brand text-primary'
                  : 'border-border bg-surface-subtle text-secondary'
              }`}
            >
              <div>💳 Card / Apple Pay</div>
              <div className="text-[11px] font-normal text-secondary">
                Instant Gate Reactivation
              </div>
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border text-sm font-bold text-primary">
            <span>Net Due Today</span>
            <span>${netDue.toFixed(2)}</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={handlePayNow}
              className="flex-1 py-3 px-4 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm transition cursor-pointer"
            >
              {isGateLocked
                ? `💳 Pay $${netDue.toFixed(2)} & Unlock Gate`
                : `💳 Pay $${netDue.toFixed(2)} Rent Now`}
            </button>
            <button
              type="button"
              aria-pressed={unit.autopayEnabled}
              onClick={() => toggleUnitAutopay(unit.id)}
              className="py-3 px-3.5 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary cursor-pointer"
            >
              AutoPay: {unit.autopayEnabled ? 'ON ✓' : 'OFF'}
            </button>
          </div>
        </div>

        {/* $0-CAC Vault Pro Conversion Stub */}
        <div className="p-4 bg-surface-subtle border-t border-dashed border-border space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-bold text-primary">
                Turn Stored Items Into 0%-Fee Rent Credits
              </div>
              <div className="text-secondary">
                Tag boxes in Unit {unit.unitNumber} privately &amp; sell or rent via lobby Smart Lockers.
              </div>
            </div>
            <a
              href={`/app?facility=${encodeURIComponent(facility.id)}&unit=${encodeURIComponent(unit.unitNumber)}`}
              className="px-3.5 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold shrink-0"
            >
              Open My Vault →
            </a>
          </div>

          {unit.status === 'Past Due' && (
            <div className="p-3 rounded-xl bg-warning-background border border-border flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-warning">
                Need help covering past-due rent?
              </span>
              <a
                href={`/app?cureUnit=${encodeURIComponent(unit.id)}`}
                className="font-bold text-primary underline"
              >
                🤝 Sell 1 Item Privately to Unlock Gate ▸
              </a>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <div>
              <span className="font-bold text-primary">
                MarkIt Vault Pro ($9.99/mo)
              </span>{' '}
              <span className="text-secondary">
                — Safestor claim logs &amp; unlimited AI comps
              </span>
            </div>
            <button
              type="button"
              aria-pressed={vaultProActive}
              onClick={toggleVaultPro}
              className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                vaultProActive
                  ? 'bg-success-background text-success border-success'
                  : 'bg-surface border-border text-primary'
              }`}
            >
              {vaultProActive ? '✓ Pro Active' : 'Upgrade $9.99'}
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
