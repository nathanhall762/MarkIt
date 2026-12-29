import { Icon } from '@iconify/react';
import useItemBuilderStore, { useAuthStore } from '../../StateStore';
import useItemBuilderSubmit from '../../ItemBuilderSubmit';
import { getNextItemBuilderStep } from '../../ItemBuilderSteps';
import { canAdvanceItemBuilder } from '../../ItemBuilderValidation';

export default function RNavButton(): React.ReactElement | null {
  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);
  const submitItemBuilder = useItemBuilderSubmit();

  const selectedCollection = useItemBuilderStore(
    (state) => state.selectedCollection,
  );
  const QRCode = useItemBuilderStore((state) => state.QRCode);
  const actionType = useItemBuilderStore((state) => state.actionType);
  const photo1 = useItemBuilderStore((state) => state.photo1);
  const title = useItemBuilderStore((state) => state.title);
  const titlePreview = useItemBuilderStore((state) => state.titlePreview);
  const description = useItemBuilderStore((state) => state.description);
  const descriptionPreview = useItemBuilderStore(
    (state) => state.descriptionPreview,
  );
  const priceRange = useItemBuilderStore((state) => state.priceRange);
  const user = useAuthStore((state) => state.user);

  const canAdvance = canAdvanceItemBuilder({
    currentStep,
    userId: user?.uid,
    selectedCollection,
    QRCode,
    actionType,
    photo1,
    title,
    titlePreview,
    description,
    descriptionPreview,
    priceRange,
  });

  const handleClick = () => {
    if (!canAdvance) return;

    if (currentStep === 'review') {
      submitItemBuilder();
      return;
    }

    const nextStep = getNextItemBuilderStep(currentStep);
    if (nextStep) {
      setCurrentStep(nextStep);
    }
  };

  if (currentStep === 'select-collection') {
    return null;
  }

  return (
    <button
      id="RNavButton"
      type="button"
      onClick={handleClick}
      disabled={!canAdvance}
      className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ${
        canAdvance
          ? 'bg-action-primary hover:bg-action-primary-hover text-on-action-primary shadow-sm cursor-pointer'
          : 'bg-surface-subtle border border-border text-text-disabled cursor-not-allowed'
      }`}
    >
      <span>{currentStep === 'review' ? 'Save Item' : 'Continue'}</span>
      <Icon
        icon={
          currentStep === 'review' ? 'ph:check-bold' : 'tabler:arrow-right'
        }
        height={16}
        width={16}
      />
    </button>
  );
}
