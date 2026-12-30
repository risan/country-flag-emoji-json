// The numbers that are calculated from the data, and the classes of the map.

export const density = ({ area, population }) => (area && population ? population.value / area : null);

// How much the population grew or shrank in the 10 years before its latest number. 0.05 is 5%.
export function change10y(years = {}) {
  const [year, value] = Object.entries(years).at(-1) ?? [];
  const before = years[Number(year) - 10];

  return before ? value / before - 1 : null;
}

// Every 5th year and the latest one: enough for the shape of a small line, and a fraction of the size.
export function trendOf(years = {}) {
  const entries = Object.entries(years);
  const picked = entries.filter(([year], index) => index === 0 || year % 5 === 0 || index === entries.length - 1);

  return { years: picked.map(([year]) => Number(year)), values: picked.map(([, value]) => value) };
}

// The lower limit of each class but the first. The change also has classes for a loss.
export const MAP_SCALES = {
  density: [10, 25, 50, 100, 300],
  population: [1e6, 5e6, 20e6, 50e6, 200e6],
  area: [1e4, 1e5, 3e5, 1e6, 3e6],
  change: [-0.05, 0, 0.1, 0.2, 0.3],
};

export function mapClass(metric, value) {
  if (value === null || value === undefined) {
    return 'none';
  }

  return String(MAP_SCALES[metric].filter((limit) => value >= limit).length);
}
