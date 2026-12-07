import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Download, ExternalLink } from 'lucide-react';
import { FAQ_ITEMS, REPO_URL, ReleaseMeta } from '../data/siteData';

interface FaqPageProps {
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
}

export const FaqPage: React.FC<FaqPageProps> = ({ release, onNavigate }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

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
            <span>FAQ</span>
          </nav>
          <h1>Frequently Asked Questions</h1>
          <p>
            Everything you need to know about security, Riot Vanguard compatibility, local token
            storage, SmartScreen, and desktop shortcuts.
          </p>
        </div>
      </section>

      <section className="prose-section">
        <div className="container">
          <div className="prose-stack">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <article key={item.q} className="prose-card" style={{ padding: 0, overflow: 'hidden' }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      padding: '20px 24px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'var(--gold-bright)',
                      fontSize: '17px',
                      fontWeight: 700,
                      fontFamily: 'inherit',
                    }}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        flexShrink: 0,
                        color: 'var(--gold-primary)',
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.16s ease',
                      }}
                    />
                  </button>
                  {isOpen ? (
                    <div style={{ padding: '0 24px 20px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <p style={{ paddingTop: '14px' }}>{item.a}</p>
                    </div>
                  ) : null}
                </article>
              );
            })}

            <div className="cta-banner" style={{ marginTop: '12px' }}>
              <div>
                <h2>Still have a question or bug report?</h2>
                <p>Open an issue on GitHub or grab the latest release installer.</p>
              </div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <a className="btn btn-primary" href={release.downloadUrl}>
                  <Download size={16} />
                  Download {release.version}
                </a>
                <a
                  className="btn"
                  href={`${REPO_URL}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub Issues
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
