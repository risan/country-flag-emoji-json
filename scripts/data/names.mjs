// English and Indonesian names from Unicode CLDR.
import { check, fetchJson, isMain, readFlags, saveSource } from './common.mjs';

const CDN = 'https://cdn.jsdelivr.net/npm';
const RESOLVE = 'https://data.jsdelivr.com/v1/packages/npm/cldr-localenames-full/resolved';
export const LOCALES = ['en', 'id'];

// CLDR names England, Scotland and Wales as subdivisions, under ids such as "gbeng".
const subdivisionId = (code) => code.replace('-', '').toLowerCase();

// `territories` and `subdivisions` are per language, as CLDR has them.
export function buildNames(codes, territories, subdivisions) {
  return Object.fromEntries(
    codes.map((code) => [
      code,
      Object.fromEntries(
        LOCALES.map((locale) => [
          locale,
          territories[locale][code] ?? subdivisions[locale][subdivisionId(code)] ?? null,
        ]),
      ),
    ]),
  );
}

export function validate(records) {
  for (const [code, names] of Object.entries(records)) {
    for (const locale of LOCALES) {
      check(typeof names[locale] === 'string' && names[locale] !== '', `CLDR: ${code} has no ${locale} name`);
    }
  }

  check(Object.keys(records).length >= 260, `CLDR: ${Object.keys(records).length} names`);
  check(records.DE?.id === 'Jerman', 'CLDR: the Indonesian names are not Indonesian');
}

async function main() {
  const flags = await readFlags();
  const { version } = await fetchJson(RESOLVE);
  const territories = {};
  const subdivisions = {};

  for (const locale of LOCALES) {
    const names = await fetchJson(`${CDN}/cldr-localenames-full@${version}/main/${locale}/territories.json`);
    const parts = await fetchJson(`${CDN}/cldr-subdivisions-full@${version}/subdivisions/${locale}/${locale}.json`);

    territories[locale] = names.main[locale].localeDisplayNames.territories;
    subdivisions[locale] = parts.subdivisions.localeDisplayNames.subdivisions;
  }

  const records = buildNames(
    flags.map((flag) => flag.code),
    territories,
    subdivisions,
  );

  validate(records);
  await saveSource('names', records, { version });
}

if (isMain(import.meta.url)) {
  await main();
}
