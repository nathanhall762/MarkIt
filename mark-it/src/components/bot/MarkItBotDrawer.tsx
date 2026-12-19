import React, { useEffect, useRef, useState } from 'react';
import { useVaultStore } from '../../lib/vaultStore';
import { usePlatformStore } from '../../lib/platformStore';
import useItemBuilderStore from '../../StateStore';
import type { PlatformRoute } from '../shell/MarkItUnifiedShell';
import {
  createWelcomeMessage,
  processBotCommand,
  type BotCardPayload,
  type BotMessage,
} from './MarkItBotEngine';

type BotProviderChoice = 'auto' | 'ollama' | 'gemini' | 'local';

interface BotStatusInfo {
  geminiConfigured: boolean;
  ollamaReachable: boolean;
  geminiModel?: string;
  ollamaModel?: string;
}

interface BotApiPayload {
  provider: 'gemini' | 'ollama' | 'fallback';
  model?: string;
  text: string;
  cardKind?: BotCardPayload['kind'];
  qrCodes?: string[];
  unitId?: string;
  chips?: string[];
  action?:
    | { type: 'navigate'; href?: string }
    | {
        type: 'set_item_action';
        qrCode?: string;
        mode?: 'store' | 'sell' | 'rent';
      }
    | { type: 'set_layout'; layout?: 'A' | 'B' | 'C' }
    | { type: 'scan_qr' };
}

interface MarkItBotDrawerProps {
  currentRoute: PlatformRoute;
  onNavigate: (href: string) => void;
}

