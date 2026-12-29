import React from 'react';
import type { Item } from '../../types/item';
import DeleteButton from './DeleteButton';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';

const ListItem: React.FC<Item> = ({
  actionType,
  itemDetails: { QRCode: id, photos, title, priceRange, description },
}) => {
  const userId = useAuthStore((state) => state.user?.uid);
  const setItemID = useItemBuilderStore((state) => state.setItemID);
  const setItemPageVisible = useItemBuilderStore(
    (state) => state.setItemPageVisible,
  );

  const handleClick = () => {
    setItemID(id);
    setItemPageVisible(true);
  };

  return (
    <div
      onClick={handleClick}
      className="relative flex w-full max-w-sm items-center justify-between gap-3 p-3.5 pr-12 rounded-2xl border border-border bg-surface text-primary shadow-sm hover:border-action-primary transition cursor-pointer text-left"
    >
      {photos?.[0] ? (
        <img
          src={photos[0]}
          alt={title}
          className="w-16 h-16 rounded-xl object-cover border border-border shrink-0"
        />
      ) : (
        <div className="w-16 h-16 rounded-xl bg-surface-subtle border border-border flex items-center justify-center text-xs text-secondary shrink-0">
          No Photo
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-action-primary text-on-action-primary">
            {actionType || 'store'}
          </span>
          <span className="text-[10px] font-mono text-secondary">{id}</span>
        </div>
        <h5 className="text-sm font-bold text-primary truncate">
          {title || 'Untitled Item'}
        </h5>
        <p className="text-xs text-secondary line-clamp-1">{description}</p>
      </div>

      <div className="text-right shrink-0">
        <div className="font-bold text-xs text-success whitespace-nowrap">
          $
          {typeof priceRange === 'number'
            ? priceRange
            : priceRange.max || priceRange.min}
        </div>
      </div>

      {userId && <DeleteButton itemId={id} />}
    </div>
  );
};

export default ListItem;
