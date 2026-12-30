import { toCsv } from './csv.js';

// The columns that a reader can hide, and the width in pixels from which each one shows by itself.
const OPTIONAL = { capital: 0, population: 0, trend: 960, area: 0, density: 960, currency: 1180, continent: 1180 };
// Below this width every row is a card, so the width does not decide about columns.
const CARD_WIDTH = 720;

export const OPTIONAL_COLUMNS = Object.keys(OPTIONAL);

export const columnsForWidth = (width) => OPTIONAL_COLUMNS.filter((id) => width < CARD_WIDTH || width >= OPTIONAL[id]);

// What a card shows. The column chooser is not on a phone, so a choice made on a wider screen does not count there.
const CARD_COLUMNS = ['capital', 'population', 'area', 'currency'];

export const exportColumns = (width, shown) => (width < CARD_WIDTH ? CARD_COLUMNS : shown);

// The columns that the reader chose before, or null for the ones that fit the screen.
export function parseColumns(text) {
  try {
    const saved = JSON.parse(text);

    return Array.isArray(saved) ? OPTIONAL_COLUMNS.filter((id) => saved.includes(id)) : null;
  } catch {
    return null;
  }
}

const CSV_FIELDS = {
  capital: { capital: (country) => country.capital },
  population: {
    population: (country) => country.population,
    population_year: (country) => country.year,
  },
  area: { area_km2: (country) => country.area },
  density: { density_per_km2: (country) => country.density && Math.round(country.density * 100) / 100 },
  currency: { currency: (country) => country.currency },
  continent: { continent: (country) => country.continent },
};

// The small line has no value of its own, so it adds no field.
export function countriesToCsv(countries, columns) {
  const fields = {
    code: (country) => country.code,
    name: (country) => country.name,
    status: (country) => country.status,
    ...Object.assign({}, ...columns.map((id) => CSV_FIELDS[id])),
  };

  return toCsv(
    Object.keys(fields),
    countries.map((country) => Object.values(fields).map((field) => field(country))),
  );
}
