// Writes dist/licenses.txt: the copyright and permission notices of everything that the site gives to a visitor.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const BUNDLE_LIST = 'dist/.vite/licenses.json';

const file = (path) => readFileSync(path, 'utf8').trim();

// What Vite does not list: data, pictures, fonts, styles and code that does not go through the bundle of the browser.
const OTHERS = [
  ['Unicode CLDR: names of countries', file('../data/UNICODE-LICENSE.txt')],
  [
    'OpenMoji: flag pictures',
    'All flags are designed by OpenMoji (https://openmoji.org/), licensed CC BY-SA 4.0:\nhttps://creativecommons.org/licenses/by-sa/4.0/',
  ],
  ['Lucide: icons', file('licenses/lucide.txt')],
  ['world-atlas: shapes of the maps, from Natural Earth (public domain)', file('node_modules/world-atlas/LICENSE')],
  ['Schibsted Grotesk: font', file('node_modules/@fontsource-variable/schibsted-grotesk/LICENSE')],
  ['Fragment Mono: font', file('node_modules/@fontsource/fragment-mono/LICENSE')],
  ['Astro', file('node_modules/astro/LICENSE')],
  // The rest of this file is about the packages inside the Vite tool, which the site does not have.
  ['Vite', file('node_modules/vite/LICENSE.md').split('# Licenses of bundled dependencies')[0].trim()],
  ['Paraglide JS', file('node_modules/@inlang/paraglide-js/LICENSE')],
  ['Tailwind CSS', file('node_modules/tailwindcss/LICENSE')],
];

const bundled = JSON.parse(readFileSync(BUNDLE_LIST, 'utf8')).map(({ name, version, text }) => {
  if (!text) {
    throw new Error(`${name} has no license text.`);
  }

  return [`${name} ${version}`, text.trim()];
});

writeFileSync(
  'dist/licenses.txt',
  [...OTHERS, ...bundled]
    .map(([name, text]) => `${'='.repeat(72)}\n${name}\n${'='.repeat(72)}\n\n${text}\n`)
    .join('\n'),
);
rmSync('dist/.vite', { recursive: true });
