// The data of the repository, read at build time. Everything here runs in Node only.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { change10y, density } from './metrics.js';

// The site is built from its own folder, and the data is one level up.
const ROOT = path.resolve('..');

const readJson = (file) => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));
const readSource = (name) => readJson(`data/sources/${name}.json`);

export const SOURCE_FILES = Object.fromEntries(
  ['names', 'geonames', 'population', 'wikidata'].map((name) => [name, readSource(name)]),
);

export const dataDate = Object.values(SOURCE_FILES)
  .map((source) => source.retrieved)
  .sort()
  .at(-1);

const population = SOURCE_FILES.population.records;

export const populationOf = (code) => population[code] ?? {};

// Every flag, as in data/countries.json.
export const countryRecords = readJson('data/countries.json');

export const countries = countryRecords.map((country) => ({
  ...country,
  density: density(country),
  change: change10y(populationOf(country.code)),
}));

// Flags that are no country are in the flag list, but not in the table, the map and the totals.
export const places = countries.filter((country) => country.status !== 'other');

export const byCode = new Map(countries.map((country) => [country.code, country]));

export const flagFile = (code) => path.join(ROOT, 'dist/images', `${code}.svg`);

export const unicodeLicense = path.join(ROOT, 'data/UNICODE-LICENSE.txt');

export const packageVersion = readJson('package.json').version;
