const { execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

if (!process.versions.electron) {
  const electronPath = require('electron');
  execFileSync(electronPath, [__filename], {
    stdio: 'inherit',
    windowsHide: true,
  });
  process.exit(0);
}

const { app } = require('electron');
const { generateAccountIco } = require('../dist-electron/electron/shortcutService');

app.whenReady().then(async () => {
  try {
    const resourcesDir = path.resolve(__dirname, '..', 'resources');
    await fs.mkdir(resourcesDir, { recursive: true });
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
