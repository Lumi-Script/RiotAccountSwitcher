const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const resourcesDir = path.join(rootDir, 'resources');

if (!process.versions.electron) {
  fs.mkdirSync(resourcesDir, { recursive: true });

  // Unwrap hard-wrapped lines inside paragraphs so NSIS wraps smoothly to its dialog width
  const rawLicense = fs.readFileSync(path.join(rootDir, 'LICENSE'), 'utf-8');
  const unwrappedLicense = rawLicense
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((para) => para.replace(/\n+/g, ' ').trim())
    .filter(Boolean)
    .join('\r\n\r\n');
  const licenseOutPath = path.join(resourcesDir, 'installer-license.txt');
  fs.writeFileSync(licenseOutPath, unwrappedLicense + '\r\n', 'utf-8');
  console.log(`Generated installer license: ${licenseOutPath}`);

  const electronPath = require('electron');
  execFileSync(electronPath, [__filename], {
    stdio: 'inherit',
    windowsHide: true,
  });
  process.exit(0);
}

const { app } = require('electron');
const { generateAccountIco } = require('../dist-electron/electron/shortcutService');

// Prevent Electron from quitting when temporary rasterizer BrowserWindow closes
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  try {
    await fsp.mkdir(resourcesDir, { recursive: true });
    const icoPath = await generateAccountIco(resourcesDir, 'icon', {
      type: 'rank',
      rank: 'challenger',
    });
    console.log(`Generated app icon: ${icoPath}`);
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
});
