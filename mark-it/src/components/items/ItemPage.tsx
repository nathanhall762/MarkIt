import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import type { Item } from '../../types/item.ts';
import ItemImageCarousel from './ItemImageCarousel';
import { EscrowFulfillmentPanel } from '../shop/EscrowFulfillmentPanel';
import { db } from '../../firebase';
import { useVaultStore } from '../../lib/vaultStore';
import { usePlatformStore } from '../../lib/platformStore';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';

interface ItemPageProps extends Item {
  isOwner?: boolean;
  cureUnitId?: string;
}

const ItemPage: React.FC<ItemPageProps> = ({
  actionType,
  isOwner = false,
  cureUnitId,
  itemDetails: { QRCode, collectionName, description, photos, priceRange, title },
}) => {
  const userId = useAuthStore((state) => state.user?.uid);
  const toggleFetchFlag = useItemBuilderStore((state) => state.toggleFetchFlag);
  const {
    payoutMode,
    setPayoutMode,
    collections,
    setItemActionType,
    upsertVaultItem,
    addRentCredit,
    vaultItems,
  } = useVaultStore();
  const {
    units,
    createMarketplaceLockerOrder,
    payUnitViaTenantPass,
  } = usePlatformStore();

  const [saleMessage, setSaleMessage] = useState<string | null>(null);

  const maxPrice =
    typeof priceRange === 'object' ? priceRange.max : Number(priceRange) || 0;
  const activeCol = collections.find(
    (c) => c.id === collectionName || c.collectionName === collectionName,
  );
  const facilityId = activeCol?.facilityId || 'UHAUL-TULSA-CORE-01';
  const unitNumber = activeCol?.unitNumber || 'B-104';

  const currentMode = (actionType || 'store').toLowerCase() as
    | 'store'
    | 'sell'
    | 'rent';

  const handleModeSwitch = async (nextMode: 'store' | 'sell' | 'rent') => {
    setSaleMessage(null);
    const existsLocally = vaultItems.some(
      (i) => i.itemDetails.QRCode === QRCode,
    );
    if (existsLocally) {
      setItemActionType(QRCode, nextMode);
    } else {
      upsertVaultItem({
        userID: userId || 'demo-tenant',
        actionType: nextMode,
        itemDetails: {
          QRCode,
          collectionName,
          title,
          description,
          photos,
          priceRange,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
    }
    toggleFetchFlag();

    if (userId && userId !== 'demo-tenant') {
      try {
        await updateDoc(doc(db, 'Items', QRCode), {
          actionType: nextMode,
          'itemDetails.updatedAt': new Date(),
        });
      } catch {
        // Local persisted Vault remains updated
      }
    }
  };

  const handleInstantRentCreditCure = () => {
    const netCredit =
      payoutMode === 'RENT_CREDIT_0_FEE'
        ? maxPrice
        : +(maxPrice * 0.95).toFixed(2);
    const targetCure = cureUnitId
      ? units.find((u) => u.id === cureUnitId)
      : undefined;

    if (targetCure && payoutMode === 'RENT_CREDIT_0_FEE') {
      const ticket = createMarketplaceLockerOrder(
        targetCure.facilityId,
        targetCure.unitNumber,
      );
      payUnitViaTenantPass(targetCure.id, Math.min(netCredit, targetCure.monthlyRent), 0);
      if (netCredit > targetCure.monthlyRent) {
        addRentCredit(netCredit - targetCure.monthlyRent);
      }
      setSaleMessage(
        `✓ Locker ${ticket.lockerId} reserved (${ticket.escrowOrderRef}) and $${Math.min(netCredit, targetCure.monthlyRent).toFixed(2)} credited directly to cure Unit ${targetCure.unitNumber} (gate unlocked)!`,
      );
    } else {
      const ticket = createMarketplaceLockerOrder(facilityId, unitNumber);
      if (payoutMode === 'RENT_CREDIT_0_FEE') {
        addRentCredit(netCredit);
      }
      setSaleMessage(
        `✓ Locker ${ticket.lockerId} reserved (${ticket.escrowOrderRef}). ${
          payoutMode === 'RENT_CREDIT_0_FEE'
            ? `Added $${netCredit.toFixed(2)} (0% seller fee) to your Storage Rent Credit balance!`
            : `Scheduled $${netCredit.toFixed(2)} net bank payout (5% fee).`
        }`,
      );
    }
  };

  return (
    <div
      id="ItemPage"
      className="flex relative flex-col w-full max-w-lg py-4 px-4 space-y-4 text-left"
    >
      <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-action-primary text-on-action-primary">
                {currentMode}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-surface-subtle text-secondary border border-border">
                QR: {QRCode}
              </span>
            </div>
            <h2 className="text-lg font-bold text-primary leading-snug">
              {title || 'Untitled Item'}
            </h2>
          </div>
          <div className="text-right shrink-0">
            <div className="text-lg font-extrabold text-success">
              ${maxPrice}
              {currentMode === 'rent' ? '/wknd' : ''}
            </div>
            <div className="text-[11px] text-secondary">
              {activeCol?.facilityName
                ? `${activeCol.facilityName} (Unit Hidden)`
                : 'Lobby Locker Pickup'}
            </div>
          </div>
        </div>

        <ItemImageCarousel photos={photos} title={title} />

        <p className="text-xs text-secondary leading-relaxed">{description}</p>
      </div>

      {/* Owner Liquidity & Sell-to-Pay-Rent Controls */}
      {isOwner && (
        <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3 text-xs">
          <div>
            <div className="font-bold text-primary">
              Item Visibility &amp; Liquidity Mode
            </div>
            <p className="text-[11px] text-secondary">
              Flip between private storage, listing on /shop, or weekend rentals in 1 tap.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'store', label: '🔒 Private' },
                { id: 'sell', label: '🏷️ Sell on /shop' },
                { id: 'rent', label: '🔄 Rent (/wknd)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeSwitch(opt.id)}
                className={`py-2 px-2 rounded-xl border font-bold transition cursor-pointer ${
                  currentMode === opt.id
                    ? 'bg-action-primary text-on-action-primary border-action-primary'
                    : 'bg-surface-subtle border-border text-primary hover:border-brand-primary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(currentMode === 'sell' || currentMode === 'rent') && (
            <div className="pt-2 border-t border-border space-y-2.5">
              <div className="font-bold text-primary">Payout Destination</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutMode('RENT_CREDIT_0_FEE')}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    payoutMode === 'RENT_CREDIT_0_FEE'
                      ? 'border-action-primary bg-success-background text-primary font-bold'
                      : 'border-border bg-surface-subtle text-secondary'
                  }`}
                >
                  <div>🏢 Storage Rent Credit</div>
                  <div className="text-[11px] text-success font-bold">
                    0% Seller Fee • 100% Value
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMode('BANK_PAYOUT_5_FEE')}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    payoutMode === 'BANK_PAYOUT_5_FEE'
                      ? 'border-action-primary bg-surface-brand text-primary font-bold'
                      : 'border-border bg-surface-subtle text-secondary'
                  }`}
                >
                  <div>🏦 Bank Payout</div>
                  <div className="text-[11px] text-secondary">
                    5% Escrow Fee
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={handleInstantRentCreditCure}
                className="w-full py-2.5 px-3 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold cursor-pointer"
              >
                {cureUnitId
                  ? `⚡ Instant Locker Sale → Cure Overdue Rent ($${maxPrice})`
                  : `⚡ Simulate Locker Handoff → Credit Rent ($${payoutMode === 'RENT_CREDIT_0_FEE' ? maxPrice : (maxPrice * 0.95).toFixed(2)})`}
              </button>
            </div>
          )}

          {saleMessage && (
            <div className="p-3 rounded-xl bg-success-background border border-success text-success font-semibold space-y-1">
              <div>{saleMessage}</div>
              <div className="flex flex-wrap gap-3 text-primary underline">
                <a href="/pay">Open /pay Unit Pass →</a>
                <a href="/facility">Inspect in Facility CRM →</a>
              </div>
            </div>
          )}
        </div>
      )}

      <EscrowFulfillmentPanel
        qrCode={QRCode}
        title={title}
        price={maxPrice}
        actionType={actionType}
        facilityId={facilityId}
        unitNumber={unitNumber}
      />
    </div>
  );
};

export default ItemPage;
