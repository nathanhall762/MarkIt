import { useEffect, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { handleLogOut } from '../auth/logout';
import { firebaseApp } from '../firebase';
import { useAuthStore } from '../StateStore';
import { useVaultStore, type LayoutVariant } from '../lib/vaultStore';
import { MarkItLogo } from './MarkItLogo';

const subtleBtnClasses =
  'rounded-xl border border-border bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-surface cursor-pointer whitespace-nowrap';

interface HeaderProps {
  title: string;
  navs?: { link: string; name: string }[];
  cta?: string;
  currentPathOverride?: string;
  onNavigate?: (href: string) => void;
}

const CONSUMER_NAV_LINKS = [
  { href: '/app', label: '📦 1. Vault' },
  { href: '/pay', label: '🔑 2. Unit Pass' },
  { href: '/shop', label: '🛒 3. Shop' },
];

const ENTERPRISE_NAV_LINKS = [
  { href: '/facility', label: '🏢 CRM' },
  { href: '/admin', label: '🏛️ Admin' },
  { href: '/reseller', label: '🤝 VAR' },
];

const LAYOUT_OPTIONS: LayoutVariant[] = ['A', 'B', 'C'];

const Header: React.FC<HeaderProps> = ({
  title,
  currentPathOverride,
  onNavigate,
}) => {
  const [isDark, setIsDark] = useState(false);
  const [currentPath, setCurrentPath] = useState('');

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logoutStore = useAuthStore((state) => state.logout);

  const demoUserActive = useVaultStore((state) => state.demoUserActive);
  const setDemoUserActive = useVaultStore((state) => state.setDemoUserActive);
  const appLayout = useVaultStore((state) => state.appLayout);
  const setAppLayout = useVaultStore((state) => state.setAppLayout);
  const payLayout = useVaultStore((state) => state.payLayout);
  const setPayLayout = useVaultStore((state) => state.setPayLayout);
  const shopLayout = useVaultStore((state) => state.shopLayout);
  const setShopLayout = useVaultStore((state) => state.setShopLayout);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const syncPath = () => setCurrentPath(window.location.pathname);
    syncPath();
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, []);

  useEffect(() => {
    return onAuthStateChanged(
      getAuth(firebaseApp),
      (firebaseUser) => {
        if (firebaseUser) {
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            username: firebaseUser.displayName,
          });
        } else if (!useVaultStore.getState().demoUserActive) {
          setUser(null);
        }
      },
      () => {
        if (!useVaultStore.getState().demoUserActive) {
          setUser(null);
        }
      },
    );
  }, [setUser]);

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

  const handleSignOutClick = async () => {
    if (demoUserActive) {
      setDemoUserActive(false);
      logoutStore();
      return;
    }
    await handleLogOut();
  };

  const effectivePath = currentPathOverride ?? currentPath;

  const isRouteActive = (href: string) =>
    effectivePath === href || effectivePath.startsWith(`${href}/`);

  const onAppRoute = isRouteActive('/app');
  const onPayRoute = isRouteActive('/pay');
  const onShopRoute = isRouteActive('/shop');
  const hasLayoutSwitcher = onAppRoute || onPayRoute || onShopRoute;

  const activeVariant: LayoutVariant = onPayRoute
    ? payLayout
    : onShopRoute
      ? shopLayout
      : appLayout;

  const handleSelectVariant = (variant: LayoutVariant) => {
    if (onPayRoute) setPayLayout(variant);
    else if (onShopRoute) setShopLayout(variant);
    else setAppLayout(variant);
  };

  const renderPill = (item: { href: string; label: string }) => {
    const active = isRouteActive(item.href);
    return (
      <a
        key={item.href}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        onClick={(e) => {
          if (
            onNavigate &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.shiftKey &&
            !e.altKey &&
            e.button === 0
          ) {
            e.preventDefault();
            onNavigate(item.href);
          }
        }}
        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 ${
          active
            ? 'bg-action-primary text-on-action-primary shadow-xs'
            : 'text-secondary hover:text-primary hover:bg-surface-subtle'
        }`}
      >
        {item.label}
      </a>
    );
  };

  return (
    <header
      id="Header"
      className="fixed top-0 inset-x-0 z-[60] h-14 flex w-full items-center justify-between gap-2 px-3 md:px-5 bg-surface/95 backdrop-blur-md border-b border-border text-primary"
    >
      <a
        href="/"
        aria-label={title}
        className="flex items-center shrink-0 text-primary"
      >
        <MarkItLogo className="h-8 md:h-9 w-auto" />
      </a>

      <nav
        aria-label="Primary MarkIt navigation"
        className="flex-1 min-w-0 flex items-center md:justify-center gap-1 overflow-x-auto py-1"
      >
        {CONSUMER_NAV_LINKS.map(renderPill)}
        <span className="h-4 w-px bg-border shrink-0 mx-0.5" aria-hidden="true" />
        {ENTERPRISE_NAV_LINKS.map(renderPill)}
      </nav>

      <div className="shrink-0 flex items-center gap-1.5">
        {hasLayoutSwitcher && (
          <div
            role="group"
            aria-label="Quick layout switcher"
            className="hidden sm:inline-flex items-center gap-0.5 bg-surface-subtle border border-border rounded-xl p-0.5"
          >
            <span className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-secondary">
              Layout
            </span>
            {LAYOUT_OPTIONS.map((variant) => {
              const active = activeVariant === variant;
              return (
                <button
                  key={variant}
                  type="button"
                  onClick={() => handleSelectVariant(variant)}
                  aria-pressed={active}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-action-primary text-on-action-primary shadow-xs'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {variant}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className={subtleBtnClasses}
        >
          {isDark ? '☀️' : '🌙'}
        </button>

        {onAppRoute && (user || demoUserActive) && (
          <button
            type="button"
            onClick={handleSignOutClick}
            className={subtleBtnClasses}
          >
            Sign Out
          </button>
        )}
      </div>
    </header>
  );
};

export default Header;
