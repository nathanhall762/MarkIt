import React from 'react';
import { useVaultStore, type LayoutVariant } from '../../lib/vaultStore';

const VAULT_PARADIGMS: Array<{
  id: LayoutVariant;
  title: string;
  desc: string;
}> = [
  {
    id: 'A',
    title: 'A · Unit Drill-Down',
    desc: 'Step through Unit › Tote › Items › Detail.',
  },
  {
    id: 'B',
    title: 'B · Asset Ledger',
    desc: 'Portfolio valuation sheet & months-of-rent offset.',
  },
  {
    id: 'C',
    title: 'C · Lens Stream',
    desc: 'Snap-first AI photo feed with 1-tap Keep / Sell / Rent.',
  },
];

export const AppDesktopCompanion: React.FC = () => {
  const appLayout = useVaultStore((s) => s.appLayout);
  const setAppLayout = useVaultStore((s) => s.setAppLayout);
  const rentCreditBalance = useVaultStore((s) => s.rentCreditBalance);

  return (
    <aside className="hidden xl:flex flex-col justify-center items-end pr-8 pt-24 h-dvh">
      <div className="w-72 bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-3.5 text-primary">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            Client View
          </div>
          <h2 className="text-sm font-extrabold text-primary">
            My Storage Unit
          </h2>
          <p className="text-xs text-secondary leading-relaxed">
            Compare 3 views for browsing and organizing your unit.
          </p>
        </div>

        <div className="space-y-1.5">
          {VAULT_PARADIGMS.map((opt) => {
            const isActive = appLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAppLayout(opt.id)}
                aria-pressed={isActive}
                className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                  isActive
                    ? 'bg-surface-selected border-brand-primary shadow-xs'
                    : 'bg-surface-subtle border-border hover:bg-surface-secondary'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-primary">
                  <span>{opt.title}</span>
                  {isActive && (
                    <span className="text-[10px] font-bold text-brand-primary">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-secondary mt-0.5 leading-snug">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-border space-y-1.5 text-xs">
          <a
            href="/pay"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border font-bold text-primary transition"
          >
            <span>🔑 Next: 2. Unit &amp; Gate Pass (/pay) →</span>
            <span className="px-1.5 py-0.5 rounded bg-success-background text-success text-[10px] shrink-0">
              ${rentCreditBalance} credit ready
            </span>
          </a>
          <a
            href="/shop"
            className="block px-3 py-2 rounded-xl bg-surface-subtle hover:bg-surface-brand border border-border font-bold text-primary transition"
          >
            🛒 Next: 3. Marketplace (/shop) →
          </a>
        </div>
      </div>
    </aside>
  );
};
