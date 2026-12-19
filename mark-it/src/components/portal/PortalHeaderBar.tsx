import React, { useEffect, useRef, useState } from 'react';
import { MarkItLogo } from '../MarkItLogo';
import { usePlatformStore } from '../../lib/platformStore';
import { useVaultStore } from '../../lib/vaultStore';

interface PortalHeaderBarProps {
  activePortal: 'facility' | 'reseller' | 'admin';
}

export const PortalHeaderBar: React.FC<PortalHeaderBarProps> = ({
  activePortal,
}) => {
  const {
    facilities,
    resellers,
    selectedFacilityId,
    activeResellerId,
    operatorRole,
    operatorScope,
    setOperatorRole,
    setActiveResellerId,
    resetDemoPlatform,
  } = usePlatformStore();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  useEffect(() => {
    if (!switcherOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [switcherOpen]);

  const toggleTheme = () => {
    const nextDark = !document.documentElement.classList.contains('dark');
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.theme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.theme = 'light';
    }
    setIsDark(nextDark);
  };

  const activeFacility =
    facilities.find((f) => f.id === selectedFacilityId) || facilities[0];
  const activeVar =
    resellers.find((r) => r.id === activeResellerId) || resellers[0];

  const portalTitle =
    activePortal === 'facility'
      ? 'Storage Operations CRM'
      : activePortal === 'admin'
        ? 'MarkIt HQ Console'
        : 'Partner Channel Portal';

  const portalSubtitle =
    activePortal === 'facility'
      ? operatorScope === 'PORTFOLIO'
        ? `Regional Portfolio View • ${facilities.length} Active Properties`
        : `${activeFacility.city} • ${activeFacility.brand}`
      : activePortal === 'admin'
        ? 'Commercial Strategy, Economics & Provisioning'
        : `${activeVar.name} • ${activeVar.region}`;

  const portalLinks: {
    id: string;
    href: string;
    label: string;
    desc: string;
  }[] = [
    {
      id: 'facility',
      href: '/facility',
      label: 'Facility CRM',
      desc: 'Site map, rent roll & collections',
    },
    {
      id: 'admin',
      href: '/admin',
      label: 'MarkIt HQ Admin',
      desc: 'Economics, models & provisioning',
    },
    {
      id: 'reseller',
      href: '/reseller',
      label: 'Reseller / VAR Portal',
      desc: 'Deals, residuals & gate templates',
    },
    {
      id: 'app',
      href: '/app',
      label: 'End-User Vault App',
      desc: 'Tenant QR inventory & concierge',
    },
    {
      id: 'pay',
      href: '/pay',
      label: 'Tenant Unit & Gate Pass',
      desc: 'Rent PayLink, PIN & credits',
    },
    {
      id: 'shop',
      href: '/shop',
      label: 'MarkIt Marketplace',
      desc: 'Escrow-backed buyer catalog',
    },
  ];

  return (
    <header className="bg-surface border border-border rounded-2xl p-4 md:px-5 md:py-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 relative z-40">
      <div className="flex items-center gap-4 min-w-0">
        <a href="/app" className="flex items-center shrink-0 text-primary">
          <MarkItLogo className="h-10 w-auto" />
        </a>

        <div className="border-l border-border pl-4 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-primary truncate">
              {portalTitle}
            </span>
            {activePortal === 'facility' && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success-background text-success border border-border">
                Live Property Ops
              </span>
            )}
            {activePortal === 'admin' && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-brand text-brand-primary border border-border">
                Internal HQ
              </span>
            )}
            {activePortal === 'reseller' && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-success-background text-success border border-border">
                ISO / VAR Workspace
              </span>
            )}
          </div>
          <p className="text-xs text-secondary mt-0.5 truncate">
            {portalSubtitle}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {activePortal === 'facility' && (
          <div
            className="inline-flex items-center bg-surface-subtle border border-border rounded-xl p-1 gap-1"
            role="group"
            aria-label="Operator Role Switcher"
          >
            <button
              type="button"
              onClick={() => setOperatorRole('REGIONAL_MANAGER')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                operatorRole === 'REGIONAL_MANAGER'
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              👔 Regional Manager
            </button>
            <button
              type="button"
              onClick={() => setOperatorRole('STORE_ASSOCIATE')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                operatorRole === 'STORE_ASSOCIATE'
                  ? 'bg-action-primary text-on-action-primary shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              🧑‍💼 Store Associate
            </button>
          </div>
        )}

        {activePortal === 'reseller' && (
          <span className="px-3 py-1.5 rounded-xl bg-surface-subtle border border-border text-xs font-semibold text-primary">
            {activeVar.name} ({activeVar.processingRevSharePct}% Split)
          </span>
        )}

        {activePortal === 'admin' && (
          <span className="px-3 py-1.5 rounded-xl bg-surface-subtle border border-border text-xs font-semibold text-primary">
            🛡️ HQ SuperAdmin
          </span>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="px-2.5 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer"
        >
          {isDark ? '☀️ Light' : '🌙 Dark'}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            className="px-3 py-1.5 rounded-xl bg-surface-subtle hover:bg-surface border border-border text-xs font-semibold text-primary transition cursor-pointer flex items-center gap-1.5"
          >
            <span>🧪 Demo Switcher</span>
            <span className="text-[10px] text-secondary">
              {switcherOpen ? '▲' : '▾'}
            </span>
          </button>

          {switcherOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-2xl shadow-2xl p-3 space-y-3 z-50">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-secondary px-1 mb-1.5">
                  Jump to Portal View
                </div>
                <div className="space-y-1">
                  {portalLinks.map((link) => {
                    const isCurrent = link.id === activePortal;
                    return (
                      <a
                        key={link.id}
                        href={link.href}
                        className={`block px-3 py-2 rounded-xl border text-xs transition ${
                          isCurrent
                            ? 'bg-action-primary text-on-action-primary border-action-primary font-semibold'
                            : 'bg-surface-subtle border-border text-primary hover:border-brand-primary'
                        }`}
                      >
                        <div className="font-bold flex items-center justify-between">
                          <span>{link.label}</span>
                          {isCurrent && (
                            <span className="text-[10px] opacity-90">Active</span>
                          )}
                        </div>
                        <div
                          className={`text-[11px] ${
                            isCurrent ? 'opacity-90' : 'text-secondary'
                          }`}
                        >
                          {link.desc}
                        </div>
                      </a>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-border pt-2.5 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-secondary px-1">
                  Active Partner Org (for /reseller)
                </div>
                <select
                  value={activeResellerId}
                  onChange={(e) => setActiveResellerId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-border bg-surface-subtle text-xs font-semibold text-primary"
                >
                  {resellers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.processingRevSharePct}% split)
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-border pt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-secondary">
                  Synced via shared store
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetDemoPlatform();
                    useVaultStore.getState().resetDemoVault();
                    setSwitcherOpen(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-danger-background text-danger border border-border text-[11px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  ↺ Reset Demo Data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
