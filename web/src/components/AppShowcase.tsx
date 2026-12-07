import React, { useState } from 'react';
import { Check, MonitorUp, Play } from 'lucide-react';
import { getRankDataUrl, type RankId } from '../data/rankEmblems';

interface DemoAccount {
  id: string;
  name: string;
  riotId: string;
  region: string;
  rank: RankId;
  target: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: 'main',
    name: 'Main Challenger',
    riotId: 'KaisaMains#OCE',
    region: 'OC1',
    rank: 'challenger',
    target: 'League of Legends',
  },
  {
    id: 'smurf',
    name: 'SoloQ Smurf',
    riotId: 'DriftBlade#NA1',
    region: 'NA1',
    rank: 'diamond',
    target: 'League of Legends',
  },
  {
    id: 'duo',
    name: 'Flex & ARAM',
    riotId: 'HexCore#EUW',
    region: 'EUW1',
    rank: 'emerald',
    target: 'Riot Client',
  },
];

export const AppShowcase: React.FC = () => {
  const [activeId, setActiveId] = useState('main');
  const activeAccount =
    DEMO_ACCOUNTS.find((a) => a.id === activeId) ?? DEMO_ACCOUNTS[0];

  return (
    <div className="preview-shell" aria-label="Interactive Riot Account Switcher Preview">
      <div className="preview-titlebar">
        <span>Riot Account Switcher</span>
        <div className="preview-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>

      <div className="preview-body">
        <div className="preview-status">
          <span>
            <span className="preview-dot" />
            Live Session:{' '}
            <strong style={{ color: 'var(--gold-bright)' }}>
              {activeAccount.riotId}
            </strong>{' '}
            • {activeAccount.region}
          </span>
          <span style={{ color: 'var(--hex-cyan-bright)', fontWeight: 600 }}>
            Ready
          </span>
        </div>

        {DEMO_ACCOUNTS.map((acc) => {
          const isActive = acc.id === activeId;
          return (
            <div
              key={acc.id}
              className={`preview-card ${isActive ? 'active' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => setActiveId(acc.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveId(acc.id);
                }
              }}
            >
              <img src={getRankDataUrl(acc.rank)} alt={`${acc.name} rank icon`} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: 'var(--gold-bright)', fontSize: 14.5 }}>
                    {acc.name}
                  </strong>
                  {isActive && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: 'rgba(10, 200, 185, 0.18)',
                        color: '#82fff3',
                        border: '1px solid rgba(10, 200, 185, 0.45)',
                      }}
                    >
                      <Check size={10} /> Active
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {acc.riotId} • {acc.region} • Opens {acc.target}
                </div>
              </div>
              <span
                className="btn btn-primary btn-sm"
                style={{ pointerEvents: 'none', padding: '6px 11px', fontSize: 12 }}
              >
                <Play size={12} fill="currentColor" />
                Switch
              </span>
            </div>
          );
        })}

        <div className="preview-shortcut-tip">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <MonitorUp size={15} color="var(--gold-primary)" />
            Desktop shortcut created:
          </span>
          <code className="code-inline">{activeAccount.name}.lnk</code>
        </div>
      </div>
    </div>
  );
};
