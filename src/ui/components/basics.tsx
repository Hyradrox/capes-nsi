import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Priority } from '../../types';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · CAPES NSI`;
  }, [title]);
}

/** En-tête d'écran avec le seul h1 de la page. */
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  useDocumentTitle(title);
  return (
    <header className="page-header">
      <h1 tabIndex={-1}>{title}</h1>
      {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      {children}
    </header>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav className="breadcrumb" aria-label="Fil d'Ariane">
      <ol>
        {items.map((it, i) => (
          <li key={`${it.label}-${i}`}>
            {it.to && i < items.length - 1 ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className="progress-block">
      <div className="progress-label">
        <span>{label}</span>
        <span className="progress-value">{v} %</span>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={label}>
        <div className="progress-fill" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export function Badge({ children, variant }: { children: ReactNode; variant?: 'danger' | 'warn' | 'info' | 'ok' | 'muted' }) {
  return <span className={`badge${variant ? ` badge-${variant}` : ''}`}>{children}</span>;
}

const PRIORITY_VARIANT: Record<Priority, 'danger' | 'warn' | 'info' | 'muted'> = {
  'très haute': 'danger',
  haute: 'warn',
  moyenne: 'info',
  basse: 'muted',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge variant={PRIORITY_VARIANT[priority]}>Priorité {priority}</Badge>;
}

export function UnvalidatedBadge({ validated }: { validated: boolean }) {
  if (validated) return null;
  return (
    <span className="badge badge-muted" title="Contenu rédigé avec une IA, à relire avant de le marquer « validé ».">
      À relire
    </span>
  );
}

/** Juste ou faux : toujours une icône ET un texte (jamais la couleur seule). */
export function Verdict({ ok, children }: { ok: boolean; children?: ReactNode }) {
  return (
    <span className={`verdict ${ok ? 'verdict-ok' : 'verdict-ko'}`}>
      <span aria-hidden="true" className="verdict-icon">
        {ok ? '✓' : '✗'}
      </span>
      {children ?? (ok ? 'Juste' : 'Faux')}
    </span>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Loading() {
  return (
    <p className="loading" role="status">
      <span className="spinner" aria-hidden="true" /> Chargement…
    </p>
  );
}
