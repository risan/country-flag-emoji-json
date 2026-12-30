// What the data scripts share.
import { readFile, rename, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export const ROOT = new URL('../../', import.meta.url);
const SOURCES_DIR = new URL('data/sources/', ROOT);

const USER_AGENT = 'datatins-build/1.0';

export const today = () => new Date().toISOString().slice(0, 10);

export async function fetchText(url, { body, headers = {} } = {}) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    body,
    headers: { 'User-Agent': USER_AGENT, ...headers },
    signal: AbortSignal.timeout(120_000),
  });

  // Only 200: a partial answer (206) is a success for `response.ok`.
  if (response.status !== 200) {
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

// How many countries can lose one field from one run to the next: a source removes a wrong value now and then.
const MAX_EMPTIED = 3;

const isEmpty = (value) => !value || (Array.isArray(value) && value.length === 0);

// A broken answer often looks plausible, so the new records are also compared with the old file. A person can accept a
// real loss by deleting that file before the next run.
export function checkNothingLost(label, before, after, fields) {
  const codes = Object.keys(before);
  const gone = codes.filter((code) => !after[code]);

  check(gone.length === 0, `${label}: ${gone.join(', ')} is gone. The old file stays.`);

  for (const field of fields ?? new Set(Object.values(before).flatMap(Object.keys))) {
    const emptied = codes.filter((code) => !isEmpty(before[code][field]) && isEmpty(after[code][field]));

    check(
      emptied.length <= MAX_EMPTIED,
      `${label}: ${emptied.join(', ')} would lose "${field}". The old file stays.`,
    );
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
// without news makes no commit. `checkOld` throws when the old records have something that the new ones lost.
export async function saveSource(
  name,
  records,
  details = {},
  checkOld = (before) => checkNothingLost(name, before, records),
) {
  const old = await readJsonIfPresent(sourceUrl(name));

  if (old && JSON.stringify(old.records) === JSON.stringify(records)) {
    console.log(`${name}: no change`);

    return;
  }

  if (old) {
    checkOld(old.records);
  }

  await writeJson(sourceUrl(name), { retrieved: today(), ...details, records });
  console.log(`${name}: saved ${Object.keys(records).length} records`);
}

export const isMain = (moduleUrl) => Boolean(process.argv[1]) && moduleUrl === pathToFileURL(process.argv[1]).href;
