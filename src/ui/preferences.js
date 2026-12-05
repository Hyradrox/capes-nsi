// @ts-check
/** Préférences d'affichage (thème, taille du texte), gardées dans le navigateur. */
import { LS_FONT_SCALE, LS_THEME } from '../config.js';

/** @param {string} key */
export function readPref(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** @param {string} key @param {string} value */
export function writePref(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : la préférence vaut pour cette visite seulement */
  }
}

/** @param {string | null} theme 'light' | 'dark' | autre = automatique */
export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
}

/** @param {string | null} scale */
export function applyFontScale(scale) {
  const v = Number(scale);
  document.documentElement.style.setProperty('--font-scale', v >= 0.8 && v <= 1.6 ? String(v) : '1');
}

export function applyStoredPreferences() {
  applyTheme(readPref(LS_THEME));
  applyFontScale(readPref(LS_FONT_SCALE));
}
