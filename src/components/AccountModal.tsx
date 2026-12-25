import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Save, X } from 'lucide-react';
import type {
  AccountLogo,
  AccountProfile,
  CustomImageInput,
  DetectedRiotSession,
  LaunchTarget,
  RankEmblemGame,
  RankTier,
} from '../shared/types';
import { LogoBadge } from './LogoBadge';
import { LogoPicker } from './LogoPicker';

interface AccountModalProps {
  mode: 'add-fresh' | 'save-current' | 'edit';
  initialAccount?: AccountProfile;
  detectedSession: DetectedRiotSession;
  defaultLaunchTarget: LaunchTarget;
  rankEmblemGame: RankEmblemGame;
  busy: boolean;
  onCancel: () => void;
  onSaveNew: (payload: {
    displayName: string;
    notes?: string;
    logo: AccountLogo;
    customImageSource?: CustomImageInput;
    launchTarget: LaunchTarget;
  }) => Promise<void>;
  onSaveEdit: (payload: {
    id: string;
    displayName: string;
    notes?: string;
    logo: AccountLogo;
    customImageSource?: CustomImageInput;
    launchTarget: LaunchTarget;
  }) => Promise<void>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  mode,
  initialAccount,
  detectedSession,
  defaultLaunchTarget,
  rankEmblemGame,
  busy,
  onCancel,
  onSaveNew,
  onSaveEdit,
}) => {
  const [displayName, setDisplayName] = useState(
    initialAccount?.displayName || detectedSession.riotId || ''
  );
  const [userEditedName, setUserEditedName] = useState(Boolean(initialAccount));
  const [notes, setNotes] = useState(initialAccount?.notes || '');
  const [launchTarget, setLaunchTarget] = useState<LaunchTarget>(
    initialAccount?.launchTarget || defaultLaunchTarget
  );
  const [logo, setLogo] = useState<AccountLogo>(
    initialAccount?.logo || {
      type: 'rank',
      rank: rankEmblemGame === 'valorant' ? 'valGold' : 'gold',
    }
  );
  const [customImageSource, setCustomImageSource] = useState<CustomImageInput | undefined>();
  const [customPreviewUrl, setCustomPreviewUrl] = useState<string | undefined>(
    initialAccount?.logo.type === 'custom' ? initialAccount.logo.dataUrl : undefined
  );

  // Auto-populate customisable name when fresh Riot login completes
  useEffect(() => {
    if (mode !== 'edit' && !userEditedName && detectedSession.hasSession && detectedSession.riotId) {
      setDisplayName(detectedSession.riotId);
    }
  }, [mode, userEditedName, detectedSession.hasSession, detectedSession.riotId]);

  const handleSelectRank = (rank: RankTier) => {
    setLogo({ type: 'rank', rank });
    setCustomImageSource(undefined);
  };

  const handleSelectCustom = (source: CustomImageInput, previewUrl: string) => {
    setLogo({ type: 'custom', fileName: 'custom.png', dataUrl: previewUrl });
    setCustomImageSource(source);
    setCustomPreviewUrl(previewUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'edit' && initialAccount) {
      await onSaveEdit({
        id: initialAccount.id,
        displayName,
        notes,
        logo,
        customImageSource,
        launchTarget,
      });
    } else {
      await onSaveNew({
        displayName,
        notes,
        logo,
        customImageSource,
        launchTarget,
      });
    }
  };

  const title =
    mode === 'edit'
      ? `Edit "${initialAccount?.displayName}"`
      : mode === 'add-fresh'
        ? 'Add New Riot Account'
        : 'Save Current Riot Session';

  return (
    <div className="modal-backdrop">
      <form className="modal-panel" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <LogoBadge
              logo={logo}
              previewDataUrl={logo.type === 'custom' ? customPreviewUrl : undefined}
              alt="Preview"
              size={38}
            />
            <h3>{title}</h3>
          </div>
          <button type="button" className="win-btn" onClick={onCancel} disabled={busy}>
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          {mode !== 'edit' && (
            <div className={`login-radar ${detectedSession.hasSession ? 'ready' : ''}`}>
              {detectedSession.hasSession ? (
                <CheckCircle2 size={20} color="var(--success)" style={{ flexShrink: 0 }} />
              ) : (
                <Loader2
                  size={20}
                  color="var(--gold-primary)"
                  className="spin"
                  style={{ flexShrink: 0 }}
                />
              )}
              <div style={{ flex: 1 }}>
                {detectedSession.hasSession ? (
                  <>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#9cf5c5' }}>
                      Login detected: {detectedSession.riotId || 'Active Riot Session'}
                      {detectedSession.region ? ` (${detectedSession.region})` : ''}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Customize the account name & logo below, then click Save Account.
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--gold-bright)' }}>
                      Waiting for Riot Client login...
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Sign in inside the Riot Client window and make sure{' '}
                      <strong>Stay signed in</strong> is checked, then click Save Account.
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="field-row">
            <div className="field">
              <label htmlFor="acc-name">Account Name (Used for Desktop Shortcut)</label>
              <input
                id="acc-name"
                className="input"
                type="text"
                placeholder="e.g. Main Diamond, Smurf OCE..."
                value={displayName}
                onChange={(e) => {
                  setUserEditedName(true);
                  setDisplayName(e.target.value);
                }}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label htmlFor="acc-launch">Launch Target on Switch</label>
              <select
                id="acc-launch"
                className="select"
                value={launchTarget}
                onChange={(e) => setLaunchTarget(e.target.value as LaunchTarget)}
              >
                <option value="league">League of Legends (Direct)</option>
                <option value="riot">Riot Client</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="acc-notes">Optional Note / Role / Tag</label>
            <input
              id="acc-notes"
              className="input"
              type="text"
              placeholder="e.g. Mid/Top duo queue, EUW alt..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <LogoPicker
            logo={logo}
            rankEmblemGame={rankEmblemGame}
            customPreviewUrl={customPreviewUrl}
            onSelectRank={handleSelectRank}
            onSelectCustom={handleSelectCustom}
          />
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel} disabled={busy}>
            {mode === 'add-fresh' ? 'Cancel & Restore' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || (mode !== 'edit' && !detectedSession.hasSession)}
          >
            {busy ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
            {mode === 'edit' ? 'Save Changes' : 'Save Account'}
          </button>
        </div>
      </form>
    </div>
  );
};
