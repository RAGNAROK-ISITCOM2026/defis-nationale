import { useSyncExternalStore } from 'react';
import { en, type Strings } from './en';
import { fr } from './fr';

/**
 * Centralised internationalisation.
 * - French is the default language; the visitor's choice is saved in localStorage.
 * - React components read strings with useT(); canvas painters and other non-React
 *   code use t() and can repaint through onLangChange().
 * - Switching language never touches progress (sessionStorage 'chronicle-progress').
 */
export type Lang = 'fr' | 'en';
export const LANGS: Lang[] = ['fr', 'en'];
const STRINGS: Record<Lang, Strings> = { fr, en };
const KEY = 'chronicle-lang';

function readSaved(): Lang {
    try {
        const saved = localStorage.getItem(KEY);
        if (saved === 'fr' || saved === 'en') return saved;
    } catch { /* storage unavailable */ }
    return 'fr';
}

let current: Lang = readSaved();
const listeners = new Set<() => void>();
if (typeof document !== 'undefined') { document.documentElement.lang = current; document.title = STRINGS[current].meta.title; }

export const getLang = () => current;
/** Strings for the current language (for code outside React). */
export const t = () => STRINGS[current];
/** BCP 47 locale for number and time formatting. */
export const localeOf = (lang: Lang) => (lang === 'fr' ? 'fr-FR' : 'en-GB');

export function setLang(lang: Lang) {
    if (lang === current) return;
    current = lang;
    try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
    document.documentElement.lang = lang;
    document.title = STRINGS[lang].meta.title;
    listeners.forEach(fn => fn());
}

/** Calls `fn` whenever the language changes. Returns an unsubscribe function. */
export function onLangChange(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

export const useLang = () => useSyncExternalStore(onLangChange, getLang, getLang);
/** Strings for the current language; re-renders the component when it changes. */
export const useT = () => STRINGS[useLang()];
