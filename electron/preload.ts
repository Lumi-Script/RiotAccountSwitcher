import { contextBridge, ipcRenderer } from 'electron';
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
} from '../src/shared/types';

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

const api: RiotSwitcherAPI = {
  getState: () => ipcRenderer.invoke('app:getState'),
  updateSettings: (partial) => ipcRenderer.invoke('app:updateSettings', partial),
  browseRiotExe: () => ipcRenderer.invoke('app:browseRiotExe'),
  browseLogoImage: () => ipcRenderer.invoke('app:browseLogoImage'),
  openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),
  killRiotProcesses: () => ipcRenderer.invoke('app:killRiotProcesses'),
  startAddNewAccount: () => ipcRenderer.invoke('account:startAdd'),
  cancelAddNewAccount: () => ipcRenderer.invoke('account:cancelAdd'),
  saveCurrentSession: (payload) => ipcRenderer.invoke('account:saveCurrent', payload),
  updateAccount: (payload) => ipcRenderer.invoke('account:update', payload),
  deleteAccount: (accountId) => ipcRenderer.invoke('account:delete', accountId),
  switchAccount: (accountId, overrideLaunchTarget) =>
    ipcRenderer.invoke('account:switch', accountId, overrideLaunchTarget),
  refreshAccountFromLive: (accountId) =>
    ipcRenderer.invoke('account:refreshLive', accountId),
  createDesktopShortcut: (accountId) =>
    ipcRenderer.invoke('account:createShortcut', accountId),
  getAppVersion: () => ipcRenderer.invoke('updater:getVersion'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: (installerUrl, installerName) =>
    ipcRenderer.invoke('updater:install', installerUrl, installerName),
  openExternalUrl: (url) => ipcRenderer.invoke('updater:openUrl', url),
  onUpdateAvailable: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, info: UpdateInfo) =>
      callback(info);
    ipcRenderer.on('updater:available', handler);
    return () => ipcRenderer.removeListener('updater:available', handler);
  },
  onUpdateProgress: (callback) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      progress: UpdateDownloadProgress
    ) => callback(progress);
    ipcRenderer.on('updater:progress', handler);
    return () => ipcRenderer.removeListener('updater:progress', handler);
  },
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
};

contextBridge.exposeInMainWorld('riotSwitcher', api);
