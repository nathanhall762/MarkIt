import { Icon } from '@iconify/react';
import useItemBuilderStore from '../../StateStore';
import { getPreviousItemBuilderStep } from '../../ItemBuilderSteps';

export default function LNavButton(): React.ReactElement {
  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const setCurrentStep = useItemBuilderStore((state) => state.setCurrentStep);

  const previousStep = getPreviousItemBuilderStep(currentStep);

  const handleClick = () => {
    if (previousStep) {
      setCurrentStep(previousStep);
    }
  };

  if (!previousStep) return <></>;

  return (
    <button
      id="LNavButton"
      type="button"
      className="px-3.5 py-2.5 rounded-xl border border-border bg-surface-subtle hover:bg-surface text-xs font-bold text-primary flex items-center gap-1.5 transition cursor-pointer"
      onClick={handleClick}
    >
      <Icon icon="tabler:arrow-left" height={16} width={16} />
      <span>Back</span>
    </button>
  );
}
