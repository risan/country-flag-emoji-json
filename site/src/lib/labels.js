import * as m from '../paraglide/messages.js';
import { intlLocale } from './i18n.js';

export const statusLabels = () => ({
  member: m.status_member(),
  state: m.status_state(),
  territory: m.status_territory(),
  other: m.status_other(),
});

export const continentLabels = () => ({
  AF: m.continent_af(),
  AN: m.continent_an(),
  AS: m.continent_as(),
  EU: m.continent_eu(),
  NA: m.continent_na(),
  OC: m.continent_oc(),
  SA: m.continent_sa(),
});

// The name of a currency in the language of the page. GeoNames only says "Dollar" or "Franc".
export const currencyName = (code, locale) =>
  new Intl.DisplayNames([intlLocale(locale)], { type: 'currency' }).of(code);

// Codes such as "ar-AE" and "ar" are the same language. GeoNames has codes that no list of languages knows, such as
// "cau" for a family of them: those do not show.
export function languageNames(codes, locale) {
  const names = new Intl.DisplayNames([intlLocale(locale)], { type: 'language', fallback: 'none' });

  return [...new Set(codes.map((code) => names.of(code.split('-')[0])).filter(Boolean))];
}

// The capitals that a page shows: the ones that Wikidata has today, else the one of GeoNames, which is English only.
export function capitalsOf({ capital, capitals }, locale) {
  if (capitals.length) {
    return capitals.map(({ name, roles }) => ({ name: name[locale], roles: roles.map((role) => role[locale]) }));
  }

  return capital ? [{ name: capital, roles: [] }] : [];
}
