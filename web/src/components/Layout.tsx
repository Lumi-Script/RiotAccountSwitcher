import React, { useState } from 'react';
import { Download, Github, Menu, X } from 'lucide-react';
import { getRankDataUrl } from '../data/rankEmblems';
import {
  FALLBACK_INSTALLER_URL,
  FALLBACK_VERSION,
  RELEASES_URL,
  REPO_URL,
  type ReleaseMeta,
} from '../data/siteData';
import { ROUTES, type RouteId } from '../seo/routes';

interface LayoutProps {
  currentRoute: RouteId;
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  currentRoute,
  release,
  onNavigate,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const navRoutes = ROUTES.filter((r) =>
    ['home', 'features', 'setup-guide', 'faq', 'changelog'].includes(r.id)
  );

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(path);
  };

  return (
    <>
      <header className="site-header">
        <div className="container nav-inner">
          <a
            href="/"
            className="brand-link"
            onClick={(e) => handleLinkClick(e, '/')}
          >
            <img src={getRankDataUrl('challenger')} alt="Riot Account Switcher Logo" />
            <span>Riot Account Switcher</span>
          </a>

          <nav className="nav-links" aria-label="Primary Navigation">
            {navRoutes.map((r) => (
              <a
                key={r.id}
                href={r.path}
                className={`nav-link ${currentRoute === r.id ? 'active' : ''}`}
                onClick={(e) => handleLinkClick(e, r.path)}
              >
                {r.navLabel}
              </a>
            ))}
          </nav>

          <div className="nav-cta-group">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sm"
            >
              <Github size={15} />
              Source
            </a>
            <a
              href={release.downloadUrl || FALLBACK_INSTALLER_URL}
              className="btn btn-primary btn-sm"
            >
              <Download size={15} />
              Download {release.version || FALLBACK_VERSION}
            </a>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
          {ROUTES.map((r) => (
            <a
              key={r.id}
              href={r.path}
              className={`nav-link ${currentRoute === r.id ? 'active' : ''}`}
              onClick={(e) => handleLinkClick(e, r.path)}
            >
              {r.navLabel}
            </a>
          ))}
          <a
            href={release.downloadUrl || FALLBACK_INSTALLER_URL}
            className="btn btn-primary btn-sm"
            style={{ marginTop: 8 }}
          >
            <Download size={15} />
            Download {release.version || FALLBACK_VERSION}
          </a>
        </div>
      </header>

      <main>{children}</main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand-link" style={{ marginBottom: 10 }}>
                <img src={getRankDataUrl('challenger')} alt="Riot Account Switcher" />
                <span>Riot Account Switcher</span>
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 360 }}>
                Lightweight, open-source Windows account switcher for Riot Games and League
                of Legends. Built with Rust, Tauri v2 WebView2, React, and TypeScript.
              </p>
            </div>

            <div>
              <div className="footer-heading">Documentation</div>
              <div className="footer-links">
                <a href="/" onClick={(e) => handleLinkClick(e, '/')}>
                  Home
                </a>
                <a href="/features/" onClick={(e) => handleLinkClick(e, '/features/')}>
                  Features &amp; Architecture
                </a>
                <a
                  href="/setup-guide/"
                  onClick={(e) => handleLinkClick(e, '/setup-guide/')}
                >
                  Setup &amp; Usage Guide
                </a>
                <a href="/faq/" onClick={(e) => handleLinkClick(e, '/faq/')}>
                  FAQ
                </a>
                <a href="/changelog/" onClick={(e) => handleLinkClick(e, '/changelog/')}>
                  Releases &amp; Changelog
                </a>
              </div>
            </div>

            <div>
              <div className="footer-heading">Project &amp; Legal</div>
              <div className="footer-links">
                <a
                  href="/privacy-policy/"
                  onClick={(e) => handleLinkClick(e, '/privacy-policy/')}
                >
                  Privacy Policy
                </a>
                <a href="/terms/" onClick={(e) => handleLinkClick(e, '/terms/')}>
                  Terms &amp; Security
                </a>
                <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
                  GitHub Releases
                </a>
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  GitHub Source Code
                </a>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <p>
              MIT Licensed Open Source Software by Lumi-Script. Free code signing
              integration ready via SignPath.io / SignPath Foundation.
            </p>
            <p>
              Riot Account Switcher isn&apos;t endorsed by Riot Games and doesn&apos;t
              reflect the views or opinions of Riot Games or anyone officially involved in
              producing or managing Riot Games properties. Riot Games and League of Legends
              are trademarks or registered trademarks of Riot Games, Inc.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
};
