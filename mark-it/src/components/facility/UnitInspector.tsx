import React, { useEffect, useState } from 'react';
import type { FacilityUnit, OperatorRole } from '../../types/facility';

interface UnitInspectorProps {
  unit: FacilityUnit | undefined;
  operatorRole: OperatorRole;
  onOpenLeaseModal: (unit: FacilityUnit, isNewMoveIn: boolean) => void;
  onRecordPayment: (unitId: string, waiveLateFee: boolean) => void;
  onSendPayLink: (unitId: string, channel: 'SMS' | 'Email' | 'Both') => void;
  onToggleGateLock: (unitId: string) => void;
  onToggleAutopay: (unitId: string) => void;
  onVacateUnit: (unitId: string) => void;
  onFlagPastDue: (unitId: string) => void;
}

export const UnitInspector: React.FC<UnitInspectorProps> = ({
  unit,
  operatorRole,
  onOpenLeaseModal,
  onRecordPayment,
  onSendPayLink,
  onToggleGateLock,
  onToggleAutopay,
  onVacateUnit,
  onFlagPastDue,
}) => {
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [waiveLateFee, setWaiveLateFee] = useState(false);
  const [confirmVacateOpen, setConfirmVacateOpen] = useState(false);
  const NOTES_KEY = 'markit-unit-timeline-notes-v1';
  const [noteDraft, setNoteDraft] = useState('');
  const [unitNotes, setUnitNotes] = useState<
    Record<string, Array<{ id: string; time: string; text: string }>>
  >(() => {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<
          string,
          Array<{ id: string; time: string; text: string }>
        >;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(unitNotes));
    } catch {
      // ignore storage errors
    }
  }, [unitNotes]);

  useEffect(() => {
    setConfirmPayOpen(false);
    setWaiveLateFee(false);
    setConfirmVacateOpen(false);
    setNoteDraft('');
  }, [unit?.id]);

  if (!unit) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm text-xs text-secondary">
        Select any unit on the floor plan or rent roll to inspect lease terms and gate controls.
      </div>
    );
  }

  const isManager = operatorRole === 'REGIONAL_MANAGER';
  const isGateLocked =
    unit.gatePinStatus.toLowerCase().includes('suspended') ||
    unit.gatePinStatus.toLowerCase().includes('overlock');
  const unlockBlockedForAssociate =
    unit.status === 'Past Due' && isGateLocked && !isManager;

  const statusBadgeClass =
    unit.status === 'Occupied'
      ? 'bg-success-background text-success border-border'
      : unit.status === 'Past Due'
        ? 'bg-danger-background text-danger border-border'
        : 'bg-surface-brand text-brand-primary border-border';

  const variance = unit.streetRate - unit.monthlyRent;

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm space-y-4 lg:sticky lg:top-6">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <span className="text-[11px] font-bold text-secondary uppercase tracking-wider">
            Unit Inspector
          </span>
          <h3 className="text-lg font-bold text-primary mt-0.5">
            Unit {unit.unitNumber} • {unit.sizeCode}
          </h3>
          <p className="text-xs text-secondary">
            {unit.unitType} • Floor {unit.floor || 1} ({unit.sqft} sq ft)
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadgeClass}`}
        >
          {unit.status}
        </span>
      </div>

      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Leaseholder</span>
          <span className="font-semibold text-primary text-right">
            {unit.tenantName}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Contact Phone</span>
          <span className="font-medium text-primary">{unit.tenantPhone}</span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Contact Email</span>
          {unit.tenantEmail && unit.tenantEmail !== '—' ? (
            <a
              href={`mailto:${unit.tenantEmail}`}
              className="font-medium text-brand-primary hover:underline truncate max-w-[190px]"
            >
              {unit.tenantEmail}
            </a>
          ) : (
            <span className="font-medium text-primary">—</span>
          )}
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Monthly Rent / Street</span>
          <span className="font-bold text-sm text-primary text-right">
            ${unit.monthlyRent}/mo{' '}
            {variance > 0 && (
              <span className="text-[11px] font-medium text-warning">
                (-${variance} vs ${unit.streetRate})
              </span>
            )}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Paid Through</span>
          <span
            className={`font-semibold ${
              unit.status === 'Past Due' ? 'text-danger' : 'text-primary'
            }`}
          >
            {unit.paidThrough}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Gate Keypad PIN</span>
          <span
            className={`font-mono font-semibold ${
              isGateLocked ? 'text-danger' : 'text-primary'
            }`}
          >
            {unit.gatePinStatus}
          </span>
        </div>
        <div className="flex items-center justify-between py-1.5 border-b border-border gap-2">
          <span className="text-secondary">Protection Plan</span>
          <span className="font-medium text-primary">{unit.protectionPlan}</span>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        {unit.status === 'Vacant' ? (
          <button
            type="button"
            onClick={() => onOpenLeaseModal(unit, true)}
            className="w-full py-2.5 px-3 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer shadow-sm"
          >
            + Move-In Tenant to Unit {unit.unitNumber}
          </button>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenLeaseModal(unit, false)}
                className="py-2 px-3 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer"
              >
                📝 Edit Lease
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmVacateOpen(false);
                  setConfirmPayOpen((v) => !v);
                }}
                className="py-2 px-3 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer"
              >
                💳 Record Payment
              </button>
            </div>

            {confirmPayOpen && (
              <div className="p-3 rounded-xl bg-surface-subtle border border-border space-y-2.5 text-xs">
                <div className="font-bold text-primary">
                  Post ${unit.monthlyRent}.00 Payment for {unit.unitNumber}
                </div>
                <label
                  className={`flex items-center gap-2 ${
                    isManager
                      ? 'text-primary cursor-pointer'
                      : 'text-secondary opacity-70 cursor-not-allowed'
                  }`}
                  title={
                    isManager
                      ? 'Waive accrued late fees on payment'
                      : 'Regional Manager role required to waive late fees'
                  }
                >
                  <input
                    type="checkbox"
                    disabled={!isManager}
                    checked={waiveLateFee}
                    onChange={(e) => setWaiveLateFee(e.target.checked)}
                  />
                  <span>
                    Waive Late Fee{' '}
                    {!isManager && (
                      <span className="text-[10px] text-warning font-semibold">
                        (Mgr only)
                      </span>
                    )}
                  </span>
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmPayOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-semibold text-secondary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRecordPayment(unit.id, waiveLateFee);
                      setConfirmPayOpen(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
                  >
                    ✓ Confirm Payment
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSendPayLink(unit.id, 'Both')}
                className="py-2 px-3 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer"
              >
                📲 Send PayLink
              </button>
              <button
                type="button"
                disabled={unlockBlockedForAssociate}
                title={
                  unlockBlockedForAssociate
                    ? 'Regional Manager approval required for unpaid past-due gate unlock'
                    : undefined
                }
                onClick={() => onToggleGateLock(unit.id)}
                className="py-2 px-3 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {unlockBlockedForAssociate
                  ? '🔓 Unlock (Mgr)'
                  : isGateLocked
                    ? '🔓 Unlock Gate'
                    : '🔒 Lock Gate'}
              </button>
            </div>

            {unlockBlockedForAssociate && (
              <p className="text-[11px] text-warning bg-warning-background border border-border rounded-xl px-2.5 py-1.5">
                Past-due manual gate unlock without payment requires Regional Manager permission.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleAutopay(unit.id)}
                className="py-2 px-3 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer"
              >
                AutoPay: {unit.autopayEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmPayOpen(false);
                  setConfirmVacateOpen((v) => !v);
                }}
                className="py-2 px-3 rounded-xl bg-surface-subtle hover:bg-danger-background border border-border text-xs font-semibold text-danger transition cursor-pointer"
              >
                🚪 Move-Out Unit
              </button>
            </div>

            {confirmVacateOpen && (
              <div className="p-3 rounded-xl bg-danger-background border border-border space-y-2 text-xs">
                <div className="font-bold text-danger">
                  Confirm move-out for {unit.unitNumber}?
                </div>
                <p className="text-[11px] text-primary">
                  Revokes gate PIN, clears tenant leaseholder details, and resets unit to street rate (${unit.streetRate}/mo).
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmVacateOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-semibold text-primary cursor-pointer"
                  >
                    Keep Lease
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onVacateUnit(unit.id);
                      setConfirmVacateOpen(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-danger-background border border-danger text-danger text-xs font-bold hover:opacity-90 cursor-pointer"
                  >
                    Yes, Vacate
                  </button>
                </div>
              </div>
            )}

            <div className="pt-1 border-t border-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`/pay?unit=${encodeURIComponent(unit.id)}`}
                  className="font-semibold text-brand-primary hover:underline"
                >
                  🎫 Tenant /pay Pass ▸
                </a>
                {unit.status === 'Past Due' && (
                  <a
                    href={`/app?cureUnit=${encodeURIComponent(unit.id)}`}
                    className="font-semibold text-warning hover:underline"
                  >
                    🤝 Debt-Cure Vault ▸
                  </a>
                )}
              </div>
              {unit.status === 'Occupied' && isManager && (
                <button
                  type="button"
                  onClick={() => onFlagPastDue(unit.id)}
                  className="font-semibold text-warning hover:underline cursor-pointer"
                >
                  ⚠️ Mark Past Due
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* Unified Tenant Timeline (Cubby-style chronological feed) */}
      <div className="pt-3 border-t border-border space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
            Activity Timeline
          </span>
          <span className="text-[10px] text-secondary">Unit {unit.unitNumber}</span>
        </div>
        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {(unitNotes[unit.id] || []).map((n) => (
            <div
              key={n.id}
              className="p-2 rounded-lg bg-surface-brand border border-border text-[11px]"
            >
              <div className="font-semibold text-primary">📝 {n.text}</div>
              <div className="text-[10px] text-secondary mt-0.5">{n.time} • Staff Note</div>
            </div>
          ))}
          {unit.status === 'Past Due' && (
            <div className="p-2 rounded-lg bg-danger-background border border-border text-[11px]">
              <div className="font-semibold text-danger">
                🔒 Gate keypad overlocked ({unit.gatePinStatus})
              </div>
              <div className="text-[10px] text-secondary mt-0.5">
                Paid through {unit.paidThrough} • SMS PayLink ready
              </div>
            </div>
          )}
          {unit.status !== 'Vacant' ? (
            <>
              <div className="p-2 rounded-lg bg-surface-subtle border border-border text-[11px]">
                <div className="font-semibold text-primary">
                  {unit.autopayEnabled
                    ? '💳 AutoPay active on file'
                    : '📩 Manual billing reminder enabled'}
                </div>
                <div className="text-[10px] text-secondary mt-0.5">
                  ${unit.monthlyRent}/mo • Paid through {unit.paidThrough}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-surface-subtle border border-border text-[11px]">
                <div className="font-semibold text-primary">
                  🔑 Gate &amp; lease verified ({unit.tenantName})
                </div>
                <div className="text-[10px] text-secondary mt-0.5">
                  {unit.protectionPlan} • {unit.gatePinStatus}
                </div>
              </div>
            </>
          ) : (
            <div className="p-2 rounded-lg bg-surface-subtle border border-border text-[11px] text-secondary">
              Ready for move-in at street rate ${unit.streetRate}/mo.
            </div>
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const text = noteDraft.trim();
            if (!text) return;
            const time = new Date().toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            });
            setUnitNotes((prev) => ({
              ...prev,
              [unit.id]: [{ id: `n-${Date.now()}`, time, text }, ...(prev[unit.id] || [])],
            }));
            setNoteDraft('');
          }}
          className="flex gap-1.5 pt-1"
        >
          <input
            type="text"
            placeholder="Add unit note (e.g., called tenant)..."
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-border bg-surface-subtle text-[11px] text-primary"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 rounded-lg bg-surface-subtle hover:bg-surface-brand border border-border text-[11px] font-bold text-primary cursor-pointer"
          >
            Log
          </button>
        </form>
      </div>
    </div>
  );
};
