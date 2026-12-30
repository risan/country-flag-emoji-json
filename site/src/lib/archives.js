import { readFileSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { countries, flagFile, unicodeLicense } from './data.js';
import { countriesCsv, countriesJson, populationCsv } from './exports.js';
import { SOURCES } from './sources.js';

const notice = (ids) =>
  strToU8(
    `${SOURCES.filter((source) => ids.includes(source.id))
      .map((source) => `${source.name} (${source.url}): ${source.license ?? 'public domain'}, ${source.licenseUrl}`)
      .join('\n')}\n`,
  );

const zip = (name, files) => ({ name, bytes: zipSync(files, { level: 6 }) });

let archives = null;

export function listArchives() {
  archives ??= [
    zip('countries', {
      'countries.csv': strToU8(countriesCsv()),
      'countries.json': strToU8(countriesJson()),
      'population.csv': strToU8(populationCsv()),
      'SOURCES.txt': notice(['cldr', 'geonames', 'worldbank', 'wikidata']),
      // The licence of the names asks for its full text.
      'UNICODE-LICENSE.txt': readFileSync(unicodeLicense),
    }),
    zip('flags', {
      ...Object.fromEntries(countries.map(({ code }) => [`${code}.svg`, readFileSync(flagFile(code))])),
      'LICENSE.txt': notice(['openmoji']),
    }),
  ];

  return archives;
}
