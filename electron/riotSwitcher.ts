import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import yaml from 'js-yaml';
import type {
  AccountProfile,
  AppSettings,
  AppStateSnapshot,
  DetectedRiotSession,
  KillProcessesResult,
  LaunchTarget,
  SaveAccountPayload,
  ShortcutResult,
  SwitchResult,
  UpdateAccountPayload,
} from '../src/shared/types';
import {
  createDesktopShortcut,
  generateAccountIco,
  loadCustomLogoDataUrl,
  removeAccountIconAssets,
  saveCustomLogoFile,
} from './shortcutService';

const execFileAsync = promisify(execFile);

const CORE_RIOT_EXES = [
  'League of Legends.exe',
  'LeagueClient.exe',
  'LeagueClientUx.exe',
  'LeagueClientUxRender.exe',
  'LeagueCrashHandler64.exe',
  'LeagueCrashHandler.exe',
  'RiotClientServices.exe',
  'Riot Client.exe',
  'RiotClientUx.exe',
  'RiotClientUxRender.exe',
  'RiotClientCrashHandler.exe',
  'RiotClientElectron.exe',
];

const EXTRA_RIOT_EXES = [
  'VALORANT.exe',
  'VALORANT-Win64-Shipping.exe',
  'LoR.exe',
];

const RIOT_REGISTRY_KEYS = ['HKCU\\Software\\Riot Games'] as const;

interface StoredDatabase {
  version: number;
  activeAccountId: string | null;
  accounts: AccountProfile[];
  settings: AppSettings;
}

const DEFAULT_SETTINGS: AppSettings = {
  riotClientPath: '',
  defaultLaunchTarget: 'league',
  closeAppOnSwitch: false,
  syncOutgoingTokens: true,
  killValorantAndLoR: true,
  autoCheckUpdates: true,
};

async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

async function copyEntryIfExists(src: string, dest: string): Promise<boolean> {
  if (!(await pathExists(src))) {
    return false;
  }
  const stat = await fs.stat(src);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  if (stat.isDirectory()) {
    await fs.cp(src, dest, { recursive: true, force: true });
  } else {
    await fs.copyFile(src, dest);
  }
  return true;
}

