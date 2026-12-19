import React, { useMemo, useState } from 'react';
import type { ConciergeLockerTicket, Facility } from '../../types/facility';
import type { Item } from '../../types/item';
import type { LayoutVariant } from '../../lib/vaultStore';
import type { EnrichedListing } from '../ShopMarketplace';

const SHOP_LAYOUT_OPTIONS: Array<{
  id: LayoutVariant;
  label: string;
  tagline: string;
}> = [
  { id: 'A', label: 'A · Locker Hub Split', tagline: 'Facility locker hubs + bay radar' },
  { id: 'B', label: 'B · Buy vs. Weekend Rent', tagline: 'Pre-owned savings & Fri–Mon gear loans' },
  { id: 'C', label: 'C · Dept Storefront', tagline: '2-level faceted category drill-down' },
];

export const ShopLayoutSwitcher: React.FC<{
  active: LayoutVariant;
  onChange: (next: LayoutVariant) => void;
}> = ({ active, onChange }) => {
  const activeOpt =
    SHOP_LAYOUT_OPTIONS.find((opt) => opt.id === active) ?? SHOP_LAYOUT_OPTIONS[0];

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
      <div className="space-y-0.5 px-1">
        <div className="text-[11px] font-bold uppercase tracking-wider text-secondary">
          Marketplace Layout Paradigm
        </div>
        <div className="text-xs font-semibold text-brand-primary">
          {activeOpt.tagline}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Shop marketplace layout modes"
        className="grid grid-cols-3 gap-1 bg-surface-subtle p-1 rounded-xl border border-border sm:w-auto"
      >
        {SHOP_LAYOUT_OPTIONS.map((opt) => {
          const isActive = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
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

interface LockerHubSplitProps {
  listings: EnrichedListing[];
  facilities: Facility[];
  lockerTickets: ConciergeLockerTicket[];
  selectedItem: Item | null;
  onSelectItem: (item: Item) => void;
}

function cityMatchesFacility(locationCity: string, facilityCity: string): boolean {
  const locPrefix = locationCity.split(',')[0]?.trim().toLowerCase() ?? '';
  const facPrefix = facilityCity.split(',')[0]?.trim().toLowerCase() ?? '';
  if (!locPrefix || !facPrefix) return false;
  return facPrefix.includes(locPrefix) || locPrefix.includes(facPrefix);
}

/** Layout A: Facility Smart Locker Hub Finder + Bay Availability Split */
export const LockerHubSplitView: React.FC<LockerHubSplitProps> = ({
  listings,
  facilities,
  lockerTickets,
  selectedItem,
  onSelectItem,
}) => {
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>('ALL');

  const hubSummaries = useMemo(() => {
    return facilities.map((facility) => {
      const busyBays = new Set(
        lockerTickets
          .filter(
            (t) => t.facilityId === facility.id && t.status !== 'PICKED_UP',
          )
          .map((t) => t.lockerId),
      );
      const openBays = Math.max(0, 4 - busyBays.size);
      const matchingCount = listings.filter(({ meta }) =>
        cityMatchesFacility(meta.locationCity, facility.city),
      ).length;
      return {
        facility,
        openBays,
        matchingCount,
      };
    });
  }, [facilities, lockerTickets, listings]);

  const activeFacility = useMemo(
    () => facilities.find((f) => f.id === selectedFacilityId) ?? null,
    [facilities, selectedFacilityId],
  );

  const visibleListings = useMemo(() => {
    if (!activeFacility) return listings;
    return listings.filter(({ meta }) =>
      cityMatchesFacility(meta.locationCity, activeFacility.city),
    );
  }, [listings, activeFacility]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Rail: Regional Hub Radar + Locker Facility Selector */}
      <aside className="lg:col-span-5 bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
              Zero-Contact Pickup Network
            </span>
            <h2 className="text-base font-extrabold text-primary">
              Smart Locker Hub Finder
            </h2>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-surface-brand border border-brand-primary text-[11px] font-bold text-brand-primary shrink-0">
            Zero Unit # Disclosure
          </span>
        </div>

        {/* Regional Hub Radar SVG */}
        <div className="bg-surface-subtle border border-border rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-primary">
              Verified Facility Locker Radar
            </span>
            <span className="text-secondary">PIN release after hold</span>
          </div>
          <svg
            viewBox="0 0 320 112"
            className="w-full h-28 rounded-lg bg-surface border border-border"
            role="img"
            aria-label="Smart Locker hub network coverage"
          >
            <circle
              cx="160"
              cy="56"
              r="46"
              fill="none"
              stroke="currentColor"
              strokeDasharray="4 4"
              className="text-border"
            />
            <circle
              cx="160"
              cy="56"
              r="26"
              fill="none"
              stroke="currentColor"
              className="text-border"
            />
            <line
              x1="40"
              y1="56"
              x2="280"
              y2="56"
              stroke="currentColor"
              className="text-border"
            />
            <line
              x1="160"
              y1="10"
              x2="160"
              y2="102"
              stroke="currentColor"
              className="text-border"
            />
            {hubSummaries.slice(0, 4).map(({ facility, openBays }, idx) => {
              const positions = [
                { x: 96, y: 42 },
                { x: 214, y: 38 },
                { x: 138, y: 80 },
                { x: 242, y: 78 },
              ];
              const pt = positions[idx % positions.length];
              const isSelected = selectedFacilityId === facility.id;
              return (
                <g
                  key={facility.id}
                  onClick={() => setSelectedFacilityId(facility.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 10 : 7}
                    className={
                      isSelected
                        ? 'fill-action-primary'
                        : 'fill-brand-primary'
                    }
                  />
                  <text
                    x={pt.x + 12}
                    y={pt.y + 4}
                    fontSize="10"
                    fontWeight="700"
                    fill="currentColor"
                    className="text-primary"
                  >
                    {facility.city.split(',')[0]} ({openBays}/4)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Facility Hub Filter List */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setSelectedFacilityId('ALL')}
            className={`w-full rounded-xl p-3 border text-left transition flex items-center justify-between cursor-pointer ${
              selectedFacilityId === 'ALL'
                ? 'bg-surface-selected border-brand-primary'
                : 'bg-surface-subtle border-border hover:bg-surface-secondary'
            }`}
          >
            <div>
              <div className="text-xs font-extrabold text-primary">
                All Local Facility Hubs
              </div>
              <div className="text-[11px] text-secondary">
                Show items across every Smart Locker bank
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-xs font-bold text-primary">
              {listings.length} items
            </span>
          </button>

          {hubSummaries.map(({ facility, openBays, matchingCount }) => {
            const isSelected = selectedFacilityId === facility.id;
            const heartbeatOnline =
              (facility.lockerHeartbeat ?? 'ONLINE') === 'ONLINE';

            return (
              <button
                key={facility.id}
                type="button"
                onClick={() => setSelectedFacilityId(facility.id)}
                className={`w-full rounded-xl p-3 border text-left transition space-y-1.5 cursor-pointer ${
                  isSelected
                    ? 'bg-surface-selected border-brand-primary shadow-xs'
                    : 'bg-surface border-border hover:bg-surface-subtle'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-primary truncate">
                      {facility.name}
                    </div>
                    <div className="text-[11px] text-secondary truncate">
                      {facility.brand} · {facility.city}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      heartbeatOnline
                        ? 'bg-success-background text-success border border-border'
                        : 'bg-warning-background text-warning border border-border'
                    }`}
                  >
                    {facility.lockerHeartbeat ?? 'ONLINE'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-border">
                  <span className="font-semibold text-primary">
                    {openBays} / 4 Locker Bays Free
                  </span>
                  <span className="text-brand-primary font-bold">
                    {matchingCount} listed →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Column: Hub-Filtered Staged Items */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-surface border border-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-primary">
              {activeFacility ? activeFacility.name : 'All Active Hubs'}
            </span>
            <span className="text-secondary ml-2">
              Showing {visibleListings.length} verified locker-ready{' '}
              {visibleListings.length === 1 ? 'listing' : 'listings'}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-success">
            ● 24/7 Exterior Locker Kiosk Pickup
          </span>
        </div>

        {visibleListings.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-8 text-center space-y-2.5">
            <div className="text-base font-bold text-primary">
              No items staged at this hub right now
            </div>
            <p className="text-xs text-secondary">
              Select “All Local Facility Hubs” to see gear staged across nearby sites.
            </p>
            <button
              type="button"
              onClick={() => setSelectedFacilityId('ALL')}
              className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold cursor-pointer"
            >
              Show All Local Hubs
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {visibleListings.map(({ item, meta, price }) => {
              const qr = item.itemDetails.QRCode;
              const isSelected = selectedItem?.itemDetails.QRCode === qr;
              const thumb = item.itemDetails.photos?.[0];
              const isRent = item.actionType === 'rent';

              return (
                <div
                  key={qr}
                  className={`bg-surface rounded-2xl border overflow-hidden shadow-sm flex flex-col transition ${
                    isSelected ? 'border-2 border-brand-primary' : 'border-border'
                  }`}
                >
                  <div className="relative h-44 bg-surface-subtle overflow-hidden">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.itemDetails.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-secondary">
                        No photo
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-surface border border-border text-[11px] font-bold text-primary shadow-xs">
                      {isRent ? 'Weekend Rent' : 'Buy Outright'}
                    </div>
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-success-background border border-border text-[11px] font-bold text-success shadow-xs">
                      Ready for Locker Drop
                    </div>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-primary line-clamp-1">
                          {item.itemDetails.title}
                        </h3>
                        <span className="text-sm font-extrabold text-primary shrink-0">
                          {isRent ? `$${price}/wk` : `$${price}`}
                        </span>
                      </div>
                      <p className="text-xs text-secondary line-clamp-2">
                        {item.itemDetails.description}
                      </p>
                      <div className="text-[11px] text-secondary pt-0.5">
                        📍 {meta.locationCity} (Unit Hidden) · {meta.condition}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="w-full py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer"
                    >
                      Reserve Smart Locker →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface BuyVsRentProps {
  listings: EnrichedListing[];
  actionFilter: 'all' | 'sell' | 'rent';
  onActionFilterChange: (mode: 'all' | 'sell' | 'rent') => void;
  selectedItem: Item | null;
  onSelectItem: (item: Item) => void;
}

/** Layout B: Dual-Mode Buy Outright vs. Fri–Mon Weekend Gear Rental */
export const BuyVsRentView: React.FC<BuyVsRentProps> = ({
  listings,
  actionFilter,
  onActionFilterChange,
  selectedItem,
  onSelectItem,
}) => {
  const counts = useMemo(() => {
    let sell = 0;
    let rent = 0;
    listings.forEach(({ item }) => {
      if (item.actionType === 'rent') rent += 1;
      else sell += 1;
    });
    return { total: listings.length, sell, rent };
  }, [listings]);

  return (
    <div className="space-y-5">
      {/* Mode Comparison Banner */}
      <div className="bg-surface border border-border rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-brand-primary">
            Circular Facility Commerce
          </div>
          <h2 className="text-base font-extrabold text-primary">
            Buy Pre-Owned Gear or Borrow for the Weekend (Fri–Mon)
          </h2>
          <p className="text-xs text-secondary">
            Every order holds funds in escrow until you retrieve from an exterior kiosk Smart Locker — unit numbers stay private.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-surface-subtle p-1.5 rounded-xl border border-border shrink-0">
          {(
            [
              { id: 'all', label: `All Deals (${counts.total})` },
              { id: 'sell', label: `🛒 Buy Outright · Save ~40% (${counts.sell})` },
              { id: 'rent', label: `⛺ Weekend Rent · Fri–Mon (${counts.rent})` },
            ] as const
          ).map((mode) => {
            const isActive = actionFilter === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onActionFilterChange(mode.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-action-primary text-on-action-primary shadow-sm'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparison Cards Grid */}
      {listings.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-8 text-center space-y-2.5">
          <div className="text-base font-bold text-primary">
            No items match this mode right now
          </div>
          <button
            type="button"
            onClick={() => onActionFilterChange('all')}
            className="px-4 py-2 rounded-xl bg-action-primary text-on-action-primary text-xs font-bold cursor-pointer"
          >
            Show All Buy &amp; Rent Deals
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {listings.map(({ item, meta, price }) => {
            const qr = item.itemDetails.QRCode;
            const thumb = item.itemDetails.photos?.[0];
            const isRent = item.actionType === 'rent';
            const isSelected = selectedItem?.itemDetails.QRCode === qr;
            const estRetail = Math.max(price + 20, Math.round(price * 1.65));
            const savingsPct = Math.round(((estRetail - price) / estRetail) * 100);

            return (
              <div
                key={qr}
                className={`bg-surface rounded-2xl border overflow-hidden shadow-sm flex flex-col justify-between transition ${
                  isSelected ? 'border-2 border-brand-primary' : 'border-border'
                }`}
              >
                <div>
                  <div className="relative h-44 bg-surface-subtle overflow-hidden">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.itemDetails.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-secondary">
                        No photo
                      </div>
                    )}
                    <span
                      className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-border ${
                        isRent
                          ? 'bg-warning-background text-warning'
                          : 'bg-success-background text-success'
                      }`}
                    >
                      {isRent ? '⛺ Weekend Loan' : `🏷️ Save ${savingsPct}% vs Retail`}
                    </span>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-primary">
                          {item.itemDetails.title}
                        </h3>
                        <div className="text-[11px] text-secondary">
                          {meta.category} · {meta.condition}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-base font-extrabold text-primary">
                          {isRent ? `$${price}/wk` : `$${price}`}
                        </div>
                        {!isRent && (
                          <div className="text-[11px] text-secondary line-through">
                            ${estRetail} retail
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-secondary line-clamp-2">
                      {item.itemDetails.description}
                    </p>

                    {/* Economics / Locker Terms Box */}
                    <div className="bg-surface-subtle border border-border rounded-xl p-2.5 text-[11px] space-y-1">
                      {isRent ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-secondary">Pickup Window</span>
                            <span className="font-bold text-primary">
                              Fri 4pm – Mon 10am
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-secondary">Return Protocol</span>
                            <span className="font-bold text-success">
                              24/7 PIN Locker Return
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-secondary">Seller Settlement</span>
                            <span className="font-bold text-success">
                              0%-Fee Rent Credit Loop
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-secondary">Privacy</span>
                            <span className="font-bold text-primary">
                              {meta.locationCity} (Unit Hidden)
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="w-full py-2.5 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition cursor-pointer"
                  >
                    {isRent
                      ? 'Reserve Weekend Locker →'
                      : 'Buy with Locker Escrow →'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
