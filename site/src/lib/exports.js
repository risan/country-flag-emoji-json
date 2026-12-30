// The files that the site offers, for the API, the CSV addresses and the zips.
import { countryRecords, places, populationOf } from './data.js';
import { toCsv } from './csv.js';

const list = (values) => values.join(' ');

const CSV_FIELDS = {
  code: (country) => country.code,
  name_en: (country) => country.name.en,
  name_id: (country) => country.name.id,
  status: (country) => country.status,
  part_of: (country) => country.partOf,
  iso3: (country) => country.iso3,
  numeric: (country) => country.numeric,
  continent: (country) => country.continent,
  capital: (country) => country.capital,
  area_km2: (country) => country.area,
  population: (country) => country.population?.value,
  population_year: (country) => country.population?.year,
  population_source: (country) => country.population?.source,
  currency: (country) => country.currency?.code,
  top_level_domain: (country) => country.topLevelDomain,
  // Without the plus, which a spreadsheet reads as the start of a formula.
  calling_codes: (country) => list(country.callingCodes.map((code) => code.slice(1))),
  languages: (country) => list(country.languages),
  neighbours: (country) => list(country.neighbours),
  head_of_state: (country) => country.headOfState.map((holder) => holder.name.en).join('; '),
  head_of_government: (country) => country.headOfGovernment.map((holder) => holder.name.en).join('; '),
};

export const countriesJson = () => JSON.stringify(countryRecords);

export const countryJson = (country) =>
  JSON.stringify({
    ...countryRecords.find(({ code }) => code === country.code),
    populationByYear: populationOf(country.code),
  });

export const countriesCsv = () =>
  toCsv(
    Object.keys(CSV_FIELDS),
    places.map((country) => Object.values(CSV_FIELDS).map((field) => field(country))),
  );

export const populationCsv = () =>
  toCsv(
    ['code', 'year', 'population'],
    places.flatMap((country) =>
      Object.entries(populationOf(country.code)).map(([year, value]) => [country.code, year, value]),
    ),
  );
