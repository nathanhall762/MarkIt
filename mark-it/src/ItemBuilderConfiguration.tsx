import DropDownSelector from './components/item-builder/DropDownSelector';
import ItemCard from './components/app/ItemCard';
import QRScannerViewport from './components/item-builder/QRScannerViewport';
import ActionTypeSelector from './components/item-builder/ActionTypeSelector';
import InputDrawer from './components/shared/InputDrawer';
import PriceSlider from './components/item-builder/PriceSlider';
import Login from './components/auth/Login';
import type { ItemBuilderStep } from './ItemBuilderSteps';
import useItemBuilderStore, {
  MAX_ITEM_PRICE,
  useAuthStore,
} from './StateStore';
import CardList from './components/app/CardList';
import CameraInput from './components/item-builder/CameraInput';
import TextInput from './components/item-builder/TextInput';
import type { ItemDetails } from './types/item';

type ItemBuilderSteps = Record<ItemBuilderStep, () => JSX.Element[]>;

// Function to get components based on the current step
export const useItemBuilderStepComponents = () => {
  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const actionType = useItemBuilderStore((state) => state.actionType);
  const photo1 = useItemBuilderStore((state) => state.photo1);
  const title = useItemBuilderStore((state) => state.title);
  const description = useItemBuilderStore((state) => state.description);
  const priceRange = useItemBuilderStore((state) => state.priceRange);
  const user = useAuthStore((state) => state.user);
  const QRCode = useItemBuilderStore((state) => state.QRCode);
  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const itemDetails: ItemDetails = {
    QRCode,
    collectionName: selectedCollection,
    createdAt: '',
    description,
    photos: [photo1],
    priceRange: { max: priceRange[1], min: priceRange[0] },
    title,
    updatedAt: '',
  };

  const userID = user?.uid ?? '';

  const renderItemPreview = () => (
    <ItemCard
      actionType={actionType}
      itemDetails={itemDetails}
      userID={userID}
    />
  );

  const renderBuilderInputStep = (input: JSX.Element) => [
    renderItemPreview(),
    <InputDrawer>{input}</InputDrawer>,
  ];

  const itemBuilderSteps: ItemBuilderSteps = {
    'select-collection': () =>
      user && user.uid
        ? [<DropDownSelector />, <CardList userId={user.uid} />]
        : [<Login />],
    'scan-qr': () => [<QRScannerViewport />],
    'choose-action': () => [<DropDownSelector />, <ActionTypeSelector />],

    'take-photo': () => renderBuilderInputStep(<CameraInput />),

    'edit-title': () =>
      renderBuilderInputStep(
        <TextInput
          field='title'
          rows={2}
          commitStep='review'
        />,
      ),

    'edit-description': () =>
      renderBuilderInputStep(
        <TextInput
          field='description'
          rows={4}
          commitStep='set-price'
        />,
      ),

    'set-price': () =>
      renderBuilderInputStep(
        <PriceSlider
          instructions='Select acceptable price minimum and maximum.'
          min={0}
          max={MAX_ITEM_PRICE}
          step={1}
        />,
      ),

    review: () => [renderItemPreview()],
  };

  // Return the components for the current step, or an empty array if no match
  return itemBuilderSteps[currentStep] ? itemBuilderSteps[currentStep]() : [];
};
