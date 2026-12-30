// What the data scripts share.
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const ROOT = new URL('../../', import.meta.url);
export const SOURCES_DIR = new URL('data/sources/', ROOT);

const USER_AGENT = 'datatins-build/1.0';

export const today = () => new Date().toISOString().slice(0, 10);

export async function fetchText(url, { body, headers = {} } = {}) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    headers: { 'User-Agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`);
  }

  return response.text();
}

export const fetchJson = async (url, options) => JSON.parse(await fetchText(url, options));

export const readJson = async (url) => JSON.parse(await readFile(url, 'utf8'));

export async function readJsonIfPresent(url) {
  try {
    return await readJson(url);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

// The flags of the npm package: the list of places that this repository knows.
export const readFlags = () => readJson(new URL('dist/index.json', ROOT));

export function check(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// A half-written file would break the build, so the new one replaces the old one in one step.
export async function writeJson(url, value) {
  const temporary = new URL(`${url.href}.tmp`);

  await writeFile(temporary, `${JSON.stringify(value, null, 1)}\n`);
  await rename(temporary, url);
}

export const sourceUrl = (name) => new URL(`${name}.json`, SOURCES_DIR);

// The file changes only when the records change, so `retrieved` is the day the data first looked like this and a run
// without news makes no commit.
export async function saveSource(name, records, details = {}) {
  const old = await readJsonIfPresent(sourceUrl(name));

  if (old && JSON.stringify(old.records) === JSON.stringify(records)) {
    console.log(`${name}: no change`);

    return;
  }

  await writeJson(sourceUrl(name), { retrieved: today(), ...details, records });
  console.log(`${name}: saved ${Object.keys(records).length} records`);
}

export const isMain = (moduleUrl) => Boolean(process.argv[1]) && moduleUrl === pathToFileURL(process.argv[1]).href;

