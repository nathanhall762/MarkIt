import { useEffect, useState } from 'react';
import useItemBuilderStore, { MAX_ITEM_PRICE } from '../../StateStore';
import {
  generateAiItemInsights,
  type AiItemInsights,
} from '../../lib/aiValuationEngine';

interface TextInputProps {
  field: 'title' | 'description';
  rows: number;
  commitStep: 'review' | 'set-price';
}

const TextInput: React.FC<TextInputProps> = ({
  field,
  rows,
  commitStep,
}) => {
  const currentStep = useItemBuilderStore((state) => state.currentStep);
  const title = useItemBuilderStore((state) => state.title);
  const titlePreview = useItemBuilderStore((state) => state.titlePreview);
  const actionType = useItemBuilderStore((state) => state.actionType);
  const setPriceRange = useItemBuilderStore((state) => state.setPriceRange);
  const [aiInsights, setAiInsights] = useState<AiItemInsights | null>(null);

  const preview = useItemBuilderStore((state) =>
    field === 'title' ? state.titlePreview : state.descriptionPreview
  );

  const setPreview = useItemBuilderStore((state) =>
    field === 'title' ? state.setTitlePreview : state.setDescriptionPreview
  );

  const setValue = useItemBuilderStore((state) =>
    field === 'title' ? state.setTitle : state.setDescription
  );

  useEffect(() => {
    if (currentStep === commitStep) {
      setValue(preview);
    }
  }, [currentStep, commitStep, preview, setValue]);

  const handleAiGenerate = () => {
    const activeTitle = title || titlePreview || 'Storage Item';
    const insights = generateAiItemInsights({
      title: activeTitle,
      actionType: actionType || 'store',
      maxCap: MAX_ITEM_PRICE,
    });
    setPreview(insights.suggestedDescription);
    setPriceRange([insights.marketLow, insights.marketHigh]);
    setAiInsights(insights);
  };

  const label = field === 'title' ? 'Enter Title' : 'Enter Description';

  return (
    <div className="my-6 flex flex-col gap-2.5">
      <div className="mx-8 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-on-action-primary">{label}</h2>
        {field === 'description' && (
          <button
            type="button"
            onClick={handleAiGenerate}
            className="px-3 py-1 rounded-full bg-surface text-primary text-xs font-bold shadow-sm hover:bg-surface-subtle transition cursor-pointer"
          >
            ✨ AI Describe &amp; Price Comps
          </button>
        )}
      </div>

      <textarea
        name={field}
        id={field}
        rows={rows}
        value={preview}
        onChange={(event) => setPreview(event.target.value)}
        placeholder={
          field === 'description'
            ? 'Describe condition, brand, or tap ✨ AI Describe above...'
            : 'e.g. DeWalt 20V MAX Drill Kit'
        }
        className="mx-8 rounded-2xl border border-border bg-surface text-primary p-3.5 text-sm"
      />

      {field === 'description' && aiInsights && (
        <div className="mx-8 p-3 rounded-2xl bg-surface text-primary border border-border text-xs space-y-1.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-success">
              Comps Range: ${aiInsights.marketLow} – ${aiInsights.marketHigh}
            </span>
            <a
              href={aiInsights.ebaySoldCompsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-primary hover:underline"
            >
              eBay Sold Comps ↗
            </a>
          </div>
          <div className="text-[11px] text-secondary">
            Category: <strong>{aiInsights.category}</strong> • Price slider pre-filled for next step
          </div>
        </div>
      )}
    </div>
  );
};

export default TextInput;