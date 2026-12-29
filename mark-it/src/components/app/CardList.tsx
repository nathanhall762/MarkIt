import React, { useEffect, useMemo, useState } from 'react';
import { db } from '../../firebase';
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import useItemBuilderStore from '../../StateStore';
import type { Item } from '../../types/item.ts';
import { buildDemoVaultItems } from '../../lib/demoVaultItems';
import { useVaultStore } from '../../lib/vaultStore';
import {
  VaultLayoutSwitcher,
  SpatialBinsView,
  AssetLedgerView,
  LensStreamView,
} from './VaultLayouts';

interface CardListProps {
  userId: string;
}

type VaultActionFilter = 'all' | 'store' | 'sell' | 'rent';

const CardList: React.FC<CardListProps> = ({ userId }) => {
  const [remoteItems, setRemoteItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<VaultActionFilter>('all');

  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const fetchFlag = useItemBuilderStore((state) => state.fetchFlag);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const setItemID = useItemBuilderStore((state) => state.setItemID);
  const setItemPageVisible = useItemBuilderStore(
    (state) => state.setItemPageVisible,
  );
  const handleOpenItem = (qrCode: string) => {
    setItemID(qrCode);
    setItemPageVisible(true);
  };
  const {
    vaultItems,
    collections,
    rentCreditBalance,
    vaultProActive,
    toggleVaultPro,
    upsertVaultItem,
    setItemActionType,
    appLayout,
    setAppLayout,
  } = useVaultStore();

  const isDemoUser = userId === 'demo-tenant';

  useEffect(() => {
    if (!userId || isDemoUser || !selectedCollection) {
      setRemoteItems([]);
      return;
    }
    const fetchItems = async () => {
      try {
        const q = query(
          collection(db, 'Items'),
          where('userID', '==', userId),
          where('itemDetails.collectionName', '==', selectedCollection),
        );
        const querySnapshot = await getDocs(q);
        setRemoteItems(querySnapshot.docs.map((d) => d.data() as Item));
      } catch {
        setRemoteItems([]);
      }
    };
    fetchItems();
  }, [userId, selectedCollection, fetchFlag, isDemoUser]);

  const activeColObj = collections.find((c) => c.id === selectedCollection);

  // Merge Firestore & persisted local Vault items for the active collection
  const items = useMemo(() => {
    const colMatches = (itemCol: string) => {
      if (!selectedCollection) return true;
      return (
        itemCol === selectedCollection ||
        (activeColObj && itemCol === activeColObj.collectionName)
      );
    };

    const localMatching = vaultItems.filter((i) =>
      colMatches(i.itemDetails.collectionName),
    );
    const seen = new Set(remoteItems.map((i) => i.itemDetails.QRCode));
    return [
      ...remoteItems,
      ...localMatching.filter((i) => !seen.has(i.itemDetails.QRCode)),
    ];
  }, [remoteItems, vaultItems, selectedCollection, activeColObj]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const act = (item.actionType || 'store').toLowerCase();
      if (actionFilter !== 'all' && act !== actionFilter) return false;
      if (!q) return true;
      return (
        item.itemDetails.title.toLowerCase().includes(q) ||
        item.itemDetails.description.toLowerCase().includes(q) ||
        item.itemDetails.QRCode.toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, actionFilter]);

  const handleSeedDemoItems = async () => {
    const targetCol = selectedCollection || 'col-b104';
    const demo = buildDemoVaultItems(userId, targetCol);
    demo.forEach((d) => upsertVaultItem(d));
    if (!isDemoUser) {
      try {
        await Promise.all(
          demo.map((item) =>
            setDoc(doc(db, 'Items', item.itemDetails.QRCode), item),
          ),
        );
        setRemoteItems(demo);
      } catch {
        // Fallback smoothly using local Vault store
      }
    }
  };

  return (
    <div
      id="CardList"
      className="flex w-full flex-1 min-h-0 flex-col items-center gap-3 px-4 pt-3 pb-6 overflow-y-auto"
    >
      <div className="w-full max-w-sm sm:hidden">
        <VaultLayoutSwitcher active={appLayout} onChange={setAppLayout} />
      </div>

      {/* Slim Search Bar (full status tabs live inside drill-down Level 2 or B/C) */}
      <div className="w-full max-w-sm space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search items or QR tag..."
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-border bg-surface text-xs text-primary shadow-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="px-2.5 py-2 rounded-xl border border-border bg-surface text-xs font-bold text-secondary hover:text-primary cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {appLayout !== 'A' && (
          <div className="grid grid-cols-4 gap-1 bg-surface-subtle p-1 rounded-xl border border-border text-[11px]">
            {(
              [
                { id: 'all', label: `All (${items.length})` },
                { id: 'store', label: '🔒 Stored' },
                { id: 'sell', label: '🏷️ Sell' },
                { id: 'rent', label: '🔄 Rent' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActionFilter(f.id)}
                className={`py-1 rounded-lg font-semibold transition cursor-pointer ${
                  actionFilter === f.id
                    ? 'bg-action-primary text-on-action-primary shadow-xs'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="w-full max-w-sm bg-surface border border-dashed border-border rounded-2xl p-6 text-center space-y-3 mt-1">
          <div className="text-2xl">📦</div>
          <div className="text-sm font-bold text-primary">
            {items.length === 0 ? 'This bin is empty' : 'No matching items'}
          </div>
          <p className="text-xs text-secondary leading-relaxed">
            {items.length === 0
              ? 'Tap “Scan / Add Item” below to scan a QR sticker and add items.'
              : 'Try clearing your search or switching the status filter above.'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={handleSeedDemoItems}
              className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer"
            >
              ✨ Load 3 Demo Items &amp; Photos
            </button>
          )}
        </div>
      ) : appLayout === 'B' ? (
        <AssetLedgerView
          items={filteredItems}
          collections={collections}
          selectedCollection={selectedCollection}
          rentCreditBalance={rentCreditBalance}
          vaultProActive={vaultProActive}
          onToggleVaultPro={toggleVaultPro}
          onOpenItem={handleOpenItem}
          onQuickAction={setItemActionType}
          onStartScan={() => setCurrentStep('scan-qr')}
        />
      ) : appLayout === 'C' ? (
        <LensStreamView
          items={filteredItems}
          collections={collections}
          selectedCollection={selectedCollection}
          rentCreditBalance={rentCreditBalance}
          vaultProActive={vaultProActive}
          onToggleVaultPro={toggleVaultPro}
          onOpenItem={handleOpenItem}
          onQuickAction={setItemActionType}
          onStartScan={() => setCurrentStep('scan-qr')}
        />
      ) : (
        <SpatialBinsView
          items={filteredItems}
          collections={collections}
          selectedCollection={selectedCollection}
          rentCreditBalance={rentCreditBalance}
          vaultProActive={vaultProActive}
          onToggleVaultPro={toggleVaultPro}
          onOpenItem={handleOpenItem}
          onQuickAction={setItemActionType}
          onStartScan={() => setCurrentStep('scan-qr')}
        />
      )}
    </div>
  );
};

export default CardList;
