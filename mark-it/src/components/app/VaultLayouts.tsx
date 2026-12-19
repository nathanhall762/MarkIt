import React, { useMemo } from 'react';
import type { Collection } from '../../StateStore';
import type { Item } from '../../types/item';
import type { LayoutVariant } from '../../lib/vaultStore';

const APP_LAYOUT_OPTIONS: Array<{
  id: LayoutVariant;
  label: string;
  tagline: string;
}> = [
  { id: 'A', label: 'A · Spatial Bins', tagline: 'Physical totes & unit shelf map' },
  { id: 'B', label: 'B · Asset Ledger', tagline: 'Valuation & rent-offset sheet' },
  { id: 'C', label: 'C · Lens Stream', tagline: 'Snap-first visual photo feed' },
];

export const VaultLayoutSwitcher: React.FC<{
  active: LayoutVariant;
  onChange: (next: LayoutVariant) => void;
}> = ({ active, onChange }) => {
  const activeOption =
    APP_LAYOUT_OPTIONS.find((opt) => opt.id === active) ?? APP_LAYOUT_OPTIONS[0];

  return (
    <div className="w-full max-w-sm bg-surface border border-border rounded-2xl p-2 shadow-sm space-y-1.5">
      <div className="flex items-center justify-between px-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
          Vault Layout Paradigm
        </span>
        <span className="text-[11px] font-medium text-brand-primary">
          {activeOption.tagline}
        </span>
      </div>
      <div
        role="tablist"
        aria-label="Vault layout modes"
        className="grid grid-cols-3 gap-1 bg-surface-subtle p-1 rounded-xl border border-border"
      >
        {APP_LAYOUT_OPTIONS.map((opt) => {
          const isActive = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(opt.id)}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer truncate ${
                isActive
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface SharedVaultViewProps {
  items: Item[];
  collections: Collection[];
  selectedCollection: string;
  rentCreditBalance: number;
  vaultProActive: boolean;
  onToggleVaultPro: () => void;
  onOpenItem: (qrCode: string) => void;
  onQuickAction: (qrCode: string, nextActionType: 'store' | 'sell' | 'rent') => void;
  onStartScan: () => void;
}

function getActionBadge(actionType: string) {
  switch (actionType) {
    case 'sell':
      return {
        label: 'For Sale · 0% Fee',
        short: 'SELL',
        classes: 'bg-success/15 text-success border border-success/30',
      };
    case 'rent':
      return {
        label: 'Weekend Rent',
        short: 'RENT',
        classes: 'bg-warning/15 text-warning border border-warning/30',
      };
    default:
      return {
        label: 'Stored in Vault',
        short: 'STORED',
        classes: 'bg-surface-subtle text-secondary border border-border',
      };
  }
}

function getDisplayPrice(item: Item): number {
  const max = Number(item.itemDetails.priceRange?.max ?? 0);
  const min = Number(item.itemDetails.priceRange?.min ?? 0);
  return max > 0 ? max : min;
}

function inferBinGroup(item: Item): {
  binCode: string;
  binLabel: string;
  zone: string;
} {
  const haystack =
    `${item.itemDetails.title} ${item.itemDetails.description}`.toLowerCase();
  if (/drill|saw|tool|battery|ladder|wrench|laser/.test(haystack)) {
    return {
      binCode: 'TOTE A-12',
      binLabel: 'Power Tools & Hardware Rack',
      zone: 'Bay A · Mid Shelf',
    };
  }
  if (/tent|camp|cooler|yeti|kayak|bike|ski|chair|grill/.test(haystack)) {
    return {
      binCode: 'TOTE B-04',
      binLabel: 'Outdoor & Adventure Gear',
      zone: 'Bay B · Floor Pallet',
    };
  }
  return {
    binCode: 'TOTE C-09',
    binLabel: 'Home, Seasonal & Misc',
    zone: 'Bay C · Upper Rack',
  };
}

/** Layout A: Physical Storage & Tote Bin Twins */
export const SpatialBinsView: React.FC<SharedVaultViewProps> = ({
  items,
  collections,
  selectedCollection,
  onOpenItem,
  onQuickAction,
  onStartScan,
}) => {
  const activeCol = useMemo(
    () =>
      collections.find(
        (c) => c.id === selectedCollection || c.collectionName === selectedCollection,
      ),
    [collections, selectedCollection],
  );

  const groupedBins = useMemo(() => {
    const groups = new Map<
      string,
      { binCode: string; binLabel: string; zone: string; items: Item[] }
    >();
    items.forEach((item) => {
      const bin = inferBinGroup(item);
      const existing = groups.get(bin.binCode);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(bin.binCode, { ...bin, items: [item] });
      }
    });
    return Array.from(groups.values());
  }, [items]);

  return (
    <div className="w-full max-w-sm space-y-3">
      {/* Unit Digital Twin Header */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-2 h-2 rounded-full bg-brand-primary" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
                Physical Unit Twin
              </span>
            </div>
            <h3 className="text-sm font-bold text-primary mt-0.5">
              {activeCol?.facilityName || 'Tulsa MidTown Storage'} ·{' '}
              {activeCol?.unitNumber || activeCol?.collectionName || 'Unit B-104'}
            </h3>
            <p className="text-[11px] text-secondary">
              {groupedBins.length} active QR tote{groupedBins.length === 1 ? '' : 's'} mapped · Private zero-knowledge view
            </p>
          </div>
          <button
            type="button"
            onClick={onStartScan}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer"
          >
            + Scan Tote
          </button>
        </div>

        {/* Visual Tote Floorplan Strip */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {['TOTE A-12', 'TOTE B-04', 'TOTE C-09'].map((code) => {
            const count =
              groupedBins.find((b) => b.binCode === code)?.items.length ?? 0;
            return (
              <div
                key={code}
                className={`rounded-xl px-2 py-1.5 border text-center ${
                  count > 0
                    ? 'bg-surface-brand border-brand-primary text-primary'
                    : 'bg-surface-subtle border-border text-disabled'
                }`}
              >
                <div className="text-[10px] font-mono font-bold">{code}</div>
                <div className="text-[11px] font-semibold">
                  {count} {count === 1 ? 'item' : 'items'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grouped Tote Containers */}
      {groupedBins.map((bin) => {
        const binValue = bin.items.reduce(
          (sum, it) => sum + getDisplayPrice(it),
          0,
        );
        return (
          <div
            key={bin.binCode}
            className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm"
          >
            <div className="bg-surface-subtle px-3.5 py-2.5 border-b border-border flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-surface-brand text-brand-primary border border-brand-primary text-[10px] font-mono font-bold">
                    {bin.binCode}
                  </span>
                  <span className="text-xs font-bold text-primary">
                    {bin.binLabel}
                  </span>
                </div>
                <div className="text-[11px] text-secondary mt-0.5">
                  {bin.zone}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-primary">
                  ${binValue.toLocaleString()}
                </div>
                <div className="text-[10px] text-secondary">
                  {bin.items.length} tagged
                </div>
              </div>
            </div>

            <div className="divide-y divide-border">
              {bin.items.map((item) => {
                const badge = getActionBadge(item.actionType);
                const price = getDisplayPrice(item);
                const thumb = item.itemDetails.photos?.[0];
                const qr = item.itemDetails.QRCode;
                return (
                  <div
                    key={qr}
                    className="p-3 flex items-center gap-3 hover:bg-surface-subtle transition"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenItem(qr)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={item.itemDetails.title}
                          className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-surface-subtle border border-border flex items-center justify-center text-xs text-secondary shrink-0">
                          QR
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-primary truncate">
                          {item.itemDetails.title}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[10px] font-mono text-secondary">
                            #{qr.slice(-6)}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-xs font-bold text-primary">
                        ${price}
                      </span>
                      <div className="flex items-center gap-1">
                        {(['store', 'sell', 'rent'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => onQuickAction(qr, mode)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase transition cursor-pointer ${
                              item.actionType === mode
                                ? 'bg-action-primary text-on-action-primary'
                                : 'bg-surface-subtle text-secondary hover:text-primary border border-border'
                            }`}
                          >
                            {mode === 'store' ? 'Keep' : mode}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Layout B: Wall Street for Your Garage — Asset & Rent-Offset Ledger */
export const AssetLedgerView: React.FC<SharedVaultViewProps> = ({
  items,
  rentCreditBalance,
  vaultProActive,
  onToggleVaultPro,
  onOpenItem,
  onQuickAction,
}) => {
  const { totalValue, monetizedValue, sellCount, rentCount } = useMemo(() => {
    let total = 0;
    let monetized = 0;
    let sCount = 0;
    let rCount = 0;
    items.forEach((it) => {
      const p = getDisplayPrice(it);
      total += p;
      if (it.actionType === 'sell' || it.actionType === 'rent') {
        monetized += p;
      }
      if (it.actionType === 'sell') sCount += 1;
      if (it.actionType === 'rent') rCount += 1;
    });
    return {
      totalValue: total,
      monetizedValue: monetized,
      sellCount: sCount,
      rentCount: rCount,
    };
  }, [items]);

  const monthsOffset = (monetizedValue / 145).toFixed(1);
  const monetizedPct =
    totalValue > 0 ? Math.round((monetizedValue / totalValue) * 100) : 0;

  return (
    <div className="w-full max-w-sm space-y-3">
      {/* Portfolio Valuation Banner */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-secondary">
              Garage Asset Portfolio
            </span>
            <div className="text-2xl font-extrabold text-primary tracking-tight mt-0.5">
              ${totalValue.toLocaleString()}
            </div>
            <div className="text-[11px] text-secondary">
              ${monetizedValue.toLocaleString()} listed ({sellCount} sale ·{' '}
              {rentCount} rent) ≈{' '}
              <span className="text-success font-bold">{monthsOffset} mos</span>{' '}
              rent offset
            </div>
          </div>
          <div className="text-right bg-success/15 border border-success/30 rounded-xl px-2.5 py-1.5">
            <div className="text-[10px] font-bold uppercase text-success">
              Wallet
            </div>
            <div className="text-sm font-extrabold text-success">
              ${rentCreditBalance}
            </div>
          </div>
        </div>

        {/* Capital Allocation Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-secondary">Working / Listed Capital</span>
            <span className="font-bold text-primary">{monetizedPct}% active</span>
          </div>
          <div className="w-full h-2 bg-surface-subtle rounded-full overflow-hidden border border-border">
            <div
              className="h-full bg-action-primary transition-all duration-300"
              style={{ width: `${monetizedPct}%` }}
            />
          </div>
        </div>

        {/* Vault Pro Appraisal Shield Row */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
          <div className="text-[11px] text-secondary">
            <strong className="text-primary">Vault Pro ($9.99/mo):</strong>{' '}
            {vaultProActive ? 'Insurance ledger + 24/7 AI pricing ON' : 'Unlock replacement-cost shield'}
          </div>
          <button
            type="button"
            onClick={onToggleVaultPro}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${
              vaultProActive
                ? 'bg-success/15 text-success border border-success/30'
                : 'bg-action-primary text-on-action-primary'
            }`}
          >
            {vaultProActive ? 'Pro Active' : 'Enable'}
          </button>
        </div>
      </div>

      {/* Compact Financial Ledger Table */}
      <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-surface-subtle px-3 py-2 border-b border-border grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-secondary">
          <div className="col-span-6">Asset / QR</div>
          <div className="col-span-3 text-right">Est. Value</div>
          <div className="col-span-3 text-right">Yield Mode</div>
        </div>
        <div className="divide-y divide-border">
          {items.map((item) => {
            const qr = item.itemDetails.QRCode;
            const thumb = item.itemDetails.photos?.[0];
            const price = getDisplayPrice(item);
            const isListed = item.actionType === 'sell' || item.actionType === 'rent';
            return (
              <div
                key={qr}
                className="px-3 py-2.5 grid grid-cols-12 items-center gap-2 hover:bg-surface-subtle transition"
              >
                <button
                  type="button"
                  onClick={() => onOpenItem(qr)}
                  className="col-span-6 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.itemDetails.title}
                      className="w-9 h-9 rounded-lg object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-surface-subtle border border-border flex items-center justify-center text-[10px] text-secondary shrink-0">
                      QR
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-primary truncate">
                      {item.itemDetails.title}
                    </div>
                    <div className="text-[10px] font-mono text-secondary truncate">
                      #{qr.slice(-6)} ·{' '}
                      {item.actionType === 'sell'
                        ? '0% Credit'
                        : item.actionType === 'rent'
                          ? 'Weekend Loan'
                          : 'Locked'}
                    </div>
                  </div>
                </button>

                <div className="col-span-3 text-right">
                  <div className="text-xs font-extrabold text-primary">
                    ${price}
                  </div>
                  <div className="text-[10px] text-secondary">
                    {item.actionType === 'rent'
                      ? `$${Math.max(12, Math.round(price * 0.14))}/wk`
                      : `${(price / 145).toFixed(1)} mo`}
                  </div>
                </div>

                <div className="col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onQuickAction(qr, isListed ? 'store' : 'sell')
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                      item.actionType === 'sell'
                        ? 'bg-success/15 text-success border border-success/30'
                        : item.actionType === 'rent'
                          ? 'bg-warning/15 text-warning border border-warning/30'
                          : 'bg-action-primary text-on-action-primary'
                    }`}
                  >
                    {isListed ? 'Listed ✓' : 'Liquidate'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="bg-surface-subtle px-3.5 py-2.5 border-t border-border flex items-center justify-between text-[11px]">
          <span className="text-secondary">
            Zero-fee settlement into Rent Wallet
          </span>
          <a
            href="/shop"
            className="font-bold text-brand-primary hover:underline"
          >
            View on /shop →
          </a>
        </div>
      </div>
    </div>
  );
};

/** Layout C: Snap-First Visual Lens Stream */
export const LensStreamView: React.FC<SharedVaultViewProps> = ({
  items,
  onOpenItem,
  onQuickAction,
  onStartScan,
}) => {
  return (
    <div className="w-full max-w-sm space-y-3">
      {/* Camera-First AI Capture Hero */}
      <button
        type="button"
        onClick={onStartScan}
        className="w-full bg-surface border-2 border-brand-primary hover:border-brand-primary rounded-2xl p-3.5 shadow-sm flex items-center justify-between gap-3 text-left transition cursor-pointer group"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-action-primary text-on-action-primary flex items-center justify-center text-lg shadow-sm group-hover:scale-105 transition">
            📷
          </div>
          <div>
            <div className="text-xs font-extrabold text-primary">
              Instant QR Lens Capture
            </div>
            <div className="text-[11px] text-secondary">
              Stick QR tag → snap photo → auto-price in 3 sec
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-xl bg-surface-brand text-brand-primary border border-brand-primary text-[11px] font-bold shrink-0">
          Open Cam
        </span>
      </button>

      {/* Visual Media Feed Cards */}
      {items.map((item) => {
        const qr = item.itemDetails.QRCode;
        const thumb = item.itemDetails.photos?.[0];
        const price = getDisplayPrice(item);
        const badge = getActionBadge(item.actionType);
        const weekendRate = Math.max(12, Math.round(price * 0.14));

        return (
          <div
            key={qr}
            className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm"
          >
            <button
              type="button"
              onClick={() => onOpenItem(qr)}
              className="relative w-full aspect-[16/10] bg-surface-subtle block overflow-hidden cursor-pointer text-left"
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt={item.itemDetails.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-secondary">
                  No preview photo yet
                </div>
              )}
              <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-surface/95 border border-border text-xs font-extrabold text-primary shadow-sm">
                {item.actionType === 'rent'
                  ? `$${weekendRate}/wk`
                  : `$${price}`}
              </div>
              <div
                className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-[10px] font-bold shadow-sm bg-surface/95 ${badge.classes}`}
              >
                {badge.label}
              </div>
            </button>

            <div className="p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenItem(qr)}
                  className="text-left min-w-0 cursor-pointer"
                >
                  <h4 className="text-sm font-bold text-primary truncate">
                    {item.itemDetails.title}
                  </h4>
                  <p className="text-[11px] text-secondary line-clamp-1">
                    {item.itemDetails.description || 'Tap to inspect AI pricing & photos'}
                  </p>
                </button>
                <span className="text-[10px] font-mono text-secondary bg-surface-subtle px-2 py-0.5 rounded border border-border shrink-0">
                  #{qr.slice(-6)}
                </span>
              </div>

              {/* 1-Tap Routing Dock */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(
                  [
                    { id: 'store', label: '📦 Keep' },
                    { id: 'sell', label: '🏷️ Sell 0%' },
                    { id: 'rent', label: '🔄 Rent' },
                  ] as const
                ).map((mode) => {
                  const isActive = item.actionType === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onQuickAction(qr, mode.id)}
                      className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-action-primary text-on-action-primary shadow-sm'
                          : 'bg-surface-subtle text-secondary hover:text-primary border border-border'
                      }`}
                    >
                      {mode.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
