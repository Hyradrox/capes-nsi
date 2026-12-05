// @ts-check
/** Point d'entrée : navigation, rendu des écrans, service worker (hors ligne). */
import { resolveRoute } from './router.js';
import { setMeta } from './db/db.js';
import { h } from './ui/dom.js';
import { applyStoredPreferences } from './ui/preferences.js';

const main = /** @type {HTMLElement} */ (document.getElementById('main'));
/** @type {(() => void) | null} */
let cleanup = null;
let navToken = 0;
let firstRender = true;

function updateNav(/** @type {string} */ nav) {
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (/** @type {HTMLElement} */ (a).dataset.nav === nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

/** @param {unknown} err */
function errorView(err) {
  console.error(err);
  return h(
    'div',
    { class: 'notice notice-ko' },
    h('h1', { tabindex: '-1' }, 'Un problème est survenu'),
    h('p', {}, 'Cette page n’a pas pu s’afficher. Rechargez la page ; si le problème continue, exportez vos données depuis Réglages.'),
    h('p', { class: 'small muted' }, String(err instanceof Error ? err.message : err)),
    h('a', { class: 'btn btn-secondary', href: '#/' }, 'Retour à l’accueil'),
  );
}

async function navigate() {
  const token = ++navToken;
  const { route, params, query } = resolveRoute(location.hash);
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
  updateNav(route.nav);
  main.setAttribute('aria-busy', 'true');
  const view = document.createElement('div');
  view.className = 'view';
  /** @type {void | (() => void)} */
  let dispose;
  try {
    dispose = await route.render(view, params, query);
  } catch (err) {
    view.replaceChildren(errorView(err));
  }
  if (token !== navToken) {
    if (typeof dispose === 'function') dispose();
    return;
  }
  cleanup = typeof dispose === 'function' ? dispose : null;
  main.replaceChildren(view);
  main.removeAttribute('aria-busy');
  if (!firstRender) {
    window.scrollTo({ top: 0 });
    const h1 = /** @type {HTMLElement | null} */ (view.querySelector('h1'));
    (h1 ?? main).focus({ preventScroll: true });
  }
  firstRender = false;
  if (route.remember) setMeta('lastRoute', location.hash).catch(() => {});
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local && !new URLSearchParams(location.search).has('sw')) return; // développement : pas de cache
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker
    .register('./sw.js')
    .then((reg) => {
      /** @param {ServiceWorker} worker */
      const offer = (worker) => {
        const banner = document.getElementById('update-banner');
        if (!banner) return;
        banner.hidden = false;
        banner.querySelector('button')?.addEventListener('click', () => worker.postMessage('SKIP_WAITING'), { once: true });
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) offer(nw);
        });
      });
    })
    .catch((err) => console.warn('Service worker non enregistré :', err));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}

applyStoredPreferences();
window.addEventListener('hashchange', navigate);
navigate();
registerServiceWorker();