async function removeEntryIfExists(target: string): Promise<void> {
  if (!(await pathExists(target))) {
    return;
  }
  await fs.rm(target, { recursive: true, force: true });
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf-8');
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export class RiotSwitcherEngine {
  private readonly dataDir: string;
  private readonly accountsJsonPath: string;
  private readonly accountsDir: string;
  private readonly iconsDir: string;
  private readonly backupDir: string;
  private readonly riotLocalRoot: string;
  private readonly riotDataDir: string;
  private readonly riotConfigDir: string;
  private pendingAddFlow = false;

  constructor(userDataDir: string) {
    this.dataDir = userDataDir;
    this.accountsJsonPath = path.join(userDataDir, 'accounts.json');
    this.accountsDir = path.join(userDataDir, 'accounts');
    this.iconsDir = path.join(userDataDir, 'icons');
    this.backupDir = path.join(userDataDir, 'pending-backup');

    const localAppData =
      process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    this.riotLocalRoot = path.join(localAppData, 'Riot Games', 'Riot Client');
    this.riotDataDir = path.join(this.riotLocalRoot, 'Data');
    this.riotConfigDir = path.join(this.riotLocalRoot, 'Config');
  }

  private get relativeSessionTargets(): Array<{ relPath: string }> {
    return [
      { relPath: path.join('Data', 'RiotGamesPrivateSettings.yaml') },
      { relPath: path.join('Data', 'RiotClientPrivateSettings.yaml') },
      { relPath: path.join('Data', 'Cookies') },
      { relPath: path.join('Data', 'Sessions') },
      { relPath: path.join('Config', 'RiotClientSettings.yaml') },
    ];
  }

  private async ensureDirs(): Promise<void> {
    await Promise.all([
      fs.mkdir(this.dataDir, { recursive: true }),
      fs.mkdir(this.accountsDir, { recursive: true }),
      fs.mkdir(this.iconsDir, { recursive: true }),
    ]);
  }

  private async loadDb(): Promise<StoredDatabase> {
    await this.ensureDirs();
    if (!(await pathExists(this.accountsJsonPath))) {
      const detectedPath = await this.discoverRiotClientPath();
      const initial: StoredDatabase = {
        version: 1,
        activeAccountId: null,
        accounts: [],
        settings: {
          ...DEFAULT_SETTINGS,
          riotClientPath: detectedPath,
        },
      };
      await this.saveDb(initial);
      return initial;
    }

    const raw = await fs.readFile(this.accountsJsonPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredDatabase>;
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
    };
    if (!settings.riotClientPath || !(await pathExists(settings.riotClientPath))) {
      const discovered = await this.discoverRiotClientPath();
      if (discovered) {
        settings.riotClientPath = discovered;
      }
    }

    return {
      version: parsed.version ?? 1,
      activeAccountId: parsed.activeAccountId ?? null,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      settings,
    };
  }

  private async saveDb(db: StoredDatabase): Promise<void> {
    await this.ensureDirs();
    const tmpPath = `${this.accountsJsonPath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    await fs.rename(tmpPath, this.accountsJsonPath);
  }

  async discoverRiotClientPath(): Promise<string> {
    const programData = process.env.ProgramData || 'C:\\ProgramData';
    const installsJsonPath = path.join(
      programData,
      'Riot Games',
      'RiotClientInstalls.json'
    );

    try {
      if (await pathExists(installsJsonPath)) {
        const content = JSON.parse(await fs.readFile(installsJsonPath, 'utf-8')) as {
          rc_live?: string;
          rc_default?: string;
          associated_client?: Record<string, string>;
        };
        const candidates = [
          content.rc_live,
          content.rc_default,
          ...(content.associated_client ? Object.values(content.associated_client) : []),
        ].filter((v): v is string => Boolean(v));

        for (const candidate of candidates) {
          const normalized = path.normalize(candidate);
          if (await pathExists(normalized)) {
            return normalized;
          }
        }
      }
    } catch {
      // Continue to fallback locations
    }

    const defaultExe = 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe';
    if (await pathExists(defaultExe)) {
      return defaultExe;
    }

    try {
      const { stdout } = await execFileAsync(
        'reg',
        [
          'query',
          'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Riot Game Riot_Client.live',
          '/v',
          'InstallLocation',
        ],
        { windowsHide: true }
      );
      const match = stdout.match(/InstallLocation\s+REG_SZ\s+(.+)/i);
      if (match?.[1]) {
        const exe = path.join(match[1].trim(), 'RiotClientServices.exe');
        if (await pathExists(exe)) {
          return exe;
        }
      }
    } catch {
      // Ignore missing registry entry
    }

    return '';
  }

  private async listRunningTargetEntries(
    includeExtra = true
  ): Promise<Array<{ imageName: string; pid: number }>> {
    const targets = new Set(
      (includeExtra ? [...CORE_RIOT_EXES, ...EXTRA_RIOT_EXES] : CORE_RIOT_EXES).map((x) =>
        x.toLowerCase()
      )
    );
    try {
      const { stdout } = await execFileAsync('tasklist', ['/NH', '/FO', 'CSV'], {
        windowsHide: true,
      });
      const entries: Array<{ imageName: string; pid: number }> = [];
      for (const line of stdout.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('"')) continue;
        // Format: "Image Name","PID","Session Name","Session#","Mem Usage"
        const match = trimmed.match(/^"([^"]+)","(\d+)"/);
        if (!match) continue;
        const [, imageName, pidStr] = match;
        if (targets.has(imageName.toLowerCase())) {
          entries.push({ imageName, pid: Number(pidStr) });
        }
      }
      return entries;
    } catch {
      return [];
    }
  }

  async listRunningTargetProcesses(includeExtra = true): Promise<string[]> {
    const entries = await this.listRunningTargetEntries(includeExtra);
    return Array.from(new Set(entries.map((e) => e.imageName)));
  }

  private async getLockfilePaths(): Promise<string[]> {
    const candidates = new Set<string>([
      path.join(this.riotConfigDir, 'lockfile'),
      'C:\\Riot Games\\League of Legends\\lockfile',
    ]);

    const programData = process.env.ProgramData || 'C:\\ProgramData';
    const installsJsonPath = path.join(
      programData,
      'Riot Games',
      'RiotClientInstalls.json'
    );
    try {
      if (await pathExists(installsJsonPath)) {
        const content = JSON.parse(await fs.readFile(installsJsonPath, 'utf-8')) as {
          associated_client?: Record<string, string>;
        };
        if (content.associated_client) {
          for (const clientDir of Object.keys(content.associated_client)) {
            candidates.add(path.join(path.normalize(clientDir), 'lockfile'));
          }
        }
      }
    } catch {
      // Ignore parse errors
    }

    return Array.from(candidates);
  }

  private async postProcessControlQuit(lockfilePath: string): Promise<void> {
    if (!(await pathExists(lockfilePath))) return;
    try {
      const content = (await fs.readFile(lockfilePath, 'utf-8')).trim();
      const parts = content.split(':');
      if (parts.length < 5) return;
      const port = Number(parts[2]);
      const password = parts[3];
      if (!port || !password) return;

      const auth = Buffer.from(`riot:${password}`).toString('base64');
      await new Promise<void>((resolve) => {
        const req = https.request(
          {
            hostname: '127.0.0.1',
            port,
            path: '/process-control/v1/process/quit',
            method: 'POST',
            rejectUnauthorized: false,
            headers: {
              Authorization: `Basic ${auth}`,
              'Content-Length': '0',
            },
            timeout: 800,
          },
          (res) => {
            res.resume();
            res.on('end', resolve);
          }
        );
        req.on('error', () => resolve());
        req.on('timeout', () => {
          req.destroy();
          resolve();
        });
        req.end();
      });
    } catch {
      // Lockfile may be stale or unreadable
    }
  }

  private async waitForTargetExit(
    includeExtra: boolean,
    timeoutMs: number
  ): Promise<Array<{ imageName: string; pid: number }>> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const remaining = await this.listRunningTargetEntries(includeExtra);
      if (remaining.length === 0) {
        return [];
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return this.listRunningTargetEntries(includeExtra);
  }

  private async sendGracefulWmClose(
    entries: Array<{ imageName: string; pid: number }>
  ): Promise<void> {
    const uniqueNames = Array.from(new Set(entries.map((e) => e.imageName)));
    await Promise.all(
      uniqueNames.map(async (exe) => {
        try {
          await execFileAsync('taskkill', ['/IM', exe], { windowsHide: true });
        } catch {
          // Ignore if no window or requires /F
        }
      })
    );

    const pidList = entries.map((e) => e.pid).join(',');
    if (pidList) {
      try {
        const ps = `Get-Process -Id ${pidList} -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | ForEach-Object { $_.CloseMainWindow() | Out-Null }`;
        const encoded = Buffer.from(ps, 'utf16le').toString('base64');
        await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
          { windowsHide: true }
        );
      } catch {
        // Ignore PowerShell errors
      }
    }
  }

  private async tryElevatedTaskkill(exes: string[]): Promise<void> {
    if (exes.length === 0) return;
    const cmds = exes.map((exe) => `taskkill /F /IM "${exe}" /T`).join(' & ');
    const escapedCmds = cmds.replace(/'/g, "''");
    const ps = `Start-Process -FilePath 'cmd.exe' -ArgumentList '/c ${escapedCmds}' -Verb RunAs -Wait -WindowStyle Hidden`;
    const encoded = Buffer.from(ps, 'utf16le').toString('base64');
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true }
    );
  }

  async killRiotAndLeagueProcesses(includeExtra = true): Promise<KillProcessesResult> {
    const initialEntries = await this.listRunningTargetEntries(includeExtra);
    const initiallyRunning = Array.from(new Set(initialEntries.map((e) => e.imageName)));
    if (initiallyRunning.length === 0) {
      return { ok: true, killed: [], remaining: [], errors: [] };
    }

    // Stage 1: Ask Riot Client & League Client to quit cleanly via their lockfile APIs
    const lockfiles = await this.getLockfilePaths();
    await Promise.all(lockfiles.map((lf) => this.postProcessControlQuit(lf)));
    let remainingEntries = await this.waitForTargetExit(includeExtra, 900);

    // Stage 2: Send graceful WM_CLOSE (bypasses Vanguard PROCESS_TERMINATE restriction on League of Legends.exe)
    if (remainingEntries.length > 0) {
      await this.sendGracefulWmClose(remainingEntries);
      remainingEntries = await this.waitForTargetExit(includeExtra, 800);
    }

    // Stage 3: Force terminate any remaining target executables by image name and PID
    const errors: Array<{ process: string; reason: string }> = [];
    if (remainingEntries.length > 0) {
      const remainingNames = Array.from(
        new Set(remainingEntries.map((e) => e.imageName))
      );
      for (const exe of remainingNames) {
        try {
          await execFileAsync('taskkill', ['/F', '/IM', exe, '/T'], {
            windowsHide: true,
          });
        } catch (err: unknown) {
          const msg =
            err && typeof err === 'object' && 'stderr' in err
              ? String((err as { stderr?: unknown }).stderr || '').trim()
              : '';
          if (msg && !/not found/i.test(msg)) {
            errors.push({ process: exe, reason: msg });
          }
        }
      }

      remainingEntries = await this.waitForTargetExit(includeExtra, 1200);
      if (remainingEntries.length > 0) {
        await Promise.all(
          remainingEntries.map(async ({ imageName, pid }) => {
            try {
              await execFileAsync('taskkill', ['/F', '/PID', String(pid), '/T'], {
                windowsHide: true,
              });
            } catch (err: unknown) {
              const msg =
                err && typeof err === 'object' && 'stderr' in err
                  ? String((err as { stderr?: unknown }).stderr || '').trim()
                  : '';
              if (msg && !/not found/i.test(msg)) {
                errors.push({ process: imageName, reason: msg });
              }
            }
          })
        );
        remainingEntries = await this.waitForTargetExit(includeExtra, 1500);
      }
    }

    // Stage 4: If access was denied (e.g. elevated League/Riot client), attempt UAC-elevated taskkill
    if (
      remainingEntries.length > 0 &&
      errors.some((e) => /access is denied/i.test(e.reason))
    ) {
      const stubbornNames = Array.from(
        new Set(remainingEntries.map((e) => e.imageName))
      );
      try {
        await this.tryElevatedTaskkill(stubbornNames);
        remainingEntries = await this.waitForTargetExit(includeExtra, 1500);
      } catch {
        // User cancelled UAC or elevation unavailable
      }
    }

    const remaining = Array.from(new Set(remainingEntries.map((e) => e.imageName)));
    const remainingLower = new Set(remaining.map((r) => r.toLowerCase()));
    const killed = initiallyRunning.filter((n) => !remainingLower.has(n.toLowerCase()));

    return {
      ok: remaining.length === 0,
      killed,
      remaining,
      errors,
    };
  }

  private async exportRegistrySnapshot(destRegFile: string): Promise<boolean> {
    const regKey = RIOT_REGISTRY_KEYS[0];
    try {
      await execFileAsync('reg', ['query', regKey], { windowsHide: true });
      await fs.mkdir(path.dirname(destRegFile), { recursive: true });
      await execFileAsync('reg', ['export', regKey, destRegFile, '/y'], {
        windowsHide: true,
      });
      return true;
    } catch {
      await removeEntryIfExists(destRegFile);
      return false;
    }
  }

  private async clearRiotRegistryKeys(): Promise<void> {
    for (const regKey of RIOT_REGISTRY_KEYS) {
      try {
        await execFileAsync('reg', ['delete', regKey, '/f'], { windowsHide: true });
      } catch {
        // Key does not exist
      }
    }
  }

  private async restoreRegistrySnapshot(srcRegFile: string): Promise<boolean> {
    await this.clearRiotRegistryKeys();
    if (!(await pathExists(srcRegFile))) {
      return false;
    }
    try {
      await execFileAsync('reg', ['import', srcRegFile], { windowsHide: true });
      return true;
    } catch {
      return false;
    }
  }

  private async clearLiveRiotSessionFiles(): Promise<void> {
    for (const { relPath } of this.relativeSessionTargets) {
      // Keep Config/RiotClientSettings.yaml intact when only clearing auth, or remove it cleanly
      // Wait: clearing RiotClientSettings.yaml too prevents stale region affinity bleed across accounts
      await removeEntryIfExists(path.join(this.riotLocalRoot, relPath));
    }
    await removeEntryIfExists(path.join(this.riotConfigDir, 'lockfile'));
  }

  private async snapshotLiveSessionToDir(targetDir: string): Promise<void> {
    await removeEntryIfExists(targetDir);
    const filesDir = path.join(targetDir, 'files');
    await fs.mkdir(filesDir, { recursive: true });

    for (const { relPath } of this.relativeSessionTargets) {
      await copyEntryIfExists(
        path.join(this.riotLocalRoot, relPath),
        path.join(filesDir, relPath)
      );
    }

    await this.exportRegistrySnapshot(path.join(targetDir, 'registry.reg'));
  }

  private async restoreSessionFromDir(sourceDir: string): Promise<boolean> {
    await this.clearLiveRiotSessionFiles();
    const filesDir = path.join(sourceDir, 'files');
    for (const { relPath } of this.relativeSessionTargets) {
      await copyEntryIfExists(
        path.join(filesDir, relPath),
        path.join(this.riotLocalRoot, relPath)
      );
    }
    await removeEntryIfExists(path.join(this.riotConfigDir, 'lockfile'));
    return this.restoreRegistrySnapshot(path.join(sourceDir, 'registry.reg'));
  }

  async detectCurrentRiotSession(): Promise<DetectedRiotSession> {
    const privateYamlCandidates = [
      path.join(this.riotDataDir, 'RiotGamesPrivateSettings.yaml'),
      path.join(this.riotDataDir, 'RiotClientPrivateSettings.yaml'),
    ];

    let activeYamlPath: string | undefined;
    for (const candidate of privateYamlCandidates) {
      if (await pathExists(candidate)) {
        activeYamlPath = candidate;
        break;
      }
    }

    if (!activeYamlPath) {
      return { hasSession: false };
    }

    try {
      const rawYaml = await fs.readFile(activeYamlPath, 'utf-8');
      const parsed = yaml.load(rawYaml) as Record<string, any> | undefined;
      const riotClientAuth = parsed?.psl?.authorization?.['riot-client'];
      const idToken =
        typeof riotClientAuth?.id_token === 'string' ? riotClientAuth.id_token : undefined;
      const refreshToken =
        typeof riotClientAuth?.refresh_token === 'string'
          ? riotClientAuth.refresh_token
          : undefined;

      if (!idToken && !refreshToken) {
        return { hasSession: false };
      }

      const payload = idToken ? decodeJwtPayload(idToken) : null;
      const puuid = typeof payload?.sub === 'string' ? payload.sub : undefined;
      const acct = payload?.acct as { game_name?: string; tag_line?: string } | undefined;
      const gameName = typeof acct?.game_name === 'string' ? acct.game_name : undefined;
      const tagLine = typeof acct?.tag_line === 'string' ? acct.tag_line : undefined;
      const riotId = gameName && tagLine ? `${gameName}#${tagLine}` : gameName;

      let loginUsername: string | undefined;
      let region: string | undefined;

      if (Array.isArray(payload?.lol)) {
        const firstLol = payload.lol[0] as { uname?: string; cpid?: string } | undefined;
        if (typeof firstLol?.uname === 'string') {
          loginUsername = firstLol.uname;
        }
        if (typeof firstLol?.cpid === 'string') {
          region = firstLol.cpid;
        }
      }

      if (Array.isArray(payload?.lol_region)) {
        const activeRegion = (
          payload.lol_region as Array<{ active?: boolean; cpid?: string }>
        ).find((r) => r.active);
        if (activeRegion?.cpid) {
          region = activeRegion.cpid;
        }
      }

      if (!region) {
        const settingsYamlPath = path.join(this.riotConfigDir, 'RiotClientSettings.yaml');
        if (await pathExists(settingsYamlPath)) {
          const cfg = yaml.load(await fs.readFile(settingsYamlPath, 'utf-8')) as Record<
            string,
            any
          >;
          const cfgRegion =
            cfg?.install?.globals?.region || cfg?.install?.localization?.region;
          if (typeof cfgRegion === 'string') {
            region = cfgRegion;
          }
        }
      }

      return {
        hasSession: true,
        puuid,
        riotId,
        gameName,
        tagLine,
        loginUsername,
        region,
        sourceFile: activeYamlPath,
      };
    } catch {
      return { hasSession: false };
    }
  }

  private async launchRiotExecutable(
    riotClientPath: string,
    launchTarget: LaunchTarget
  ): Promise<void> {
    if (!riotClientPath || !(await pathExists(riotClientPath))) {
      throw new Error(
        'RiotClientServices.exe was not found. Please set the Riot Client path in Settings.'
      );
    }

    const args =
      launchTarget === 'league'
        ? ['--launch-product=league_of_legends', '--launch-patchline=live']
        : [];

    const child = spawn(riotClientPath, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();
  }

  async getStateSnapshot(): Promise<AppStateSnapshot> {
    const db = await this.loadDb();
    const accountsWithIcons = await Promise.all(
      db.accounts.map(async (acc) => {
        if (acc.logo.type === 'custom') {
          const dataUrl = await loadCustomLogoDataUrl(this.iconsDir, acc.logo.fileName);
          return {
            ...acc,
            logo: {
              ...acc.logo,
              dataUrl,
            },
          };
        }
        return acc;
      })
    );

    const detectedSession = await this.detectCurrentRiotSession();
    const running = await this.listRunningTargetProcesses(db.settings.killValorantAndLoR);

    return {
      accounts: accountsWithIcons,
      activeAccountId: db.activeAccountId,
      settings: db.settings,
      detectedSession,
      riotRunning: running.length > 0,
      pendingAddFlow: this.pendingAddFlow,
      dataDir: this.dataDir,
    };
  }

  async updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const db = await this.loadDb();
    db.settings = {
      ...db.settings,
      ...partial,
    };
    await this.saveDb(db);
    return db.settings;
  }

  async startAddNewAccount(): Promise<{ ok: boolean; message: string }> {
    const db = await this.loadDb();
    if (!db.settings.riotClientPath || !(await pathExists(db.settings.riotClientPath))) {
      return {
        ok: false,
        message: 'RiotClientServices.exe not found. Configure its path in Settings first.',
      };
    }

    const existingSession = await this.detectCurrentRiotSession();
    if (existingSession.hasSession && !(await pathExists(this.backupDir))) {
      await this.snapshotLiveSessionToDir(this.backupDir);
    }

    const killResult = await this.killRiotAndLeagueProcesses(db.settings.killValorantAndLoR);
    if (!killResult.ok) {
      return {
        ok: false,
        message: `Could not close running process(es): ${killResult.remaining.join(', ')}. If a game match is active, close it first (Riot Vanguard protects League of Legends.exe).`,
      };
    }
    await this.clearLiveRiotSessionFiles();
    await this.clearRiotRegistryKeys();

    this.pendingAddFlow = true;
    await this.launchRiotExecutable(db.settings.riotClientPath, 'riot');

    return {
      ok: true,
      message:
        'Fresh Riot Client opened. Sign in (check "Stay signed in"), then click Save Account.',
    };
  }

  async cancelAddNewAccount(): Promise<{ ok: boolean; message: string }> {
    const db = await this.loadDb();
    await this.killRiotAndLeagueProcesses(db.settings.killValorantAndLoR);

    if (await pathExists(this.backupDir)) {
      await this.restoreSessionFromDir(this.backupDir);
      await removeEntryIfExists(this.backupDir);
    }

    this.pendingAddFlow = false;
    return { ok: true, message: 'Cancelled add account and restored previous session.' };
  }

  async saveCurrentSessionAsAccount(
    payload: SaveAccountPayload
  ): Promise<{ ok: boolean; message: string; account?: AccountProfile }> {
    const db = await this.loadDb();
    const detected = await this.detectCurrentRiotSession();
    if (!detected.hasSession) {
      return {
        ok: false,
        message:
          'No active Riot login session detected yet. Sign into the Riot Client (check "Stay signed in") and try again.',
      };
    }

    const id = crypto.randomUUID();
    const accountFolder = path.join(this.accountsDir, id);
    await this.snapshotLiveSessionToDir(accountFolder);

    let logo = payload.logo;
    if (logo.type === 'custom' && payload.customImageSource) {
      const saved = await saveCustomLogoFile(
        this.iconsDir,
        id,
        payload.customImageSource
      );
      logo = { type: 'custom', fileName: saved.fileName, dataUrl: saved.dataUrl };
    }

    await generateAccountIco(this.iconsDir, id, logo);

    const trimmedName = payload.displayName.trim() || detected.riotId || 'Riot Account';
    const profile: AccountProfile = {
      id,
      displayName: trimmedName,
      riotId: detected.riotId,
      loginUsername: detected.loginUsername,
      region: detected.region,
      puuid: detected.puuid,
      notes: payload.notes?.trim() || undefined,
      logo:
        logo.type === 'custom'
          ? { type: 'custom', fileName: logo.fileName }
          : { type: 'rank', rank: logo.rank },
      launchTarget: payload.launchTarget || db.settings.defaultLaunchTarget,
      createdAt: new Date().toISOString(),
      lastUsedAt: new Date().toISOString(),
    };

    db.accounts.push(profile);
    db.activeAccountId = id;
    await this.saveDb(db);

    await removeEntryIfExists(this.backupDir);
    this.pendingAddFlow = false;

    const returnedProfile: AccountProfile =
      logo.type === 'custom'
        ? { ...profile, logo: { ...logo } }
        : profile;

    return {
      ok: true,
      message: `Saved account "${profile.displayName}".`,
      account: returnedProfile,
    };
  }

  async updateAccount(
    payload: UpdateAccountPayload,
    shortcutRunner?: { targetExe: string; argsPrefix: string; workingDir: string }
  ): Promise<{ ok: boolean; message: string; account?: AccountProfile }> {
    const db = await this.loadDb();
    const idx = db.accounts.findIndex((a) => a.id === payload.id);
    if (idx === -1) {
      return { ok: false, message: 'Account not found.' };
    }

    const existing = db.accounts[idx];
    let nextLogo = payload.logo;

    if (nextLogo.type === 'custom' && payload.customImageSource) {
      const saved = await saveCustomLogoFile(
        this.iconsDir,
        existing.id,
        payload.customImageSource
      );
      nextLogo = { type: 'custom', fileName: saved.fileName };
    } else if (nextLogo.type === 'rank' && existing.logo.type === 'custom') {
      try {
        await fs.unlink(path.join(this.iconsDir, existing.logo.fileName));
      } catch {
        // Ignore missing old custom file
      }
    }

    await generateAccountIco(this.iconsDir, existing.id, nextLogo);

    const updated: AccountProfile = {
      ...existing,
      displayName: payload.displayName.trim() || existing.displayName,
      notes: payload.notes?.trim() || undefined,
      logo:
        nextLogo.type === 'custom'
          ? { type: 'custom', fileName: nextLogo.fileName }
          : { type: 'rank', rank: nextLogo.rank },
      launchTarget: payload.launchTarget,
    };

    // If a desktop shortcut was previously created by this app and still exists, keep it synced
    if (updated.shortcutPath && shortcutRunner && (await pathExists(updated.shortcutPath))) {
      const scRes = await createDesktopShortcut(
        updated,
        this.iconsDir,
        shortcutRunner.targetExe,
        shortcutRunner.argsPrefix,
        shortcutRunner.workingDir
      );
      if (scRes.ok && scRes.shortcutPath) {
        updated.shortcutPath = scRes.shortcutPath;
      }
    }

    db.accounts[idx] = updated;
    await this.saveDb(db);

    return {
      ok: true,
      message: `Updated "${updated.displayName}".`,
      account: updated,
    };
  }

  async deleteAccount(accountId: string): Promise<{ ok: boolean; message: string }> {
    const db = await this.loadDb();
    const idx = db.accounts.findIndex((a) => a.id === accountId);
    if (idx === -1) {
      return { ok: false, message: 'Account not found.' };
    }

    const [removed] = db.accounts.splice(idx, 1);
    if (db.activeAccountId === accountId) {
      db.activeAccountId = null;
    }
    await this.saveDb(db);

    await removeEntryIfExists(path.join(this.accountsDir, accountId));
    await removeAccountIconAssets(this.iconsDir, removed);

    return { ok: true, message: `Deleted "${removed.displayName}".` };
  }

  async refreshAccountTokensFromLive(accountId: string): Promise<{ ok: boolean; message: string }> {
    const db = await this.loadDb();
    const acc = db.accounts.find((a) => a.id === accountId);
    if (!acc) {
      return { ok: false, message: 'Account not found.' };
    }

    const detected = await this.detectCurrentRiotSession();
    if (!detected.hasSession) {
      return { ok: false, message: 'No active Riot login session detected.' };
    }

    await this.snapshotLiveSessionToDir(path.join(this.accountsDir, accountId));
    acc.riotId = detected.riotId ?? acc.riotId;
    acc.region = detected.region ?? acc.region;
    acc.puuid = detected.puuid ?? acc.puuid;
    acc.loginUsername = detected.loginUsername ?? acc.loginUsername;
    db.activeAccountId = accountId;
    await this.saveDb(db);

    return { ok: true, message: `Synced active Riot session to "${acc.displayName}".` };
  }

  async switchAccount(
    accountId: string,
    overrideLaunchTarget?: LaunchTarget
  ): Promise<SwitchResult> {
    const db = await this.loadDb();
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) {
      return { ok: false, message: `Account "${accountId}" was not found.` };
    }

    const accountFolder = path.join(this.accountsDir, account.id);
    if (!(await pathExists(path.join(accountFolder, 'files')))) {
      return {
        ok: false,
        message: `Saved session files for "${account.displayName}" are missing.`,
      };
    }

    const killResult = await this.killRiotAndLeagueProcesses(
      db.settings.killValorantAndLoR
    );
    if (!killResult.ok) {
      return {
        ok: false,
        message: `Could not close ${killResult.remaining.join(', ')}. If a League match is active, exit the game first (Riot Vanguard blocks force-closing League of Legends.exe).`,
        killedProcesses: killResult.killed,
        remainingProcesses: killResult.remaining,
      };
    }

    // Sync outgoing session's rotated tokens back to its matching saved account
    if (db.settings.syncOutgoingTokens) {
      const currentSession = await this.detectCurrentRiotSession();
      if (currentSession.hasSession && currentSession.puuid) {
        const outgoing = db.accounts.find((a) => a.puuid === currentSession.puuid);
        if (outgoing && outgoing.id !== account.id) {
          await this.snapshotLiveSessionToDir(path.join(this.accountsDir, outgoing.id));
        }
      }
    }

    const registryApplied = await this.restoreSessionFromDir(accountFolder);

    account.lastUsedAt = new Date().toISOString();
    db.activeAccountId = account.id;
    await this.saveDb(db);
    this.pendingAddFlow = false;
    await removeEntryIfExists(this.backupDir);

    const launchTarget =
      overrideLaunchTarget || account.launchTarget || db.settings.defaultLaunchTarget;

    await this.launchRiotExecutable(db.settings.riotClientPath, launchTarget);

    return {
      ok: true,
      message: `Switched to "${account.displayName}" and launched ${
        launchTarget === 'league' ? 'League of Legends' : 'Riot Client'
      }.`,
      account,
      killedProcesses: killResult.killed,
      remainingProcesses: killResult.remaining,
      registryApplied,
    };
  }

  async createAccountDesktopShortcut(
    accountId: string,
    targetExe: string,
    argsPrefix: string,
    workingDir: string
  ): Promise<ShortcutResult> {
    const db = await this.loadDb();
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) {
      return { ok: false, message: 'Account not found.' };
    }

    const result = await createDesktopShortcut(
      account,
      this.iconsDir,
      targetExe,
      argsPrefix,
      workingDir
    );

    if (result.ok && result.shortcutPath) {
      account.shortcutPath = result.shortcutPath;
      await this.saveDb(db);
    }

    return result;
  }
}
