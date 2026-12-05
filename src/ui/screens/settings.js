// @ts-check
import { h, setTitle, pageHeader, toast, confirmDialog, formatDate, formatLongDate } from '../dom.js';
import { APP_VERSION, DEFAULT_ECRITS_DATE, LS_FONT_SCALE, LS_THEME } from '../../config.js';
import { exportAll, getMeta, replaceAll, setMeta } from '../../db/db.js';
import { buildBackup, describeData, emptyData, MAX_BACKUP_BYTES, mergeData, validateBackup } from '../../db/backup.js';
import { applyFontScale, applyTheme, readPref, writePref } from '../preferences.js';

/** Réglages : date des écrits, affichage, sauvegarde (export / import), effacement. @param {HTMLElement} view */
export async function render(view) {
  setTitle('Réglages');
  const [ecritsDate, lastExport] = await Promise.all([getMeta('ecritsDate', DEFAULT_ECRITS_DATE), getMeta('lastExportAt', '')]);

  // --- Date des écrits ---
  const dateInput = /** @type {HTMLInputElement} */ (h('input', { type: 'date', id: 'ecrits-date', value: String(ecritsDate) }));
  const dateForm = h(
    'form',
    { class: 'field-row' },
    h('div', { class: 'field' }, h('label', { for: 'ecrits-date' }, 'Date de la 1re épreuve écrite'), dateInput),
    h('button', { class: 'btn btn-secondary', type: 'submit' }, 'Enregistrer'),
  );
  dateForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)) {
      toast('Date invalide.');
      return;
    }
    await setMeta('ecritsDate', dateInput.value);
    toast(`Date enregistrée : ${formatLongDate(dateInput.value)}.`);
  });

  // --- Affichage ---
  const theme = readPref(LS_THEME) ?? 'auto';
  const themeGroup = h(
    'fieldset',
    { class: 'segmented' },
    h('legend', {}, 'Thème'),
    [
      ['auto', 'Automatique'],
      ['light', 'Clair'],
      ['dark', 'Sombre'],
    ].map(([value, label]) => {
      const id = `theme-${value}`;
      const input = h('input', { type: 'radio', name: 'theme', id, value, checked: theme === value });
      input.addEventListener('change', () => {
        writePref(LS_THEME, value);
        applyTheme(value);
      });
      return h('span', { class: 'segment' }, input, h('label', { for: id }, label));
    }),
  );
  const scale = readPref(LS_FONT_SCALE) ?? '1';
  const fontSelect = /** @type {HTMLSelectElement} */ (
    h(
      'select',
      { id: 'font-scale' },
      [
        ['0.9', '90 %'],
        ['1', '100 % (par défaut)'],
        ['1.15', '115 %'],
        ['1.3', '130 %'],
        ['1.5', '150 %'],
      ].map(([v, l]) => h('option', { value: v, selected: v === scale }, l)),
    )
  );
  fontSelect.addEventListener('change', () => {
    writePref(LS_FONT_SCALE, fontSelect.value);
    applyFontScale(fontSelect.value);
  });

  // --- Export ---
  const lastExportText = h('p', { class: 'small muted' }, lastExport ? `Dernier export : ${formatDate(String(lastExport))}.` : 'Aucun export pour l’instant.');
  const exportBtn = h('button', { class: 'btn btn-primary', type: 'button' }, 'Exporter mes données (JSON)');
  exportBtn.addEventListener('click', async () => {
    const now = new Date().toISOString();
    const backup = buildBackup(await exportAll(), now);
    const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `capes-nsi-sauvegarde-${now.slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    await setMeta('lastExportAt', now);
    lastExportText.textContent = `Dernier export : ${formatDate(now)}.`;
    toast('Fichier de sauvegarde créé.');
  });

  // --- Import ---
  const fileInput = /** @type {HTMLInputElement} */ (h('input', { type: 'file', id: 'import-file', accept: 'application/json,.json' }));
  const importResult = h('div', { 'aria-live': 'polite' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    importResult.replaceChildren();
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      importResult.replaceChildren(h('p', { class: 'notice notice-ko' }, 'Fichier trop volumineux (plus de 20 Mo) : import refusé.'));
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      importResult.replaceChildren(h('p', { class: 'notice notice-ko' }, 'Ce fichier n’est pas un JSON lisible : import refusé.'));
      return;
    }
    const check = validateBackup(parsed);
    if (!check.ok) {
      importResult.replaceChildren(
        h(
          'div',
          { class: 'notice notice-ko' },
          h('p', {}, `Fichier invalide : import refusé (${check.total} problème${check.total > 1 ? 's' : ''}). Vos données n’ont pas été modifiées.`),
          h('ul', {}, check.errors.map((e) => h('li', {}, e))),
        ),
      );
      return;
    }
    const counts = describeData(check.data);
    const mergeBtn = h('button', { class: 'btn btn-primary', type: 'button' }, 'Fusionner avec mes données');
    const replaceBtn = h('button', { class: 'btn btn-danger', type: 'button' }, 'Remplacer mes données');
    mergeBtn.addEventListener('click', async () => {
      await replaceAll(mergeData(await exportAll(), check.data));
      importResult.replaceChildren(h('p', { class: 'notice notice-ok' }, 'Données fusionnées.'));
      toast('Import terminé (fusion).');
    });
    replaceBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Remplacer toutes vos données ?', message: 'Vos données actuelles seront effacées et remplacées par celles du fichier.', confirmLabel: 'Remplacer', danger: true });
      if (!ok) return;
      await replaceAll(check.data);
      importResult.replaceChildren(h('p', { class: 'notice notice-ok' }, 'Données remplacées.'));
      toast('Import terminé (remplacement).');
    });
    importResult.replaceChildren(
      h(
        'div',
        { class: 'notice' },
        h('p', {}, 'Fichier valide. Il contient :'),
        h('ul', {}, Object.entries(counts).map(([k, v]) => h('li', {}, `${v} ${k}`))),
        h('p', { class: 'small' }, 'Fusionner : garde vos données et ajoute celles du fichier (utile entre PC et téléphone).'),
        h('div', { class: 'button-row' }, mergeBtn, replaceBtn),
      ),
    );
  });

  // --- Stockage persistant ---
  const persistZone = h('div', {});
  if (navigator.storage && typeof navigator.storage.persist === 'function') {
    const persisted = await navigator.storage.persisted?.();
    const btn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button' }, 'Demander un stockage persistant');
    const msg = h('p', { class: 'small muted' }, persisted ? 'Le navigateur protège déjà vos données contre l’effacement automatique.' : 'Demandez au navigateur de ne pas effacer vos données quand l’espace manque.');
    btn.addEventListener('click', async () => {
      const ok = await navigator.storage.persist();
      msg.textContent = ok ? 'Accordé : le navigateur ne videra pas ces données automatiquement.' : 'Refusé par le navigateur. Pensez à exporter régulièrement.';
    });
    persistZone.append(msg);
    if (!persisted) persistZone.append(btn);
  }

  // --- Effacement ---
  const wipeBtn = h('button', { class: 'btn btn-danger', type: 'button' }, 'Effacer toutes mes données');
  wipeBtn.addEventListener('click', async () => {
    const ok = await confirmDialog({ title: 'Effacer toutes les données ?', message: 'Réponses, erreurs, examens et réglages seront supprimés de cet appareil. Exportez d’abord si besoin.', confirmLabel: 'Tout effacer', danger: true });
    if (!ok) return;
    await replaceAll(emptyData());
    toast('Toutes les données ont été effacées.');
  });

  view.append(
    pageHeader('Réglages'),
    h('section', { class: 'card' }, h('h2', { class: 'card-title' }, 'Date des écrits'), dateForm, h('p', { class: 'small muted' }, 'Par défaut : 16 mars 2027 (première épreuve NSI, calendrier officiel de la session 2027). Vérifiez votre convocation sur Cyclades.')),
    h('section', { class: 'card stack' }, h('h2', { class: 'card-title' }, 'Affichage'), themeGroup, h('div', { class: 'field' }, h('label', { for: 'font-scale' }, 'Taille du texte'), fontSelect)),
    h(
      'section',
      { class: 'card stack' },
      h('h2', { class: 'card-title' }, 'Sauvegarde et transfert PC ↔ téléphone'),
      h('p', { class: 'small' }, 'Vos données restent dans ce navigateur. Exportez-les pour les garder ou les passer sur un autre appareil, puis importez le fichier là-bas.'),
      exportBtn,
      lastExportText,
      h('div', { class: 'field' }, h('label', { for: 'import-file' }, 'Importer une sauvegarde'), fileInput),
      importResult,
      persistZone,
    ),
    h('section', { class: 'card stack' }, h('h2', { class: 'card-title' }, 'Zone sensible'), wipeBtn),
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'À propos'),
      h('p', { class: 'small' }, `Version ${APP_VERSION}. Aucun compte, aucun suivi, aucune statistique envoyée : tout reste sur cet appareil. Python est téléchargé depuis cdn.jsdelivr.net à l’ouverture du premier exercice, puis gardé en cache.`),
      h('p', { class: 'small' }, 'Les leçons, QCM et sujets sont des contenus originaux générés avec une IA, marqués « À relire » tant qu’ils n’ont pas été vérifiés.'),
    ),
  );
}
