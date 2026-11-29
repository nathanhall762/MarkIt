// DeleteButton.tsx
import React from 'react';
import { db } from '../firebase'; // Import your Firebase config
import { doc, deleteDoc } from 'firebase/firestore';
import { Icon } from '@iconify/react';
import useItemBuilderStore from '../StateStore';

interface DeleteButtonProps {
  itemId: string;
}

const DeleteButton: React.FC<DeleteButtonProps> = ({ itemId }) => {
  const handleDelete = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    try {
      await deleteDoc(doc(db, 'Items', itemId));
      useItemBuilderStore.getState().toggleFetchFlag();
      alert('Item deleted successfully.');
    } catch (error) {
      console.error('Error deleting item:', error);
      alert('Failed to delete item.');
    }
  };

  return (
    <button type="button" onClick={handleDelete} className="bg-surface-subtle text-danger md:opacity-100 lg:opacity-50 border hover:opacity-100 w-fit p-2 rounded-full absolute right-0 m-2">
      <Icon icon="bi:trash" height={24} width={24} />
    </button>
  );
};

export default DeleteButton;
