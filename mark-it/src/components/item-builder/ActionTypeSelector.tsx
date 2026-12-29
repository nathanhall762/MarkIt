import useItemBuilderStore from '../../StateStore';

const ACTIONS: {
  id: 'store' | 'rent' | 'sell';
  icon: string;
  title: string;
  subtitle: string;
  badge?: string;
}[] = [
  {
    id: 'store',
    icon: '🔒',
    title: 'Store Privately',
    subtitle: 'Private digital inventory & Safestor proof — hidden from staff and marketplace.',
  },
  {
    id: 'sell',
    icon: '🏷️',
    title: 'Sell on Marketplace',
    subtitle: 'Zero-access Smart Locker pickup. Route proceeds to rent for 0% seller fee.',
    badge: '0% Fee → Rent Credit',
  },
  {
    id: 'rent',
    icon: '🔄',
    title: 'Rent for Weekends',
    subtitle: 'Earn passive recurring income from neighbors with escrow deposit protection.',
    badge: 'Passive Income',
  },
];

const ActionTypeSelector = () => {
  const { actionType, setActionType } = useItemBuilderStore((state) => ({
    actionType: state.actionType,
    setActionType: state.setActionType,
  }));

  return (
    <div className="flex flex-col gap-3 w-full max-w-md mx-auto px-6 py-4">
      <div className="text-center space-y-0.5">
        <h3 className="text-base font-bold text-primary">
          What would you like to do with this item?
        </h3>
        <p className="text-xs text-secondary">
          You can flip between Store, Sell, and Rent anytime from your Vault.
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        {ACTIONS.map((opt) => {
          const active = actionType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setActionType(opt.id)}
              className={`w-full p-3.5 rounded-2xl border-2 text-left transition cursor-pointer ${
                active
                  ? 'border-action-primary bg-surface-brand shadow-sm'
                  : 'border-border bg-surface hover:border-brand-primary'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-primary">
                  {opt.icon} {opt.title}
                </span>
                {opt.badge && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-success-background text-success border border-border">
                    {opt.badge}
                  </span>
                )}
              </div>
              <p className="text-xs text-secondary mt-1">{opt.subtitle}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ActionTypeSelector;
