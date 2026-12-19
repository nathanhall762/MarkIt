export type FulfillmentModeId =
  | 'MODE_A_SMART_LOCKER'
  | 'MODE_B_CONCIERGE_VALET'
  | 'MODE_C_GEOFENCED_CURBSIDE';

export interface FulfillmentMode {
  id: FulfillmentModeId;
  name: string;
  badge: string;
  accessRule: string;
  accountabilityProof: string;
}

export interface CustodyStep {
  step: number;
  title: string;
  subtitle: string;
}

export const FULFILLMENT_MODES: FulfillmentMode[] = [
  {
    id: 'MODE_A_SMART_LOCKER',
    name: 'Mode A: Lobby Smart Exchange Locker',
    badge: 'Recommended • Zero Gate Access',
    accessRule:
      'Buyer never enters the facility gate or unit corridor. Seller drops the item in Lobby Smart Locker #L2 and scans the MarkIt QR tag. Buyer receives a 24-hour One-Time Locker PIN.',
    accountabilityProof:
      'Magnetic locker door sensor + Seller drop-off photo + Buyer physical QR scan on the item.',
  },
  {
    id: 'MODE_B_CONCIERGE_VALET',
    name: 'Mode B: Facility Concierge Retrieval',
    badge: 'For Bulky Items / White-Glove',
    accessRule:
      'Tenant issues a One-Time Retrieval Ticket authorizing certified staff to pull ONLY this QR-tagged item to the Front Office Holding Bay.',
    accountabilityProof:
      'Staff QR scan at unit + timestamped condition photo in office + Buyer QR scan at front desk.',
  },
  {
    id: 'MODE_C_GEOFENCED_CURBSIDE',
    name: 'Mode C: Co-Present Loading Bay Meet',
    badge: 'Dual-GPS Geofence Lock',
    accessRule:
      'Buyer receives a 30-min Visitor Gate Pass that activates ONLY while the Seller’s phone is physically inside the 500m Facility GPS Geofence.',
    accountabilityProof:
      'CCTV Loading Dock exchange + simultaneous Buyer/Seller QR handshake scan.',
  },
];

export function buildCustodySteps(
  qrCode: string,
  price: number,
  actionType: string,
): CustodyStep[] {
  const verb = actionType === 'rent' ? 'Rental Deposit' : 'Escrow';
  return [
    {
      step: 1,
      title: `1. ${verb} Funded`,
      subtitle: `$${price.toFixed(2)} locked in escrow. Seller's unit stays hidden.`,
    },
    {
      step: 2,
      title: '2. Item Staged',
      subtitle: `Seller scans ${qrCode} & logs drop-off photo at pickup zone.`,
    },
    {
      step: 3,
      title: '3. Temp Pass Issued',
      subtitle: 'Buyer receives single-use PIN #849-201 (valid 24h).',
    },
    {
      step: 4,
      title: '4. Buyer QR Scan',
      subtitle: `Buyer inspects item & scans physical QR sticker ${qrCode}.`,
    },
    {
      step: 5,
      title: '5. Escrow Released',
      subtitle: 'Funds settle to Seller wallet or Storage Rent Credit.',
    },
  ];
}
