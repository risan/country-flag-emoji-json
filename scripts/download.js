#!/usr/bin/env node
const fs = require('node:fs/promises');

const UNICODE_VERSION = '18.0.0';
const SEQUENCES_FILE = 'data/emoji-sequences.txt';

const downloadEmojiSequences = async () => {
  console.log(`+ Downloading Unicode ${UNICODE_VERSION} emoji sequences...`);

  const res = await fetch(`https://unicode.org/Public/${UNICODE_VERSION}/emoji/emoji-sequences.txt`);

  if (!res.ok) {
    throw new Error(`Failed to download emoji sequences: HTTP ${res.status}`);
  }

  await fs.mkdir('data', { recursive: true });
  await fs.writeFile(SEQUENCES_FILE, await res.text());
};

// data/ also has the country data of the site, so only what this script and build.js write goes.
const clean = async (directory = 'data') => {
  const names = await fs.readdir(directory).catch((error) => {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  });

  // build.js keeps the images of each OpenMoji version in its own folder.
  const own = names.filter((name) => name === 'emoji-sequences.txt' || /^openmoji-\d+\.\d+\.\d+$/.test(name));

  for (const name of own) {
    await fs.rm(`${directory}/${name}`, { recursive: true, force: true });
  }
};

const main = async () => {
  if (process.argv.includes('--clean')) {
    await clean();
  }

  await downloadEmojiSequences();

  console.log('✓ Done');
};

if (require.main === module) {
  main();
}

module.exports = { clean };
