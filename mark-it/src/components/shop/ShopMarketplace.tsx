import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import type { Item } from '../../types/item';
import { buildDemoVaultItems } from '../../lib/demoVaultItems';
import { useVaultStore } from '../../lib/vaultStore';
import { usePlatformStore } from '../../lib/platformStore';
import { EscrowFulfillmentPanel } from './EscrowFulfillmentPanel';
import { MarkItLogo } from '../shared/MarkItLogo';
import {
  ShopLayoutSwitcher,
  LockerHubSplitView,
  BuyVsRentView,
} from './ShopLayouts';

export interface ShopListingMeta {
  category: string;
  subcategory: string;
  condition: 'New' | 'Like New' | 'Good';
  locationCity: string;
}

export interface EnrichedListing {
  item: Item;
  meta: ShopListingMeta;
  price: number;
}

const CATEGORY_TREE: {
  id: string;
  label: string;
  icon: string;
  subcategories: string[];
}[] = [
  {
    id: 'Tools & Hardware',
    label: 'Tools & Hardware',
    icon: '🛠️',
    subcategories: ['Power Tools', 'Jobsite & Storage'],
  },
  {
    id: 'Outdoor & Recreation',
    label: 'Outdoor & Recreation',
    icon: '⛺',
    subcategories: ['Bikes & Cycling', 'Coolers & Camping'],
  },
  {
    id: 'Electronics & AV',
    label: 'Electronics & AV',
    icon: '📷',
    subcategories: ['Studio Lighting & Photo', 'Audio & Speakers'],
  },
  {
    id: 'Home & Furniture',
    label: 'Home & Furniture',
    icon: '🪑',
    subcategories: ['Furniture & Office', 'Appliances'],
  },
];

