import React, { useState } from 'react';
import type {
  ConciergeLockerTicket,
  Facility,
  FacilityUnit,
} from '../../types/facility';
import type { LayoutVariant } from '../../lib/vaultStore';

const PAY_LAYOUT_OPTIONS: Array<{
  id: LayoutVariant;
  label: string;
  tagline: string;
}> = [
  { id: 'A', label: 'A · Wallet Keycard', tagline: 'Fast mobile gate & pay card' },
  { id: 'B', label: 'B · Smart IoT Cockpit', tagline: 'Telemetry, lockers & credit bar' },
  { id: 'C', label: 'C · Concierge Thread', tagline: 'Zero-download RCS invoice chat' },
];

export const PassLayoutSwitcher: React.FC<{
  active: LayoutVariant;
  onChange: (next: LayoutVariant) => void;
}> = ({ active, onChange }) => {
  const activeOpt =
    PAY_LAYOUT_OPTIONS.find((opt) => opt.id === active) ?? PAY_LAYOUT_OPTIONS[0];

  return (
    <div className="bg-surface border border-border rounded-2xl p-2.5 shadow-sm space-y-1.5">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
          Pass Layout Paradigm
        </span>
        <span className="text-[11px] font-medium text-brand-primary">
          {activeOpt.tagline}
        </span>
      </div>
      <div
        role="tablist"
        aria-label="Pay pass layout modes"
        className="grid grid-cols-3 gap-1 bg-surface-subtle p-1 rounded-xl border border-border"
      >
        {PAY_LAYOUT_OPTIONS.map((opt) => {
          const isActive = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(opt.id)}
              className={`px-2 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer truncate ${
                isActive
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export interface SharedPayPassViewProps {
  unit: FacilityUnit;
  facility: Facility | undefined;
  lockerTickets: ConciergeLockerTicket[];
  isGateLocked: boolean;
  isDue: boolean;
  rentCreditBalance: number;
  maxCreditApplicable: number;
  netDue: number;
  rail: 'ACH' | 'CARD';
  onChangeRail: (next: 'ACH' | 'CARD') => void;
  applyCredits: boolean;
  onToggleApplyCredits: () => void;
  vaultProActive: boolean;
  onToggleVaultPro: () => void;
  gatePulsed: boolean;
  onPulseGate: () => void;
  statusBanner: string | null;
  onPayNow: () => void;
  onToggleAutopay: () => void;
}

/** Layout B: Smart IoT Cockpit — Hardware Telemetry, Locker Bays & Offset Bar */
export const SmartIoTCockpitView: React.FC<SharedPayPassViewProps> = ({
  unit,
  facility,
  lockerTickets,
  isGateLocked,
  isDue,
  rentCreditBalance,
  maxCreditApplicable,
  netDue,
  rail,
  onChangeRail,
  applyCredits,
  onToggleApplyCredits,
  vaultProActive,
  onToggleVaultPro,
  gatePulsed,
  onPulseGate,
  statusBanner,
  onPayNow,
  onToggleAutopay,
}) => {
  const [revealPin, setRevealPin] = useState(false);

  const unitTickets = lockerTickets.filter(
    (t) =>
      t.facilityId === unit.facilityId &&
      (t.unitNumber === unit.unitNumber || t.status !== 'PICKED_UP'),
  );
  const offsetPct =
    unit.monthlyRent > 0
      ? Math.min(100, Math.round((maxCreditApplicable / unit.monthlyRent) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {statusBanner && (
        <div className="bg-success/15 border border-success/30 text-success rounded-2xl px-4 py-3 text-xs font-bold">
          {statusBanner}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Left Column: Gate Hardware, Telemetry & Locker Matrix */}
        <div className="md:col-span-7 space-y-4">
          {/* Gate & PIN Hardware Module */}
          <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-secondary">
                  {facility?.name ?? 'MarkIt Facility'} · Bldg {unit.building}
                </div>
                <h2 className="text-xl font-extrabold text-primary mt-0.5">
                  Unit {unit.unitNumber} · {unit.sizeCode} ({unit.sqft} sq ft)
                </h2>
                <div className="text-xs text-secondary mt-0.5">
                  Tenant: <strong className="text-primary">{unit.tenantName}</strong>{' '}
                  · {unit.unitType}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  isGateLocked
                    ? 'bg-danger/15 text-danger border border-danger/30'
                    : 'bg-success/15 text-success border border-success/30'
                }`}
              >
                {isGateLocked ? 'GATE LOCKED' : 'GATE ACTIVE'}
              </span>
            </div>

            {/* Keypad PIN & Pulse Trigger */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-surface-subtle border border-border rounded-xl p-3">
                <div className="text-[11px] text-secondary font-medium">
                  Gate Keypad PIN
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-base font-mono font-extrabold text-primary">
                    {isGateLocked
                      ? 'SUSPENDED'
                      : revealPin
                        ? '#4821*'
                        : '••••*'}
                  </span>
                  {!isGateLocked && (
                    <button
                      type="button"
                      onClick={() => setRevealPin((v) => !v)}
                      className="text-[11px] font-bold text-brand-primary hover:underline cursor-pointer"
                    >
                      {revealPin ? 'Hide' : 'Show'}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={isGateLocked}
                onClick={onPulseGate}
                className={`rounded-xl p-3 text-left border transition ${
                  isGateLocked
                    ? 'bg-surface-subtle border-border text-disabled cursor-not-allowed'
                    : gatePulsed
                      ? 'bg-success/15 border-success/40 text-success cursor-pointer'
                      : 'bg-action-primary hover:bg-action-primary-hover border-transparent text-on-action-primary cursor-pointer'
                }`}
              >
                <div className="text-[11px] font-bold uppercase opacity-90">
                  Remote BLE Relay
                </div>
                <div className="text-sm font-extrabold mt-0.5">
                  {isGateLocked
                    ? 'Clear Balance First'
                    : gatePulsed
                      ? 'Gate Pulsed (5s) ✓'
                      : 'Tap to Pulse Gate'}
                </div>
              </button>
            </div>

            {/* Simulated IoT Unit Telemetry */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {[
                { label: 'Temp', val: '68.4°F' },
                { label: 'Humidity', val: '42% RH' },
                { label: 'Hasps', val: 'Sealed' },
                { label: 'Motion', val: 'Idle' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-surface-subtle border border-border rounded-xl px-2.5 py-2 text-center"
                >
                  <div className="text-[10px] font-bold uppercase text-secondary">
                    {stat.label}
                  </div>
                  <div className="text-xs font-extrabold text-primary mt-0.5">
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Connected Smart Locker Bays */}
          <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-primary">
                  Smart Escrow Lockers at Facility
                </h3>
                <p className="text-[11px] text-secondary">
                  HeartBeat: {facility?.lockerHeartbeat ?? 'ONLINE'} · Anonymous buyer pickup bays
                </p>
              </div>
              <a
                href="/shop"
                className="text-xs font-bold text-brand-primary hover:underline"
              >
                Browse /shop →
              </a>
            </div>

            {unitTickets.length === 0 ? (
              <div className="bg-surface-subtle border border-border rounded-xl p-3 text-xs text-secondary flex items-center justify-between">
                <span>No active buyer drop-offs right now.</span>
                <a href="/app" className="font-bold text-brand-primary hover:underline">
                  List item →
                </a>
              </div>
            ) : (
              <div className="space-y-2">
                {unitTickets.slice(0, 3).map((ticket) => (
                  <div
                    key={ticket.id}
                    className="bg-surface-subtle border border-border rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-primary flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-surface-brand text-brand-primary border border-brand-primary font-mono text-[11px]">
                          {ticket.lockerId}
                        </span>
                        <span>Order #{ticket.escrowOrderRef}</span>
                      </div>
                      <div className="text-[11px] text-secondary mt-0.5">
                        Unit {ticket.unitNumber} · PIN {ticket.pickupPinMasked} ·{' '}
                        {ticket.slaDue}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-[10px] font-bold text-primary shrink-0">
                      {ticket.status === 'LOCKER_SEALED_BUYER_NOTIFIED'
                        ? 'Sealed · Buyer Pinged'
                        : ticket.status === 'AWAITING_DROP'
                          ? 'Drop Needed'
                          : 'Picked Up'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Settlement, Rent-Offset Meter & Add-ons */}
        <div className="md:col-span-5 space-y-4">
          <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                Rent &amp; Offset Console
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isDue
                    ? 'bg-danger/15 text-danger border border-danger/30'
                    : 'bg-success/15 text-success border border-success/30'
                }`}
              >
                {unit.status}
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] text-secondary">Net Due Today</div>
                <div className="text-3xl font-extrabold text-primary">
                  ${isDue ? netDue.toFixed(2) : '0.00'}
                </div>
              </div>
              <div className="text-right text-xs text-secondary">
                <div>Base Rent: ${unit.monthlyRent}/mo</div>
                <div>Paid thru: {unit.paidThrough}</div>
              </div>
            </div>

            {/* Credit Offset Bar */}
            <div className="bg-surface-subtle border border-border rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-primary">
                  Rent Credit Pool (${rentCreditBalance})
                </span>
                <span className="font-bold text-success">
                  {offsetPct}% offset
                </span>
              </div>
              <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-border">
                <div
                  className="h-full bg-action-primary transition-all"
                  style={{ width: `${offsetPct}%` }}
                />
              </div>
              <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                <span className="text-secondary">
                  Apply ${maxCreditApplicable} toward this cycle
                </span>
                <input
                  type="checkbox"
                  checked={applyCredits}
                  onChange={onToggleApplyCredits}
                  className="accent-emerald-600 w-4 h-4"
                />
              </label>
            </div>

            {/* Payment Rail */}
            <div className="grid grid-cols-2 gap-1.5 bg-surface-subtle p-1 rounded-xl border border-border">
              {(
                [
                  { id: 'ACH', label: 'ACH · $0 Fee' },
                  { id: 'CARD', label: 'Card · Instant' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeRail(opt.id)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    rail === opt.id
                      ? 'bg-surface text-primary shadow-sm border border-border'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onPayNow}
              className="w-full py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-sm font-bold shadow-sm transition cursor-pointer"
            >
              {isDue
                ? `Pay $${netDue.toFixed(2)} & Unlock Gate`
                : `Prepay Next Month ($${netDue.toFixed(2)})`}
            </button>

            <div className="pt-2 border-t border-border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-secondary">Autopay ({rail})</span>
                <button
                  type="button"
                  onClick={onToggleAutopay}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    unit.autopayEnabled
                      ? 'bg-success/15 text-success border border-success/30'
                      : 'bg-surface-subtle text-secondary border border-border'
                  }`}
                >
                  {unit.autopayEnabled ? 'Enabled' : 'Enable'}
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-secondary">Vault Pro ($9.99/mo)</span>
                <button
                  type="button"
                  onClick={onToggleVaultPro}
                  className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                    vaultProActive
                      ? 'bg-surface-brand text-brand-primary border border-brand-primary'
                      : 'bg-surface-subtle text-secondary border border-border'
                  }`}
                >
                  {vaultProActive ? 'Active' : 'Add Shield'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Layout C: Concierge Thread — Zero-Download RCS Invoice Chat */
export const ConciergeThreadView: React.FC<SharedPayPassViewProps> = ({
  unit,
  facility,
  lockerTickets,
  isGateLocked,
  isDue,
  rentCreditBalance,
  maxCreditApplicable,
  netDue,
  rail,
  onChangeRail,
  applyCredits,
  onToggleApplyCredits,
  gatePulsed,
  onPulseGate,
  statusBanner,
  onPayNow,
  onToggleAutopay,
}) => {
  const unitTicket = lockerTickets.find((t) => t.facilityId === unit.facilityId);

  return (
    <div className="bg-surface border border-border rounded-3xl overflow-hidden shadow-md">
      {/* Carrier / Concierge Header */}
      <div className="bg-surface-subtle border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-action-primary text-on-action-primary flex items-center justify-center font-extrabold text-sm">
            M
          </div>
          <div>
            <div className="text-sm font-bold text-primary flex items-center gap-1.5">
              <span>{facility?.name ?? 'MarkIt'} Concierge</span>
              <span className="px-1.5 py-0.5 rounded bg-success/15 text-success border border-success/30 text-[10px] font-bold">
                RCS Verified
              </span>
            </div>
            <div className="text-[11px] text-secondary">
              Magic-Link Session · Unit {unit.unitNumber} · No App Download
            </div>
          </div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isGateLocked
              ? 'bg-danger/15 text-danger border border-danger/30'
              : 'bg-success/15 text-success border border-success/30'
          }`}
        >
          {isGateLocked ? 'Gate Locked' : 'Unlocked'}
        </span>
      </div>

      {/* Chat Timeline */}
      <div className="p-4 space-y-3 bg-page">
        <div className="text-center text-[10px] font-bold uppercase tracking-wider text-secondary">
          Today · Automated Billing &amp; Gate Bot
        </div>

        {/* Incoming Facility Message */}
        <div className="max-w-[88%] bg-surface border border-border rounded-2xl rounded-tl-sm p-3 text-xs space-y-1 shadow-xs">
          <p className="text-primary leading-relaxed">
            Hi <strong>{unit.tenantName.split(' ')[0]}</strong>!{' '}
            {isDue ? (
              <>
                Unit <strong>{unit.unitNumber}</strong> ({unit.sizeCode}) has an
                open balance of <strong>${unit.monthlyRent.toFixed(2)}</strong>.{' '}
                {isGateLocked && 'Gate access will restore immediately on payment.'}
              </>
            ) : (
              <>
                Unit <strong>{unit.unitNumber}</strong> ({unit.sizeCode}) is{' '}
                <strong className="text-success">Current</strong> through{' '}
                <strong>{unit.paidThrough}</strong>. Gate keypad PIN{' '}
                <code className="font-mono font-bold">#4821*</code> is active.
              </>
            )}
          </p>
        </div>

        {/* Incoming Rent Credit Summary */}
        <div className="max-w-[88%] bg-surface border border-border rounded-2xl rounded-tl-sm p-3 text-xs space-y-1 shadow-xs">
          <p className="text-primary leading-relaxed">
            💰 Your MarkIt Vault holds{' '}
            <strong className="text-success">
              ${rentCreditBalance.toFixed(2)} in 0%-Fee Rent Credits
            </strong>{' '}
            from marketplace payouts.{' '}
            {applyCredits && maxCreditApplicable > 0
              ? `Applying $${maxCreditApplicable.toFixed(2)} brings today’s checkout to $${netDue.toFixed(2)}.`
              : `Toggle credits below to shave up to $${maxCreditApplicable.toFixed(2)} off today’s total.`}
          </p>
        </div>

        {/* Interactive Rich RCS Payment Card inside Thread */}
        <div className="bg-surface border-2 border-brand-primary rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase text-brand-primary">
                Interactive Pay Card
              </div>
              <div className="text-lg font-extrabold text-primary">
                ${netDue.toFixed(2)}{' '}
                <span className="text-xs font-normal text-secondary">
                  via {rail === 'ACH' ? 'ACH ($0 fee)' : 'Card'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleApplyCredits}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                applyCredits
                  ? 'bg-success/15 text-success border border-success/30'
                  : 'bg-surface-subtle text-secondary border border-border'
              }`}
            >
              {applyCredits
                ? `✓ -$${maxCreditApplicable} Credit`
                : `Use $${maxCreditApplicable} Credit`}
            </button>
          </div>

          <div className="flex gap-1.5">
            {(['ACH', 'CARD'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRail(r)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  rail === r
                    ? 'bg-surface-brand text-brand-primary border-brand-primary'
                    : 'bg-surface-subtle text-secondary border-border'
                }`}
              >
                {r === 'ACH' ? 'Bank ACH ($0)' : 'Card (2.9%)'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onPayNow}
            className="w-full py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-extrabold transition cursor-pointer shadow-sm"
          >
            {isDue
              ? `Reply "PAY" · Settle $${netDue.toFixed(2)} & Unlock Gate`
              : `Reply "PREPAY" · Extend Cycle ($${netDue.toFixed(2)})`}
          </button>

          {/* Suggested RCS Quick Reply Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              disabled={isGateLocked}
              onClick={onPulseGate}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                isGateLocked
                  ? 'bg-surface-subtle text-disabled border-border cursor-not-allowed'
                  : 'bg-surface-subtle hover:bg-surface-brand text-primary border-border cursor-pointer'
              }`}
            >
              {gatePulsed ? '🔓 Gate Open (5s)' : '🔓 Open Main Gate'}
            </button>
            <button
              type="button"
              onClick={onToggleAutopay}
              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-surface-subtle hover:bg-surface-brand text-primary border border-border transition cursor-pointer"
            >
              ⚡ Autopay: {unit.autopayEnabled ? 'ON' : 'OFF'}
            </button>
            <a
              href="/app"
              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-surface-subtle hover:bg-surface-brand text-brand-primary border border-border transition"
            >
              📦 Sell Item for Credit
            </a>
          </div>
        </div>

        {/* Dynamic Tenant/Confirmation Bubble when Action Occurs */}
        {(statusBanner || gatePulsed) && (
          <div className="flex justify-end">
            <div className="max-w-[85%] bg-action-primary text-on-action-primary rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs font-semibold shadow-sm">
              {statusBanner || 'Gate relay triggered remotely for Unit ' + unit.unitNumber}
            </div>
          </div>
        )}

        {/* Locker Handoff Notice if present */}
        {unitTicket && (
          <div className="max-w-[90%] bg-surface border border-border rounded-2xl rounded-tl-sm p-3 text-xs text-secondary space-y-1">
            <div className="font-bold text-primary">
              📦 Smart Locker {unitTicket.lockerId} Update ({unitTicket.escrowOrderRef})
            </div>
            <div>
              Status: <strong className="text-brand-primary">{unitTicket.status}</strong>{' '}
              · Buyer Pickup PIN: {unitTicket.pickupPinMasked}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const PayPassAltView: React.FC<
  SharedPayPassViewProps & { layout: 'B' | 'C' }
> = ({ layout, ...props }) =>
  layout === 'B' ? (
    <SmartIoTCockpitView {...props} />
  ) : (
    <ConciergeThreadView {...props} />
  );
