import type { FooterProps } from './Footer';

export const SITE_FOOTER_PROPS = {
  address: 'Tulsa, OK • Austin, TX • Dallas, TX • Denver, CO',
  copyright: 'MarkItStorage 2026',
  navs: [
    { link: '/shop', name: 'Marketplace' },
    { link: '/pay', name: 'Unit Pass' },
    { link: '/facility', name: 'Facility CRM' },
  ],
  phone: '(918) 555-0190 • support@markitstorage.com',
  socials: [
    { link: 'https://www.instagram.com/', type: 'instagram' },
    { link: 'https://www.facebook.com/', type: 'facebook' },
  ],
} satisfies FooterProps;
