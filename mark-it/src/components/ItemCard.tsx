import type {Item} from '../types/item.ts';
import DeleteButton from './DeleteButton';
import useItemBuilderStore, {useAuthStore} from '../StateStore';

const ItemCard: React.FC<Item> = ({
  itemDetails
}) => {
  const setItemPageVisible = useItemBuilderStore((state) => state.setItemPageVisible);
  const userId = useAuthStore((state) => state.user?.uid);
  const itemID = useItemBuilderStore((state) => state.itemID);
  const setItemID = useItemBuilderStore((state) => state.setItemID);
  const handleClick = () => {
    console.log('Item clicked', itemDetails.QRCode); // This should log the correct QR code
    setItemID(itemDetails.QRCode); // Use the QRCode from itemDetails to set the item ID
    setItemPageVisible(true); // Assuming the second argument should be itemID or some other identifier
  };
  
  return (
    <div className="bg-surface-subtle flex flex-col w-full max-w-sm rounded-3xl text-center border relative shadow-xl" onClick={handleClick}>
      <div className="w-full rounded-t-3xl">
        <img
          className="w-full aspect-square object-cover rounded-t-3xl"
          src={itemDetails.photos[0]}
          alt={itemDetails.title}
          loading='lazy'
        />
      </div>
      <div className="flex flex-row justify-between border-y">
        <div className="w-1/3 border-r py-2 text-center">
          ${typeof itemDetails.priceRange === 'object' ? itemDetails.priceRange.max : itemDetails.priceRange}
        </div>
        <div className="w-2/3 py-2 text-center action-type">
          {itemDetails.title}
        </div>
      </div>
      <div className="rounded-b-3xl py-2">{itemDetails.description}</div>
      {userId && <DeleteButton itemId={itemDetails.QRCode} />}
    </div>
  );
};

export default ItemCard;
