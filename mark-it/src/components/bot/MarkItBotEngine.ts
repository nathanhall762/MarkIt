import type {
  ConciergeLockerTicket,
  FacilityUnit,
} from '../../types/facility';
import type { Item } from '../../types/item';
import type { LayoutVariant } from '../../lib/vaultStore';
import type { PlatformRoute } from '../shell/MarkItUnifiedShell';

export type BotCardPayload =
  | {
      kind: 'vault_summary';
      totalValue: number;
      monetizedValue: number;
      itemCount: number;
      monthsOffset: string;
    }
  | {
      kind: 'item_cards';
      qrCodes: string[];
    }
  | {
      kind: 'unit_pay_card';
      unitId: string;
    }
  | {
      kind: 'locker_status_card';
      ticketIds: string[];
    }
  | {
      kind: 'rent_offset_card';
    };

export interface BotMessage {
  id: string;
  role: 'user' | 'bot';
  text: string;
  card?: BotCardPayload;
  chips?: string[];
  timestamp: string;
}

export interface BotContextSnapshot {
  currentRoute: PlatformRoute;
  vaultItems: Item[];
  rentCreditBalance: number;
  vaultProActive: boolean;
  units: FacilityUnit[];
  lockerTickets: ConciergeLockerTicket[];
}

export interface BotSideEffectActions {
  setItemActionType: (qrCode: string, mode: 'store' | 'sell' | 'rent') => void;
  setAppLayout: (layout: LayoutVariant) => void;
  setPayLayout: (layout: LayoutVariant) => void;
  setShopLayout: (layout: LayoutVariant) => void;
  onNavigate: (href: string) => void;
  onStartScan: () => void;
}

function getItemPrice(item: Item): number {
  const max = Number(item.itemDetails.priceRange?.max ?? 0);
  const min = Number(item.itemDetails.priceRange?.min ?? 0);
  return max > 0 ? max : min;
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function createWelcomeMessage(currentRoute: PlatformRoute): BotMessage {
  return {
    id: `bot-welcome-${Date.now()}`,
    role: 'bot',
    text: `Hey — I'm MarkIt Bot. Ask me to value your vault, flip items to Sell/Rent, pay a past-due unit with your credits, check Smart Lockers, or jump anywhere in the app.`,
    chips: getRoutePromptChips(currentRoute),
    timestamp: nowTime(),
  };
}

export function getRoutePromptChips(currentRoute: PlatformRoute): string[] {
  if (currentRoute === '/pay') {
    return [
      'Pay unit A-104',
      'Show my credits',
      'Check lockers',
      "What's my vault worth?",
    ];
  }
  if (currentRoute === '/shop') {
    return [
      'Check lockers',
      'Switch to Layout B',
      'Find my drill',
      'Open Vault',
    ];
  }
  if (
    currentRoute === '/facility' ||
    currentRoute === '/admin' ||
    currentRoute === '/reseller'
  ) {
    return [
      'Pay unit A-104',
      'Check lockers',
      'Open Vault',
      'Go to Admin',
    ];
  }
  return [
    "What's my vault worth?",
    'Sell my drill',
    'Pay unit A-104',
    'Check lockers',
  ];
}

function findMatchingItems(queryText: string, vaultItems: Item[]): Item[] {
  const q = queryText.toLowerCase();
  const keywords = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (w) =>
        w.length >= 3 &&
        ![
          'the',
          'for',
          'sell',
          'rent',
          'keep',
          'store',
          'find',
          'show',
          'list',
          'move',
          'put',
          'what',
          'have',
          'item',
          'items',
          'gear',
          'with',
          'that',
          'this',
          'from',
          'your',
          'open',
          'mark',
          'switch',
        ].includes(w),
    );

  if (keywords.length === 0) return [];

  return vaultItems.filter((item) => {
    const haystack =
      `${item.itemDetails.title} ${item.itemDetails.description} ${item.itemDetails.QRCode}`.toLowerCase();
    return keywords.some((kw) => haystack.includes(kw));
  });
}

function resolveTargetUnit(
  lower: string,
  units: FacilityUnit[],
): FacilityUnit | undefined {
  const byNumber = units.find((u) =>
    lower.includes(u.unitNumber.toLowerCase()),
  );
  if (byNumber) return byNumber;
  const pastDue = units.find((u) => u.status === 'Past Due');
  return pastDue ?? units[0];
}

