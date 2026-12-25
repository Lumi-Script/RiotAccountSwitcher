import React, { useState } from 'react';
import {
  Check,
  MonitorUp,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { RANK_MAP } from '../shared/ranks';
import type { AccountProfile, LaunchTarget } from '../shared/types';
import { LogoBadge } from './LogoBadge';

interface AccountCardProps {
  account: AccountProfile;
  isActive: boolean;
  canSyncLive: boolean;
  busy: boolean;
  onSwitch: (account: AccountProfile, target?: LaunchTarget) => void;
  onEdit: (account: AccountProfile) => void;
  onDelete: (account: AccountProfile) => void;
  onCreateShortcut: (account: AccountProfile) => void;
  onSyncLive: (account: AccountProfile) => void;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Never used';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const AccountCard: React.FC<AccountCardProps> = ({
  account,
  isActive,
  canSyncLive,
  busy,
  onSwitch,
  onEdit,
  onDelete,
  onCreateShortcut,
  onSyncLive,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rankMeta =
    account.logo.type === 'rank' ? RANK_MAP[account.logo.rank] : undefined;
  const logoLabel = rankMeta
    ? rankMeta.game === 'valorant'
      ? `${rankMeta.label} (Valorant)`
      : rankMeta.label
    : 'Custom Logo';

  return (
    <div className={`account-card ${isActive ? 'active' : ''}`}>
      <div className="card-top">
        <LogoBadge logo={account.logo} alt={account.displayName} size={62} />
        <div className="card-identity">
          <div className="card-name-row">
            <div className="card-name" title={account.displayName}>
              {account.displayName}
            </div>
            {isActive && (
              <span className="badge badge-active">
                <Check size={10} /> Active
              </span>
            )}
          </div>

          <div className="card-sub">
            {account.riotId && <span>{account.riotId}</span>}
            {account.region && <span className="badge badge-region">{account.region}</span>}
          </div>

          {account.notes ? (
            <div className="card-notes" title={account.notes}>
              {account.notes}
            </div>
          ) : (
            <div className="card-notes">
              {logoLabel} • Opens{' '}
              {account.launchTarget === 'league' ? 'League of Legends' : 'Riot Client'}
            </div>
          )}
        </div>
      </div>

      <div className="card-meta-row">
        <span>Last used: {formatRelativeTime(account.lastUsedAt)}</span>
        <span>{account.shortcutPath ? 'Desktop shortcut ready' : 'No shortcut yet'}</span>
      </div>

      <div className="card-actions">
        <button
          type="button"
          className="btn btn-primary switch-btn"
          disabled={busy}
          onClick={() => onSwitch(account)}
          title={`Close Riot/League, swap session to ${account.displayName}, and launch`}
        >
          <Play size={14} fill="currentColor" />
          Switch & Launch
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={busy}
          onClick={() => onCreateShortcut(account)}
          title={`Create Desktop Shortcut named "${account.displayName}" using this logo`}
        >
          <MonitorUp size={15} />
        </button>

        <button
          type="button"
          className="btn btn-icon"
          disabled={busy}
          onClick={() => onEdit(account)}
          title="Edit account name & logo"
        >
          <Pencil size={15} />
        </button>

        {canSyncLive && (
          <button
            type="button"
            className="btn btn-icon"
            disabled={busy}
            onClick={() => onSyncLive(account)}
            title="Sync current live Riot tokens into this account"
          >
            <RefreshCw size={15} />
          </button>
        )}

        {confirmDelete ? (
          <button
            type="button"
            className="btn btn-danger"
            disabled={busy}
            onClick={() => {
              setConfirmDelete(false);
              onDelete(account);
            }}
            onMouseLeave={() => setConfirmDelete(false)}
            style={{ padding: '0 10px', fontSize: 12 }}
            title="Click again to confirm deletion"
          >
            Confirm
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-icon btn-danger"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            title="Delete saved account"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
};
