export interface AiItemInsights {
  category: string;
  suggestedDescription: string;
  marketLow: number;
  marketHigh: number;
  ebaySoldCompsUrl: string;
  sampleComps: { title: string; price: number; source: string }[];
}

const CATEGORY_BENCHMARKS = [
  {
    keywords: ['drill', 'saw', 'tool', 'wrench', 'compressor', 'grinder', 'impact', 'dewalt', 'milwaukee', 'makita'],
    category: 'Tools & Hardware',
    baseMedian: 185,
  },
  {
    keywords: ['tent', 'cooler', 'kayak', 'camping', 'bike', 'bicycle', 'golf', 'ski', 'yeti', 'rei', 'trek'],
    category: 'Outdoor & Gear',
    baseMedian: 220,
  },
  {
    keywords: ['speaker', 'camera', 'monitor', 'tv', 'audio', 'macbook', 'laptop', 'ipad', 'iphone', 'sony', 'apple', 'bose'],
    category: 'Electronics & AV',
    baseMedian: 280,
  },
  {
    keywords: ['sofa', 'table', 'chair', 'desk', 'cabinet', 'dresser', 'couch', 'shelf'],
    category: 'Furniture & Home',
    baseMedian: 165,
  },
  {
    keywords: ['mixer', 'vacuum', 'dyson', 'kitchenaid', 'fridge', 'freezer', 'appliance', 'stroller'],
    category: 'Home & Appliances',
    baseMedian: 150,
  },
];

const BRAND_MULTIPLIERS: Record<string, number> = {
  apple: 1.75,
  trek: 1.6,
  yeti: 1.55,
  milwaukee: 1.5,
  dewalt: 1.45,
  sony: 1.4,
  patagonia: 1.4,
  dyson: 1.4,
  makita: 1.38,
  rei: 1.35,
  bose: 1.35,
  kitchenaid: 1.35,
};

export function generateAiItemInsights(params: {
  title: string;
  actionType: string;
  maxCap?: number;
}): AiItemInsights {
  const cleanTitle = params.title.trim() || 'Stored Item';
  const lower = cleanTitle.toLowerCase();
  const cap = params.maxCap ?? 1000;

  let category = 'General Storage Asset';
  let baseMedian = 110;
  for (const b of CATEGORY_BENCHMARKS) {
    if (b.keywords.some((kw) => lower.includes(kw))) {
      category = b.category;
      baseMedian = b.baseMedian;
      break;
    }
  }

  let brandMult = 1.0;
  for (const [brand, mult] of Object.entries(BRAND_MULTIPLIERS)) {
    if (lower.includes(brand)) {
      brandMult = mult;
      break;
    }
  }

  const median = baseMedian * brandMult;
  let marketLow = Math.max(10, Math.round(median * 0.8));
  let marketHigh = Math.min(cap, Math.max(marketLow + 15, Math.round(median * 1.2)));

  // For rentals, suggest a daily/weekend rate (~12% of resale value)
  if (params.actionType === 'rent') {
    marketLow = Math.max(10, Math.round(median * 0.1));
    marketHigh = Math.min(cap, Math.max(marketLow + 5, Math.round(median * 0.16)));
  }

  const actionLine =
    params.actionType === 'sell'
      ? 'Available for local pickup via MarkIt Smart Locker or concierge desk.'
      : params.actionType === 'rent'
        ? 'Available for short-term weekend or weekly rental with QR check-in/out.'
        : 'Cataloged in private climate-controlled storage with QR inventory tracking.';

  const suggestedDescription = `${cleanTitle} (${category}) in clean, well-maintained condition. Verified with MarkIt QR inventory tag. ${actionLine}`;

  const q = encodeURIComponent(cleanTitle);
  const ebaySoldCompsUrl = `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1`;

  const sampleComps = [
    {
      title: `${cleanTitle} — Pre-Owned Good`,
      price: marketLow,
      source: 'eBay Sold Comp',
    },
    {
      title: `${cleanTitle} — Like New`,
      price: Math.round((marketLow + marketHigh) / 2),
      source: 'eBay Sold Comp',
    },
    {
      title: `${cleanTitle} — Complete Bundle`,
      price: marketHigh,
      source: 'Local Marketplace',
    },
  ];

  return {
    category,
    suggestedDescription,
    marketLow,
    marketHigh,
    ebaySoldCompsUrl,
    sampleComps,
  };
}
