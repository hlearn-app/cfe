// Easy explanations, loaded from the database after login.
// Source files: CFE/content/explanations/<lang>/<chapterId>.md
// it = Italian, az = Azerbaijani (technical terms always in English).
import { useSyncExternalStore } from 'react';

export type ExplLang = 'it' | 'az';
export const EXPL_LANGS: { id: ExplLang; label: string; flag: string }[] = [
  { id: 'it', label: 'ITA', flag: '🇮🇹' },
  { id: 'az', label: 'AZE', flag: '🇦🇿' },
];

let byLang: Record<ExplLang, Record<string, string>> = { it: {}, az: {} };

export const setExplanations = (rows: { chapter: string; lang?: string; body: string }[]) => {
  byLang = { it: {}, az: {} };
  for (const r of rows) {
    const lang = (r.lang ?? 'it') as ExplLang;
    if (byLang[lang]) byLang[lang][r.chapter] = r.body;
  }
};

/** The explanation in the requested language, or undefined if not written yet. */
export const explanationOf = (chapterId: string, lang: ExplLang): string | undefined => byLang[lang][chapterId];

// ---- chosen language (per device), shared by every screen
const KEY = 'cfe.explang';
const listeners = new Set<() => void>();
const read = (): ExplLang => (localStorage.getItem(KEY) === 'az' ? 'az' : 'it');

export function setExplLang(lang: ExplLang) {
  localStorage.setItem(KEY, lang);
  listeners.forEach((l) => l());
}

export function useExplLang(): ExplLang {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    read,
    () => 'it',
  );
}
