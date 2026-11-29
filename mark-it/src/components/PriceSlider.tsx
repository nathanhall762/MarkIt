import './PriceSlider.css';
import useItemBuilderStore from '../StateStore';

interface PriceSliderProps {
  min: number;
  max: number;
  step: number;
  instructions: string;
}

const PriceSlider: React.FC<PriceSliderProps> = ({
  min,
  max,
  step,
  instructions,
}) => {
  const priceRange = useItemBuilderStore((state) => state.priceRange);
  const setPriceRange = useItemBuilderStore((state) => state.setPriceRange);
  const lowerValue = Math.min(Math.max(priceRange[0], min), max - step);
  const upperValue = Math.min(Math.max(priceRange[1], lowerValue + step), max);
  const lowerPercent = ((lowerValue - min) / (max - min)) * 100;
  const upperPercent = ((upperValue - min) / (max - min)) * 100;
  const lowerThumbOnTop = lowerPercent > 50;
  const tickValues = Array.from({ length: 6 }, (_, index) =>
    Math.round(min + ((max - min) * index) / 5),
  );

  const updateLowerValue = (value: number) => {
    if (!Number.isFinite(value)) return;
    const nextValue = Math.min(Math.max(value, min), upperValue - step);
    setPriceRange([nextValue, upperValue]);
  };

  const updateUpperValue = (value: number) => {
    if (!Number.isFinite(value)) return;
    const nextValue = Math.max(Math.min(value, max), lowerValue + step);
    setPriceRange([lowerValue, nextValue]);
  };

  return (
    <div className="flex h-fit w-full flex-col gap-3 py-4 text-left">
      <h2 className="px-4 text-center text-on-action-primary">{instructions}</h2>

      <div className="grid grid-cols-2 gap-4 px-5">
        <div className="min-w-0">
          <label
            htmlFor="minimum-price"
            className="block text-on-action-primary"
          >
            Minimum price
          </label>
          <div className="mt-1 flex w-full items-center rounded-lg border border-border bg-surface px-2">
            <span aria-hidden="true">$</span>
            <input
              id="minimum-price"
              type="number"
              min={min}
              max={upperValue - step}
              step={1}
              value={lowerValue}
              onChange={(event) =>
                updateLowerValue(event.currentTarget.valueAsNumber)
              }
              className="w-full min-w-0 border-0 bg-transparent py-2 text-right text-primary outline-none"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label
            htmlFor="maximum-price"
            className="block text-on-action-primary"
          >
            Maximum price
          </label>
          <div className="mt-1 flex w-full items-center rounded-lg border border-border bg-surface px-2">
            <span aria-hidden="true">$</span>
            <input
              id="maximum-price"
              type="number"
              min={lowerValue + step}
              max={max}
              step={1}
              value={upperValue}
              onChange={(event) =>
                updateUpperValue(event.currentTarget.valueAsNumber)
              }
              className="w-full min-w-0 border-0 bg-transparent py-2 text-right text-primary outline-none"
            />
          </div>
        </div>

        <div className="price-slider-track col-span-2">
          <div className="price-slider-track__base" />
          <div
            className="price-slider-track__selected"
            style={{
              left: `${lowerPercent}%`,
              right: `${100 - upperPercent}%`,
            }}
          />
          <input
            type="range"
            aria-label="Minimum price"
            aria-valuemin={min}
            aria-valuemax={upperValue - step}
            aria-valuenow={lowerValue}
            aria-valuetext={`$${lowerValue.toLocaleString('en-US')}`}
            min={min}
            max={max}
            step={step}
            value={lowerValue}
            onChange={(event) =>
              updateLowerValue(event.currentTarget.valueAsNumber)
            }
            className="price-slider-track__input"
            style={{ zIndex: lowerThumbOnTop ? 4 : 3 }}
          />
          <input
            type="range"
            aria-label="Maximum price"
            aria-valuemin={lowerValue + step}
            aria-valuemax={max}
            aria-valuenow={upperValue}
            aria-valuetext={`$${upperValue.toLocaleString('en-US')}`}
            min={min}
            max={max}
            step={step}
            value={upperValue}
            onChange={(event) =>
              updateUpperValue(event.currentTarget.valueAsNumber)
            }
            className="price-slider-track__input"
            style={{ zIndex: lowerThumbOnTop ? 3 : 4 }}
          />
        </div>
        <div className="relative col-span-2 h-7 text-xs text-on-action-primary">
          {tickValues.map((value, index) => (
            <div
              key={value}
              aria-hidden="true"
              className={`absolute top-0 flex flex-col items-center ${
                index === 0
                  ? 'translate-x-0'
                  : index === tickValues.length - 1
                    ? '-translate-x-full'
                    : '-translate-x-1/2'
              }`}
              style={{ left: `${(index / (tickValues.length - 1)) * 100}%` }}
            >
              <span className="h-1 w-px bg-on-action-primary opacity-70" />
              <span>${value.toLocaleString('en-US')}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PriceSlider;
