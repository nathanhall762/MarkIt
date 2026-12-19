import type { Item } from '../types/item';

function makeProductSvgDataUri(
  bg: string,
  accent: string,
  icon: string,
  label: string,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
    </defs>
    <rect width="600" height="600" fill="url(#g)"/>
    <circle cx="300" cy="250" r="120" fill="${accent}" fill-opacity="0.18" stroke="${accent}" stroke-width="4"/>
    <text x="300" y="280" text-anchor="middle" font-size="110">${icon}</text>
    <rect x="90" y="430" width="420" height="56" rx="16" fill="#0f172a" fill-opacity="0.75" stroke="${accent}" stroke-width="2"/>
    <text x="300" y="466" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="22" font-weight="700">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildDemoVaultItems(
  userId: string,
  collectionName: string,
): Item[] {
  const now = new Date().toISOString();
  return [
    {
      userID: userId,
      actionType: 'sell',
      itemDetails: {
        QRCode: 'DEMO4012',
        collectionName,
        title: 'DeWalt 20V MAX Brushless Kit',
        description:
          'Like-new hammer drill, impact driver, two 5.0Ah batteries, and charger in hard case.',
        photos: [
          makeProductSvgDataUri('#1e293b', '#facc15', '🛠️', 'DeWalt 20V MAX Kit'),
        ],
        priceRange: { min: 285, max: 375 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: userId,
      actionType: 'store',
      itemDetails: {
        QRCode: 'DEMO4018',
        collectionName,
        title: 'REI Co-op 6-Person Dome Tent',
        description:
          'Stored clean and dry in weather-tight bin. Includes rainfly, aluminum poles, and stakes.',
        photos: [
          makeProductSvgDataUri('#14532d', '#4ade80', '⛺', 'REI 6-Person Tent'),
        ],
        priceRange: { min: 240, max: 330 },
        createdAt: now,
        updatedAt: now,
      },
    },
    {
      userID: userId,
      actionType: 'rent',
      itemDetails: {
        QRCode: 'DEMO7721',
        collectionName,
        title: 'YETI Tundra 65 Hard Cooler',
        description:
          'Weekend rental available via Lobby Smart Locker #L2. Holds 42 cans + ice for 5 days.',
        photos: [
          makeProductSvgDataUri('#1e3a8a', '#60a5fa', '🧊', 'YETI Tundra 65'),
        ],
        priceRange: { min: 35, max: 45 },
        createdAt: now,
        updatedAt: now,
      },
    },
  ];
}
