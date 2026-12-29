import type {Item} from '../../types/item.ts';
import DeleteButton from './DeleteButton';
import useItemBuilderStore, {useAuthStore} from '../../StateStore';

const ItemCard: React.FC<Item> = ({
  actionType,
  itemDetails
}) => {
  const setItemPageVisible = useItemBuilderStore((state) => state.setItemPageVisible);
  const userId = useAuthStore((state) => state.user?.uid);
  const setItemID = useItemBuilderStore((state) => state.setItemID);
  const handleClick = () => {
    setItemID(itemDetails.QRCode);
    setItemPageVisible(true);
  };

  const maxPrice =
    typeof itemDetails.priceRange === 'object'
      ? itemDetails.priceRange.max
      : itemDetails.priceRange;

  return (
    <div
      className="bg-surface flex flex-col w-full max-w-sm rounded-2xl border border-border relative shadow-md overflow-hidden hover:border-action-primary transition cursor-pointer"
      onClick={handleClick}
    >
      <div className="w-full relative bg-surface-subtle">
        {itemDetails.photos?.[0] ? (
          <img
            className="w-full aspect-square object-cover"
            src={itemDetails.photos[0]}
            alt={itemDetails.title}
            loading='lazy'
          />
        ) : (
          <div className="w-full aspect-video flex items-center justify-center text-xs text-secondary">
            No Photo
          </div>
        )}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-action-primary text-on-action-primary shadow">
            {actionType || 'store'}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-surface/90 text-primary border border-border">
            {itemDetails.QRCode}
          </span>
        </div>
      </div>

      <div className="p-3.5 space-y-1.5 text-left">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold text-primary leading-snug">
            {itemDetails.title || 'Untitled Item'}
          </h3>
          <span className="px-2 py-0.5 rounded-lg bg-success-background text-success text-xs font-bold shrink-0">
            ${maxPrice || 0}
          </span>
        </div>
        {itemDetails.description && (
          <p className="text-xs text-secondary line-clamp-2">
            {itemDetails.description}
          </p>
        )}
      </div>

      {userId && <DeleteButton itemId={itemDetails.QRCode} />}
    </div>
  );
};

export default ItemCard;
