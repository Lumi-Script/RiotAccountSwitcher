import { app, BrowserWindow, dialog, ipcMain, nativeImage, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getRankSvg } from '../src/shared/ranks';
import type {
  AppSettings,
  LaunchTarget,
  SaveAccountPayload,
  UpdateAccountPayload,
} from '../src/shared/types';
import { isRasterizing, rasterizeToPngSizes } from './imageRenderer';
import { RiotSwitcherEngine } from './riotSwitcher';
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  openExternalUrl,
} from './updaterService';

app.setName('RiotAccSwitcher');

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefixed = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  if (prefixed) {
    return prefixed.slice(flag.length + 1);
  }
  return undefined;
}

const switchAccountIdArg = getArgValue('--switch');
const launchTargetArg = getArgValue('--launch') as LaunchTarget | undefined;

function getShortcutRunnerConfig() {
  if (app.isPackaged) {
    return {
      targetExe: process.execPath,
      argsPrefix: '',
      workingDir: path.dirname(process.execPath),
    };
  }
  const appRoot = app.getAppPath();
  return {
    targetExe: process.execPath,
    argsPrefix: `"${appRoot}"`,
    workingDir: appRoot,
  };
}

let mainWindow: BrowserWindow | null = null;

async function createMainWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1140,
    height: 760,
    minWidth: 920,
    minHeight: 620,
    frame: false,
    backgroundColor: '#090d14',
    title: 'Riot Account Switcher',
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.center();
    mainWindow?.show();
    mainWindow?.focus();
  });

  const appIconSvg = getRankSvg('challenger', 256);
  void rasterizeToPngSizes(Buffer.from(appIconSvg, 'utf-8'), [256])
    .then(([{ png }]) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setIcon(nativeImage.createFromBuffer(png));
      }
    })
    .catch(() => {
      // Non-fatal if icon rasterization fails
    });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (!app.isPackaged && devServerUrl) {
    await mainWindow.loadURL(devServerUrl);
  } else if (!app.isPackaged) {
    // Check if vite dev server is running, otherwise load built dist
    const distHtml = path.join(app.getAppPath(), 'dist', 'index.html');
    try {
      await fs.access(distHtml);
      await mainWindow.loadFile(distHtml);
    } catch {
      await mainWindow.loadURL('http://localhost:5173');
    }
  } else {
    await mainWindow.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function runCliSwitchAndExit(
  engine: RiotSwitcherEngine,
  accountId: string,
  launchTarget?: LaunchTarget
): Promise<void> {
  try {
    const result = await engine.switchAccount(accountId, launchTarget);
    if (!result.ok) {
      dialog.showErrorBox('Riot Account Switcher', result.message);
      app.exit(1);
      return;
    }
    app.exit(0);
  } catch (err) {
    dialog.showErrorBox(
      'Riot Account Switcher',
      err instanceof Error ? err.message : 'Unexpected error while switching account.'
    );
    app.exit(1);
  }
}

async function bootstrap(): Promise<void> {
  const userDataDir = path.join(app.getPath('appData'), 'RiotAccSwitcher');
  const engine = new RiotSwitcherEngine(userDataDir);

  if (switchAccountIdArg) {
    await app.whenReady();
    await runCliSwitchAndExit(engine, switchAccountIdArg, launchTargetArg);
    return;
  }

  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
    return;
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  await app.whenReady();

  ipcMain.handle('app:getState', () => engine.getStateSnapshot());

  ipcMain.handle('app:updateSettings', (_e, partial: Partial<AppSettings>) =>
    engine.updateSettings(partial)
  );

  ipcMain.handle('app:browseRiotExe', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Select RiotClientServices.exe',
      filters: [{ name: 'Executable', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('app:browseLogoImage', async () => {
    const res = await dialog.showOpenDialog(mainWindow!, {
      title: 'Select Account Logo Image',
      filters: [
        {
          name: 'Images',
          extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico'],
        },
      ],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;

    const chosenPath = res.filePaths[0];
    const buf = await fs.readFile(chosenPath);
    const ext = path.extname(chosenPath).toLowerCase().replace('.', '');
    const mime =
      ext === 'svg'
        ? 'image/svg+xml'
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : ext === 'webp'
            ? 'image/webp'
            : ext === 'ico'
              ? 'image/x-icon'
              : 'image/png';
    return {
      path: chosenPath,
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
    };
  });

  ipcMain.handle('app:openDataFolder', async () => {
    await shell.openPath(userDataDir);
  });

  ipcMain.handle('app:killRiotProcesses', async () => {
    const state = await engine.getStateSnapshot();
    return engine.killRiotAndLeagueProcesses(state.settings.killValorantAndLoR);
  });

  ipcMain.handle('account:startAdd', () => engine.startAddNewAccount());

  ipcMain.handle('account:cancelAdd', () => engine.cancelAddNewAccount());

  ipcMain.handle('account:saveCurrent', (_e, payload: SaveAccountPayload) =>
    engine.saveCurrentSessionAsAccount(payload)
  );

  ipcMain.handle('account:update', (_e, payload: UpdateAccountPayload) =>
    engine.updateAccount(payload, getShortcutRunnerConfig())
  );

  ipcMain.handle('account:delete', (_e, accountId: string) =>
    engine.deleteAccount(accountId)
  );

  ipcMain.handle(
    'account:switch',
    async (_e, accountId: string, overrideLaunchTarget?: LaunchTarget) => {
      const result = await engine.switchAccount(accountId, overrideLaunchTarget);
      const state = await engine.getStateSnapshot();
      if (result.ok && state.settings.closeAppOnSwitch) {
        setTimeout(() => app.quit(), 400);
      }
      return result;
    }
  );

  ipcMain.handle('account:refreshLive', (_e, accountId: string) =>
    engine.refreshAccountTokensFromLive(accountId)
  );

  ipcMain.handle('account:createShortcut', (_e, accountId: string) => {
    const runner = getShortcutRunnerConfig();
    return engine.createAccountDesktopShortcut(
      accountId,
      runner.targetExe,
      runner.argsPrefix,
      runner.workingDir
    );
  });

  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('updater:getVersion', () => app.getVersion());

  ipcMain.handle('updater:check', () => checkForUpdates());

  ipcMain.handle(
    'updater:install',
    (_e, installerUrl: string, installerName?: string) =>
      downloadAndInstallUpdate(installerUrl, installerName, (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('updater:progress', progress);
        }
      })
  );

  ipcMain.handle('updater:openUrl', (_e, url: string) => openExternalUrl(url));

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !isRasterizing()) {
      app.quit();
    }
  });

  await createMainWindow();

  // Only check for updates when launched directly (never in --switch shortcut mode) and enabled in settings
  mainWindow?.webContents.once('did-finish-load', () => {
    setTimeout(() => {
      void engine.getStateSnapshot().then((snapshot) => {
        if (!snapshot.settings.autoCheckUpdates) {
          return;
        }
        return checkForUpdates().then((info) => {
          if (info.updateAvailable && !info.error && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('updater:available', info);
          }
        });
      });
    }, 600);
  });
}

void bootstrap();
