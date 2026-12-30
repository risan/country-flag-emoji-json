// Lower case and without accents, so "turkiye" finds "Türkiye" and "cote" finds "Côte d’Ivoire".
export const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const wordsOf = (text) =>
  normalize(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

// Each country has `codes` (ISO), `names`, and `other` words such as capitals and currencies. Every word of the query
// must start a word of the country. A code or a name ranks before a capital or a currency.
export function createCountrySearch(countries) {
  const indexed = countries.map((country) => ({
    country,
    codes: country.codes.map(normalize),
    names: country.names.flatMap(wordsOf),
    other: country.other.flatMap(wordsOf),
  }));

  const rankOf = ({ codes, names, other }, term) => {
    if (codes.includes(term)) {
      return 0;
    }

    if (names.some((word) => word.startsWith(term))) {
      return 1;
    }

    return other.some((word) => word.startsWith(term)) ? 2 : null;
  };

  return (query) => {
    const terms = wordsOf(query);

    if (!terms.length) {
      return countries;
    }

    return indexed
      .map((entry) => ({ country: entry.country, ranks: terms.map((term) => rankOf(entry, term)) }))
      .filter(({ ranks }) => !ranks.includes(null))
      .sort((a, b) => Math.max(...a.ranks) - Math.max(...b.ranks))
      .map(({ country }) => country);
  };
}
