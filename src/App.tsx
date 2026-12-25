import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  PowerOff,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { AccountCard } from './components/AccountCard';
import { AccountModal } from './components/AccountModal';
import { SettingsModal } from './components/SettingsModal';
import { UpdateModal } from './components/UpdateModal';
import { getRankDataUrl } from './shared/ranks';
import type {
  AccountProfile,
  AppSettings,
  AppStateSnapshot,
  LaunchTarget,
  SaveAccountPayload,
  UpdateAccountPayload,
  UpdateDownloadProgress,
  UpdateInfo,
} from './shared/types';

interface ToastState {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export const App: React.FC = () => {
  const [state, setState] = useState<AppStateSnapshot | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [modalMode, setModalMode] = useState<
    null | 'add-fresh' | 'save-current' | 'edit'
  >(null);
  const [editingAccount, setEditingAccount] = useState<AccountProfile | undefined>();
  const [showSettings, setShowSettings] = useState(false);
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateProgress, setUpdateProgress] = useState<UpdateDownloadProgress | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);

  const showToast = useCallback((kind: ToastState['kind'], text: string) => {
    const id = Date.now();
    setToast({ id, kind, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const refreshState = useCallback(async () => {
    const snap = await window.riotSwitcher.getState();
    setState(snap);
    return snap;
  }, []);

  useEffect(() => {
    void refreshState();
    void window.riotSwitcher.getAppVersion().then(setAppVersion).catch(() => {});

    const unsubAvailable = window.riotSwitcher.onUpdateAvailable((info) => {
      setUpdateProgress(null);
      setUpdateInfo(info);
    });
    const unsubProgress = window.riotSwitcher.onUpdateProgress((progress) => {
      setUpdateProgress(progress);
    });

    return () => {
      unsubAvailable();
      unsubProgress();
    };
  }, [refreshState]);

  // Poll live Riot Client login state while adding an account or periodically in background
  useEffect(() => {
    const intervalMs = modalMode === 'add-fresh' ? 1200 : 4000;
    const timer = setInterval(() => {
      void refreshState();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [modalMode, refreshState]);

  const filteredAccounts = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    const list = [...state.accounts].sort((a, b) => {
      if (a.id === state.activeAccountId) return -1;
      if (b.id === state.activeAccountId) return 1;
      return (b.lastUsedAt || b.createdAt).localeCompare(a.lastUsedAt || a.createdAt);
    });
    if (!q) return list;
    return list.filter(
      (a) =>
        a.displayName.toLowerCase().includes(q) ||
        a.riotId?.toLowerCase().includes(q) ||
        a.region?.toLowerCase().includes(q) ||
        a.notes?.toLowerCase().includes(q)
    );
  }, [state, search]);

  const handleStartAddNew = async () => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.startAddNewAccount();
      await refreshState();
      if (!res.ok) {
        showToast('error', res.message);
        return;
      }
      setEditingAccount(undefined);
      setModalMode('add-fresh');
      showToast('info', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCurrentQuick = () => {
    setEditingAccount(undefined);
    setModalMode('save-current');
  };

  const handleCancelModal = async () => {
    if (modalMode === 'add-fresh') {
      setBusy(true);
      try {
        await window.riotSwitcher.cancelAddNewAccount();
        await refreshState();
      } finally {
        setBusy(false);
      }
    }
    setModalMode(null);
    setEditingAccount(undefined);
  };

  const handleSaveNewAccount = async (payload: SaveAccountPayload) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.saveCurrentSession(payload);
      await refreshState();
      if (!res.ok) {
        showToast('error', res.message);
        return;
      }
      setModalMode(null);
      showToast('success', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditAccount = async (payload: UpdateAccountPayload) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.updateAccount(payload);
      await refreshState();
      if (!res.ok) {
        showToast('error', res.message);
        return;
      }
      setModalMode(null);
      setEditingAccount(undefined);
      showToast('success', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSwitch = async (account: AccountProfile, target?: LaunchTarget) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.switchAccount(account.id, target);
      await refreshState();
      showToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (account: AccountProfile) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.deleteAccount(account.id);
      await refreshState();
      showToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShortcut = async (account: AccountProfile) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.createDesktopShortcut(account.id);
      await refreshState();
      showToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncLive = async (account: AccountProfile) => {
    setBusy(true);
    try {
      const res = await window.riotSwitcher.refreshAccountFromLive(account.id);
      await refreshState();
      showToast(res.ok ? 'success' : 'error', res.message);
    } finally {
      setBusy(false);
    }
  };

  const handleKillProcesses = async () => {
    setBusy(true);
    try {
      const result = await window.riotSwitcher.killRiotProcesses();
      await refreshState();
      if (!result.ok) {
        showToast(
          'error',
          `Still running: ${result.remaining.join(', ')}. Exit any active game match (Vanguard protects League of Legends.exe).`
        );
      } else if (result.killed.length > 0) {
        showToast('success', `Closed ${result.killed.join(', ')}`);
      } else {
        showToast('info', 'No Riot or League processes were running.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (partial: Partial<AppSettings>) => {
    await window.riotSwitcher.updateSettings(partial);
    await refreshState();
    showToast('success', 'Settings saved.');
  };

  const handleManualCheckUpdates = async () => {
    setCheckingUpdates(true);
    try {
      const info = await window.riotSwitcher.checkForUpdates();
      if (info.error) {
        showToast('error', `Update check failed: ${info.error}`);
      } else if (info.updateAvailable) {
        setShowSettings(false);
        setUpdateProgress(null);
        setUpdateInfo(info);
      } else {
        showToast('info', `You are on the latest version (v${info.currentVersion}).`);
      }
    } finally {
      setCheckingUpdates(false);
    }
  };

  const handleInstallUpdate = async (info: UpdateInfo) => {
    if (!info.installerUrl) return;
    const res = await window.riotSwitcher.installUpdate(
      info.installerUrl,
      info.installerName
    );
    if (!res.ok) {
      showToast('error', res.message);
    }
  };

  if (!state) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}
      >
        <Loader2 size={28} className="spin" color="var(--gold-primary)" />
        <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          Loading Riot Account Switcher...
        </span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {/* Custom Frameless Titlebar */}
      <header className="titlebar" data-tauri-drag-region>
        <div className="titlebar-brand" data-tauri-drag-region>
          <img
            className="titlebar-logo"
            src={getRankDataUrl('challenger')}
            alt="Riot Account Switcher"
            data-tauri-drag-region
          />
          <span className="titlebar-title" data-tauri-drag-region>
            Riot Account Switcher
          </span>
          <span className="titlebar-tag" data-tauri-drag-region>
            {state.accounts.length} Saved
          </span>
        </div>

        <div className="titlebar-controls">
          <button
            type="button"
            className="win-btn"
            onClick={() => window.riotSwitcher.windowMinimize()}
            title="Minimize"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            className="win-btn"
            onClick={() => window.riotSwitcher.windowMaximize()}
            title="Maximize"
          >
            <Square size={12} />
          </button>
          <button
            type="button"
            className="win-btn close"
            onClick={() => window.riotSwitcher.windowClose()}
            title="Close"
          >
            <X size={15} />
          </button>
        </div>
      </header>

      {/* Workspace Header */}
      <div className="workspace-header">
        <div className="live-session-pill">
          <span
            className={`status-dot ${
              state.riotRunning
                ? 'online'
                : state.detectedSession.hasSession
                  ? 'detected'
                  : ''
            }`}
          />
          <span>
            {state.detectedSession.hasSession ? (
              <>
                Live Session:{' '}
                <strong style={{ color: 'var(--gold-bright)' }}>
                  {state.detectedSession.riotId || 'Signed In'}
                </strong>
                {state.detectedSession.region ? ` • ${state.detectedSession.region}` : ''}
              </>
            ) : (
              'No active Riot session cached'
            )}
            {state.riotRunning ? ' (Client Running)' : ''}
          </span>
        </div>

        <div className="toolbar-actions">
          <div className="search-box">
            <Search size={14} />
            <input
              className="search-input"
              type="text"
              placeholder="Search accounts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {state.detectedSession.hasSession && (
            <button
              type="button"
              className="btn btn-cyan"
              disabled={busy}
              onClick={handleSaveCurrentQuick}
              title="Save the currently signed-in Riot account without logging out"
            >
              <Save size={15} />
              Save Current
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={handleStartAddNew}
            title="Close Riot Client, clear session, and open a fresh login window"
          >
            <Plus size={16} />
            Add Account
          </button>

          <button
            type="button"
            className="btn btn-icon"
            disabled={busy}
            onClick={handleKillProcesses}
            title="Force close all running Riot & League processes"
          >
            <PowerOff size={15} />
          </button>

          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setShowSettings(true)}
            title="Settings"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>

      {/* Accounts Grid */}
      <main className="main-scroll">
        {filteredAccounts.length === 0 ? (
          <div className="empty-state">
            <ShieldCheck size={44} color="var(--gold-primary)" />
            <h2>
              {state.accounts.length === 0
                ? 'No Riot Accounts Saved Yet'
                : 'No Matching Accounts'}
            </h2>
            <p>
              {state.accounts.length === 0
                ? 'Click "Add Account" to open a fresh Riot Client for login, customize your account name and rank emblem or custom logo, and switch between accounts with one click or a Desktop shortcut.'
                : 'Try clearing your search filter to see all saved Riot accounts.'}
            </p>
            {state.accounts.length === 0 && (
              <div className="empty-actions">
                {state.detectedSession.hasSession && (
                  <button
                    type="button"
                    className="btn btn-cyan"
                    disabled={busy}
                    onClick={handleSaveCurrentQuick}
                  >
                    <Save size={15} />
                    Save Current ({state.detectedSession.riotId || 'Active Session'})
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={handleStartAddNew}
                >
                  <Plus size={16} />
                  Add New Account
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="accounts-grid">
            {filteredAccounts.map((acc) => {
              const canSyncLive = Boolean(
                state.detectedSession.hasSession &&
                  (!acc.puuid || acc.puuid === state.detectedSession.puuid)
              );
              return (
                <AccountCard
                  key={acc.id}
                  account={acc}
                  isActive={acc.id === state.activeAccountId}
                  canSyncLive={canSyncLive}
                  busy={busy}
                  onSwitch={handleSwitch}
                  onEdit={(account) => {
                    setEditingAccount(account);
                    setModalMode('edit');
                  }}
                  onDelete={handleDelete}
                  onCreateShortcut={handleCreateShortcut}
                  onSyncLive={handleSyncLive}
                />
              );
            })}
          </div>
        )}
      </main>

      {modalMode && (
        <AccountModal
          mode={modalMode}
          initialAccount={editingAccount}
          detectedSession={state.detectedSession}
          defaultLaunchTarget={state.settings.defaultLaunchTarget}
          rankEmblemGame={state.settings.rankEmblemGame ?? 'league'}
          busy={busy}
          onCancel={handleCancelModal}
          onSaveNew={handleSaveNewAccount}
          onSaveEdit={handleSaveEditAccount}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={state.settings}
          dataDir={state.dataDir}
          appVersion={appVersion}
          checkingUpdates={checkingUpdates}
          onCheckUpdates={handleManualCheckUpdates}
          onClose={() => setShowSettings(false)}
          onSave={handleSaveSettings}
        />
      )}

      {updateInfo && (
        <UpdateModal
          info={updateInfo}
          progress={updateProgress}
          onClose={() => {
            setUpdateInfo(null);
            setUpdateProgress(null);
          }}
          onInstall={handleInstallUpdate}
        />
      )}

      {toast && (
        <div className={`toast ${toast.kind}`}>
          {toast.kind === 'error' ? (
            <AlertCircle size={17} color="var(--danger)" />
          ) : (
            <CheckCircle2
              size={17}
              color={toast.kind === 'success' ? 'var(--hex-cyan)' : 'var(--gold-primary)'}
            />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};
