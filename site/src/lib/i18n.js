// Runs both at build time and in the browser, so it must not import Node modules.
export const DEFAULT_LOCALE = 'en';
export const LOCALES = ['en', 'id'];

const INTL_LOCALES = { en: 'en-US', id: 'id-ID' };

export const intlLocale = (locale) => INTL_LOCALES[locale] ?? INTL_LOCALES[DEFAULT_LOCALE];

// Astro.currentLocale takes any part of an address for a language, and /country/id/ is Indonesia, in English. Only the
// first part counts.
export const localeOfPath = (pathname) => (/^\/id(\/|$)/.test(pathname) ? 'id' : DEFAULT_LOCALE);

// The pages of this site. JSON, CSV, zip and SVG files are the same in every language, so their paths stay as they are.
const PAGE_HREF = /^\/(?:[?#].*)?$|^\/(?:map|country|flags|api|download|sources)\/[^.?#]*(?:[?#].*)?$/;

export function localizeHref(href, locale) {
  if (locale === DEFAULT_LOCALE || !PAGE_HREF.test(href)) {
    return href;
  }

  return `/${locale}${href}`;
}

export const countryHref = (code, locale) => localizeHref(`/country/${code.toLowerCase()}/`, locale);

// The static paths of a page in every language, for the `[...lang]` route: no prefix for the default language.
export function localePaths(paramsList = [{}]) {
  return LOCALES.flatMap((locale) =>
    paramsList.map((params) => ({ params: { lang: locale === DEFAULT_LOCALE ? undefined : locale, ...params } })),
  );
}

export const anchor = (href, text) => `<a href="${href}">${text}</a>`;

// The path of a page without its language prefix: /id/flags/ and /flags/ are the same page.
export function unlocalizedPath(pathname) {
  const stripped = pathname.replace(/^\/id(?=\/|$)/, '');

  return stripped === '' ? '/' : stripped;
}
