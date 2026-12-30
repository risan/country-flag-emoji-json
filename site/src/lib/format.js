import { intlLocale } from './i18n.js';

// A date can be a day, a month or a year, as exact as the source knows it.
const DATE_PARTS = {
  4: { year: 'numeric' },
  7: { year: 'numeric', month: 'short' },
  10: { dateStyle: 'medium' },
};

export function formatDate(isoDate, locale) {
  if (!isoDate) {
    return '–';
  }

  const options = { ...DATE_PARTS[isoDate.length], timeZone: 'UTC' };

  return new Intl.DateTimeFormat(intlLocale(locale), options).format(new Date(isoDate));
}

export function formatNumber(value, locale, options) {
  if (!Number.isFinite(value)) {
    return '–';
  }

  return new Intl.NumberFormat(intlLocale(locale), options).format(value);
}

// 285721236 is "285.7M" in English and "285,7 jt" in Indonesian.
export const formatCompact = (value, locale) =>
  formatNumber(value, locale, { notation: 'compact', maximumFractionDigits: 1 });

// Three digits keep the area of Monaco and of Russia readable.
export const formatArea = (value, locale) => formatNumber(value, locale, { maximumSignificantDigits: 7 });

export const formatDensity = (value, locale) =>
  formatNumber(value, locale, { maximumFractionDigits: value < 10 ? 1 : 0 });

export const formatChange = (value, locale) =>
  formatNumber(value, locale, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }).replace(
    '-',
    '−',
  );

export const formatBytes = (bytes) => `${Math.ceil(bytes / 1024)} KiB`;

// Tabular figures give the decimal comma and the thousands period the width of a digit, which reads as gaps in "16 , 9".
// Setting those marks in a span with normal widths keeps the digits in their columns without the gaps.
export const tightenSeparators = (text) => text.replace(/(\d)([.,])(?=\d)/g, '$1<span class="sep">$2</span>');
