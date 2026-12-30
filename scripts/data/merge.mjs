// One record for each flag, from the files of the sources: data/countries.json.
import { check, isMain, readFlags, readJson, ROOT, sourceUrl, writeJson } from './common.mjs';

// Countries that are not a member of the UN. Wikidata has no property that says this.
const OTHER_STATES = ['PS', 'TW', 'VA', 'XK'];

function statusOf(code, facts, wikidata) {
  // GeoNames lists countries and territories, so a flag that it lacks is neither.
  if (!facts) {
    return 'other';
  }

  if (wikidata?.member) {
    return 'member';
  }

  return OTHER_STATES.includes(code) ? 'state' : 'territory';
}

// Without World Bank numbers, the one of GeoNames, which has no year.
function latestPopulation(years, facts) {
  const [year, value] = Object.entries(years ?? {}).at(-1) ?? [];

  if (value !== undefined) {
    return { value, year: Number(year), source: 'worldbank' };
  }

  return facts?.population ? { value: facts.population, year: null, source: 'geonames' } : null;
}

// The countries and territories: everything but the flags that are no place.
const PLACES = 250;

export function checkPlaces(countries) {
  const places = countries.filter((country) => country.status !== 'other').length;

  check(places >= PLACES, `Merge: ${places} of ${PLACES} places`);
}

// `hidden` is the hand-kept list of leaders that every check of Wikidata passes although they left the office.
export function mergeCountries(flags, { names, geonames, population, wikidata }, hidden = []) {
  return flags.map(({ code, emoji }) => {
    const facts = geonames[code];
    const live = wikidata[code];
    const status = statusOf(code, facts, live);
    const leaders = (role) =>
      (live?.[role] ?? []).filter(
        (holder) => !hidden.some((entry) => entry.country === code && entry.role === role && entry.id === holder.id),
      );

    return {
      code,
      emoji,
      name: names[code],
      status,
      partOf: status === 'territory' ? (live?.partOf ?? null) : null,
      iso3: facts?.iso3 ?? null,
      numeric: facts?.numeric ?? null,
      continent: facts?.continent ?? null,
      capital: facts?.capital ?? null,
      capitals: (live?.capitals ?? []).map(({ name, roles, lat, lon }) => ({ name, roles, lat, lon })),
      area: facts?.area ?? null,
      population: latestPopulation(population[code], facts),
      topLevelDomain: facts?.tld ?? null,
      callingCodes: facts?.callingCodes ?? [],
      currency: facts?.currency ?? null,
      languages: facts?.languages ?? [],
      neighbours: facts?.neighbours ?? [],
      headOfState: leaders('headOfState'),
      headOfGovernment: leaders('headOfGovernment'),
    };
  });
}

// data/countries.json as the files in data/ say it should be.
export async function buildCountries() {
  const flags = await readFlags();
  const sources = {};

  for (const name of ['names', 'geonames', 'population', 'wikidata']) {
    sources[name] = (await readJson(sourceUrl(name))).records;
  }

  const hidden = await readJson(new URL('data/leader-exclusions.json', ROOT));
  const countries = mergeCountries(flags, sources, hidden);

  checkPlaces(countries);

  return countries;
}

async function main() {
  const countries = await buildCountries();

  await writeJson(new URL('data/countries.json', ROOT), countries);

  const tally = Object.groupBy(countries, (country) => country.status);

  console.log(
    `countries.json: ${Object.entries(tally)
      .map(([status, list]) => `${list.length} ${status}`)
      .join(', ')}`,
  );
}

if (isMain(import.meta.url)) {
  await main();
}
