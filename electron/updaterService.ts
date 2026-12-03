import { app, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { UpdateDownloadProgress, UpdateInfo } from '../src/shared/types';

const GITHUB_OWNER = 'Lumi-Script';
const GITHUB_REPO = 'RiotAccountSwitcher';

interface GitHubReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url: string;
  prerelease?: boolean;
  draft?: boolean;
  assets?: GitHubReleaseAsset[];
}

interface GitHubRefResponse {
  object?: {
    sha: string;
    type: string;
    url: string;
  };
}

interface GitHubTagObjectResponse {
  message?: string;
}

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareSemver(aRaw: string, bRaw: string): number {
  const aClean = normalizeVersion(aRaw);
  const bClean = normalizeVersion(bRaw);

  const [aCore, aPre = ''] = aClean.split('-', 2);
  const [bCore, bPre = ''] = bClean.split('-', 2);

  const aParts = aCore.split('.').map((n) => parseInt(n, 10) || 0);
  const bParts = bCore.split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(aParts.length, bParts.length, 3);

  for (let i = 0; i < maxLen; i += 1) {
    const av = aParts[i] ?? 0;
    const bv = bParts[i] ?? 0;
    if (av !== bv) return av > bv ? 1 : -1;
  }

  // Stable release > pre-release for the same core version
  if (!aPre && bPre) return 1;
  if (aPre && !bPre) return -1;
  if (aPre !== bPre) return aPre.localeCompare(bPre);
  return 0;
}

function stripPgpSignature(message: string): string {
  const sigIdx = message.indexOf('-----BEGIN PGP SIGNATURE-----');
  return (sigIdx !== -1 ? message.slice(0, sigIdx) : message).trim();
}

async function fetchGitHubJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `RiotAccountSwitcher/${app.getVersion()}`,
      },
    });
    if (!res.ok) {
      throw new Error(`GitHub API responded with HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAnnotatedTagNotes(tagName: string): Promise<string> {
  try {
    const refUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/git/ref/tags/${encodeURIComponent(tagName)}`;
    const refData = await fetchGitHubJson<GitHubRefResponse>(refUrl, 6000);
    if (refData.object?.type === 'tag' && refData.object.url) {
      const tagData = await fetchGitHubJson<GitHubTagObjectResponse>(
        refData.object.url,
        6000
      );
      if (tagData.message) {
        return stripPgpSignature(tagData.message);
      }
    }
  } catch {
    // Non-fatal; caller falls back to release body
  }
  return '';
}

export async function checkForUpdates(): Promise<UpdateInfo> {
  const currentVersion = normalizeVersion(app.getVersion());
  const releaseApiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
  const fallbackReleaseUrl = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;

  try {
    const release = await fetchGitHubJson<GitHubReleaseResponse>(releaseApiUrl);
    const tagName = release.tag_name || `v${currentVersion}`;
    const latestVersion = normalizeVersion(tagName);
    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;

    const installerAsset = release.assets?.find((a) =>
      a.name.toLowerCase().endsWith('.exe')
    );

    const gitTagNotes = await fetchAnnotatedTagNotes(tagName);
    const releaseBody = (release.body || '').trim();
    const tagNotes = gitTagNotes || releaseBody || 'No release notes provided.';

    return {
      updateAvailable,
      currentVersion,
      latestVersion,
      tagName,
      releaseName: release.name || tagName,
      tagNotes,
      publishedAt: release.published_at,
      releaseUrl: release.html_url || fallbackReleaseUrl,
      installerUrl: installerAsset?.browser_download_url,
      installerName: installerAsset?.name,
      installerSize: installerAsset?.size,
    };
  } catch (err) {
    return {
      updateAvailable: false,
      currentVersion,
      latestVersion: currentVersion,
      tagName: `v${currentVersion}`,
      releaseName: `v${currentVersion}`,
      tagNotes: '',
      releaseUrl: fallbackReleaseUrl,
      error: err instanceof Error ? err.message : 'Unable to reach GitHub releases.',
    };
  }
}

export async function downloadAndInstallUpdate(
  installerUrl: string,
  installerName: string | undefined,
  onProgress: (progress: UpdateDownloadProgress) => void
): Promise<{ ok: boolean; message: string }> {
  if (
    !installerUrl.startsWith('https://github.com/') &&
    !installerUrl.startsWith('https://objects.githubusercontent.com/')
  ) {
    return { ok: false, message: 'Refused download from untrusted URL.' };
  }

  const safeName = (installerName || 'RiotAccountSwitcher-Update.exe').replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );
  const destPath = path.join(os.tmpdir(), safeName);

  try {
    const res = await fetch(installerUrl, {
      headers: {
        'User-Agent': `RiotAccountSwitcher/${app.getVersion()}`,
      },
      redirect: 'follow',
    });
    if (!res.ok || !res.body) {
      throw new Error(`Download failed with HTTP ${res.status}`);
    }

    const totalBytes = Number(res.headers.get('content-length') || 0);
    let downloadedBytes = 0;

    onProgress({
      phase: 'downloading',
      percent: 0,
      downloadedBytes: 0,
      totalBytes,
    });

    const tmpPart = `${destPath}.part`;
    const fileStream = fs.createWriteStream(tmpPart);
    const reader = res.body.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          downloadedBytes += value.byteLength;
          if (!fileStream.write(value)) {
            await new Promise<void>((resolve) => fileStream.once('drain', resolve));
          }
          const percent =
            totalBytes > 0
              ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
              : 0;
          onProgress({
            phase: 'downloading',
            percent,
            downloadedBytes,
            totalBytes,
          });
        }
      }
      await new Promise<void>((resolve, reject) => {
        fileStream.on('finish', resolve);
        fileStream.on('error', reject);
        fileStream.end();
      });
    } catch (err) {
      fileStream.destroy();
      await fsp.rm(tmpPart, { force: true }).catch(() => {});
      throw err;
    }

    // Verify PE executable header ("MZ") before launching
    const fh = await fsp.open(tmpPart, 'r');
    try {
      const header = Buffer.alloc(2);
      await fh.read(header, 0, 2, 0);
      if (header[0] !== 0x4d || header[1] !== 0x5a) {
        throw new Error('Downloaded file is not a valid Windows executable.');
      }
    } finally {
      await fh.close();
    }

    await fsp.rename(tmpPart, destPath);

    onProgress({
      phase: 'launching',
      percent: 100,
      downloadedBytes,
      totalBytes: totalBytes || downloadedBytes,
      message: 'Launching installer...',
    });

    const child = spawn(destPath, [], {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();

    // Quit current instance shortly so NSIS can upgrade files without locks
    setTimeout(() => {
      app.quit();
    }, 350);

    return { ok: true, message: 'Installer launched.' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Update download failed.';
    onProgress({
      phase: 'error',
      percent: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      message,
    });
    return { ok: false, message };
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  if (url.startsWith('https://')) {
    await shell.openExternal(url);
  }
}
