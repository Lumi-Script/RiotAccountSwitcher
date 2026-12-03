import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { getRankSvg } from '../src/shared/ranks';
import type {
  AccountLogo,
  AccountProfile,
  CustomImageInput,
  ShortcutResult,
} from '../src/shared/types';

const execFileAsync = promisify(execFile);

const ICO_SIZES = [16, 32, 48, 256] as const;

/**
 * Wraps PNG buffers into a valid Windows .ico container (Vista+ PNG-in-ICO format).
 * Supports full 32-bit RGBA transparency at all standard Windows icon sizes.
 */
function buildIcoFromPngBuffers(entries: Array<{ size: number; png: Buffer }>): Buffer {
  const headerSize = 6;
  const dirEntrySize = 16;
  const directoryTotal = headerSize + entries.length * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved, must be 0
  header.writeUInt16LE(1, 2); // Image type: 1 = ICO
  header.writeUInt16LE(entries.length, 4); // Image count

  const dirBuffers: Buffer[] = [];
  let currentOffset = directoryTotal;

  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir.writeUInt8(size >= 256 ? 0 : size, 0); // Width (0 means 256)
    dir.writeUInt8(size >= 256 ? 0 : size, 1); // Height (0 means 256)
    dir.writeUInt8(0, 2); // Color palette count (0 = no palette)
    dir.writeUInt8(0, 3); // Reserved
    dir.writeUInt16LE(1, 4); // Color planes
    dir.writeUInt16LE(32, 6); // Bits per pixel
    dir.writeUInt32LE(png.length, 8); // Size of image data in bytes
    dir.writeUInt32LE(currentOffset, 12); // Offset of image data from beginning of file
    dirBuffers.push(dir);
    currentOffset += png.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...entries.map((e) => e.png)]);
}

async function runPowerShellEncoded(script: string): Promise<string> {
  const fullScript = `$ProgressPreference = 'SilentlyContinue'\n${script}`;
  const encoded = Buffer.from(fullScript, 'utf16le').toString('base64');
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { windowsHide: true }
  );
  return stdout.trim();
}

export async function getWindowsDesktopPath(): Promise<string> {
  try {
    const out = await runPowerShellEncoded(`[Environment]::GetFolderPath('Desktop')`);
    if (out) return out;
  } catch {
    // Fallback below
  }
  const userProfile = process.env.USERPROFILE || process.env.HOME || 'C:\\Users\\Public';
  return path.join(userProfile, 'Desktop');
}

export function sanitizeShortcutName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '');
  return cleaned || 'Riot Account';
}

export async function saveCustomLogoFile(
  iconsDir: string,
  accountId: string,
  source: CustomImageInput
): Promise<{ fileName: string; dataUrl: string }> {
  await fs.mkdir(iconsDir, { recursive: true });

  let inputBuffer: Buffer;
  if (source.kind === 'path') {
    inputBuffer = await fs.readFile(source.value);
  } else {
    const match = source.value.match(/^data:image\/[^;]+;base64,(.+)$/);
    if (!match) {
      throw new Error('Invalid custom image data URL.');
    }
    inputBuffer = Buffer.from(match[1], 'base64');
  }

  // Normalize any input image (PNG, JPG, WebP, SVG, ICO/TIFF) to a crisp 256x256 PNG
  const normalizedPng = await sharp(inputBuffer)
    .resize(256, 256, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer();

  const fileName = `${accountId}.png`;
  const destPath = path.join(iconsDir, fileName);
  await fs.writeFile(destPath, normalizedPng);

  return {
    fileName,
    dataUrl: `data:image/png;base64,${normalizedPng.toString('base64')}`,
  };
}

export async function loadCustomLogoDataUrl(
  iconsDir: string,
  fileName: string
): Promise<string | undefined> {
  try {
    const fullPath = path.join(iconsDir, fileName);
    const buf = await fs.readFile(fullPath);
    return `data:image/png;base64,${buf.toString('base64')}`;
  } catch {
    return undefined;
  }
}

export async function generateAccountIco(
  iconsDir: string,
  accountId: string,
  logo: AccountLogo
): Promise<string> {
  await fs.mkdir(iconsDir, { recursive: true });

  let sourceBuffer: Buffer;
  if (logo.type === 'rank') {
    const svg = getRankSvg(logo.rank, 256);
    sourceBuffer = Buffer.from(svg, 'utf-8');
  } else {
    const customPath = path.join(iconsDir, logo.fileName);
    sourceBuffer = await fs.readFile(customPath);
  }

  const pngEntries = await Promise.all(
    ICO_SIZES.map(async (size) => {
      const png = await sharp(sourceBuffer)
        .resize(size, size, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer();
      return { size, png };
    })
  );

  const icoBuffer = buildIcoFromPngBuffers(pngEntries);
  const icoPath = path.join(iconsDir, `${accountId}.ico`);
  await fs.writeFile(icoPath, icoBuffer);
  return icoPath;
}

export async function createDesktopShortcut(
  account: AccountProfile,
  iconsDir: string,
  targetExePath: string,
  baseArgumentsPrefix: string,
  workingDirectory: string
): Promise<ShortcutResult> {
  try {
    const desktopDir = await getWindowsDesktopPath();
    await fs.mkdir(desktopDir, { recursive: true });

    const icoPath = await generateAccountIco(iconsDir, account.id, account.logo);
    const safeName = sanitizeShortcutName(account.displayName);
    const shortcutPath = path.join(desktopDir, `${safeName}.lnk`);

    // Remove previous shortcut if account was renamed and old shortcut still exists
    if (account.shortcutPath && account.shortcutPath !== shortcutPath) {
      try {
        await fs.unlink(account.shortcutPath);
      } catch {
        // Ignore if user already moved/deleted old shortcut
      }
    }

    const args = `${baseArgumentsPrefix ? `${baseArgumentsPrefix} ` : ''}--switch "${account.id}"`;

    const psEscape = (val: string) => `'${val.replace(/'/g, "''")}'`;

    const psScript = `
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut(${psEscape(shortcutPath)})
$Shortcut.TargetPath = ${psEscape(targetExePath)}
$Shortcut.Arguments = ${psEscape(args)}
$Shortcut.WorkingDirectory = ${psEscape(workingDirectory)}
$Shortcut.IconLocation = ${psEscape(`${icoPath},0`)}
$Shortcut.Description = ${psEscape(account.displayName)}
$Shortcut.Save()
`;

    await runPowerShellEncoded(psScript);

    return {
      ok: true,
      message: `Desktop shortcut "${safeName}" created.`,
      shortcutPath,
      icoPath,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to create desktop shortcut.',
    };
  }
}

export async function removeAccountIconAssets(iconsDir: string, account: AccountProfile): Promise<void> {
  const candidates = [path.join(iconsDir, `${account.id}.ico`)];
  if (account.logo.type === 'custom' && account.logo.fileName) {
    candidates.push(path.join(iconsDir, account.logo.fileName));
  }
  await Promise.all(
    candidates.map(async (file) => {
      try {
        await fs.unlink(file);
      } catch {
        // Ignore missing
      }
    })
  );
}
