export const localeNames = Object.freeze({ en: 'English', 'zh-CN': '简体中文', ja: '日本語' });
const storageKey = 'cube-club:locale';

function supported(value) {
  if (typeof value !== 'string') return undefined;
  const language = value.toLowerCase().split(/[-_]/)[0];
  if (language === 'zh') return 'zh-CN';
  return Object.hasOwn(localeNames, language) ? language : undefined;
}

export function resolveLocale({ requested, saved, languages = [] } = {}) {
  return supported(requested) || supported(saved) || languages.map(supported).find(Boolean) || 'en';
}

function readLocale() {
  let saved;
  try { saved = globalThis.localStorage?.getItem(storageKey); } catch { /* Optional browser storage. */ }
  return resolveLocale({
    requested: new URLSearchParams(globalThis.location?.search).get('lang'),
    saved,
    languages: globalThis.navigator?.languages ?? [],
  });
}

const locale = readLocale();

export function getLocale() { return locale; }

export function t(en, zh, ja) {
  if (locale === 'zh-CN') return zh ?? en;
  if (locale === 'ja') return ja ?? en;
  return en;
}

export function switchLocale(next, hash = window.location.hash) {
  if (!Object.hasOwn(localeNames, next) || next === locale) return;
  try { localStorage.setItem(storageKey, next); } catch { /* The URL also records the choice. */ }
  const url = new URL(window.location.href);
  url.searchParams.set('lang', next);
  url.hash = hash;
  window.location.replace(url.href);
}
