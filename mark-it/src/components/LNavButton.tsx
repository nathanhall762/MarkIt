
import { Icon } from '@iconify/react';
import useItemBuilderStore from '../StateStore';
import { getPreviousItemBuilderStep } from '../ItemBuilderSteps';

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
            className='border rounded-2xl'
            onClick={handleClick}
        >
            <Icon
                icon="tabler:arrow-left"
                height={76}
                width={112}
            />
        </button>
    );
}
