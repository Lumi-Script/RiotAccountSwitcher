const fs = require('node:fs/promises');
const path = require('node:path');
const { generateAccountIco } = require('../dist-electron/electron/shortcutService');

async function main() {
  const resourcesDir = path.resolve(__dirname, '..', 'resources');
  await fs.mkdir(resourcesDir, { recursive: true });
  const icoPath = await generateAccountIco(resourcesDir, 'icon', {
    type: 'rank',
    rank: 'challenger',
  });
  console.log(`Generated app icon: ${icoPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
