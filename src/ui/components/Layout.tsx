import { Suspense, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useContentState } from '../../content/content';
import { setMeta } from '../../db/write';
import { Loading } from './basics';
import { SyncBadge } from './SyncBadge';

const REMEMBER = /^\/(apprendre\/[\w-]+|lecon\/[\w-]+|qcm\/[\w-]+|exercice\/[\w-]+)$/;

const icons = {
  home: <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  learn: (
    <>
      <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z" />
      <path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3M8 7h8M8 11h6" />
    </>
  ),
  exams: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l3 2M9 2h6M12 2v3" />
    </>
  ),
  errors: (
    <>
      <path d="M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v5M12 17.5v.5" />
    </>
  ),
  bilan: <path d="M4 20V11M10 20V5M16 20v-6M21 20H3" />,
  planning: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
};

const NAV: { to: string; label: string; icon: keyof typeof icons; match: RegExp; className?: string }[] = [
  { to: '/', label: 'Accueil', icon: 'home', match: /^\/$/ },
  { to: '/apprendre', label: 'Apprendre', icon: 'learn', match: /^\/(apprendre|lecon|qcm|exercice|entrainement|bac-a-sable)/ },
  { to: '/examens', label: 'Examens', icon: 'exams', match: /^\/(examens|examen|session)/ },
  { to: '/erreurs', label: 'Erreurs', icon: 'errors', match: /^\/erreurs/ },
  { to: '/bilan', label: 'Bilan', icon: 'bilan', match: /^\/bilan/ },
  { to: '/planning', label: 'Planning', icon: 'planning', match: /^\/planning/, className: 'nav-desktop' },
  { to: '/reglages', label: 'Réglages', icon: 'settings', match: /^\/reglages/, className: 'nav-settings' },
];

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });
  if (!needRefresh) return null;
  return (
    <div className="update-banner" role="status">
      <span>Une nouvelle version est disponible.</span>
      <button className="btn btn-primary btn-sm" type="button" onClick={() => updateServiceWorker(true)}>
        Mettre à jour
      </button>
    </div>
  );
}

export function Layout() {
  const location = useLocation();
  const { content, error } = useContentState();
  const first = useRef(true);

  // Après chaque navigation : haut de page et focus sur le titre (lecteurs d'écran, clavier).
  useEffect(() => {
    if (REMEMBER.test(location.pathname)) setMeta('lastRoute', location.pathname + location.search).catch(() => {});
    if (first.current) {
      first.current = false;
      return undefined;
    }
    window.scrollTo(0, 0);
    const id = window.setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true }), 60);
    return () => window.clearTimeout(id);
  }, [location.pathname, location.search]);

  const skip = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById('main')?.focus();
  };

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={skip}>
        Aller au contenu
      </a>
      <header className="topbar">
        <Link className="brand" to="/">
          <img src="./icons/icon.svg" alt="" width={28} height={28} />
          <span>CAPES NSI</span>
        </Link>
        <SyncBadge className="sync-top" />
        <Link className="icon-link" to="/reglages" aria-label="Réglages" aria-current={location.pathname === '/reglages' ? 'page' : undefined}>
          <Icon name="settings" />
        </Link>
      </header>
      <nav className="tabbar" aria-label="Navigation principale">
        <Link className="brand brand-side" to="/">
          <img src="./icons/icon.svg" alt="" width={32} height={32} />
          <span>
            CAPES NSI<small>Révisions 2027</small>
          </span>
        </Link>
        <SyncBadge className="sync-side" />
        {NAV.map((item) => (
          <Link key={item.to} to={item.to} className={item.className} aria-current={item.match.test(location.pathname) ? 'page' : undefined}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      <main id="main" tabIndex={-1}>
        {content ? (
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        ) : error ? (
          <div className="notice notice-ko" role="alert">
            <p>Le contenu n’a pas pu être chargé. Vérifiez la connexion puis rechargez la page.</p>
          </div>
        ) : (
          <Loading />
        )}
      </main>
      <UpdateBanner />
    </div>
  );
}
