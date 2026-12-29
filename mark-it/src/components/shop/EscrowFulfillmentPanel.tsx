import React, { useState } from 'react';
import {
  FULFILLMENT_MODES,
  buildCustodySteps,
  type FulfillmentModeId,
} from '../../lib/escrowEngine';
import { usePlatformStore } from '../../lib/platformStore';
import type { ConciergeLockerTicket } from '../../types/facility';

interface EscrowFulfillmentPanelProps {
  qrCode: string;
  title: string;
  price: number;
  actionType: string;
  facilityId?: string;
  unitNumber?: string;
}

export const EscrowFulfillmentPanel: React.FC<EscrowFulfillmentPanelProps> = ({
  qrCode,
  title,
  price,
  actionType,
  facilityId = 'UHAUL-TULSA-CORE-01',
  unitNumber = 'B-104',
}) => {
  const [modeId, setModeId] = useState<FulfillmentModeId>(
    'MODE_A_SMART_LOCKER',
  );
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [createdTicket, setCreatedTicket] =
    useState<ConciergeLockerTicket | null>(null);

  if (actionType !== 'sell' && actionType !== 'rent') {
    return null;
  }

  const activeMode =
    FULFILLMENT_MODES.find((m) => m.id === modeId) || FULFILLMENT_MODES[0];
  const steps = buildCustodySteps(qrCode, Number(price) || 0, actionType);
  const stepObj = steps.find((s) => s.step === currentStep) || steps[0];

  const handleReserveLocker = () => {
    const ticket = usePlatformStore
      .getState()
      .createMarketplaceLockerOrder(facilityId, unitNumber);
    setCreatedTicket(ticket);
    setCurrentStep(2);
  };

  return (
    <div className="mt-4 w-full text-left bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            Zero-Access Escrow &amp; Chain of Custody
          </span>
          <h3 className="text-sm font-bold text-primary mt-0.5">
            Safe Pickup for “{title || qrCode}”
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setCurrentStep((s) => (s % 5) + 1)}
          className="px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-semibold cursor-pointer"
        >
          Advance Step ({currentStep}/5) ⮕
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {FULFILLMENT_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setModeId(m.id)}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              m.id === modeId
                ? 'border-action-primary bg-surface-brand'
                : 'border-border bg-surface-subtle'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-1">
              <span className="text-xs font-bold text-primary">{m.name}</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-success-background text-success border border-border">
                {m.badge}
              </span>
            </div>
            <p className="text-[11px] text-secondary mt-1">{m.accessRule}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {steps.map((s) => {
          const done = s.step <= currentStep;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => setCurrentStep(s.step)}
              className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                s.step === currentStep
                  ? 'border-success bg-success-background'
                  : done
                    ? 'border-border bg-surface-subtle'
                    : 'border-border bg-surface opacity-60'
              }`}
            >
              <div className="text-[10px] font-bold text-primary">
                {s.title}
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-3 rounded-xl bg-surface-subtle border border-border text-xs space-y-1">
        <div className="font-bold text-primary">
          Stage {stepObj.step}/5: {stepObj.title}
        </div>
        <div className="text-secondary">{stepObj.subtitle}</div>
        <div className="text-[11px] text-secondary pt-1 border-t border-border">
          <strong>Accountability:</strong> {activeMode.accountabilityProof} •
          Seller’s storage unit number is never disclosed to the buyer.
        </div>
      </div>

      {createdTicket ? (
        <div className="p-3.5 rounded-xl bg-success-background border border-success text-xs space-y-1.5">
          <div className="font-bold text-success">
            ✓ Smart Locker Reserved — Order {createdTicket.escrowOrderRef}
          </div>
          <p className="text-primary">
            Assigned <strong>Bay {createdTicket.lockerId}</strong> ({createdTicket.slaDue}). A zero-knowledge locker ticket is now live in the Facility CRM Locker Queue without exposing the seller’s unit inventory.
          </p>
          <a
            href="/facility"
            className="inline-block font-bold text-brand-primary hover:underline"
          >
            Inspect Ticket in Facility CRM → Lockers ▸
          </a>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleReserveLocker}
          className="w-full py-2.5 px-4 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold shadow-sm cursor-pointer transition"
        >
          🔒 Reserve in Smart Locker (Escrow Hold • ${(Number(price) || 0).toFixed(2)})
        </button>
      )}
    </div>
  );
};
