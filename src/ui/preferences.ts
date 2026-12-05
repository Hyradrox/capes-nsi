/** Préférences d'affichage (thème, taille du texte), gardées dans le navigateur. */
import { LS_FONT_SCALE, LS_THEME } from '../config';

export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible : la préférence vaut pour cette visite seulement */
  }
}

export function applyTheme(theme: string | null): void {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
}

export function applyFontScale(scale: string | null): void {
  const v = Number(scale);
  document.documentElement.style.setProperty('--font-scale', v >= 0.8 && v <= 1.6 ? String(v) : '1');
}

export function applyStoredPreferences(): void {
  applyTheme(readPref(LS_THEME));
  applyFontScale(readPref(LS_FONT_SCALE));
}
