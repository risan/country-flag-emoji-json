import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

// Cloudflare's free plan allows 20,000 files per deployment and 25 MiB per file.
const MAX_FILES = 19000;
const MAX_FILE_BYTES = 24 * 1024 * 1024;
const DIST_DIR = 'dist';

const files = readdirSync(DIST_DIR, { recursive: true })
  .map((name) => path.join(DIST_DIR, name))
  .filter((file) => statSync(file).isFile());
const bytes = files.reduce((total, file) => total + statSync(file).size, 0);
const oversized = files.filter((file) => statSync(file).size > MAX_FILE_BYTES);
const sourceMaps = files.filter((file) => file.endsWith('.map'));

function fail(message) {
  console.error(message);
  process.exit(1);
}

console.log(`${DIST_DIR}/ has ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB (limit ${MAX_FILES} files).`);

if (files.length > MAX_FILES) {
  fail(`Too many files: ${files.length} > ${MAX_FILES}.`);
}

// Cloudflare serves the nearest 404.html up the path, one per language.
for (const notFoundPage of ['404.html', 'id/404.html']) {
  if (!existsSync(path.join(DIST_DIR, notFoundPage))) {
    fail(`${DIST_DIR}/${notFoundPage} is missing.`);
  }
}

// PagePatrol counts each page once, and lists the broken links that lead to a 404 page.
for (const file of files.filter((name) => name.endsWith('.html'))) {
  const html = readFileSync(file, 'utf8');
  const tags = html.match(/<script[^>]*patrol\.risanb\.com[^>]*>/g) ?? [];
  const isMissing = path.basename(file) === '404.html';

  if (
    tags.length !== 1 ||
    !tags[0].includes('data-site="country.datatins.com"') ||
    tags[0].includes('data-missing') !== isMissing ||
    tags[0].includes('data-auto="false"') !== isMissing
  ) {
    fail(`${file} does not have the right PagePatrol script.`);
  }

  const downloads = html.match(/<a\s[^>]*href="\/(?:api|csv|download)\/[^"]+\.(?:csv|json|zip)"[^>]*>/g) ?? [];

  if (downloads.some((link) => !link.includes('data-pagepulse-click="Download data"'))) {
    fail(`${file} has a download that PagePatrol does not count.`);
  }
}

if (sourceMaps.length > 0) {
  fail(`Source maps must not be public:\n${sourceMaps.join('\n')}`);
}

// See `older-phones` in astro.config.mjs. Pages have scripts and styles inside too. Only their code is checked: the data
// of a page can have any text.
// `light-dark()` is translated for older phones. `color-mix()` is not: in a fill or a variable, where a colour says what
// something is, it needs a plain colour instead. In a border or a shade it is only decoration.
const NEWER_CODE =
  /(?<![\w.-])static\s*\{|\(\?<[=!]|@media[^{]*[<>]|light-dark\(|(?:fill|stroke|--[\w-]+)\s*:\s*color-mix\(/;
const codeOf = (file) => {
  const text = readFileSync(file, 'utf8');

  return file.endsWith('.html')
    ? (text.match(/<(style|script)(?![^>]*application\/)[^>]*>[\s\S]*?<\/\1>/g) ?? []).join('\n')
    : text;
};
const untranslated = files.filter((file) => /\.(js|css|html)$/.test(file) && NEWER_CODE.test(codeOf(file)));

if (untranslated.length > 0) {
  fail(`Older phones cannot read these files:\n${untranslated.join('\n')}`);
}

if (oversized.length > 0) {
  fail(`Files over 24 MiB (Cloudflare's limit is 25 MiB per file):\n${oversized.join('\n')}`);
}
