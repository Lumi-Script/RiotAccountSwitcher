import {
  FALLBACK_VERSION,
  FAQ_ITEMS,
  LATEST_RELEASE_URL,
  REPO_URL,
  SETUP_STEPS,
} from '../data/siteData';

export type RouteId =
  | 'home'
  | 'features'
  | 'setup-guide'
  | 'faq'
  | 'changelog'
  | 'privacy-policy'
  | 'terms';

export interface RouteMeta {
  id: RouteId;
  path: string;
  navLabel: string;
  title: string;
  description: string;
  keywords: string;
  ogType: 'website' | 'article';
  jsonLd: (siteUrl: string) => Record<string, unknown>[];
}

export const ROUTES: RouteMeta[] = [
  {
    id: 'home',
    path: '/',
    navLabel: 'Home',
    title: 'Riot Account Switcher — Fast, Open-Source League & Riot Switcher (~5 MB)',
    description:
      'Switch Riot Games and League of Legends accounts in one click on Windows. Custom account names, all 11 League rank emblems, native desktop shortcuts, zero password storage.',
    keywords:
      'riot account switcher, league of legends account switcher, riot client switcher, switch lol accounts, tcno riot alternative, windows account switcher',
    ogType: 'website',
    jsonLd: (siteUrl) => [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Riot Account Switcher',
        url: `${siteUrl}/`,
        description:
          'Official website and setup documentation for Riot Account Switcher, an open-source Windows switcher for Riot Games and League of Legends.',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'Riot Account Switcher',
        operatingSystem: 'Windows 10, Windows 11',
        applicationCategory: 'UtilitiesApplication',
        softwareVersion: FALLBACK_VERSION.replace(/^v/, ''),
        downloadUrl: LATEST_RELEASE_URL,
        codeRepository: REPO_URL,
        license: 'https://opensource.org/licenses/MIT',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        description:
          'Lightweight (~4.9 MB) WebView2 + Rust Windows application for switching Riot Games and League of Legends accounts with custom names, League rank logos, and desktop shortcuts.',
      },
    ],
  },
  {
    id: 'features',
    path: '/features/',
    navLabel: 'Features',
    title: 'Features & Architecture — Riot Account Switcher',
    description:
      'Explore how Riot Account Switcher works: 4-stage Riot & League process closer, RiotGamesPrivateSettings.yaml session swapping, League rank .ico logos, and headless desktop shortcuts.',
    keywords:
      'riot account switcher features, RiotGamesPrivateSettings.yaml, league rank icons, riot client desktop shortcuts, tauri webview2 switcher',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'Features', '/features/'),
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'Features & Architecture — Riot Account Switcher',
        url: `${siteUrl}/features/`,
        description:
          'Detailed technical overview of Riot Account Switcher features, session handling, process termination, and WebView2 architecture.',
      },
    ],
  },
  {
    id: 'setup-guide',
    path: '/setup-guide/',
    navLabel: 'Setup Guide',
    title: 'Setup & Usage Guide — Riot Account Switcher',
    description:
      'Step-by-step guide to installing Riot Account Switcher on Windows, adding Riot accounts via fresh Riot Client login, setting League rank logos, and creating desktop shortcuts.',
    keywords:
      'riot account switcher setup guide, how to switch league accounts, add riot account, create desktop shortcut league account',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'Setup Guide', '/setup-guide/'),
      {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: 'How to Install and Use Riot Account Switcher on Windows',
        description:
          'Install Riot Account Switcher, sign into accounts via the official Riot Client, customize logos, and switch in one click.',
        totalTime: 'PT2M',
        step: SETUP_STEPS.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.title,
          text: s.detail,
        })),
      },
    ],
  },
  {
    id: 'faq',
    path: '/faq/',
    navLabel: 'FAQ',
    title: 'FAQ — Riot Account Switcher',
    description:
      'Frequently asked questions about Riot Account Switcher safety, Riot Vanguard, passwords, Windows SmartScreen, data storage, and desktop shortcuts.',
    keywords:
      'riot account switcher safe, riot vanguard account switcher, riot switcher faq, league switcher smartscreen',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'FAQ', '/faq/'),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  },
  {
    id: 'changelog',
    path: '/changelog/',
    navLabel: 'Changelog',
    title: 'Releases & Changelog — Riot Account Switcher',
    description:
      'View version history, release notes, and direct GitHub installer downloads for Riot Account Switcher (including the 4.9 MB Tauri WebView2 rewrite in v1.1.0).',
    keywords:
      'riot account switcher releases, riot account switcher changelog, download riot switcher exe',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'Changelog', '/changelog/'),
    ],
  },
  {
    id: 'privacy-policy',
    path: '/privacy-policy/',
    navLabel: 'Privacy Policy',
    title: 'Privacy Policy — Riot Account Switcher',
    description:
      'Privacy policy for Riot Account Switcher desktop app and website. Zero password storage, zero telemetry, and strict local-only session management.',
    keywords: 'riot account switcher privacy policy, local riot session storage',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'Privacy Policy', '/privacy-policy/'),
    ],
  },
  {
    id: 'terms',
    path: '/terms/',
    navLabel: 'Terms & Security',
    title: 'Terms, License & Security — Riot Account Switcher',
    description:
      'MIT open-source license, reproducible GitHub Actions build pipeline, SignPath attribution, and Riot Games disclaimer for Riot Account Switcher.',
    keywords: 'riot account switcher mit license, open source riot switcher security',
    ogType: 'article',
    jsonLd: (siteUrl) => [
      breadcrumbSchema(siteUrl, 'Terms & Security', '/terms/'),
    ],
  },
];

function breadcrumbSchema(siteUrl: string, name: string, path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${siteUrl}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name,
        item: `${siteUrl}${path}`,
      },
    ],
  };
}

export function normalizePathname(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0];
  if (!clean || clean === '/') return '/';
  return clean.endsWith('/') ? clean : `${clean}/`;
}

export function getRouteByPath(pathname: string): RouteMeta {
  const norm = normalizePathname(pathname);
  return ROUTES.find((r) => r.path === norm) ?? ROUTES[0];
}

export function buildHeadTags(route: RouteMeta, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  const canonicalUrl = `${base}${route.path}`;
  const ogImage = `${base}/og-image.png`;
  const schemas = route
    .jsonLd(base)
    .map(
      (obj) =>
        `<script type="application/ld+json">${JSON.stringify(obj)}</script>`
    )
    .join('\n    ');

  return [
    `<title>${escapeHtml(route.title)}</title>`,
    `<meta name="description" content="${escapeAttr(route.description)}" />`,
    `<meta name="keywords" content="${escapeAttr(route.keywords)}" />`,
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="Riot Account Switcher" />`,
    `<meta property="og:type" content="${route.ogType}" />`,
    `<meta property="og:title" content="${escapeAttr(route.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(route.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeAttr(ogImage)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(route.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(ogImage)}" />`,
    schemas,
  ].join('\n    ');
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(val: string): string {
  return escapeHtml(val).replace(/"/g, '&quot;');
}
