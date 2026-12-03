import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  AppSettings,
  AppStateSnapshot,
  KillProcessesResult,
  LaunchTarget,
  SaveAccountPayload,
  ShortcutResult,
  SwitchResult,
  UpdateAccountPayload,
  UpdateDownloadProgress,
  UpdateInfo,
} from '../shared/types';

export interface RiotSwitcherAPI {
  getState: () => Promise<AppStateSnapshot>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  browseRiotExe: () => Promise<string | null>;
  browseLogoImage: () => Promise<{ path: string; dataUrl: string } | null>;
  openDataFolder: () => Promise<void>;
  killRiotProcesses: () => Promise<KillProcessesResult>;
  startAddNewAccount: () => Promise<{ ok: boolean; message: string }>;
  cancelAddNewAccount: () => Promise<{ ok: boolean; message: string }>;
  saveCurrentSession: (
    payload: SaveAccountPayload
  ) => Promise<{ ok: boolean; message: string }>;
  updateAccount: (
    payload: UpdateAccountPayload
  ) => Promise<{ ok: boolean; message: string }>;
  deleteAccount: (accountId: string) => Promise<{ ok: boolean; message: string }>;
  switchAccount: (
    accountId: string,
    overrideLaunchTarget?: LaunchTarget
  ) => Promise<SwitchResult>;
  refreshAccountFromLive: (
    accountId: string
  ) => Promise<{ ok: boolean; message: string }>;
  createDesktopShortcut: (accountId: string) => Promise<ShortcutResult>;
  getAppVersion: () => Promise<string>;
  checkForUpdates: () => Promise<UpdateInfo>;
  installUpdate: (
    installerUrl: string,
    installerName?: string
  ) => Promise<{ ok: boolean; message: string }>;
  openExternalUrl: (url: string) => Promise<void>;
  onUpdateAvailable: (callback: (info: UpdateInfo) => void) => () => void;
  onUpdateProgress: (
    callback: (progress: UpdateDownloadProgress) => void
  ) => () => void;
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowClose: () => Promise<void>;
}

function subscribeTauriEvent<T>(
  eventName: string,
  callback: (payload: T) => void
): () => void {
  let active = true;
  let unlisten: (() => void) | undefined;
  void listen<T>(eventName, (event) => {
    if (active) {
      callback(event.payload);
    }
  }).then((fn) => {
    if (!active) {
      fn();
    } else {
      unlisten = fn;
    }
  });
  return () => {
    active = false;
    unlisten?.();
  };
}

const api: RiotSwitcherAPI = {
  getState: () => invoke<AppStateSnapshot>('get_state'),
  updateSettings: (partial) => invoke<AppSettings>('update_settings', { partial }),
  browseRiotExe: () => invoke<string | null>('browse_riot_exe'),
  browseLogoImage: () =>
    invoke<{ path: string; dataUrl: string } | null>('browse_logo_image'),
  openDataFolder: () => invoke<void>('open_data_folder'),
  killRiotProcesses: () => invoke<KillProcessesResult>('kill_riot_processes'),
  startAddNewAccount: () =>
    invoke<{ ok: boolean; message: string }>('start_add_new_account'),
  cancelAddNewAccount: () =>
    invoke<{ ok: boolean; message: string }>('cancel_add_new_account'),
  saveCurrentSession: (payload) =>
    invoke<{ ok: boolean; message: string }>('save_current_session', { payload }),
  updateAccount: (payload) =>
    invoke<{ ok: boolean; message: string }>('update_account', { payload }),
  deleteAccount: (accountId) =>
    invoke<{ ok: boolean; message: string }>('delete_account', { accountId }),
  switchAccount: (accountId, overrideLaunchTarget) =>
    invoke<SwitchResult>('switch_account', {
      accountId,
      overrideLaunchTarget: overrideLaunchTarget ?? null,
    }),
  refreshAccountFromLive: (accountId) =>
    invoke<{ ok: boolean; message: string }>('refresh_account_from_live', {
      accountId,
    }),
  createDesktopShortcut: (accountId) =>
    invoke<ShortcutResult>('create_desktop_shortcut', { accountId }),
  getAppVersion: () => invoke<string>('get_app_version'),
  checkForUpdates: () => invoke<UpdateInfo>('check_updates'),
  installUpdate: (installerUrl, installerName) =>
    invoke<{ ok: boolean; message: string }>('install_update', {
      installerUrl,
      installerName: installerName ?? null,
    }),
  openExternalUrl: (url) => invoke<void>('open_external_url', { url }),
  onUpdateAvailable: (callback) =>
    subscribeTauriEvent<UpdateInfo>('updater:available', callback),
  onUpdateProgress: (callback) =>
    subscribeTauriEvent<UpdateDownloadProgress>('updater:progress', callback),
  windowMinimize: () => getCurrentWindow().minimize(),
  windowMaximize: () => getCurrentWindow().toggleMaximize(),
  windowClose: () => getCurrentWindow().close(),
};

window.riotSwitcher = api;
