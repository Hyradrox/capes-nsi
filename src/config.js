// @ts-check
/** Réglages globaux de l'application. */

export const APP_NAME = 'CAPES NSI · Révisions 2027';
export const APP_VERSION = '0.1.0';

/**
 * Première épreuve écrite NSI, session 2027 : 16 mars 2027 (9 h - 13 h),
 * d'après le calendrier officiel publié sur devenirenseignant.gouv.fr.
 * À vérifier sur Cyclades (convocation). Modifiable dans Réglages.
 */
export const DEFAULT_ECRITS_DATE = '2027-03-16';

/** Pyodide (Python compilé en WebAssembly), chargé seulement à l'ouverture d'un exercice. */
export const PYODIDE_VERSION = '0.28.3';
export const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

/** Durée maximale d'exécution d'un code d'exercice (boucle infinie => arrêt). */
export const PYTHON_TIMEOUT_MS = 8000;

/** @type {readonly import('./types.js').ErrorCause[]} */
export const ERROR_CAUSES = ['concept', 'syntaxe', 'complexité', 'preuve', 'inattention', 'temps'];

/** @type {Record<import('./types.js').ErrorCause, string>} */
export const CAUSE_LABELS = {
  concept: 'Notion mal comprise',
  syntaxe: 'Syntaxe',
  'complexité': 'Complexité',
  preuve: 'Preuve, justification',
  inattention: 'Inattention',
  temps: 'Manque de temps',
};

/** Rappel d'export : nombre de jours sans sauvegarde avant d'afficher le rappel. */
export const EXPORT_REMINDER_DAYS = 7;

/** Clés localStorage (confort d'affichage uniquement). */
export const LS_THEME = 'capes-nsi:theme';
export const LS_FONT_SCALE = 'capes-nsi:font-scale';
