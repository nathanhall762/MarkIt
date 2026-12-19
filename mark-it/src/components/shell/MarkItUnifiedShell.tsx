import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Header from '../Header';
import Footer from '../Footer';
import MyApp from '../MyApp';
import { AppDesktopCompanion } from '../app/AppDesktopCompanion';
import { TenantPayPass } from '../pay/TenantPayPass';
import { ShopMarketplace } from '../ShopMarketplace';
import { PortalHeaderBar } from '../portal/PortalHeaderBar';
import { MarkItBotDrawer } from '../bot/MarkItBotDrawer';

const FacilityPortal = React.lazy(() =>
  import('../facility/FacilityPortal').then((m) => ({
    default: m.FacilityPortal,
  })),
);
const AdminPortal = React.lazy(() =>
  import('../admin/AdminPortal').then((m) => ({
    default: m.AdminPortal,
  })),
);
const ResellerPortal = React.lazy(() =>
  import('../reseller/ResellerPortal').then((m) => ({
    default: m.ResellerPortal,
  })),
);

export type PlatformRoute =
  | '/app'
  | '/pay'
  | '/shop'
  | '/facility'
  | '/admin'
  | '/reseller';

const PLATFORM_ROUTES = new Set<PlatformRoute>([
  '/app',
  '/pay',
  '/shop',
  '/facility',
  '/admin',
  '/reseller',
]);

const ROUTE_TITLES: Record<PlatformRoute, string> = {
  '/app': 'MarkIt App - MarkItStorage',
  '/pay': 'Tenant Unit & Gate Pass - MarkItStorage',
  '/shop': 'Marketplace - MarkItStorage',
  '/facility': 'Facility CRM & Satellite Map — MarkIt Storage',
  '/admin': 'MarkIt Admin (HQ) — MarkIt Storage',
  '/reseller': 'Reseller / VAR Partner Portal — MarkIt Storage',
};

const FOOTER_NAVS = [
  { link: '/shop', name: 'Marketplace' },
  { link: '/pay', name: 'Unit Pass' },
  { link: '/facility', name: 'Facility CRM' },
];

const FOOTER_SOCIALS = [
  { link: 'https://www.instagram.com/', type: 'instagram' },
  { link: 'https://www.facebook.com/', type: 'facebook' },
];

function normalizePlatformRoute(pathname: string): PlatformRoute | null {
  const trimmed =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  return PLATFORM_ROUTES.has(trimmed as PlatformRoute)
    ? (trimmed as PlatformRoute)
    : null;
}

export const MarkItUnifiedShell: React.FC<{ initialRoute: PlatformRoute }> = ({
  initialRoute,
}) => {
  const [routePath, setRoutePath] = useState<PlatformRoute>(() => {
    if (typeof window === 'undefined') return initialRoute;
    return normalizePlatformRoute(window.location.pathname) ?? initialRoute;
  });

  const [routeKey, setRouteKey] = useState<string>(() => {
    if (typeof window === 'undefined') return initialRoute;
    return window.location.pathname + window.location.search;
  });

  const navigateTo = useCallback((href: string) => {
    if (typeof window === 'undefined') return;
    const url = new URL(href, window.location.origin);
    const matched = normalizePlatformRoute(url.pathname);
    if (matched) {
      const nextUrl = url.pathname + url.search + url.hash;
      if (
        window.location.pathname + window.location.search + window.location.hash !==
        nextUrl
      ) {
        window.history.pushState({}, '', nextUrl);
      }
      setRoutePath(matched);
      setRouteKey(url.pathname + url.search);
      document.title = ROUTE_TITLES[matched];
      window.scrollTo(0, 0);
    } else {
      window.location.assign(href);
    }
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[routePath];
  }, [routePath]);

  useEffect(() => {
    const handlePopState = () => {
      const matched = normalizePlatformRoute(window.location.pathname);
      if (matched) {
        setRoutePath(matched);
        setRouteKey(window.location.pathname + window.location.search);
        document.title = ROUTE_TITLES[matched];
        window.scrollTo(0, 0);
      }
    };

    const handleDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as Element | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref) return;

      let parsed: URL;
      try {
        parsed = new URL(rawHref, window.location.origin);
      } catch {
        return;
      }
      if (parsed.origin !== window.location.origin) return;

      const matched = normalizePlatformRoute(parsed.pathname);
      if (!matched) return;

      e.preventDefault();
      navigateTo(parsed.pathname + parsed.search + parsed.hash);
    };

    window.addEventListener('popstate', handlePopState);
    document.addEventListener('click', handleDocumentClick);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [navigateTo]);

  return (
    <>
      <Header
        title="MarkItStorage"
        currentPathOverride={routePath}
        onNavigate={navigateTo}
      />

      {routePath === '/app' ? (
        <div className="bg-page text-primary grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,480px)_minmax(0,1fr)] min-h-dvh">
          <div className="hidden md:block min-w-0">
            <AppDesktopCompanion />
          </div>
          <div className="relative w-full min-w-0 h-full bg-page md:border-x md:border-border">
            <MyApp key={routeKey} />
          </div>
          <div className="hidden md:block min-w-0" />
        </div>
      ) : routePath === '/pay' ? (
        <>
          <main className="min-h-screen bg-page text-primary pt-10">
            <TenantPayPass key={routeKey} />
          </main>
          <Footer
            cta="Start Marking!"
            address="Tulsa, OK • Austin, TX • Dallas, TX • Denver, CO"
            copyright="MarkItStorage 2026"
            navs={FOOTER_NAVS}
            phone="(918) 555-0190 • support@markitstorage.com"
            socials={FOOTER_SOCIALS}
          />
        </>
      ) : routePath === '/shop' ? (
        <>
          <main className="min-h-screen bg-page text-primary pt-10">
            <ShopMarketplace key={routeKey} />
          </main>
          <Footer
            cta="Start Marking!"
            address="Tulsa, OK • Austin, TX • Dallas, TX • Denver, CO"
            copyright="MarkItStorage 2026"
            navs={FOOTER_NAVS}
            phone="(918) 555-0190 • support@markitstorage.com"
            socials={FOOTER_SOCIALS}
          />
        </>
      ) : (
        <div className="min-h-screen bg-page text-primary">
          <div className="max-w-7xl mx-auto px-4 md:px-6 pt-20 pb-10 space-y-6">
            <PortalHeaderBar
              activePortal={
                routePath === '/facility'
                  ? 'facility'
                  : routePath === '/admin'
                    ? 'admin'
                    : 'reseller'
              }
            />
            <Suspense
              fallback={
                <div className="bg-surface border border-border rounded-2xl p-8 text-center text-sm font-semibold text-secondary">
                  Loading portal workspace…
                </div>
              }
            >
              {routePath === '/facility' ? (
                <FacilityPortal key={routeKey} />
              ) : routePath === '/admin' ? (
                <AdminPortal key={routeKey} />
              ) : (
                <ResellerPortal key={routeKey} />
              )}
            </Suspense>
          </div>
        </div>
      )}

      <MarkItBotDrawer currentRoute={routePath} onNavigate={navigateTo} />
    </>
  );
};
