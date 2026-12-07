import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(webDir, '..');
const generatedDataPath = path.join(webDir, 'src', 'data', 'releases.generated.json');
const publicReleasePath = path.join(webDir, 'public', 'release.json');

const REPO_OWNER = 'Lumi-Script';
const REPO_NAME = 'RiotAccountSwitcher';
const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
const RELEASES_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=25`;

const DEFAULT_FALLBACK_SIZE = '4.9 MB';

function stripPgpSignature(message) {
  const marker = '-----BEGIN PGP SIGNATURE-----';
  const idx = message.indexOf(marker);
  return (idx >= 0 ? message.slice(0, idx) : message).trim();
}

function formatMb(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return DEFAULT_FALLBACK_SIZE;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseSemverParts(version) {
  const clean = version.trim().replace(/^v/i, '').split('-')[0];
  const parts = clean.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length === 0 || parts.some((n) => Number.isNaN(n))) return null;
  while (parts.length < 3) parts.push(0);
  return parts;
}

function compareVersionsDesc(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (pa && pb) {
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i += 1) {
      const diff = (pb[i] ?? 0) - (pa[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return 0;
  }
  return b.localeCompare(a);
}

function buildHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'RiotAccountSwitcher-Web-Sync',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function readLocalGitTags() {
  try {
    const format = '%(refname:short)%1f%(creatordate:iso-strict)%1f%(contents:subject)%1f%(contents:body)%1e';
    const raw = execFileSync(
      'git',
      ['for-each-ref', '--sort=-v:refname', `--format=${format}`, 'refs/tags/v*'],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );

    const tags = new Map();
    for (const record of raw.split('\x1e')) {
      const trimmedRecord = record.trim();
      if (!trimmedRecord) continue;
      const [version = '', date = '', subject = '', body = ''] = record.split('\x1f');
      const cleanVersion = version.trim();
      if (!cleanVersion) continue;
      tags.set(cleanVersion, {
        version: cleanVersion,
        date: date.trim() || undefined,
        subject: subject.trim(),
        body: stripPgpSignature(body),
      });
    }
    return tags;
  } catch {
    return new Map();
  }
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  return res.json();
}

async function fetchRemoteAnnotatedTagMessage(tagName) {
  try {
    const refData = await fetchJson(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/git/ref/tags/${encodeURIComponent(tagName)}`,
    );
    if (refData?.object?.type !== 'tag' || !refData?.object?.url) {
      return null;
    }
    const tagData = await fetchJson(refData.object.url);
    const cleaned = stripPgpSignature(tagData?.message ?? '');
    if (!cleaned) return null;
    const lines = cleaned.split(/\r?\n/);
    const subject = lines[0]?.trim() ?? '';
    const body = lines.slice(1).join('\n').trim();
    return { subject, body };
  } catch {
    return null;
  }
}

function parseReleaseNotes(tagMessage, releaseBody, version) {
  const source = (tagMessage?.body || tagMessage?.subject || releaseBody || '').trim();
  const lines = source.split(/\r?\n/);

  const summaryLines = [];
  const highlights = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^##\s+what['’]?s changed/i.test(line)) continue;
    if (/^\*\*full changelog\*\*:/i.test(line)) continue;

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      highlights.push(bulletMatch[1].trim());
    } else if (!line.startsWith('#')) {
      summaryLines.push(line);
    }
  }

  let summary = summaryLines.join(' ').trim();
  if (!summary && highlights.length > 0) {
    summary = `Release ${version} published via GitHub Releases.`;
  }
  if (!summary) {
    summary = `Windows release ${version} for Riot Account Switcher.`;
  }

  return { summary, highlights };
}

function pickInstallerAsset(assets = []) {
  return (
    assets.find(
      (a) => a.name?.toLowerCase().endsWith('.exe') && a.name.toLowerCase().includes('setup'),
    ) ?? assets.find((a) => a.name?.toLowerCase().endsWith('.exe'))
  );
}

function fallbackDownloadUrl(version) {
  const bare = version.replace(/^v/i, '');
  return `${REPO_URL}/releases/download/${version}/Riot.Account.Switcher_${bare}_x64-setup.exe`;
}

