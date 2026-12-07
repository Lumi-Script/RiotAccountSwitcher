import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrDir = path.join(rootDir, 'dist-ssr');

const siteUrl = (process.env.VITE_SITE_URL || 'https://riotaccountswitcher.pages.dev').replace(
  /\/+$/,
  '',
);

async function main() {
  const template = await fs.readFile(path.join(distDir, 'index.html'), 'utf-8');
  const entryModuleUrl = pathToFileURL(path.join(ssrDir, 'entry-server.js')).href;
  const { ROUTES, buildHeadTags, render } = await import(entryModuleUrl);

  const today = new Date().toISOString().split('T')[0];

  for (const route of ROUTES) {
    const appHtml = render(route.path);
    const headTags = buildHeadTags(route, siteUrl);

    const finalHtml = template
      .replace('<!--SEO_HEAD-->', headTags)
      .replace('<!--APP_HTML-->', appHtml);

    const outPath =
      route.path === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, route.path.replace(/^\/|\/$/g, ''), 'index.html');

    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, finalHtml, 'utf-8');
    console.log(`Pre-rendered: ${route.path} -> ${path.relative(rootDir, outPath)}`);
  }

  // Write 404.html fallback (pre-rendered home shell) for static hosts
  const homeRoute = ROUTES[0];
  const fallbackHtml = template
    .replace('<!--SEO_HEAD-->', buildHeadTags(homeRoute, siteUrl))
    .replace('<!--APP_HTML-->', render(homeRoute.path));
  await fs.writeFile(path.join(distDir, '404.html'), fallbackHtml, 'utf-8');

  // Generate sitemap.xml
  const urlEntries = ROUTES.map((route) => {
    const priority =
      route.id === 'home'
        ? '1.0'
        : route.id === 'features' || route.id === 'setup-guide'
          ? '0.9'
          : route.id === 'faq' || route.id === 'changelog'
            ? '0.8'
            : '0.5';
    const changefreq = route.id === 'changelog' || route.id === 'home' ? 'weekly' : 'monthly';
    return `  <url>
    <loc>${siteUrl}${route.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  }).join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>
`;
  await fs.writeFile(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');

  // Write robots.txt with matching Sitemap URL
  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;
  await fs.writeFile(path.join(distDir, 'robots.txt'), robotsTxt, 'utf-8');

  // Clean temporary SSR bundle output
  await fs.rm(ssrDir, { recursive: true, force: true });
  console.log(`SEO pre-render complete (${ROUTES.length} routes, sitemap.xml, robots.txt).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
