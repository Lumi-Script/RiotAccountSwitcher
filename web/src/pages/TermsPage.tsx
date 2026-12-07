import React from 'react';
import { ChevronRight, Code2, Scale, ShieldCheck } from 'lucide-react';
import { REPO_URL } from '../data/siteData';

interface TermsPageProps {
  onNavigate: (path: string) => void;
}

export const TermsPage: React.FC<TermsPageProps> = ({ onNavigate }) => {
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
            <span>Terms &amp; Security</span>
          </nav>
          <h1>Terms of Use &amp; Security</h1>
          <p>
            Open-source MIT licensing, reproducible GitHub Actions builds, code-signing notes, and
            Riot Games non-affiliation disclaimer.
          </p>
        </div>
      </section>

      <section className="prose-section">
        <div className="container">
          <div className="prose-stack">
            <article className="prose-card">
              <h2>
                <Scale size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
                MIT Open-Source License
              </h2>
              <p>
                Riot Account Switcher is free, open-source software released under the{' '}
                <strong>MIT License</strong>. You may inspect, audit, modify, and compile the
                application from source without restrictions. Software and documentation are
                provided &quot;as is&quot;, without warranty of any kind.
              </p>
            </article>

            <article className="prose-card">
              <h2>
                <ShieldCheck
                  size={18}
                  style={{ verticalAlign: 'text-bottom', marginRight: '8px', color: '#0ac8b9' }}
                />
                Security &amp; Vanguard Boundaries
              </h2>
              <ul>
                <li>
                  Riot Account Switcher operates strictly outside active game processes. It never
                  hooks, injects into, reads memory from, or alters Riot Vanguard or League of
                  Legends binaries.
                </li>
                <li>
                  Only install official releases downloaded from{' '}
                  <a
                    href={`${REPO_URL}/releases`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
                  >
                    github.com/Lumi-Script/RiotAccountSwitcher/releases
                  </a>{' '}
                  or binaries compiled directly by yourself from source.
                </li>
                <li>
                  Keep backups of any important local session state before upgrading or moving PCs,
                  and never share your <code className="code-inline">%AppData%\RiotAccSwitcher\accounts\</code>{' '}
                  directory with untrusted parties because it contains active Riot Client session
                  cookies.
                </li>
              </ul>
            </article>

            <article className="prose-card">
              <h2>
                <Code2 size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
                Reproducible Builds &amp; Code Signing
              </h2>
              <p>
                Release installers are produced automatically via GitHub Actions workflows defined in
                the repository. Free open-source Windows code signing support may be provided via
                SignPath.io using certificates issued by the SignPath Foundation.
              </p>
            </article>

            <article className="prose-card">
              <h2>Riot Games Legal Disclaimer</h2>
              <p>
                Riot Account Switcher is not endorsed by Riot Games and does not reflect the views
                or opinions of Riot Games or anyone officially involved in producing or managing Riot
                Games properties. Riot Games, League of Legends, VALORANT, Teamfight Tactics, and all
                associated trademarks are the property of Riot Games, Inc.
              </p>
            </article>
          </div>
        </div>
      </section>
    </>
  );
};
