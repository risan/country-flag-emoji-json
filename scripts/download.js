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

(async () => {
  if (process.argv.includes('--clean')) {
    // data/ also has the country data of the site, so only what this script and build.js write goes.
    const images = (await fs.readdir('data')).filter((name) => name.startsWith('openmoji-'));

    for (const name of ['emoji-sequences.txt', ...images]) {
      await fs.rm(`data/${name}`, { recursive: true, force: true });
    }
  }

  await downloadEmojiSequences();

  console.log('✓ Done');
})();
