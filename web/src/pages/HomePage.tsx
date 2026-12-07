import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  Image,
  Lock,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { AppShowcase } from '../components/AppShowcase';
import { RANKS, getRankDataUrl } from '../data/rankEmblems';
import { FAQ_ITEMS, RELEASES_URL, REPO_URL, ReleaseMeta, SETUP_STEPS } from '../data/siteData';

interface HomePageProps {
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
}

const FEATURES = [
  {
    icon: Zap,
    title: 'Instant Session Swapping',
    description:
      'Switch between saved Riot Games & League of Legends profiles in seconds without retyping credentials or re-entering 2FA codes.',
  },
  {
    icon: Monitor,
    title: 'Direct Desktop Shortcuts',
    description:
      'Pin any account to your Desktop as <AccountName>.lnk. Double-click to silently swap tokens and boot straight into League or Riot Client.',
  },
  {
    icon: Image,
    title: '11 Rank Emblems & Custom Logos',
    description:
      'Includes crisp Hextech rank crests from Unranked through Challenger, plus custom PNG, JPG, SVG, WebP, or ICO icon conversion.',
  },
  {
    icon: Lock,
    title: 'Zero Password Storage',
    description:
      'Your password never touches our app. It simply snapshots local Riot Client "Stay signed in" session files inside %AppData%\\RiotAccSwitcher.',
  },
  {
    icon: ShieldCheck,
    title: 'Vanguard-Aware Closer',
    description:
      'Gracefully shuts down League & Riot processes via lockfile HTTP quit and WM_CLOSE before swapping, aborting safely if a match is active.',
  },
  {
    icon: Cpu,
    title: 'Ultra-Light Rust + WebView2',
    description:
      'Rewritten in Rust & Tauri v2 (~4.9 MB setup .exe vs 80+ MB Electron), using Windows Edge WebView2 for near-instant cold start and minimal RAM.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ release, onNavigate }) => {
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div>
              <span className="pill">
                <RefreshCw size={13} />
                {release.version} • Rust &amp; WebView2 ({release.sizeLabel})
              </span>
              <h1>
                Switch Riot &amp; League Accounts{' '}
                <span className="hero-accent">In One Click</span>
              </h1>
              <p className="hero-subtitle">
                Fast, open-source Windows account switcher for League of Legends and Riot Client.
                Zero passwords stored, custom League rank desktop shortcuts, and built-in GitHub
                updates.
              </p>

              <div className="hero-actions">
                <a className="btn btn-primary btn-lg" href={release.downloadUrl}>
                  <Download size={18} />
                  Download {release.version} (.exe)
                </a>
                <a
                  className="btn btn-cyan btn-lg"
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  All Releases
                  <ExternalLink size={16} />
                </a>
                <a
                  className="btn btn-lg"
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub Source
                </a>
              </div>

              <div className="hero-trust-row">
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#0ac8b9" />
                  MIT Open Source
                </span>
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#0ac8b9" />
                  Windows 10 &amp; 11 (x64)
                </span>
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#0ac8b9" />
                  100% Local Session Data
                </span>
              </div>
            </div>

            <AppShowcase />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Built For Multi-Account Players</div>
            <h2>Everything You Need, Without the Bloat</h2>
            <p>
              Designed from the ground up in Rust for reliability with Vanguard, crisp Hextech
              visuals, and native Windows desktop integration.
            </p>
          </div>

          <div className="grid-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article key={feat.title} className="card">
                  <div className="card-icon">
                    <Icon size={20} />
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.description}</p>
                </article>
              );
            })}
          </div>

          <div style={{ textAlign: 'center', marginTop: '28px' }}>
            <a
              className="btn"
              href="/features/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/features/');
              }}
            >
              Explore Full Architecture &amp; Features
              <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Built-In Iconography</div>
            <h2>11 Custom Hextech Rank Emblems Included</h2>
            <p>
              Assign any League rank crest to an account card and its desktop{' '}
              <code className="code-inline">.lnk</code> icon, or upload your own PNG, JPG, SVG, or
              ICO emblem.
            </p>
          </div>

          <div className="ranks-strip">
            {RANKS.map((rank) => (
              <div key={rank.id} className="rank-chip">
                <img src={getRankDataUrl(rank.id)} alt={`${rank.label} emblem`} loading="lazy" />
                <span>{rank.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">3-Minute Onboarding</div>
            <h2>How It Works</h2>
            <p>
              Keep Riot Client&apos;s official login security while eliminating repetitive manual
              sign-outs.
            </p>
          </div>

          <div className="grid-3">
            {SETUP_STEPS.slice(0, 3).map((step, index) => (
              <article key={step.title} className="card">
                <div className="step-num" style={{ marginBottom: '14px' }}>
                  {index + 1}
                </div>
                <h3>{step.title}</h3>
                <p>{step.detail}</p>
              </article>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: '28px' }}>
            <a
              className="btn btn-primary"
              href="/setup-guide/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/setup-guide/');
              }}
            >
              Read Complete Setup Guide
              <ChevronRight size={16} />
            </a>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">v1.1.0 Architecture Upgrade</div>
            <h2>Native Rust + WebView2 vs. Legacy Electron</h2>
            <p>
              The v1.1.0 rewrite delivers a 93% smaller installer and instant startup while
              preserving all existing accounts and desktop shortcuts.
            </p>
          </div>

          <div className="table-wrap">
            <table className="compare-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>v1.1.0 (Rust + Tauri v2)</th>
                  <th>v1.0.x (Legacy Electron)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Windows Installer Size</td>
                  <td>
                    <strong style={{ color: '#0ac8b9' }}>~4.9 MB</strong>
                  </td>
                  <td>~80.4 MB</td>
                </tr>
                <tr>
                  <td>Background Process Handling</td>
                  <td>Native Win32 &amp; lockfile API in Rust</td>
                  <td>Node child_process / PowerShell</td>
                </tr>
                <tr>
                  <td>Shortcut Icon Engine</td>
                  <td>Built-in SVG/Image → multi-res .ico encoder</td>
                  <td>External conversion overhead</td>
                </tr>
                <tr>
                  <td>Update Mechanism</td>
                  <td>In-app GitHub Releases checker &amp; installer</td>
                  <td>electron-updater</td>
                </tr>
                <tr>
                  <td>Account Data Compatibility</td>
                  <td>100% compatible (%AppData%\RiotAccSwitcher)</td>
                  <td>%AppData%\RiotAccSwitcher</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-eyebrow">Common Questions</div>
            <h2>Security, Vanguard &amp; Usage FAQ</h2>
          </div>

          <div className="grid-2">
            {FAQ_ITEMS.slice(0, 4).map((item) => (
              <article key={item.q} className="prose-card">
                <h3 style={{ fontSize: '16.5px', color: 'var(--gold-bright)', marginBottom: '8px' }}>
                  {item.q}
                </h3>
                <p>{item.a}</p>
              </article>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: '28px' }}>
            <a
              className="btn"
              href="/faq/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/faq/');
              }}
            >
              View All FAQs
              <ChevronRight size={15} />
            </a>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-banner">
            <div>
              <h2>Ready to skip the Riot login screen?</h2>
              <p>
                Download the {release.version} Windows installer ({release.sizeLabel}) or inspect
                the full source code on GitHub.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <a className="btn btn-primary btn-lg" href={release.downloadUrl}>
                <Download size={18} />
                Download {release.version}
              </a>
              <a
                className="btn btn-lg"
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Terminal size={17} />
                View Source on GitHub
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
