import releasesData from './releases.generated.json';

export const REPO_URL = 'https://github.com/Lumi-Script/RiotAccountSwitcher';
export const RELEASES_URL = `${REPO_URL}/releases`;
export const LATEST_RELEASE_URL = `${REPO_URL}/releases/latest`;
export const LATEST_RELEASE_API =
  'https://api.github.com/repos/Lumi-Script/RiotAccountSwitcher/releases/latest';

export interface ReleaseMeta {
  version: string;
  downloadUrl: string;
  releaseUrl: string;
  sizeLabel: string;
  publishedAt?: string;
}

export interface ReleaseHistoryEntry {
  version: string;
  tag: string;
  summary: string;
  highlights: string[];
  publishedAt?: string;
  releaseUrl: string;
  downloadUrl?: string;
  sizeLabel?: string;
  prerelease?: boolean;
}

export const FALLBACK_RELEASE: ReleaseMeta = releasesData.latest;
export const FALLBACK_VERSION = FALLBACK_RELEASE.version;
export const FALLBACK_INSTALLER_SIZE = FALLBACK_RELEASE.sizeLabel;
export const FALLBACK_INSTALLER_URL = FALLBACK_RELEASE.downloadUrl;
export const RELEASE_HISTORY: ReleaseHistoryEntry[] = releasesData.releases;

export const FAQ_ITEMS = [
  {
    q: 'Does Riot Account Switcher store my password or email?',
    a: 'No. Like TcNo-Acc-Switcher, it never asks for, reads, or stores your Riot username or password. When you check "Stay signed in" inside the official Riot Client, Riot writes local session files (such as RiotGamesPrivateSettings.yaml) on your PC. The switcher simply snapshots and swaps those local session files between accounts.',
  },
  {
    q: 'Is it safe to use with Riot Vanguard and League of Legends?',
    a: 'Yes. Riot Account Switcher does not inject into game memory, modify game binaries, or bypass Vanguard. It only shuts down closed client processes and swaps Riot Client session configuration files on disk before launching the official RiotClientServices.exe.',
  },
  {
    q: 'Why does Windows SmartScreen warn when running the installer?',
    a: 'Open-source Windows binaries without an expensive commercial EV code-signing certificate initially show a Windows SmartScreen prompt until Microsoft Defender builds reputation or SignPath Foundation code signing is enabled. The entire app and GitHub Actions build pipeline are open-source and reproducible.',
  },
  {
    q: 'How big is the installer and what does it require?',
    a: 'Since v1.1.0 (rewritten in Rust + Tauri v2 WebView2), the Windows installer is ~4.9 MB. It runs on Windows 10 and Windows 11 (64-bit) using the built-in Microsoft Edge WebView2 runtime.',
  },
  {
    q: 'Where are my saved accounts, logos, and settings stored?',
    a: 'Everything is stored locally in %AppData%\\RiotAccSwitcher\\ (accounts.json, accounts/, and icons/). Uninstalling or upgrading the app preserves your saved accounts and desktop shortcuts.',
  },
  {
    q: 'How do Desktop Shortcuts work?',
    a: 'Clicking the desktop shortcut button on any account creates a Windows .lnk shortcut named strictly after that account (for example, "Main Diamond") using its League rank emblem or custom logo as the .ico icon. Double-clicking it switches accounts silently in the background and launches League or Riot Client directly.',
  },
  {
    q: 'What if League of Legends is currently in an active match?',
    a: 'Riot Vanguard protects the active in-game League of Legends.exe process while a match is running. The switcher attempts graceful quit signals via the Riot/League lockfile API and WM_CLOSE first; if Vanguard still locks an active game, it safely aborts the swap and asks you to exit the match first so your session files are never corrupted.',
  },
] as const;

export const SETUP_STEPS = [
  {
    title: 'Download and run the Windows installer',
    detail:
      'Download the latest setup .exe (~4.9 MB) from GitHub Releases and run it. If Windows SmartScreen appears on an early build, click "More info" → "Run anyway", or build directly from the public source.',
  },
  {
    title: 'Click "Add Account" to open a fresh Riot Client',
    detail:
      'Riot Account Switcher safely backs up your current session, closes any open Riot or League processes, clears the active session state, and launches a clean Riot Client login window.',
  },
  {
    title: 'Sign in with "Stay signed in" checked',
    detail:
      'Log into your Riot account inside the official Riot Client and make sure "Stay signed in" is enabled. The switcher automatically detects your Riot ID (GameName#TAG) and region from the local JWT.',
  },
  {
    title: 'Customize your account name and logo, then click Save',
    detail:
      'Give the account any custom display name, choose between launching League of Legends directly or the Riot Client, and pick one of the 11 League rank emblems or upload your own PNG/JPG/SVG/WebP/ICO logo.',
  },
  {
    title: 'Switch with one click or create a Desktop Shortcut',
    detail:
      'Click "Switch & Launch" on any card—or click the Desktop Shortcut button to place an icon on your Desktop named after the account itself for instant, windowless switching.',
  },
] as const;
