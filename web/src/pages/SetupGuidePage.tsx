import React from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  ExternalLink,
  FolderOpen,
  Monitor,
  ShieldCheck,
} from 'lucide-react';
import { RELEASES_URL, REPO_URL, ReleaseMeta, SETUP_STEPS } from '../data/siteData';

interface SetupGuidePageProps {
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
}

export const SetupGuidePage: React.FC<SetupGuidePageProps> = ({ release, onNavigate }) => {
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
            <span>Setup Guide</span>
          </nav>
          <h1>Setup &amp; Account Onboarding Guide</h1>
          <p>
            Install Riot Account Switcher on Windows 10 or 11, save your first League of Legends
            or Riot Client account, and pin one-click desktop shortcuts.
          </p>
        </div>
      </section>

      <section className="prose-section">
        <div className="container">
          <div className="prose-stack">
            <article className="prose-card">
              <h2>System Requirements &amp; Quick Download</h2>
              <ul>
                <li>
                  <strong>Operating System:</strong> Windows 10 or Windows 11 (64-bit) with
                  Microsoft Edge WebView2 (pre-installed on modern Windows builds).
                </li>
                <li>
                  <strong>Riot Client:</strong> Official Riot Client and/or League of Legends
                  installed at default or custom path (auto-detected, or configurable inside App
                  Settings).
                </li>
              </ul>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
                <a className="btn btn-primary" href={release.downloadUrl}>
                  <Download size={16} />
                  Download {release.version} Setup ({release.sizeLabel})
                </a>
                <a
                  className="btn"
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Browse All Releases
                  <ExternalLink size={15} />
                </a>
              </div>
            </article>

            {SETUP_STEPS.map((step, index) => (
              <article key={step.title} className="step-card">
                <div className="step-num">{index + 1}</div>
                <div>
                  <h2>{step.title}</h2>
                  <p>{step.detail}</p>
                </div>
              </article>
            ))}

            <article className="prose-card">
              <h2>
                <Monitor size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
                Creating &amp; Customizing Desktop Shortcuts
              </h2>
              <p>
                Every account card features a <strong>Desktop Shortcut</strong> action. Clicking it
                places a Windows <code className="code-inline">.lnk</code> shortcut on your Desktop
                named strictly after your chosen profile label—for example{' '}
                <code className="code-inline">Main Challenger.lnk</code> or{' '}
                <code className="code-inline">SoloQ Smurf.lnk</code>.
              </p>
              <ul>
                <li>
                  <strong>Launch Mode Toggle:</strong> Per account, choose whether switching boots{' '}
                  <strong>League of Legends</strong> directly or opens the general{' '}
                  <strong>Riot Client</strong> (great if you also play VALORANT or TFT).
                </li>
                <li>
                  <strong>Headless Switching:</strong> Shortcut launches run with{' '}
                  <code className="code-inline">--switch &quot;&lt;id&gt;&quot;</code> so no
                  switcher window pops up before your game opens.
                </li>
              </ul>
            </article>

            <article className="prose-card">
              <h2>
                <AlertTriangle
                  size={18}
                  style={{ verticalAlign: 'text-bottom', marginRight: '8px', color: '#c8aa6e' }}
                />
                Troubleshooting Windows SmartScreen &amp; Active Games
              </h2>
              <ul>
                <li>
                  <strong>Windows SmartScreen warning on installer:</strong> Unsigned or newly
                  published open-source executables initially show &quot;Windows protected your
                  PC&quot;. Click <strong>More info</strong> → <strong>Run anyway</strong>, or
                  verify checksums / build locally from{' '}
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
                  >
                    GitHub source
                  </a>
                  .
                </li>
                <li>
                  <strong>&quot;Exit your active League match first&quot;:</strong> Vanguard locks
                  the active match executable while in-game. Close the match normally, then click
                  Switch again.
                </li>
                <li>
                  <strong>Saved session asks for login again:</strong> If Riot expired a refresh
                  token (or you clicked Sign Out inside Riot Client instead of closing it), re-save
                  that account using the app&apos;s refresh flow with &quot;Stay signed in&quot;
                  checked.
                </li>
              </ul>
            </article>

            <article className="prose-card">
              <h2>
                <FolderOpen size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
                Backups &amp; Data Folder Location
              </h2>
              <p>
                All profiles, custom icons, and settings live inside{' '}
                <code className="code-inline">%AppData%\RiotAccSwitcher\</code> (containing{' '}
                <code className="code-inline">accounts.json</code>,{' '}
                <code className="code-inline">accounts\</code>, and{' '}
                <code className="code-inline">icons\</code>). Installing updates or switching
                between v1.0.x and v1.1.0+ preserves this folder automatically.
              </p>
            </article>

            <article className="prose-card">
              <h2>
                <ShieldCheck
                  size={18}
                  style={{ verticalAlign: 'text-bottom', marginRight: '8px', color: '#0ac8b9' }}
                />
                Need More Answers?
              </h2>
              <p>
                Check the{' '}
                <a
                  href="/faq/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/faq/');
                  }}
                  style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
                >
                  Frequently Asked Questions
                </a>{' '}
                or inspect how local data is handled in our{' '}
                <a
                  href="/privacy-policy/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy-policy/');
                  }}
                  style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
                >
                  Privacy Policy
                </a>
                .
              </p>
            </article>
          </div>
        </div>
      </section>
    </>
  );
};