export function processBotCommand(
  rawInput: string,
  ctx: BotContextSnapshot,
  actions: BotSideEffectActions,
): BotMessage {
  const input = rawInput.trim();
  const lower = input.toLowerCase();
  const id = `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const timestamp = nowTime();

  // 1. Scan / Add Item
  if (/\b(scan|add item|camera|qr sticker|new item)\b/.test(lower)) {
    actions.onNavigate('/app');
    setTimeout(() => actions.onStartScan(), 50);
    return {
      id,
      role: 'bot',
      text: 'Opening the QR Lens scanner in your Vault now. Stick a tag, snap a photo, and I can route it straight to Sell or Rent.',
      chips: ["What's my vault worth?", 'Check lockers', 'Open Shop'],
      timestamp,
    };
  }

  // 2. Layout switching (A / B / C)
  const layoutMatch = lower.match(/\blayout\s*([abc])\b/);
  const explicitLayout: LayoutVariant | null = layoutMatch
    ? (layoutMatch[1].toUpperCase() as LayoutVariant)
    : /\b(spatial|tote|bin)\b/.test(lower) && ctx.currentRoute === '/app'
      ? 'A'
      : /\b(ledger|spreadsheet|balance sheet)\b/.test(lower) &&
          ctx.currentRoute === '/app'
        ? 'B'
        : /\b(lens|stream|feed)\b/.test(lower) && ctx.currentRoute === '/app'
          ? 'C'
          : /\b(wallet|keycard)\b/.test(lower) && ctx.currentRoute === '/pay'
            ? 'A'
            : /\b(cockpit|iot|telemetry)\b/.test(lower) &&
                ctx.currentRoute === '/pay'
              ? 'B'
              : /\b(concierge|rcs|thread)\b/.test(lower) &&
                  ctx.currentRoute === '/pay'
                ? 'C'
                : null;

  if (explicitLayout) {
    if (ctx.currentRoute === '/pay') {
      actions.setPayLayout(explicitLayout);
      return {
        id,
        role: 'bot',
        text: `Switched /pay to **Layout ${explicitLayout}**. Try toggling the other views anytime.`,
        chips: ['Layout A', 'Layout B', 'Layout C', 'Pay unit A-104'],
        timestamp,
      };
    }
    if (ctx.currentRoute === '/shop') {
      actions.setShopLayout(explicitLayout);
      return {
        id,
        role: 'bot',
        text: `Switched /shop to **Layout ${explicitLayout}**.`,
        chips: ['Layout A', 'Layout B', 'Layout C', 'Check lockers'],
        timestamp,
      };
    }
    actions.setAppLayout(explicitLayout);
    if (ctx.currentRoute !== '/app') {
      actions.onNavigate('/app');
    }
    return {
      id,
      role: 'bot',
      text: `Switched /app Vault to **Layout ${explicitLayout}**.`,
      chips: ['Layout A', 'Layout B', 'Layout C', "What's my vault worth?"],
      timestamp,
    };
  }

  // 3. Direct Navigation
  const navTargets: Array<{ regex: RegExp; href: PlatformRoute; label: string }> = [
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(vault|app|my vault)\b/, href: '/app', label: '1. Tenant Vault (/app)' },
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(unit pass|pay|pass|gate pass)\b/, href: '/pay', label: '2. Unit & Gate Pass (/pay)' },
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(shop|marketplace|store)\b/, href: '/shop', label: '3. Marketplace (/shop)' },
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(crm|facility|site map)\b/, href: '/facility', label: 'Facility CRM (/facility)' },
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(admin|hq)\b/, href: '/admin', label: 'HQ Admin (/admin)' },
    { regex: /\b(open|go to|show|take me to)\s+(the\s+)?(var|reseller|partner)\b/, href: '/reseller', label: 'Reseller / VAR Portal (/reseller)' },
  ];
  for (const target of navTargets) {
    if (target.regex.test(lower)) {
      actions.onNavigate(target.href);
      return {
        id,
        role: 'bot',
        text: `Jumping straight to **${target.label}** — no reload needed.`,
        chips: getRoutePromptChips(target.href),
        timestamp,
      };
    }
  }

  // 4. Direct Item Action Switching (Sell / Rent / Keep)
  const actionVerb: 'sell' | 'rent' | 'store' | null =
    /\b(sell|list for sale|liquidate)\b/.test(lower)
      ? 'sell'
      : /\b(rent|loan|weekend)\b/.test(lower)
        ? 'rent'
        : /\b(keep|store|private|pause|un-?list)\b/.test(lower)
          ? 'store'
          : null;

  if (actionVerb) {
    const matched = findMatchingItems(lower, ctx.vaultItems);
    const targets = matched.length > 0 ? matched : ctx.vaultItems.slice(0, 1);
    if (targets.length > 0 && matched.length > 0) {
      targets.forEach((item) =>
        actions.setItemActionType(item.itemDetails.QRCode, actionVerb),
      );
      const label =
        actionVerb === 'sell'
          ? 'For Sale (0%-fee rent credit)'
          : actionVerb === 'rent'
            ? 'Weekend Rent'
            : 'Private / Stored';
      return {
        id,
        role: 'bot',
        text: `Done — flipped **${targets.map((t) => t.itemDetails.title).join(', ')}** to **${label}**. ${actionVerb !== 'store' ? 'It is now live on /shop with your unit number hidden.' : 'It is hidden from /shop.'}`,
        card: {
          kind: 'item_cards',
          qrCodes: targets.map((t) => t.itemDetails.QRCode),
        },
        chips: ['Open Shop', 'Pay unit A-104', "What's my vault worth?"],
        timestamp,
      };
    }
    return {
      id,
      role: 'bot',
      text: `Pick which item to switch to **${actionVerb === 'sell' ? 'Sell (0% fee)' : actionVerb === 'rent' ? 'Rent' : 'Stored'}** right from these cards:`,
      card: {
        kind: 'item_cards',
        qrCodes: ctx.vaultItems.map((i) => i.itemDetails.QRCode),
      },
      chips: ["What's my vault worth?", 'Open Shop'],
      timestamp,
    };
  }

  // 5. Pay Rent / Unlock Gate / Past Due
  if (/\b(pay|past due|balance|gate|unlock|pin|a-104|b-103|b-101|autopay)\b/.test(lower)) {
    const unit = resolveTargetUnit(lower, ctx.units);
    if (unit) {
      return {
        id,
        role: 'bot',
        text:
          unit.status === 'Past Due'
            ? `Unit **${unit.unitNumber}** is **Past Due** (\$${unit.monthlyRent.toFixed(2)}). You have **\$${ctx.rentCreditBalance.toFixed(2)}** in 0%-fee credits — settle below to unlock the gate immediately.`
            : `Unit **${unit.unitNumber}** is **${unit.status}** (paid through ${unit.paidThrough}). Manage prepay or Autopay right here:`,
        card: { kind: 'unit_pay_card', unitId: unit.id },
        chips: ['Check lockers', 'Show my credits', 'Open Unit Pass'],
        timestamp,
      };
    }
  }

  // 6. Smart Lockers / Tickets
  if (/\b(locker|pickup|bay|ticket|escrow)\b/.test(lower)) {
    const activeTickets = ctx.lockerTickets.filter((t) => t.status !== 'PICKED_UP');
    const displayTickets =
      activeTickets.length > 0 ? activeTickets : ctx.lockerTickets.slice(0, 3);
    return {
      id,
      role: 'bot',
      text: `There are **${activeTickets.length}** active Smart Locker handoff${activeTickets.length === 1 ? '' : 's'} right now. Unit numbers stay hidden from buyers.`,
      card: {
        kind: 'locker_status_card',
        ticketIds: displayTickets.map((t) => t.id),
      },
      chips: ['Open Shop', 'Pay unit A-104', 'Open CRM'],
      timestamp,
    };
  }

  // 7. Credits / Rent Offset / Vault Pro
  if (/\b(credit|offset|vault pro|pro|insurance|upgrade)\b/.test(lower)) {
    return {
      id,
      role: 'bot',
      text: `You have **\$${ctx.rentCreditBalance.toFixed(2)}** ready in 0%-fee Rent Credits. ${ctx.vaultProActive ? 'Vault Pro (\$9.99/mo) is active.' : 'You can also toggle Vault Pro (\$9.99/mo) below.'}`,
      card: { kind: 'rent_offset_card' },
      chips: ['Pay unit A-104', "What's my vault worth?", 'Sell my drill'],
      timestamp,
    };
  }

  // 8. Find specific items
  if (/\b(find|search|where|drill|tent|cooler|dewalt|yeti|rei|camp|tool)\b/.test(lower)) {
    const matched = findMatchingItems(lower, ctx.vaultItems);
    if (matched.length > 0) {
      return {
        id,
        role: 'bot',
        text: `Found **${matched.length}** matching item${matched.length === 1 ? '' : 's'} in your private vault:`,
        card: {
          kind: 'item_cards',
          qrCodes: matched.map((m) => m.itemDetails.QRCode),
        },
        chips: ['Sell my drill', "What's my vault worth?", 'Open Vault'],
        timestamp,
      };
    }
  }

  // 9. Vault Valuation / Portfolio / All Items
  if (/\b(worth|value|portfolio|inventory|catalog|items|totes|summary|vault)\b/.test(lower)) {
    const totalValue = ctx.vaultItems.reduce((sum, i) => sum + getItemPrice(i), 0);
    const monetizedValue = ctx.vaultItems
      .filter((i) => i.actionType === 'sell' || i.actionType === 'rent')
      .reduce((sum, i) => sum + getItemPrice(i), 0);
    const monthsOffset = (monetizedValue / 145).toFixed(1);
    return {
      id,
      role: 'bot',
      text: `Your vault holds **${ctx.vaultItems.length} tagged items** worth **\$${totalValue.toLocaleString()}**. **\$${monetizedValue.toLocaleString()}** is currently active to offset rent (~**${monthsOffset} mos** coverage).`,
      card: {
        kind: 'vault_summary',
        totalValue,
        monetizedValue,
        itemCount: ctx.vaultItems.length,
        monthsOffset,
      },
      chips: ['Sell my drill', 'Show my credits', 'Pay unit A-104'],
      timestamp,
    };
  }

  // 10. Friendly Grok-style fallback
  return {
    id,
    role: 'bot',
    text: `I can execute live actions across MarkIt! Try asking things like *"What's my vault worth?"*, *"Sell my DeWalt drill"*, *"Pay unit A-104"*, *"Check lockers"*, *"Layout B"*, or *"Go to CRM"*.`,
    chips: getRoutePromptChips(ctx.currentRoute),
    timestamp,
  };
}