function makeExtraShopSvg(bg: string, accent: string, icon: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="${bg}"/>
    <circle cx="300" cy="165" r="88" fill="${accent}" fill-opacity="0.2" stroke="${accent}" stroke-width="3"/>
    <text x="300" y="190" text-anchor="middle" font-size="80">${icon}</text>
    <text x="300" y="330" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="22" font-weight="700">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function inferMeta(item: Item): ShopListingMeta {
  const t = `${item.itemDetails.title} ${item.itemDetails.description}`.toLowerCase();
  if (/drill|dewalt|milwaukee|saw|wrench|tool/.test(t)) {
    return { category: 'Tools & Hardware', subcategory: 'Power Tools', condition: 'Like New', locationCity: 'Tulsa, OK' };
  }
  if (/packout|chest|compressor|generator/.test(t)) {
    return { category: 'Tools & Hardware', subcategory: 'Jobsite & Storage', condition: 'Good', locationCity: 'Tulsa, OK' };
  }
  if (/bike|trek|cycling|mountain/.test(t)) {
    return { category: 'Outdoor & Recreation', subcategory: 'Bikes & Cycling', condition: 'Like New', locationCity: 'Tulsa, OK' };
  }
  if (/yeti|cooler|tent|camp|kayak/.test(t)) {
    return { category: 'Outdoor & Recreation', subcategory: 'Coolers & Camping', condition: 'Like New', locationCity: 'Tulsa, OK' };
  }
  if (/aputure|light|camera|lens|studio/.test(t)) {
    return { category: 'Electronics & AV', subcategory: 'Studio Lighting & Photo', condition: 'Like New', locationCity: 'Austin, TX' };
  }
  if (/speaker|jbl|audio|sony|amp/.test(t)) {
    return { category: 'Electronics & AV', subcategory: 'Audio & Speakers', condition: 'Good', locationCity: 'Dallas, TX' };
  }
  if (/desk|chair|sofa|table|herman/.test(t)) {
    return { category: 'Home & Furniture', subcategory: 'Furniture & Office', condition: 'Like New', locationCity: 'Tulsa, OK' };
  }
  return { category: 'Home & Furniture', subcategory: 'Appliances', condition: 'Good', locationCity: 'Tulsa, OK' };
}

function getDemoShopListings(): Item[] {
  const base = buildDemoVaultItems('demo-seller', 'Unit B-104').filter(
    (i) => i.actionType === 'sell' || i.actionType === 'rent',
  );
  const now = new Date().toISOString();
  const extras: Item[] = [
    {
      userID: 'demo-seller-2',
      actionType: 'sell',
      itemDetails: {
        QRCode: 'DEMO9004',
        collectionName: 'Unit A-102',
        title: 'Trek Marlin 7 Mountain Bike',
        description: '29" wheels, hydraulic disc brakes, RockShox fork. Pickup at Locker #L1.',
        photos: [makeExtraShopSvg('#1e293b', '#4ade80', '🚵', 'Trek Marlin 7')],
        priceRange: { min: 480, max: 540 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: 'demo-seller-3',
      actionType: 'rent',
      itemDetails: {
        QRCode: 'DEMO5120',
        collectionName: 'Unit A-105',
        title: 'Aputure 120d II LED Studio Light',
        description: 'Complete softbox + C-stand weekend rental kit with padded case.',
        photos: [makeExtraShopSvg('#0f172a', '#fbbf24', '💡', 'Aputure 120d II')],
        priceRange: { min: 55, max: 65 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: 'demo-seller-4',
      actionType: 'sell',
      itemDetails: {
        QRCode: 'DEMO3108',
        collectionName: 'Unit B-201',
        title: 'Milwaukee Packout Rolling Tool Chest',
        description: '3-piece modular rolling tool box stack, heavy-duty latches.',
        photos: [makeExtraShopSvg('#450a0a', '#f87171', '🧰', 'Milwaukee Packout')],
        priceRange: { min: 210, max: 245 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: 'demo-seller-5',
      actionType: 'rent',
      itemDetails: {
        QRCode: 'DEMO6290',
        collectionName: 'Unit A-107',
        title: 'JBL EON715 Powered PA Speaker Pair',
        description: '15-inch 1300W event speakers + stands for weekend rental.',
        photos: [makeExtraShopSvg('#1e293b', '#38bdf8', '🔊', 'JBL PA Speakers')],
        priceRange: { min: 75, max: 90 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: 'demo-seller-6',
      actionType: 'sell',
      itemDetails: {
        QRCode: 'DEMO7411',
        collectionName: 'Unit B-105',
        title: 'Herman Miller Aeron Ergonomic Chair',
        description: 'Size B, graphite mesh, lumbar support, smooth casters.',
        photos: [makeExtraShopSvg('#0f172a', '#a3e635', '🪑', 'Aeron Size B')],
        priceRange: { min: 420, max: 475 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: 'demo-seller-7',
      actionType: 'sell',
      itemDetails: {
        QRCode: 'DEMO8812',
        collectionName: 'Unit C-103',
        title: 'Dyson V15 Detect Cordless Vacuum',
        description: 'Includes laser fluffy head, crevice tool, and wall dock.',
        photos: [makeExtraShopSvg('#1e1b4b', '#4ade80', '🧹', 'Dyson V15 Detect')],
        priceRange: { min: 340, max: 390 },
        createdAt: now,
        updatedAt: now,
      },
    },
  ];
  return [...base, ...extras];
}

export const ShopMarketplace: React.FC = () => {
  const vaultItems = useVaultStore((s) => s.vaultItems);
  const vaultCollections = useVaultStore((s) => s.collections);
  const shopLayout = useVaultStore((s) => s.shopLayout);
  const setShopLayout = useVaultStore((s) => s.setShopLayout);
  const facilities = usePlatformStore((s) => s.facilities);
  const lockerTickets = usePlatformStore((s) => s.lockerTickets);
  const [remoteItems, setRemoteItems] = useState<Item[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [actionFilter, setActionFilter] = useState<'all' | 'sell' | 'rent'>('all');
  const [conditionFilter, setConditionFilter] = useState<'All' | 'New' | 'Like New' | 'Good'>('All');
  const [maxPriceCap, setMaxPriceCap] = useState<number>(1000);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('Demo + Live Vault Listings');

  useEffect(() => {
    const loadPublicListings = async () => {
      try {
        const q = query(
          collection(db, 'Items'),
          where('actionType', 'in', ['sell', 'rent']),
        );
        const snap = await getDocs(q);
        if (!snap.empty) {
          setRemoteItems(snap.docs.map((d) => d.data() as Item));
          setSourceLabel('Live Firestore + Vault Listings');
        }
      } catch {
        // Keep demo + local vault listings when offline or before rules deploy
      }
    };
    loadPublicListings();
  }, []);

  // Merge user-listed items from /app Vault (flipped to sell/rent) with catalog demos & Firestore items
  const rawItems = useMemo(() => {
    const userPublic = vaultItems.filter(
      (i) => i.actionType === 'sell' || i.actionType === 'rent',
    );
    const seedList = getDemoShopListings();
    const map = new Map<string, Item>();
    seedList.forEach((i) => map.set(i.itemDetails.QRCode, i));
    remoteItems.forEach((i) => map.set(i.itemDetails.QRCode, i));
    userPublic.forEach((i) => map.set(i.itemDetails.QRCode, i));
    // Remove any demo item that the user explicitly turned back to private ('store')
    vaultItems.forEach((i) => {
      if (i.actionType === 'store') {
        map.delete(i.itemDetails.QRCode);
      }
    });
    return Array.from(map.values());
  }, [vaultItems, remoteItems]);

  const enriched: EnrichedListing[] = useMemo(
    () =>
      rawItems.map((item) => {
        const price =
          typeof item.itemDetails.priceRange === 'object'
            ? item.itemDetails.priceRange.max
            : Number(item.itemDetails.priceRange) || 0;
        return { item, meta: inferMeta(item), price };
      }),
    [rawItems],
  );

  const filtered = useMemo(() => {
    const list = enriched.filter(({ item, meta, price }) => {
      if (actionFilter !== 'all' && item.actionType !== actionFilter) return false;
      if (selectedCategory !== 'All' && meta.category !== selectedCategory) return false;
      if (selectedSubcategory !== 'All' && meta.subcategory !== selectedSubcategory) return false;
      if (conditionFilter !== 'All' && meta.condition !== conditionFilter) return false;
      if (price > maxPriceCap) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.itemDetails.title.toLowerCase().includes(q) ||
          item.itemDetails.description.toLowerCase().includes(q) ||
          meta.category.toLowerCase().includes(q) ||
          meta.subcategory.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [
    enriched,
    actionFilter,
    selectedCategory,
    selectedSubcategory,
    conditionFilter,
    maxPriceCap,
    search,
    sortBy,
  ]);

  const activeCategoryObj = CATEGORY_TREE.find((c) => c.id === selectedCategory);

  const clearAllFilters = () => {
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    setActionFilter('all');
    setConditionFilter('All');
    setMaxPriceCap(1000);
    setSearch('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 pt-24 pb-16 space-y-5 text-primary">
      <ShopLayoutSwitcher active={shopLayout} onChange={setShopLayout} />

      {/* Top Marketplace Search & Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MarkItLogo className="h-8 w-auto text-primary" />
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-success-background text-success border border-border">
              {sourceLabel}
            </span>
          </div>
          <h1 className="text-xl font-bold text-primary">
            MarkIt Storage Marketplace
          </h1>
          <p className="text-xs text-secondary">
            Browse local items for sale or rent. Drill down by category, condition, and price—pickup happens safely via Smart Lockers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools, bikes, lights, chairs..."
            className="w-60 px-3.5 py-2 rounded-xl border border-border bg-surface-subtle text-xs text-primary"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low → High</option>
            <option value="price-desc">Price: High → Low</option>
          </select>
        </div>
      </div>

      {selectedItem && (
        <div className="bg-surface border-2 border-action-primary rounded-2xl p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase text-brand-primary">
                Checkout &amp; Zero-Access Pickup
              </span>
              <h3 className="text-lg font-bold text-primary">
                {selectedItem.itemDetails.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="px-3 py-1 rounded-lg border border-border text-xs font-semibold text-secondary hover:text-primary cursor-pointer"
            >
              Close ✕
            </button>
          </div>
          <EscrowFulfillmentPanel
            qrCode={selectedItem.itemDetails.QRCode}
            title={selectedItem.itemDetails.title}
            price={
              typeof selectedItem.itemDetails.priceRange === 'object'
                ? selectedItem.itemDetails.priceRange.max
                : Number(selectedItem.itemDetails.priceRange) || 0
            }
            actionType={selectedItem.actionType}
            facilityId={
              vaultCollections.find(
                (c) =>
                  c.id === selectedItem.itemDetails.collectionName ||
                  c.collectionName ===
                    selectedItem.itemDetails.collectionName,
              )?.facilityId || 'UHAUL-TULSA-CORE-01'
            }
            unitNumber={
              vaultCollections.find(
                (c) =>
                  c.id === selectedItem.itemDetails.collectionName ||
                  c.collectionName ===
                    selectedItem.itemDetails.collectionName,
              )?.unitNumber || 'B-104'
            }
          />
        </div>
      )}

      {shopLayout === 'A' ? (
        <LockerHubSplitView
          listings={filtered}
          facilities={facilities}
          lockerTickets={lockerTickets}
          selectedItem={selectedItem}
          onSelectItem={setSelectedItem}
        />
      ) : shopLayout === 'B' ? (
        <BuyVsRentView
          listings={filtered}
          actionFilter={actionFilter}
          onActionFilterChange={setActionFilter}
          selectedItem={selectedItem}
          onSelectItem={setSelectedItem}
        />
      ) : (
        <>
      {/* Category Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSelectedSubcategory('All');
            }}
            className="font-semibold text-brand-primary hover:underline cursor-pointer"
          >
            Marketplace
          </button>
          {selectedCategory !== 'All' && (
            <>
              <span className="text-secondary">›</span>
              <button
                type="button"
                onClick={() => setSelectedSubcategory('All')}
                className="font-semibold text-brand-primary hover:underline cursor-pointer"
              >
                {selectedCategory}
              </button>
            </>
          )}
          {selectedSubcategory !== 'All' && (
            <>
              <span className="text-secondary">›</span>
              <span className="font-bold text-primary">{selectedSubcategory}</span>
            </>
          )}
          <span className="text-secondary ml-2">
            ({filtered.length} {filtered.length === 1 ? 'result' : 'results'})
          </span>
        </div>

        {(selectedCategory !== 'All' ||
          actionFilter !== 'all' ||
          conditionFilter !== 'All' ||
          maxPriceCap < 1000 ||
          search) && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-danger hover:underline cursor-pointer"
          >
            ✕ Clear all filters
          </button>
        )}
      </div>

      {/* Split Layout: Left = eBay/FB Style Drill-Down Sidebar, Right = Listings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-3 bg-surface border border-border rounded-2xl p-4 shadow-sm space-y-5">
          {/* Category Drill-Down */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-secondary">
              Categories
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSelectedSubcategory('All');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  selectedCategory === 'All'
                    ? 'bg-action-primary text-on-action-primary'
                    : 'text-primary hover:bg-surface-subtle'
                }`}
              >
                <span>All Categories</span>
                <span>{enriched.length}</span>
              </button>

              {CATEGORY_TREE.map((cat) => {
                const count = enriched.filter((e) => e.meta.category === cat.id).length;
                const isSelected = selectedCategory === cat.id;
                return (
                  <div key={cat.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(isSelected ? 'All' : cat.id);
                        setSelectedSubcategory('All');
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        isSelected
                          ? 'bg-action-primary text-on-action-primary'
                          : 'text-primary hover:bg-surface-subtle'
                      }`}
                    >
                      <span>
                        {cat.icon} {cat.label}
                      </span>
                      <span>{count}</span>
                    </button>

                    {isSelected && (
                      <div className="pl-4 space-y-1">
                        {cat.subcategories.map((sub) => {
                          const subCount = enriched.filter(
                            (e) => e.meta.subcategory === sub,
                          ).length;
                          const subActive = selectedSubcategory === sub;
                          return (
                            <button
                              key={sub}
                              type="button"
                              onClick={() =>
                                setSelectedSubcategory(subActive ? 'All' : sub)
                              }
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                subActive
                                  ? 'bg-surface-brand text-brand-primary border border-border'
                                  : 'text-secondary hover:text-primary'
                              }`}
                            >
                              <span>↳ {sub}</span>
                              <span>{subCount}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Listing Type */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-secondary">
              Buying Format
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'sell', label: 'Buy Now' },
                  { id: 'rent', label: 'Rent' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActionFilter(f.id)}
                  className={`py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    actionFilter === f.id
                      ? 'bg-action-primary text-on-action-primary border-action-primary'
                      : 'bg-surface-subtle border-border text-primary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Condition */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-secondary">
              Condition
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['All', 'New', 'Like New', 'Good'] as const).map((cond) => (
                <button
                  key={cond}
                  type="button"
                  onClick={() => setConditionFilter(cond)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    conditionFilter === cond
                      ? 'bg-action-primary text-on-action-primary border-action-primary'
                      : 'bg-surface-subtle border-border text-primary'
                  }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>

          {/* Max Price */}
          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex justify-between text-xs font-bold text-primary">
              <span>Max Price</span>
              <span>{maxPriceCap >= 1000 ? 'Any' : `$${maxPriceCap}`}</span>
            </div>
            <input
              type="range"
              min={50}
              max={1000}
              step={25}
              value={maxPriceCap}
              onChange={(e) => setMaxPriceCap(Number(e.target.value))}
              className="w-full"
            />
            <div className="flex flex-wrap gap-1.5">
              {[100, 300, 500, 1000].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setMaxPriceCap(cap)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold border cursor-pointer ${
                    maxPriceCap === cap
                      ? 'bg-surface-brand text-brand-primary border-brand-primary'
                      : 'bg-surface-subtle border-border text-secondary'
                  }`}
                >
                  {cap === 1000 ? 'Any' : `< $${cap}`}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right: Listings Grid + Quick Subcategory Chips */}
        <div className="lg:col-span-9 space-y-4">
          {activeCategoryObj && (
            <div className="flex flex-wrap items-center gap-2 bg-surface border border-border rounded-xl p-3">
              <span className="text-xs font-bold text-primary">
                {activeCategoryObj.icon} {activeCategoryObj.label}:
              </span>
              {activeCategoryObj.subcategories.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() =>
                    setSelectedSubcategory(
                      selectedSubcategory === sub ? 'All' : sub,
                    )
                  }
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    selectedSubcategory === sub
                      ? 'bg-action-primary text-on-action-primary border-action-primary'
                      : 'bg-surface-subtle border-border text-primary'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="bg-surface border border-border rounded-2xl p-8 text-center space-y-2">
              <div className="text-2xl">🔎</div>
              <div className="text-sm font-bold text-primary">
                No matching listings
              </div>
              <p className="text-xs text-secondary">
                Try clearing a category or raising the max price filter.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-action-primary text-on-action-primary text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map(({ item, meta, price }) => (
                <button
                  key={item.itemDetails.QRCode}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="text-left bg-surface border border-border rounded-2xl overflow-hidden shadow-sm hover:border-action-primary transition flex flex-col cursor-pointer"
                >
                  <div className="relative w-full aspect-square bg-surface-subtle">
                    {item.itemDetails.photos?.[0] ? (
                      <img
                        src={item.itemDetails.photos[0]}
                        alt={item.itemDetails.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-secondary">
                        No Photo
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-action-primary text-on-action-primary">
                      {item.actionType}
                    </span>
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface/90 text-primary border border-border">
                      {meta.condition}
                    </span>
                  </div>
                  <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-brand-primary">
                        {meta.category} › {meta.subcategory}
                      </div>
                      <div className="flex items-start justify-between gap-2 mt-0.5">
                        <h2 className="text-sm font-bold text-primary leading-snug">
                          {item.itemDetails.title}
                        </h2>
                        <span className="text-xs font-bold text-success shrink-0">
                          ${price}
                          {item.actionType === 'rent' ? '/wknd' : ''}
                        </span>
                      </div>
                      <p className="text-xs text-secondary mt-1 line-clamp-2">
                        {item.itemDetails.description}
                      </p>
                    </div>
                    <div className="pt-2 flex items-center justify-between text-[11px] text-secondary border-t border-border">
                      <span>📍 {meta.locationCity} (Unit Hidden)</span>
                      <span className="font-semibold text-brand-primary">
                        Pickup ▸
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};
