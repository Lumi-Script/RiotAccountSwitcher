import { app, BrowserWindow } from 'electron';

let activeRasterizers = 0;

export function isRasterizing(): boolean {
  return activeRasterizers > 0;
}

function mimeFromBuffer(buf: Buffer, fallbackExt?: string): string {
  const head = buf.subarray(0, 64).toString('utf-8').trimStart();
  if (head.startsWith('<svg') || head.startsWith('<?xml')) {
    return 'image/svg+xml';
  }
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buf.length >= 4 && buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) {
    return 'image/x-icon';
  }
  if (fallbackExt === 'svg') return 'image/svg+xml';
  if (fallbackExt === 'jpg' || fallbackExt === 'jpeg') return 'image/jpeg';
  if (fallbackExt === 'webp') return 'image/webp';
  if (fallbackExt === 'ico') return 'image/x-icon';
  return 'image/png';
}

export function bufferToDataUrl(buf: Buffer, fallbackExt?: string): string {
  const mime = mimeFromBuffer(buf, fallbackExt);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/**
 * Renders any Chromium-supported image (SVG, PNG, JPG, WebP, ICO) into resized
 * transparent PNG buffers using a hidden Electron BrowserWindow 2D canvas.
 */
export async function rasterizeToPngSizes(
  source: Buffer | string,
  sizes: readonly number[]
): Promise<Array<{ size: number; png: Buffer }>> {
  await app.whenReady();

  const dataUrl =
    typeof source === 'string'
      ? source
      : bufferToDataUrl(source);

  activeRasterizers += 1;
  const win = new BrowserWindow({
    show: false,
    width: 300,
    height: 300,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    await win.loadURL('data:text/html;charset=utf-8,<!doctype html><html><body></body></html>');

    const payload = JSON.stringify({ dataUrl, sizes: [...sizes] });
    const pngDataUrls = (await win.webContents.executeJavaScript(`
      (async () => {
        const { dataUrl, sizes } = ${payload};
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = () => reject(new Error('Failed to decode image for icon conversion.'));
          img.src = dataUrl;
        });

        const srcW = img.naturalWidth || img.width || 256;
        const srcH = img.naturalHeight || img.height || 256;

        return sizes.map((size) => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, size, size);
          const scale = Math.min(size / srcW, size / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          const dx = (size - drawW) / 2;
          const dy = (size - drawH) / 2;
          ctx.drawImage(img, dx, dy, drawW, drawH);
          return canvas.toDataURL('image/png');
        });
      })();
    `)) as string[];

    return sizes.map((size, idx) => {
      const base64 = pngDataUrls[idx].replace(/^data:image\/png;base64,/, '');
      return { size, png: Buffer.from(base64, 'base64') };
    });
  } finally {
    if (!win.isDestroyed()) {
      win.destroy();
    }
    activeRasterizers = Math.max(0, activeRasterizers - 1);
  }
}
