import React, { useState } from 'react';
import { FolderOpen, RefreshCw, Search, X } from 'lucide-react';
import type { AppSettings, LaunchTarget, RankEmblemGame } from '../shared/types';

interface SettingsModalProps {
  settings: AppSettings;
  dataDir: string;
  appVersion: string;
  checkingUpdates: boolean;
  onCheckUpdates: () => Promise<void>;
  onClose: () => void;
  onSave: (partial: Partial<AppSettings>) => Promise<void>;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  dataDir,
  appVersion,
  checkingUpdates,
  onCheckUpdates,
  onClose,
  onSave,
}) => {
  const [riotClientPath, setRiotClientPath] = useState(settings.riotClientPath);
  const [defaultLaunchTarget, setDefaultLaunchTarget] = useState<LaunchTarget>(
    settings.defaultLaunchTarget
  );
  const [closeAppOnSwitch, setCloseAppOnSwitch] = useState(settings.closeAppOnSwitch);
  const [syncOutgoingTokens, setSyncOutgoingTokens] = useState(settings.syncOutgoingTokens);
  const [killValorantAndLoR, setKillValorantAndLoR] = useState(settings.killValorantAndLoR);
  const [autoCheckUpdates, setAutoCheckUpdates] = useState(settings.autoCheckUpdates);
  const [rankEmblemGame, setRankEmblemGame] = useState<RankEmblemGame>(
    settings.rankEmblemGame ?? 'league'
  );

  const handleBrowse = async () => {
    const selected = await window.riotSwitcher.browseRiotExe();
    if (selected) setRiotClientPath(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave({
      riotClientPath,
      defaultLaunchTarget,
      closeAppOnSwitch,
      syncOutgoingTokens,
      killValorantAndLoR,
      autoCheckUpdates,
      rankEmblemGame,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <form className="modal-panel" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3>Switcher Settings</h3>
          <button type="button" className="win-btn" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="field">
            <label htmlFor="riot-exe-path">RiotClientServices.exe Path</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="riot-exe-path"
                className="input"
                type="text"
                value={riotClientPath}
                onChange={(e) => setRiotClientPath(e.target.value)}
                placeholder="C:\Riot Games\Riot Client\RiotClientServices.exe"
              />
              <button type="button" className="btn" onClick={handleBrowse}>
                <Search size={14} />
                Browse
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="default-launch">Default Launch Behavior for New Accounts</label>
            <select
              id="default-launch"
              className="select"
              value={defaultLaunchTarget}
              onChange={(e) => setDefaultLaunchTarget(e.target.value as LaunchTarget)}
            >
              <option value="league">Launch League of Legends Directly</option>
              <option value="riot">Launch Riot Client</option>
            </select>
          </div>

          <div className="toggle-row">
            <div className="toggle-info">
              <strong>Ranked Emblems</strong>
              <span>
                Choose which game&apos;s ranked emblems appear in the account logo picker.
              </span>
            </div>
            <div className="segmented-control" role="radiogroup" aria-label="Ranked Emblems">
              {(['league', 'valorant', 'both'] as RankEmblemGame[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={rankEmblemGame === option}
                  className={`segmented-btn ${rankEmblemGame === option ? 'active' : ''}`}
                  onClick={() => setRankEmblemGame(option)}
                >
                  {option === 'league'
                    ? 'League'
                    : option === 'valorant'
                      ? 'Valorant'
                      : 'Both'}
                </button>
              ))}
            </div>
          </div>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div className="toggle-info">
              <strong>Sync Outgoing Session Tokens</strong>
              <span>
                Updates the outgoing account&apos;s saved tokens before switching so &quot;Stay
                signed in&quot; sessions stay fresh.
              </span>
            </div>
            <input
              type="checkbox"
              checked={syncOutgoingTokens}
              onChange={(e) => setSyncOutgoingTokens(e.target.checked)}
            />
          </label>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div className="toggle-info">
              <strong>Close All Riot Games (Including Valorant &amp; LoR)</strong>
              <span>
                Ensures no background Riot processes hold locks on RiotGamesPrivateSettings.yaml.
              </span>
            </div>
            <input
              type="checkbox"
              checked={killValorantAndLoR}
              onChange={(e) => setKillValorantAndLoR(e.target.checked)}
            />
          </label>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div className="toggle-info">
              <strong>Close Switcher After Switching</strong>
              <span>Automatically closes this window once the Riot Client launches.</span>
            </div>
            <input
              type="checkbox"
              checked={closeAppOnSwitch}
              onChange={(e) => setCloseAppOnSwitch(e.target.checked)}
            />
          </label>

          <label className="toggle-row" style={{ cursor: 'pointer' }}>
            <div className="toggle-info">
              <strong>Automatically Check for Updates on Launch</strong>
              <span>
                Prompts with version details and tag notes when opened directly.
              </span>
            </div>
            <input
              type="checkbox"
              checked={autoCheckUpdates}
              onChange={(e) => setAutoCheckUpdates(e.target.checked)}
            />
          </label>

          <div className="toggle-row">
            <div className="toggle-info">
              <strong>Storage Directory</strong>
              <span>{dataDir}</span>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => window.riotSwitcher.openDataFolder()}
            >
              <FolderOpen size={14} />
              Open Folder
            </button>
          </div>

          <div className="toggle-row">
            <div className="toggle-info">
              <strong>App Version (v{appVersion})</strong>
              <span>Check GitHub releases and git tag notes for newer versions.</span>
            </div>
            <button
              type="button"
              className="btn btn-cyan"
              disabled={checkingUpdates}
              onClick={() => void onCheckUpdates()}
            >
              <RefreshCw size={14} className={checkingUpdates ? 'spin' : ''} />
              {checkingUpdates ? 'Checking...' : 'Check for Updates'}
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
};
