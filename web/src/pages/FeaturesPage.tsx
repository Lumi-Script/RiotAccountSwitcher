import React from 'react';
import {
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  FolderOpen,
  Image,
  Lock,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { RANKS, getRankDataUrl } from '../data/rankEmblems';
import { RELEASES_URL, REPO_URL, ReleaseMeta } from '../data/siteData';

interface FeaturesPageProps {
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
}

export const FeaturesPage: React.FC<FeaturesPageProps> = ({ release, onNavigate }) => {
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
            >
              Home
            </a>
            <ChevronRight size={14} />
            <span>Features &amp; Architecture</span>
          </nav>
          <h1>Features &amp; Rust Architecture</h1>
          <p>
            A closer look at how Riot Account Switcher swaps local Riot Client session tokens
            cleanly, manages Vanguard-protected processes, and packs an entire desktop app into ~4.9
            MB.
          </p>
        </div>
      </section>

      <section className="prose-section">
        <div className="container">
          <div className="grid-2" style={{ marginBottom: '24px' }}>
            <article className="card">
              <div className="card-icon">
                <Zap size={20} />
              </div>
              <h3>Local Session Snapshot Swapping</h3>
              <p>
                Whenever you log into the Riot Client with &quot;Stay signed in&quot; checked, Riot
                writes session cookies and settings to{' '}
                <code className="code-inline">RiotGamesPrivateSettings.yaml</code> and companion
                local storage. Riot Account Switcher copies those exact files into isolated per-ID
                folders under <code className="code-inline">%AppData%\RiotAccSwitcher\accounts\</code>{' '}
                and swaps them before booting the client.
              </p>
            </article>

            <article className="card">
              <div className="card-icon">
                <ShieldCheck size={20} />
              </div>
              <h3>Multi-Stage Process Closer</h3>
              <p>
                To avoid corrupting Riot&apos;s YAML session state, closing runs through four staged
                steps: graceful <code className="code-inline">lockfile</code> HTTP shutdown signals
                for League Client UX, <code className="code-inline">WM_CLOSE</code> window messages,
                direct Win32 termination (<code className="code-inline">taskkill /F</code>), and an
                optional elevated fallback. Active in-match League games protected by Vanguard are
                detected and never force-killed.
              </p>
            </article>

            <article className="card">
              <div className="card-icon">
                <Monitor size={20} />
              </div>
              <h3>Headless Desktop Shortcuts (.lnk)</h3>
              <p>
                Generate a Windows shortcut named strictly after any profile (e.g.{' '}
                <code className="code-inline">Main Diamond.lnk</code>) invoking{' '}
                <code className="code-inline">--switch &quot;&lt;id&gt;&quot;</code>. Double-clicking
                executes the process close, file swap, and game launch in Rust without even
                creating a visible WebView window.
              </p>
            </article>

            <article className="card">
              <div className="card-icon">
                <Image size={20} />
              </div>
              <h3>Native Rank &amp; Custom Icon Engine</h3>
              <p>
                Generates crisp Hextech rank SVGs or converts user-supplied PNG, JPG, SVG, WebP, or
                ICO images on the fly into multi-resolution Windows{' '}
                <code className="code-inline">.ico</code> files so desktop shortcuts look razor-sharp
                at every DPI scale.
              </p>
            </article>

            <article className="card">
              <div className="card-icon">
                <Lock size={20} />
              </div>
              <h3>JWT Riot ID &amp; Region Auto-Detection</h3>
              <p>
                Reads public display claims from the local Riot session token to automatically
                populate your <code className="code-inline">GameName#TAG</code> and server region
                (such as NA, EUW, KR, OCE) without calling external authentication APIs.
              </p>
            </article>

            <article className="card">
              <div className="card-icon">
                <RefreshCw size={20} />
              </div>
              <h3>Built-In GitHub Release Updater</h3>
              <p>
                Includes a toggleable in-app update banner backed by GitHub Releases. When a newer
                build ships, you can download and launch the NSIS installer directly inside the app
                or disable auto-checks for strictly offline usage.
              </p>
            </article>
          </div>

          <article className="prose-card" style={{ marginBottom: '24px' }}>
            <h2>
              <Cpu size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
              Why Tauri v2 + Rust Replaced Electron in v1.1.0
            </h2>
            <ul>
              <li>
                <strong>93% Smaller Download:</strong> Uses Windows&apos;s pre-installed Microsoft
                Edge WebView2 instead of bundling Chromium and Node.js (~4.9 MB vs ~80.4 MB).
              </li>
              <li>
                <strong>Silent CLI Shortcuts:</strong> When launched with{' '}
                <code className="code-inline">--switch</code>, the binary executes the swap in pure
                Rust before any UI window is instantiated.
              </li>
              <li>
                <strong>Full Data Continuity:</strong> Reads the exact same{' '}
                <code className="code-inline">%AppData%\RiotAccSwitcher\</code> schema as earlier
                v1.0.x builds so upgrading never loses saved accounts.
              </li>
            </ul>
          </article>

          <article className="prose-card" style={{ marginBottom: '28px' }}>
            <h2>
              <FolderOpen size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
              Included Hextech Rank Crests
            </h2>
            <p style={{ marginBottom: '16px' }}>
              All 11 League of Legends competitive rank emblems render crisply in both the switcher
              UI and Windows desktop icons:
            </p>
            <div className="ranks-strip">
              {RANKS.map((rank) => (
                <div key={rank.id} className="rank-chip">
                  <img src={getRankDataUrl(rank.id)} alt={`${rank.label} emblem`} loading="lazy" />
                  <span>{rank.label}</span>
                </div>
              ))}
            </div>
          </article>

          <div className="cta-banner">
            <div>
              <h2>Ready to try {release.version}?</h2>
              <p>
                Follow the 5-step setup guide or grab the latest installer directly from GitHub
                Releases.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <a className="btn btn-primary" href={release.downloadUrl}>
                <Download size={16} />
                Download {release.version}
              </a>
              <a
                className="btn"
                href="/setup-guide/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/setup-guide/');
                }}
              >
                Setup Guide
              </a>
              <a
                className="btn"
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub Releases
                <ExternalLink size={15} />
              </a>
              <a className="btn" href={REPO_URL} target="_blank" rel="noopener noreferrer">
                Source Code
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
