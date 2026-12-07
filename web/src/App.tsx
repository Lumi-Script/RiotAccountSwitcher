import React, { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import {
  FALLBACK_INSTALLER_SIZE,
  FALLBACK_INSTALLER_URL,
  FALLBACK_RELEASE,
  LATEST_RELEASE_API,
  RELEASES_URL,
  ReleaseMeta,
} from './data/siteData';
import { ChangelogPage } from './pages/ChangelogPage';
import { FaqPage } from './pages/FaqPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { HomePage } from './pages/HomePage';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { SetupGuidePage } from './pages/SetupGuidePage';
import { TermsPage } from './pages/TermsPage';
import { getRouteByPath, normalizePathname } from './seo/routes';

interface AppProps {
  initialPath?: string;
}

interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubAsset[];
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return FALLBACK_INSTALLER_SIZE;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const App: React.FC<AppProps> = ({ initialPath }) => {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePathname(
      initialPath ?? (typeof window !== 'undefined' ? window.location.pathname : '/'),
    ),
  );

  const [release, setRelease] = useState<ReleaseMeta>(FALLBACK_RELEASE);

  const route = getRouteByPath(pathname);

  const onNavigate = useCallback((nextPath: string) => {
    const normalized = normalizePathname(nextPath);
    if (typeof window !== 'undefined') {
      if (normalizePathname(window.location.pathname) !== normalized) {
        window.history.pushState({}, '', normalized);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setPathname(normalized);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = route.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', route.description);
    }
    const canonEl = document.querySelector('link[rel="canonical"]');
    if (canonEl) {
      const origin = window.location.origin;
      canonEl.setAttribute('href', `${origin}${route.path}`);
    }
  }, [route]);

  useEffect(() => {
    let active = true;
    fetch(LATEST_RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } })
      .then((res) => (res.ok ? (res.json() as Promise<GitHubReleaseResponse>) : null))
      .then((data) => {
        if (!active || !data?.tag_name) return;
        const setupExe = data.assets?.find(
          (a) => a.name.toLowerCase().endsWith('.exe') && a.name.toLowerCase().includes('setup'),
        ) ?? data.assets?.find((a) => a.name.toLowerCase().endsWith('.exe'));

        setRelease({
          version: data.tag_name,
          downloadUrl: setupExe?.browser_download_url ?? data.html_url ?? FALLBACK_INSTALLER_URL,
          releaseUrl: data.html_url ?? RELEASES_URL,
          sizeLabel: setupExe ? formatMb(setupExe.size) : FALLBACK_INSTALLER_SIZE,
          publishedAt: data.published_at,
        });
      })
      .catch(() => {
        // Keep static fallback release metadata if offline or rate-limited
      });
    return () => {
      active = false;
    };
  }, []);

  const renderPage = () => {
    switch (route.id) {
      case 'features':
        return <FeaturesPage release={release} onNavigate={onNavigate} />;
      case 'setup-guide':
        return <SetupGuidePage release={release} onNavigate={onNavigate} />;
      case 'faq':
        return <FaqPage release={release} onNavigate={onNavigate} />;
      case 'changelog':
        return <ChangelogPage release={release} onNavigate={onNavigate} />;
      case 'privacy-policy':
        return <PrivacyPolicyPage onNavigate={onNavigate} />;
      case 'terms':
        return <TermsPage onNavigate={onNavigate} />;
      case 'home':
      default:
        return <HomePage release={release} onNavigate={onNavigate} />;
    }
  };

  return (
    <Layout currentRoute={route.id} release={release} onNavigate={onNavigate}>
      {renderPage()}
    </Layout>
  );
};

export default App;
