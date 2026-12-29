import React, { useEffect, useState } from 'react';
import ItemPage from '../items/ItemPage.tsx';
import { Icon } from '@iconify/react';
import useItemBuilderStore, { useAuthStore } from '../../StateStore.tsx';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase.ts';
import type { Item } from '../../types/item.ts';
import { buildDemoVaultItems } from '../../lib/demoVaultItems.ts';
import { useVaultStore } from '../../lib/vaultStore.ts';

interface ItemPageContainerProps {
  cureUnitId?: string;
}

const ItemPageContainer: React.FC<ItemPageContainerProps> = ({
  cureUnitId,
}) => {
  const [remoteItem, setRemoteItem] = useState<Item | null>(null);
  const setItemPageVisible = useItemBuilderStore(
    (state) => state.setItemPageVisible,
  );
  const itemID = useItemBuilderStore((state) => state.itemID);
  const setItemID = useItemBuilderStore((state) => state.setItemID);
  const userId = useAuthStore((state) => state.user?.uid) || 'demo-tenant';
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );

  const localVaultItem = useVaultStore((s) =>
    s.vaultItems.find((i) => i.itemDetails.QRCode === itemID),
  );

  const handleClose = () => {
    setItemID('');
    setItemPageVisible(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('qrCode');
    window.history.pushState({}, '', url.toString());
  };

  useEffect(() => {
    const fetchItemDetails = async () => {
      if (!itemID) return;
      if (localVaultItem) {
        setRemoteItem(null);
        return;
      }

      const demoMatch = buildDemoVaultItems(
        userId,
        selectedCollection || 'col-b104',
      ).find((d) => d.itemDetails.QRCode === itemID);

      try {
        const docSnap = await getDoc(doc(db, 'Items', itemID));
        if (docSnap.exists()) {
          setRemoteItem(docSnap.data() as Item);
        } else if (demoMatch) {
          setRemoteItem(demoMatch);
        }
      } catch {
        if (demoMatch) {
          setRemoteItem(demoMatch);
        }
      }
    };

    fetchItemDetails();
  }, [itemID, localVaultItem, userId, selectedCollection]);

  const activeItem = localVaultItem || remoteItem;

  return (
    <div className="absolute inset-x-0 top-14 bottom-0 z-50 bg-page flex flex-col items-center overflow-y-auto pb-8">
      <div className="w-full max-w-lg px-4 pt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={handleClose}
          className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-bold text-primary hover:bg-surface-subtle flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Icon icon="tabler:arrow-left" height={16} width={16} />
          <span>Back to Unit</span>
        </button>
        <span className="text-xs font-mono text-secondary">{itemID}</span>
      </div>

      {activeItem && (
        <ItemPage {...activeItem} isOwner={true} cureUnitId={cureUnitId} />
      )}
    </div>
  );
};

export default ItemPageContainer;
