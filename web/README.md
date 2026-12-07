# Riot Account Switcher — Official Website

Static pre-rendered Vite + React + TypeScript landing page and documentation site for [Riot Account Switcher](https://github.com/Lumi-Script/RiotAccountSwitcher).

## Routes & Pre-Rendered Pages

Every route is compiled at build time into static HTML with route-specific `<title>`, `<meta name="description">`, `<link rel="canonical">`, Open Graph / Twitter Cards, and Schema.org JSON-LD (`SoftwareApplication`, `WebSite`, `HowTo`, `FAQPage`, `BreadcrumbList`):

- `/` — Landing page, live GitHub Release installer CTA, interactive app preview, and feature overview
- `/features/` — Architecture deep dive, 4-stage closer, headless shortcuts, and 11 Hextech rank crests
- `/setup-guide/` — 5-step Windows setup guide, onboarding instructions, and troubleshooting
- `/faq/` — Frequently asked questions (Vanguard compatibility, SmartScreen, local session storage)
- `/changelog/` — Release history synced with GitHub Releases
- `/privacy-policy/` — Local-only data custody and zero-telemetry commitments
- `/terms/` — MIT open-source license, SignPath notice, and Riot Games non-endorsement disclaimer

## Local Development & Production Build

```bash
npm install
npm run dev
```

To create the production static pre-rendered output in `dist/`:

```bash
# Optional: set your deployed origin before building so canonicals, OG tags, sitemap.xml, and robots.txt match
$env:VITE_SITE_URL="https://your-domain.com"
npm run build
npm run preview
```

## Deployment

Deploy the `dist/` directory to any static host (Cloudflare Pages, GitHub Pages, Vercel, or Netlify). Because each route outputs a concrete `<route>/index.html` directory file, clean URLs work out of the box for both browsers and search engine crawlers.
