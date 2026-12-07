import React from 'react';
import { ChevronRight, Download, ExternalLink, History } from 'lucide-react';
import { RELEASE_HISTORY, RELEASES_URL, REPO_URL, ReleaseMeta } from '../data/siteData';

interface ChangelogPageProps {
  release: ReleaseMeta;
  onNavigate: (path: string) => void;
}

function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const ChangelogPage: React.FC<ChangelogPageProps> = ({ release, onNavigate }) => {
  const publishedDate = formatDate(release.publishedAt);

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
            <span>Changelog &amp; Releases</span>
          </nav>
          <h1>Releases &amp; Changelog</h1>
          <p>
            Version history, Windows installer downloads, and release highlights synced with{' '}
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
            >
              GitHub Releases
            </a>
            .
          </p>
        </div>
      </section>

      <section className="prose-section">
        <div className="container">
          <div className="prose-stack">
            <article className="cta-banner" style={{ padding: '24px' }}>
              <div>
                <div className="section-eyebrow">Latest GitHub Release</div>
                <h2 style={{ marginTop: '4px' }}>
                  {release.version} ({release.sizeLabel})
                </h2>
                <p>
                  {publishedDate ? `Published ${publishedDate} • ` : ''}Direct Windows x64 NSIS
                  installer hosted on GitHub Releases.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <a className="btn btn-primary" href={release.downloadUrl}>
                  <Download size={16} />
                  Download Setup
                </a>
                <a
                  className="btn"
                  href={release.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Release Notes
                  <ExternalLink size={15} />
                </a>
              </div>
            </article>

            {RELEASE_HISTORY.map((entry) => {
              const entryDate = formatDate(entry.publishedAt);
              return (
                <article key={entry.version} className="prose-card">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                      marginBottom: '8px',
                    }}
                  >
                    <h2 style={{ marginBottom: 0 }}>
                      <History size={18} style={{ verticalAlign: 'text-bottom', marginRight: '8px' }} />
                      {entry.version}
                    </h2>
                    <span className="pill">
                      {entry.tag}
                      {entryDate ? ` • ${entryDate}` : ''}
                    </span>
                  </div>
                  <p style={{ marginBottom: entry.highlights.length > 0 ? '10px' : 0 }}>
                    {entry.summary}
                  </p>
                  {entry.highlights.length > 0 ? (
                    <ul>
                      {entry.highlights.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  ) : null}
                  <div style={{ marginTop: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {entry.downloadUrl ? (
                      <a className="btn btn-primary btn-sm" href={entry.downloadUrl}>
                        <Download size={13} />
                        Download {entry.version}
                        {entry.sizeLabel ? ` (${entry.sizeLabel})` : ''}
                      </a>
                    ) : null}
                    <a
                      className="btn btn-sm"
                      href={entry.releaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View {entry.version} on GitHub
                      <ExternalLink size={13} />
                    </a>
                  </div>
                </article>
              );
            })}

            <article className="prose-card">
              <h2>Full Git Commit History</h2>
              <p>
                Every release binary is compiled directly from public commits via GitHub Actions.
                Inspect tags, workflow definitions, and diffs at{' '}
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--hex-cyan-bright)', textDecoration: 'underline' }}
                >
                  github.com/Lumi-Script/RiotAccountSwitcher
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
