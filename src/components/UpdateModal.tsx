import React, { useState } from 'react';
import {
  ArrowRight,
  Download,
  ExternalLink,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type { UpdateDownloadProgress, UpdateInfo } from '../shared/types';

interface UpdateModalProps {
  info: UpdateInfo;
  progress: UpdateDownloadProgress | null;
  onClose: () => void;
  onInstall: (info: UpdateInfo) => Promise<void>;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  info,
  progress,
  onClose,
  onInstall,
}) => {
  const [starting, setStarting] = useState(false);

  const isBusy =
    starting ||
    progress?.phase === 'downloading' ||
    progress?.phase === 'launching';

  const handleUpdateClick = async () => {
    if (!info.installerUrl) {
      await window.riotSwitcher.openExternalUrl(info.releaseUrl);
      return;
    }
    setStarting(true);
    try {
      await onInstall(info);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-panel update-modal">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="update-icon-badge">
              <Sparkles size={18} color="#82fff3" />
            </div>
            <div>
              <h3>Update Available</h3>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                {info.releaseName}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="win-btn"
            onClick={onClose}
            disabled={isBusy}
            title="Dismiss"
          >
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="update-version-banner">
            <div className="version-chip current">v{info.currentVersion}</div>
            <ArrowRight size={16} color="var(--gold-primary)" />
            <div className="version-chip latest">v{info.latestVersion}</div>
            <div style={{ flex: 1 }} />
            {info.installerSize ? (
              <span className="badge badge-region">{formatBytes(info.installerSize)}</span>
            ) : null}
          </div>

          <div className="field">
            <label>Changes (Tag {info.tagName})</label>
            <div className="tag-notes-box">{info.tagNotes}</div>
          </div>

          {progress && (
            <div className="update-progress-wrap">
              <div className="update-progress-header">
                <span>
                  {progress.phase === 'launching'
                    ? 'Launching installer...'
                    : progress.phase === 'error'
                      ? progress.message || 'Download failed'
                      : `Downloading ${info.installerName || 'installer'}...`}
                </span>
                {progress.phase === 'downloading' && (
                  <span>
                    {progress.percent}%
                    {progress.totalBytes > 0
                      ? ` (${formatBytes(progress.downloadedBytes)} / ${formatBytes(progress.totalBytes)})`
                      : ''}
                  </span>
                )}
              </div>
              {progress.phase !== 'error' && (
                <div className="update-progress-track">
                  <div
                    className="update-progress-fill"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn"
            disabled={isBusy}
            onClick={() => void window.riotSwitcher.openExternalUrl(info.releaseUrl)}
          >
            <ExternalLink size={14} />
            View on GitHub
          </button>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose} disabled={isBusy}>
              Later
            </button>
            <button
              type="button"
              className="btn btn-cyan"
              disabled={isBusy}
              onClick={handleUpdateClick}
            >
              {isBusy ? (
                <Loader2 size={15} className="spin" />
              ) : (
                <Download size={15} />
              )}
              {isBusy
                ? progress?.phase === 'launching'
                  ? 'Launching...'
                  : 'Downloading...'
                : info.installerUrl
                  ? 'Update & Install'
                  : 'Download Release'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
