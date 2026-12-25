export type RankTier =
  | 'unranked'
  | 'iron'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'emerald'
  | 'diamond'
  | 'master'
  | 'grandmaster'
  | 'challenger'
  | 'valUnranked'
  | 'valIron'
  | 'valBronze'
  | 'valSilver'
  | 'valGold'
  | 'valPlatinum'
  | 'valDiamond'
  | 'valAscendant'
  | 'valImmortal'
  | 'valRadiant';

export type RankEmblemGame = 'league' | 'valorant' | 'both';

export type AccountLogo =
  | { type: 'rank'; rank: RankTier }
  | { type: 'custom'; fileName: string; dataUrl?: string };

export type LaunchTarget = 'riot' | 'league';

export interface AccountProfile {
  id: string;
  displayName: string;
  riotId?: string;
  loginUsername?: string;
  region?: string;
  puuid?: string;
  notes?: string;
  logo: AccountLogo;
  launchTarget: LaunchTarget;
  createdAt: string;
  lastUsedAt?: string;
  shortcutPath?: string;
}

export interface DetectedRiotSession {
  hasSession: boolean;
  puuid?: string;
  riotId?: string;
  gameName?: string;
  tagLine?: string;
  loginUsername?: string;
  region?: string;
  sourceFile?: string;
}

export interface AppSettings {
  riotClientPath: string;
  defaultLaunchTarget: LaunchTarget;
  closeAppOnSwitch: boolean;
  syncOutgoingTokens: boolean;
  killValorantAndLoR: boolean;
  autoCheckUpdates: boolean;
  rankEmblemGame: RankEmblemGame;
}

export interface AppStateSnapshot {
  accounts: AccountProfile[];
  activeAccountId: string | null;
  settings: AppSettings;
  detectedSession: DetectedRiotSession;
  riotRunning: boolean;
  pendingAddFlow: boolean;
  dataDir: string;
}

export interface KillProcessesResult {
  ok: boolean;
  killed: string[];
  remaining: string[];
  errors: Array<{ process: string; reason: string }>;
}

export interface SwitchResult {
  ok: boolean;
  message: string;
  account?: AccountProfile;
  killedProcesses?: string[];
  remainingProcesses?: string[];
  registryApplied?: boolean;
}

export interface SaveAccountPayload {
  displayName: string;
  notes?: string;
  logo: AccountLogo;
  customImageSource?: CustomImageInput;
  launchTarget: LaunchTarget;
}

export interface UpdateAccountPayload {
  id: string;
  displayName: string;
  notes?: string;
  logo: AccountLogo;
  customImageSource?: CustomImageInput;
  launchTarget: LaunchTarget;
}

export interface CustomImageInput {
  kind: 'path' | 'dataUrl';
  value: string;
  extension?: string;
}

export interface ShortcutResult {
  ok: boolean;
  message: string;
  shortcutPath?: string;
  icoPath?: string;
}

export interface UpdateInfo {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseName: string;
  tagNotes: string;
  publishedAt?: string;
  releaseUrl: string;
  installerUrl?: string;
  installerName?: string;
  installerSize?: number;
  error?: string;
}

export interface UpdateDownloadProgress {
  phase: 'downloading' | 'launching' | 'error';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  message?: string;
}