async function main() {
  const localTags = readLocalGitTags();

  let githubReleases = [];
  try {
    const payload = await fetchJson(RELEASES_API);
    if (Array.isArray(payload)) {
      githubReleases = payload.filter((r) => !r.draft && r.tag_name);
    }
  } catch (err) {
    console.warn(`[sync-releases] GitHub Releases fetch skipped (${err.message}). Using local git tags / existing cache.`);
  }

  if (localTags.size === 0 && githubReleases.length === 0) {
    try {
      await fs.access(generatedDataPath);
      console.log('[sync-releases] No git tags or GitHub data available; keeping existing releases.generated.json.');
      return;
    } catch {
      // Fall through and write a minimal default below
    }
  }

  const releaseByTag = new Map();
  for (const rel of githubReleases) {
    releaseByTag.set(rel.tag_name, rel);
  }

  const allVersions = Array.from(new Set([...localTags.keys(), ...releaseByTag.keys()]))
    .filter((v) => /^v/i.test(v))
    .sort(compareVersionsDesc);

  const releases = [];
  for (const version of allVersions) {
    const localTag = localTags.get(version);
    const ghRel = releaseByTag.get(version);

    let tagMeta = localTag
      ? { subject: localTag.subject, body: localTag.body }
      : null;

    if (!tagMeta && ghRel && (process.env.GITHUB_TOKEN || process.env.GH_TOKEN)) {
      tagMeta = await fetchRemoteAnnotatedTagMessage(version);
    }

    const asset = ghRel ? pickInstallerAsset(ghRel.assets) : undefined;
    const { summary, highlights } = parseReleaseNotes(tagMeta, ghRel?.body, version);

    const badgeText =
      (tagMeta?.subject && tagMeta.subject !== version && tagMeta.subject) ||
      (ghRel?.name && ghRel.name !== version && ghRel.name !== `Riot Account Switcher ${version}`
        ? ghRel.name
        : '') ||
      (ghRel?.prerelease ? 'Pre-release' : 'GitHub Release');

    releases.push({
      version,
      tag: badgeText,
      summary,
      highlights,
      publishedAt: ghRel?.published_at ?? localTag?.date,
      releaseUrl: ghRel?.html_url ?? `${REPO_URL}/releases/tag/${version}`,
      downloadUrl: asset?.browser_download_url,
      sizeLabel: asset ? formatMb(asset.size) : undefined,
      prerelease: Boolean(ghRel?.prerelease),
      hasRelease: Boolean(ghRel),
    });
  }

  const latestEntry =
    releases.find((r) => !r.prerelease && r.hasRelease) ??
    releases.find((r) => !r.prerelease) ??
    releases[0] ?? {
      version: 'v1.1.0',
      tag: 'WebView2 Rewrite',
      summary: 'Native Rust + Tauri v2 WebView2 release.',
      highlights: [],
      publishedAt: undefined,
      releaseUrl: `${REPO_URL}/releases/latest`,
      downloadUrl: fallbackDownloadUrl('v1.1.0'),
      sizeLabel: DEFAULT_FALLBACK_SIZE,
      prerelease: false,
      hasRelease: false,
    };

  const output = {
    syncedAt: new Date().toISOString(),
    latest: {
      version: latestEntry.version,
      downloadUrl: latestEntry.downloadUrl ?? fallbackDownloadUrl(latestEntry.version),
      releaseUrl: latestEntry.releaseUrl,
      sizeLabel: latestEntry.sizeLabel ?? DEFAULT_FALLBACK_SIZE,
      publishedAt: latestEntry.publishedAt,
    },
    releases: releases.map(({ hasRelease: _hasRelease, ...rest }) => rest),
  };

  await fs.mkdir(path.dirname(generatedDataPath), { recursive: true });
  await fs.writeFile(generatedDataPath, `${JSON.stringify(output, null, 2)}\n`, 'utf-8');

  await fs.mkdir(path.dirname(publicReleasePath), { recursive: true });
  await fs.writeFile(publicReleasePath, `${JSON.stringify(output.latest, null, 2)}\n`, 'utf-8');

  console.log(
    `[sync-releases] Synced ${releases.length} version(s); latest=${output.latest.version} (${output.latest.sizeLabel})`,
  );
}

main().catch((err) => {
  console.error('[sync-releases] Failed:', err);
  process.exit(1);
});
