// Population of each year since 1960 from the World Bank (CC BY 4.0).
import { check, fetchJson, isMain, readFlags, saveSource } from './common.mjs';

const FIRST_YEAR = 1960;

const url = (lastYear) =>
  `https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&per_page=20000&date=${FIRST_YEAR}:${lastYear}`;

// The answer also has regions and the world. Only the codes of a flag are kept.
export function parsePopulation([meta, rows], flagCodes) {
  check(meta.pages === 1, `World Bank: the answer has ${meta.pages} pages`);
  check(rows.length === meta.total, `World Bank: ${rows.length} of ${meta.total} rows`);

  const known = new Set(flagCodes);
  const records = {};

  // The newest year comes first.
  for (const row of [...rows].sort((a, b) => Number(a.date) - Number(b.date))) {
    const code = row.country.id;

    if (known.has(code) && row.value !== null) {
      records[code] ??= {};
      records[code][row.date] = row.value;
    }
  }

  return Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
}

// Every country keeps every year that the old file has.
export function checkHistory(before, after) {
  const lost = Object.keys(before).filter((code) =>
    Object.keys(before[code]).some((year) => after[code]?.[year] === undefined),
  );

  check(lost.length === 0, `World Bank: ${lost.join(', ')} would lose years. The old file stays.`);
}

export function validate(records) {
  const entries = Object.entries(records);
  const latest = entries.reduce((sum, [, years]) => sum + Object.values(years).at(-1), 0);
  const currentYear = new Date().getUTCFullYear();

  check(entries.length >= 200, `World Bank: ${entries.length} countries`);
  check(Object.keys(records.ID ?? {}).length >= 60, 'World Bank: Indonesia has too few years');
  check(latest > 7e9 && latest < 11e9, `World Bank: the world has ${latest} people`);

  for (const [code, years] of entries) {
    for (const [year, value] of Object.entries(years)) {
      check(Number(year) >= FIRST_YEAR && Number(year) <= currentYear, `World Bank: ${code} has the year ${year}`);
      check(Number.isInteger(value) && value > 0 && value < 2e9, `World Bank: ${code} ${year} has ${value}`);
    }
  }
}

async function main() {
  const flags = await readFlags();
  const answer = await fetchJson(url(new Date().getUTCFullYear()));
  const records = parsePopulation(
    answer,
    flags.map((flag) => flag.code),
  );

  validate(records);
  await saveSource('population', records, { lastUpdated: answer[0].lastupdated }, (before) =>
    checkHistory(before, records),
  );
}

if (isMain(import.meta.url)) {
  await main();
}
