import React, { useEffect, useState } from 'react';
import type { FacilityUnit, OperatorRole } from '../../types/facility';
import type { LeaseUpdatePayload } from '../../lib/platformStore';

interface LeaseModalProps {
  open: boolean;
  unit: FacilityUnit | null;
  isNewMoveIn: boolean;
  operatorRole: OperatorRole;
  onClose: () => void;
  onSave: (
    unitId: string,
    payload: LeaseUpdatePayload,
    isNewMoveIn: boolean,
  ) => void;
}

const PROTECTION_PLANS = [
  'Safestor $2.5k Basic',
  'Safestor $10k Active',
  'Safestor $15k Active',
  'Tenant COI Verified',
];

export const LeaseModal: React.FC<LeaseModalProps> = ({
  open,
  unit,
  isNewMoveIn,
  operatorRole,
  onClose,
  onSave,
}) => {
  const [tenantName, setTenantName] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [monthlyRent, setMonthlyRent] = useState(0);
  const [streetRate, setStreetRate] = useState(0);
  const [protectionPlan, setProtectionPlan] = useState('Safestor $10k Active');
  const [gatePinStatus, setGatePinStatus] = useState('');
  const [paidThrough, setPaidThrough] = useState('Dec 31, 2026');
  const [autopayEnabled, setAutopayEnabled] = useState(true);
  const [issueQrPack, setIssueQrPack] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isManager = operatorRole === 'REGIONAL_MANAGER';

  useEffect(() => {
    if (!open || !unit) return;
    setError(null);
    if (isNewMoveIn || unit.status === 'Vacant') {
      setTenantName('');
      setTenantEmail('');
      setTenantPhone('');
      setMonthlyRent(unit.streetRate || unit.monthlyRent);
      setStreetRate(unit.streetRate || unit.monthlyRent);
      setProtectionPlan('Safestor $10k Active');
      setGatePinStatus(`#${Math.floor(1000 + Math.random() * 8999)} Active`);
      setPaidThrough('Dec 31, 2026');
      setAutopayEnabled(true);
    } else {
      setTenantName(unit.tenantName);
      setTenantEmail(unit.tenantEmail === '—' ? '' : unit.tenantEmail);
      setTenantPhone(unit.tenantPhone === '—' ? '' : unit.tenantPhone);
      setMonthlyRent(unit.monthlyRent);
      setStreetRate(unit.streetRate);
      setProtectionPlan(
        unit.protectionPlan === 'Unassigned'
          ? 'Safestor $10k Active'
          : unit.protectionPlan,
      );
      setGatePinStatus(
        unit.gatePinStatus === 'Unassigned'
          ? `#${Math.floor(1000 + Math.random() * 8999)} Active`
          : unit.gatePinStatus,
      );
      setPaidThrough(unit.paidThrough === '—' ? 'Dec 31, 2026' : unit.paidThrough);
      setAutopayEnabled(unit.autopayEnabled);
    }
  }, [open, unit, isNewMoveIn]);

  if (!open || !unit) return null;

  const fillSampleWalkIn = () => {
    setTenantName('Jordan Blake');
    setTenantEmail('jordan.blake@example.com');
    setTenantPhone('(918) 555-0342');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = tenantName.trim();
    if (!trimmedName || trimmedName.toLowerCase() === 'available for lease') {
      setError('Enter the primary leaseholder full name or company name.');
      return;
    }
    onSave(
      unit.id,
      {
        tenantName: trimmedName,
        tenantEmail: tenantEmail.trim() || '—',
        tenantPhone: tenantPhone.trim() || '—',
        monthlyRent: Math.max(1, Number(monthlyRent) || unit.streetRate),
        streetRate: Math.max(1, Number(streetRate) || unit.streetRate),
        protectionPlan,
        gatePinStatus: gatePinStatus.trim() || '#4820 Active',
        paidThrough: paidThrough.trim() || 'Dec 31, 2026',
        autopayEnabled,
      },
      isNewMoveIn || unit.status === 'Vacant',
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lease-modal-title"
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 bg-surface-subtle">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              {isNewMoveIn || unit.status === 'Vacant'
                ? 'New Tenant Move-In'
                : 'Edit Lease & Rate Terms'}
            </span>
            <h2 id="lease-modal-title" className="text-base font-bold text-primary">
              Unit {unit.unitNumber} • {unit.sizeCode} ({unit.unitType})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {(isNewMoveIn || unit.status === 'Vacant') && (
              <button
                type="button"
                onClick={fillSampleWalkIn}
                className="px-2.5 py-1 rounded-lg bg-surface border border-border text-[11px] font-semibold text-primary hover:border-brand-primary cursor-pointer"
              >
                ✨ Sample Walk-In
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="px-3 py-2 rounded-xl bg-danger-background text-danger border border-border font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-primary mb-1">
                Leaseholder / Business Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Jordan Blake or Sooner Logistics LLC"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs text-primary"
              />
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Mobile Phone (for SMS PayLinks)
              </label>
              <input
                type="tel"
                placeholder="(555) 012-3456"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs text-primary"
              />
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Contact Email
              </label>
              <input
                type="email"
                placeholder="tenant@example.com"
                value={tenantEmail}
                onChange={(e) => setTenantEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs text-primary"
              />
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Monthly Billed Rent ($)
              </label>
              <input
                type="number"
                min={1}
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs font-bold text-primary"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-primary">Street Rate ($)</label>
                {!isManager && (
                  <span className="text-[10px] font-semibold text-warning">
                    Manager only
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                disabled={!isManager}
                value={streetRate}
                onChange={(e) => setStreetRate(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-primary disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Protection Plan
              </label>
              <select
                value={protectionPlan}
                onChange={(e) => setProtectionPlan(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-primary"
              >
                {PROTECTION_PLANS.map((plan) => (
                  <option key={plan} value={plan}>
                    {plan}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Gate Keypad PIN
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={gatePinStatus}
                  onChange={(e) => setGatePinStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface font-mono text-xs text-primary"
                />
                <button
                  type="button"
                  onClick={() =>
                    setGatePinStatus(
                      `#${Math.floor(1000 + Math.random() * 8999)} Active`,
                    )
                  }
                  className="px-2.5 py-2 rounded-xl border border-border bg-surface-subtle text-[11px] font-semibold text-primary hover:border-brand-primary shrink-0 cursor-pointer"
                >
                  New PIN
                </button>
              </div>
            </div>

            <div>
              <label className="block font-bold text-primary mb-1">
                Paid Through Date
              </label>
              <input
                type="text"
                value={paidThrough}
                onChange={(e) => setPaidThrough(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs text-primary"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 font-semibold text-primary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autopayEnabled}
                  onChange={(e) => setAutopayEnabled(e.target.checked)}
                />
                Enroll in Monthly AutoPay (Card/ACH)
              </label>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-success-background border border-border space-y-1.5">
            <label className="flex items-center gap-2 font-bold text-primary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={issueQrPack}
                onChange={(e) => setIssueQrPack(e.target.checked)}
              />
              📦 Issue MarkIt QR Vault Starter Sheet (Pre-links /app Vault)
            </label>
            {issueQrPack && (
              <div className="text-[11px] text-secondary font-mono break-all">
                Onboarding Link: /app?facility={unit.facilityId}&amp;unit={unit.unitNumber}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary hover:bg-surface cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm cursor-pointer"
            >
              {isNewMoveIn || unit.status === 'Vacant'
                ? '✓ Complete Move-In & Activate Gate'
                : '✓ Save Lease Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
