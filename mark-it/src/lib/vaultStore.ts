import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Collection } from '../StateStore';
import type { Item } from '../types/item';
import { buildDemoVaultItems } from './demoVaultItems';

export type PayoutMode = 'RENT_CREDIT_0_FEE' | 'BANK_PAYOUT_5_FEE';

const SEED_DEMO_COLLECTIONS: Collection[] = [
  {
    id: 'col-b104',
    ownerId: 'demo-tenant',
    collectionName: 'Unit B-104 — Climate Vault',
    description: 'Climate controlled 10x15 bins and tools at Midtown Tulsa',
    facilityId: 'UHAUL-TULSA-CORE-01',
    facilityName: 'U-Haul Moving & Storage of Midtown',
    unitNumber: 'B-104',
  },
  {
    id: 'col-garage',
    ownerId: 'demo-tenant',
    collectionName: 'Garage & Seasonal',
    description: 'Home overflow, holiday decor, and sports gear',
  },
];

export type LayoutVariant = 'A' | 'B' | 'C';

interface VaultStoreState {
  demoUserActive: boolean;
  vaultProActive: boolean;
  payoutMode: PayoutMode;
  rentCreditBalance: number;
  collections: Collection[];
  vaultItems: Item[];
  appLayout: LayoutVariant;
  payLayout: LayoutVariant;
  shopLayout: LayoutVariant;

  setDemoUserActive: (active: boolean) => void;
  toggleVaultPro: () => void;
  setPayoutMode: (mode: PayoutMode) => void;
  setAppLayout: (layout: LayoutVariant) => void;
  setPayLayout: (layout: LayoutVariant) => void;
  setShopLayout: (layout: LayoutVariant) => void;
  addRentCredit: (amount: number) => void;
  spendRentCredit: (amount: number) => void;
  addCollection: (col: Collection) => void;
  linkCollectionUnit: (
    collectionId: string,
    facilityId?: string,
    facilityName?: string,
    unitNumber?: string,
  ) => void;
  upsertVaultItem: (item: Item) => void;
  deleteVaultItem: (qrCode: string) => void;
  setItemActionType: (qrCode: string, nextActionType: 'store' | 'sell' | 'rent') => void;
  resetDemoVault: () => void;
}

export const useVaultStore = create<VaultStoreState>()(
  persist(
    (set) => ({
      demoUserActive: true,
      vaultProActive: false,
      payoutMode: 'RENT_CREDIT_0_FEE',
      rentCreditBalance: 45,
      collections: SEED_DEMO_COLLECTIONS,
      vaultItems: buildDemoVaultItems('demo-tenant', 'col-b104'),
      appLayout: 'A',
      payLayout: 'A',
      shopLayout: 'A',

      setDemoUserActive: (active) => set({ demoUserActive: active }),
      setAppLayout: (appLayout) => set({ appLayout }),
      setPayLayout: (payLayout) => set({ payLayout }),
      setShopLayout: (shopLayout) => set({ shopLayout }),
      toggleVaultPro: () =>
        set((s) => ({ vaultProActive: !s.vaultProActive })),
      setPayoutMode: (mode) => set({ payoutMode: mode }),
      addRentCredit: (amount) =>
        set((s) => ({
          rentCreditBalance: +(
            s.rentCreditBalance + Math.max(0, amount)
          ).toFixed(2),
        })),
      spendRentCredit: (amount) =>
        set((s) => ({
          rentCreditBalance: Math.max(
            0,
            +(s.rentCreditBalance - Math.max(0, amount)).toFixed(2),
          ),
        })),

      addCollection: (col) =>
        set((s) => ({
          collections: s.collections.some((c) => c.id === col.id)
            ? s.collections
            : [...s.collections, col],
        })),

      linkCollectionUnit: (collectionId, facilityId, facilityName, unitNumber) =>
        set((s) => ({
          collections: s.collections.map((c) =>
            c.id === collectionId
              ? {
                  ...c,
                  facilityId: unitNumber ? facilityId : undefined,
                  facilityName: unitNumber ? facilityName : undefined,
                  unitNumber: unitNumber || undefined,
                }
              : c,
          ),
        })),

      upsertVaultItem: (item) =>
        set((s) => {
          const exists = s.vaultItems.some(
            (i) => i.itemDetails.QRCode === item.itemDetails.QRCode,
          );
          return {
            vaultItems: exists
              ? s.vaultItems.map((i) =>
                  i.itemDetails.QRCode === item.itemDetails.QRCode ? item : i,
                )
              : [item, ...s.vaultItems],
          };
        }),

      deleteVaultItem: (qrCode) =>
        set((s) => ({
          vaultItems: s.vaultItems.filter(
            (i) => i.itemDetails.QRCode !== qrCode,
          ),
        })),

      setItemActionType: (qrCode, nextActionType) =>
        set((s) => ({
          vaultItems: s.vaultItems.map((i) =>
            i.itemDetails.QRCode === qrCode
              ? {
                  ...i,
                  actionType: nextActionType,
                  itemDetails: {
                    ...i.itemDetails,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : i,
          ),
        })),

      resetDemoVault: () =>
        set({
          demoUserActive: true,
          vaultProActive: false,
          payoutMode: 'RENT_CREDIT_0_FEE',
          rentCreditBalance: 45,
          collections: SEED_DEMO_COLLECTIONS,
          vaultItems: buildDemoVaultItems('demo-tenant', 'col-b104'),
          appLayout: 'A',
          payLayout: 'A',
          shopLayout: 'A',
        }),
    }),
    {
      name: 'markit-tenant-vault-v1',
    },
  ),
);
