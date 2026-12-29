import React from 'react';
import { db } from '../../firebase';
import { doc, deleteDoc } from 'firebase/firestore';
import { Icon } from '@iconify/react';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import { useVaultStore } from '../../lib/vaultStore';

interface DeleteButtonProps {
  itemId: string;
}

const DeleteButton: React.FC<DeleteButtonProps> = ({ itemId }) => {
  const userId = useAuthStore((state) => state.user?.uid);

  const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    useVaultStore.getState().deleteVaultItem(itemId);
    useItemBuilderStore.getState().toggleFetchFlag();

    if (userId && userId !== 'demo-tenant') {
      try {
        await deleteDoc(doc(db, 'Items', itemId));
      } catch (error) {
        console.warn('Firestore delete skipped/failed:', error);
      }
    }
  };

  return (
    <button
      type="button"
      title="Remove item from Vault"
      aria-label="Remove item from Vault"
      onClick={handleDelete}
      className="bg-surface/90 text-danger border border-border hover:bg-danger-background w-fit p-2 rounded-full absolute top-2.5 right-2.5 transition cursor-pointer shadow-sm"
    >
      <Icon icon="bi:trash" height={16} width={16} />
    </button>
  );
};

export default DeleteButton;