const ROUTE_LABELS: Record<PlatformRoute, string> = {
  '/app': '/app · My Storage Unit',
  '/pay': '/pay · Unit Pass',
  '/shop': '/shop · Marketplace',
  '/facility': '/facility · CRM',
  '/admin': '/admin · HQ',
  '/reseller': '/reseller · VAR',
};

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const MarkItBotDrawer: React.FC<MarkItBotDrawerProps> = ({
  currentRoute,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [providerChoice, setProviderChoice] =
    useState<BotProviderChoice>('auto');
  const [activeBrainLabel, setActiveBrainLabel] = useState('Local rule engine');
  const [providerStatus, setProviderStatus] = useState<BotStatusInfo | null>(
    null,
  );
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<BotMessage[]>(() => [
    createWelcomeMessage(currentRoute),
  ]);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const vaultItems = useVaultStore((s) => s.vaultItems);
  const rentCreditBalance = useVaultStore((s) => s.rentCreditBalance);
  const vaultProActive = useVaultStore((s) => s.vaultProActive);
  const toggleVaultPro = useVaultStore((s) => s.toggleVaultPro);
  const setItemActionType = useVaultStore((s) => s.setItemActionType);
  const spendRentCredit = useVaultStore((s) => s.spendRentCredit);
  const setAppLayout = useVaultStore((s) => s.setAppLayout);
  const setPayLayout = useVaultStore((s) => s.setPayLayout);
  const setShopLayout = useVaultStore((s) => s.setShopLayout);

  const units = usePlatformStore((s) => s.units);
  const lockerTickets = usePlatformStore((s) => s.lockerTickets);
  const payUnitViaTenantPass = usePlatformStore((s) => s.payUnitViaTenantPass);
  const toggleUnitAutopay = usePlatformStore((s) => s.toggleUnitAutopay);

  const setCurrentStep = useItemBuilderStore((s) => s.setCurrentStep);
  const setItemID = useItemBuilderStore((s) => s.setItemID);
  const setItemPageVisible = useItemBuilderStore((s) => s.setItemPageVisible);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, messages.length]);

  useEffect(() => {
    if (!actionToast) return;
    const t = setTimeout(() => setActionToast(null), 2600);
    return () => clearTimeout(t);
  }, [actionToast]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/bot')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BotStatusInfo | null) => {
        if (data) setProviderStatus(data);
      })
      .catch(() => {
        setProviderStatus(null);
      });
  }, [open]);

  const buildCardFromApi = (data: BotApiPayload): BotCardPayload | undefined => {
    if (!data.cardKind) return undefined;
    if (data.cardKind === 'vault_summary') {
      const totalValue = vaultItems.reduce(
        (sum, i) =>
          sum +
          (Number(i.itemDetails.priceRange?.max ?? 0) ||
            Number(i.itemDetails.priceRange?.min ?? 0)),
        0,
      );
      const monetizedValue = vaultItems
        .filter((i) => i.actionType === 'sell' || i.actionType === 'rent')
        .reduce(
          (sum, i) =>
            sum +
            (Number(i.itemDetails.priceRange?.max ?? 0) ||
              Number(i.itemDetails.priceRange?.min ?? 0)),
          0,
        );
      return {
        kind: 'vault_summary',
        totalValue,
        monetizedValue,
        itemCount: vaultItems.length,
        monthsOffset: (monetizedValue / 145).toFixed(1),
      };
    }
    if (data.cardKind === 'item_cards') {
      const codes =
        data.qrCodes && data.qrCodes.length > 0
          ? data.qrCodes
          : vaultItems.map((i) => i.itemDetails.QRCode);
      return { kind: 'item_cards', qrCodes: codes };
    }
    if (data.cardKind === 'unit_pay_card') {
      const fallbackUnit =
        units.find((u) => u.status === 'Past Due') ?? units[0];
      const unitId =
        data.unitId && units.some((u) => u.id === data.unitId)
          ? data.unitId
          : fallbackUnit?.id;
      return unitId ? { kind: 'unit_pay_card', unitId } : undefined;
    }
    if (data.cardKind === 'locker_status_card') {
      const active = lockerTickets.filter((t) => t.status !== 'PICKED_UP');
      const list = active.length > 0 ? active : lockerTickets.slice(0, 3);
      return { kind: 'locker_status_card', ticketIds: list.map((t) => t.id) };
    }
    if (data.cardKind === 'rent_offset_card') {
      return { kind: 'rent_offset_card' };
    }
    return undefined;
  };

  const applyStructuredAction = (action?: BotApiPayload['action']) => {
    if (!action) return;
    if (action.type === 'navigate' && action.href) {
      onNavigate(action.href);
    } else if (
      action.type === 'set_item_action' &&
      action.qrCode &&
      action.mode
    ) {
      setItemActionType(action.qrCode, action.mode);
    } else if (action.type === 'set_layout' && action.layout) {
      if (currentRoute === '/pay') setPayLayout(action.layout);
      else if (currentRoute === '/shop') setShopLayout(action.layout);
      else setAppLayout(action.layout);
    } else if (action.type === 'scan_qr') {
      onNavigate('/app');
      setTimeout(() => setCurrentStep('scan-qr'), 50);
    }
  };

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isThinking) return;

    const userMsg: BotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setDraft('');

    const runLocalFallback = () => {
      setActiveBrainLabel('Local rule engine');
      const reply = processBotCommand(
        trimmed,
        {
          currentRoute,
          vaultItems,
          rentCreditBalance,
          vaultProActive,
          units,
          lockerTickets,
        },
        {
          setItemActionType,
          setAppLayout,
          setPayLayout,
          setShopLayout,
          onNavigate,
          onStartScan: () => setCurrentStep('scan-qr'),
        },
      );
      setMessages((prev) => [...prev, reply]);
    };

    if (providerChoice === 'local') {
      runLocalFallback();
      return;
    }

    setIsThinking(true);
    try {
      const res = await fetch('/api/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          currentRoute,
          preferredProvider: providerChoice,
          context: {
            vaultItems: vaultItems.map((i) => ({
              qrCode: i.itemDetails.QRCode,
              title: i.itemDetails.title,
              actionType: i.actionType,
              price:
                Number(i.itemDetails.priceRange?.max ?? 0) ||
                Number(i.itemDetails.priceRange?.min ?? 0),
            })),
            rentCreditBalance,
            vaultProActive,
            units: units.map((u) => ({
              id: u.id,
              unitNumber: u.unitNumber,
              status: u.status,
              monthlyRent: u.monthlyRent,
              paidThrough: u.paidThrough,
            })),
            activeLockerCount: lockerTickets.filter(
              (t) => t.status !== 'PICKED_UP',
            ).length,
          },
        }),
      });

      if (!res.ok) {
        runLocalFallback();
        return;
      }
      const data = (await res.json()) as BotApiPayload;
      if (data.provider === 'fallback' || !data.text) {
        runLocalFallback();
        return;
      }

      applyStructuredAction(data.action);
      setActiveBrainLabel(
        data.provider === 'ollama'
          ? `Ollama · ${data.model ?? 'local'}`
          : `Gemini · ${data.model ?? 'free tier'}`,
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: data.text,
          card: buildCardFromApi(data),
          chips: data.chips,
          timestamp: new Date().toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          }),
        },
      ]);
    } catch {
      runLocalFallback();
    } finally {
      setIsThinking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(draft);
  };

  const renderCard = (msg: BotMessage) => {
    const { card } = msg;
    if (!card) return null;

    if (card.kind === 'vault_summary') {
      const pct =
        card.totalValue > 0
          ? Math.round((card.monetizedValue / card.totalValue) * 100)
          : 0;
      return (
        <div className="mt-2 bg-surface border border-border rounded-xl p-3 space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-secondary">
                Vault Valuation Snapshot
              </div>
              <div className="text-lg font-extrabold text-primary">
                ${card.totalValue.toLocaleString()}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-success-background text-success border border-border text-[10px] font-bold">
              ~{card.monthsOffset} mos offset
            </span>
          </div>
          <div className="w-full h-1.5 bg-surface-subtle rounded-full overflow-hidden border border-border">
            <div
              className="h-full bg-action-primary transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-secondary">
            <span>
              {card.itemCount} items · ${card.monetizedValue.toLocaleString()} active
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/app')}
              className="font-bold text-brand-primary hover:underline cursor-pointer"
            >
              Open Vault →
            </button>
          </div>
        </div>
      );
    }

    if (card.kind === 'item_cards') {
      const items = vaultItems.filter((i) =>
        card.qrCodes.includes(i.itemDetails.QRCode),
      );
      return (
        <div className="mt-2 space-y-2">
          {items.map((item) => {
            const qr = item.itemDetails.QRCode;
            const thumb = item.itemDetails.photos?.[0];
            const price =
              item.itemDetails.priceRange?.max ||
              item.itemDetails.priceRange?.min ||
              0;
            return (
              <div
                key={qr}
                className="bg-surface border border-border rounded-xl p-2.5 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.itemDetails.title}
                      className="w-10 h-10 rounded-lg object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-surface-subtle border border-border flex items-center justify-center text-[10px] text-secondary shrink-0">
                      QR
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('/app');
                        setItemID(qr);
                        setItemPageVisible(true);
                      }}
                      className="text-left font-bold text-primary hover:text-brand-primary truncate block w-full cursor-pointer"
                    >
                      {item.itemDetails.title}
                    </button>
                    <div className="text-[11px] text-secondary">
                      #{qr.slice(-6)} · ${price}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'store', label: 'Keep' },
                      { id: 'sell', label: 'Sell 0%' },
                      { id: 'rent', label: 'Rent' },
                    ] as const
                  ).map((mode) => {
                    const active = item.actionType === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setItemActionType(qr, mode.id);
                          setActionToast(
                            `${item.itemDetails.title} → ${mode.label}`,
                          );
                        }}
                        className={`py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          active
                            ? 'bg-action-primary text-on-action-primary'
                            : 'bg-surface-subtle text-secondary border border-border hover:text-primary'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (card.kind === 'unit_pay_card') {
      const unit = units.find((u) => u.id === card.unitId);
      if (!unit) return null;
      const isDue = unit.status === 'Past Due';
      const creditUsed = Math.min(rentCreditBalance, unit.monthlyRent);
      const netDue = Math.max(0, unit.monthlyRent - creditUsed);

      return (
        <div className="mt-2 bg-surface border border-border rounded-xl p-3 space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-extrabold text-primary">
                Unit {unit.unitNumber} · {unit.sizeCode}
              </div>
              <div className="text-[11px] text-secondary">
                {unit.tenantName} · Paid thru {unit.paidThrough}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-border shrink-0 ${
                isDue
                  ? 'bg-danger-background text-danger'
                  : 'bg-success-background text-success'
              }`}
            >
              {unit.status}
            </span>
          </div>

          <div className="bg-surface-subtle border border-border rounded-lg px-2.5 py-2 flex items-center justify-between text-[11px]">
            <span className="text-secondary">
              ${unit.monthlyRent} rent − ${creditUsed} credit
            </span>
            <strong className="text-primary">${netDue.toFixed(2)} due</strong>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                payUnitViaTenantPass(unit.id, creditUsed, netDue);
                if (creditUsed > 0) spendRentCredit(creditUsed);
                setActionToast(`Unit ${unit.unitNumber} paid & gate unlocked!`);
              }}
              className="flex-1 py-1.5 rounded-lg bg-action-primary hover:bg-action-primary-hover text-on-action-primary font-bold text-[11px] cursor-pointer"
            >
              {isDue ? `Pay $${netDue.toFixed(2)} & Unlock` : `Prepay $${netDue.toFixed(2)}`}
            </button>
            <button
              type="button"
              onClick={() => {
                toggleUnitAutopay(unit.id);
                setActionToast(
                  `Autopay ${unit.autopayEnabled ? 'paused' : 'enabled'} for ${unit.unitNumber}`,
                );
              }}
              className="px-2.5 py-1.5 rounded-lg bg-surface-subtle border border-border text-primary font-bold text-[11px] cursor-pointer"
            >
              Auto: {unit.autopayEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      );
    }

    if (card.kind === 'locker_status_card') {
      const tickets = lockerTickets.filter((t) =>
        card.ticketIds.includes(t.id),
      );
      return (
        <div className="mt-2 bg-surface border border-border rounded-xl p-2.5 space-y-2 text-xs">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-2 bg-surface-subtle border border-border rounded-lg px-2.5 py-1.5"
            >
              <div className="min-w-0">
                <div className="font-bold text-primary flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-surface-brand text-brand-primary font-mono text-[10px]">
                    {t.lockerId}
                  </span>
                  <span className="truncate">{t.escrowOrderRef}</span>
                </div>
                <div className="text-[10px] text-secondary">
                  PIN {t.pickupPinMasked} · {t.slaDue}
                </div>
              </div>
              <span className="text-[10px] font-bold text-success shrink-0">
                {t.status === 'PICKED_UP' ? 'Done' : 'Active'}
              </span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="w-full py-1.5 rounded-lg bg-surface-subtle hover:bg-surface-brand border border-border font-bold text-brand-primary text-[11px] cursor-pointer"
          >
            Open Marketplace Lockers →
          </button>
        </div>
      );
    }

    if (card.kind === 'rent_offset_card') {
      return (
        <div className="mt-2 bg-surface border border-border rounded-xl p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-secondary">0%-Fee Rent Credit Pool</span>
            <span className="text-sm font-extrabold text-success">
              ${rentCreditBalance.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-border">
            <span className="text-secondary">Vault Pro ($9.99/mo)</span>
            <button
              type="button"
              onClick={() => {
                toggleVaultPro();
                setActionToast(
                  vaultProActive ? 'Vault Pro paused' : 'Vault Pro enabled!',
                );
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                vaultProActive
                  ? 'bg-success-background text-success border border-border'
                  : 'bg-action-primary text-on-action-primary'
              }`}
            >
              {vaultProActive ? 'Active ✓' : 'Enable Pro'}
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <>
      {open && (
        <section
          aria-label="MarkIt Bot assistant"
          className="fixed bottom-32 sm:bottom-20 right-4 sm:right-5 z-[75] w-[calc(100vw-2rem)] max-w-sm h-[min(540px,calc(100dvh-10rem))] sm:h-[min(540px,calc(100dvh-7rem))] bg-surface border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden text-primary"
        >
          {/* Bot Header */}
          <div className="px-3.5 py-2.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-action-primary text-on-action-primary flex items-center justify-center text-sm font-extrabold shrink-0">
                M
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-primary flex items-center gap-1.5">
                  <span>MarkIt Bot</span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-success" />
                </div>
                <div className="text-[10px] text-secondary truncate">
                  {ROUTE_LABELS[currentRoute]} · {activeBrainLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="Reset chat"
                aria-label="Reset chat"
                onClick={() => setMessages([createWelcomeMessage(currentRoute)])}
                className="w-7 h-7 rounded-lg border border-border bg-surface text-xs font-bold text-secondary hover:text-primary cursor-pointer"
              >
                ↺
              </button>
              <button
                type="button"
                title="Close MarkIt Bot"
                aria-label="Close MarkIt Bot"
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg border border-border bg-surface text-xs font-bold text-secondary hover:text-primary cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Zero-Cost Provider Selector Strip */}
          <div className="px-3 py-1.5 bg-surface border-b border-border flex items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'ollama', label: 'Ollama' },
                  { id: 'gemini', label: 'Gemini' },
                  { id: 'local', label: 'Local' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProviderChoice(opt.id)}
                  className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                    providerChoice === opt.id
                      ? 'bg-action-primary text-on-action-primary'
                      : 'bg-surface-subtle text-secondary hover:text-primary border border-border'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="text-secondary truncate">
              {providerStatus?.ollamaReachable
                ? 'Ollama ready'
                : providerStatus?.geminiConfigured
                  ? 'Gemini ready'
                  : 'Fallback active'}
            </span>
          </div>

          {actionToast && (
            <div className="px-3 py-1.5 bg-success-background text-success border-b border-border text-[11px] font-bold text-center">
              ✓ {actionToast}
            </div>
          )}

          {/* Thread Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-page">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-action-primary text-on-action-primary rounded-tr-sm font-medium'
                      : 'bg-surface border border-border text-primary rounded-tl-sm shadow-xs'
                  }`}
                >
                  <div>{renderInlineBold(msg.text)}</div>
                  {msg.role === 'bot' && renderCard(msg)}
                </div>

                {msg.role === 'bot' && msg.chips && msg.chips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5 max-w-[95%]">
                    {msg.chips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => sendPrompt(chip)}
                        className="px-2.5 py-1 rounded-full bg-surface hover:bg-surface-brand border border-border hover:border-brand-primary text-[11px] font-semibold text-primary transition cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isThinking && (
              <div className="flex items-start">
                <div className="bg-surface border border-border text-secondary rounded-2xl rounded-tl-sm px-3 py-2 text-xs font-medium">
                  Thinking…
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Prompt Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-surface border-t border-border flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask MarkIt anything..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-border bg-surface-subtle text-xs text-primary focus:outline-none focus:border-brand-primary"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="px-3 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover disabled:opacity-40 text-on-action-primary text-xs font-bold transition cursor-pointer shrink-0"
            >
              Send
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Close Ask MarkIt bot' : 'Open Ask MarkIt bot'}
        className="fixed bottom-20 sm:bottom-5 right-4 sm:right-5 z-[75] px-4 py-2.5 rounded-full bg-action-primary hover:bg-action-primary-hover text-on-action-primary shadow-xl flex items-center gap-2 text-xs font-extrabold transition cursor-pointer border border-border/20"
      >
        <span className="inline-block w-2 h-2 rounded-full bg-on-action-primary" />
        <span>{open ? 'Hide Bot' : 'Ask MarkIt'}</span>
      </button>
    </>
  );
};
