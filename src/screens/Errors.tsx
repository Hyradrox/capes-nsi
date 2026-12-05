import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router';
import { ERROR_CAUSES } from '../config';
import { isPractice, useContent, type Content } from '../content/content';
import { db } from '../db/db';
import { deleteError, logError, updateError } from '../db/repo';
import { filterErrors, frequentErrors, sortErrorsByFrequency, type ErrorStatusFilter } from '../stats/stats';
import type { ErrorCause, ErrorEntry } from '../types';
import { Badge, EmptyState, Loading, PageHeader } from '../ui/components/basics';
import { ErrorEditor } from '../ui/components/ErrorEditor';
import { useConfirm, useToast } from '../ui/components/feedback';
import { InlineMarkdown } from '../ui/components/Markdown';
import { causeLabel, firstLine, formatDate, plural } from '../ui/format';

/** Lien « Retravailler » pour un ensemble de questions. */
function reworkLink(content: Content, ids: string[], label: string, topicId: string): string {
  const qcm = [...new Set(ids)].filter((id) => {
    const q = content.questionById.get(id);
    return q && !isPractice(q);
  });
  if (qcm.length) return `/entrainement?ids=${qcm.join(',')}&titre=${encodeURIComponent(label)}`;
  const practice = ids.find((id) => content.questionById.has(id));
  if (practice) return `/exercice/${practice}`;
  return `/apprendre/${topicId}`;
}

function ErrorItem({ e, content }: { e: ErrorEntry; content: Content }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const q = e.questionId ? content.questionById.get(e.questionId) : undefined;
  const excerpt = q ? (q.title ?? firstLine(q.prompt, 180)) : '';
  const topicTitle = content.topicById.get(e.topicId)?.title ?? e.topicId;
  return (
    <li className={`card error-item${e.resolved ? ' is-resolved' : ''}`}>
      <div className="error-item-head">
        <span className="small muted">{formatDate(e.at)}</span>
        <Badge variant="info">{topicTitle}</Badge>
        <Badge variant="warn">{causeLabel(e.cause)}</Badge>
        {e.resolved ? <Badge variant="ok">Résolue</Badge> : null}
      </div>
      {excerpt ? (
        <p className="error-excerpt">
          <InlineMarkdown text={excerpt} />
        </p>
      ) : (
        <p className="error-excerpt muted">Erreur ajoutée à la main</p>
      )}
      {e.note ? <p className="error-note">Note : {e.note}</p> : null}
      <div className="button-row">
        <Link className="btn btn-primary btn-sm" to={reworkLink(content, e.questionId ? [e.questionId] : [], 'Retravailler cette question', e.topicId)}>
          Retravailler
        </Link>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={async () => {
            await updateError(e, { resolved: !e.resolved });
            toast(e.resolved ? 'Erreur rouverte.' : 'Erreur marquée comme résolue.');
          }}
        >
          {e.resolved ? 'Rouvrir' : 'Marquer résolue'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
          Modifier
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={async () => {
            if (await confirm({ title: 'Supprimer cette erreur ?', message: 'Elle disparaîtra du journal et des statistiques.', confirmLabel: 'Supprimer', danger: true })) {
              await deleteError(e.id);
            }
          }}
        >
          Supprimer
        </button>
      </div>
      {editing ? <ErrorEditor entry={e} intro="Cause et note :" /> : null}
    </li>
  );
}

export default function Errors() {
  const content = useContent();
  const toast = useToast();
  const errors = useLiveQuery(() => db.errors.toArray(), []);
  const [topicId, setTopicId] = useState('');
  const [cause, setCause] = useState('');
  const [status, setStatus] = useState<ErrorStatusFilter>('open');
  const [sort, setSort] = useState<'frequence' | 'date'>('frequence');
  const [addTopic, setAddTopic] = useState(content.topics[0]?.id ?? '');
  const [addCause, setAddCause] = useState<ErrorCause>('concept');
  const [addNote, setAddNote] = useState('');

  const header = <PageHeader title="Journal des erreurs" subtitle="Vos erreurs classées par notion et par cause. Retravaillez d’abord celles qui reviennent le plus." />;
  if (!errors) return <>{header}<Loading /></>;

  const groups = frequentErrors(errors);
  let list = filterErrors(errors, { topicId: topicId || undefined, cause: cause || undefined, status });
  list = sort === 'frequence' ? sortErrorsByFrequency(list) : [...list].sort((a, b) => b.at.localeCompare(a.at));
  const topicTitle = (id: string) => content.topicById.get(id)?.title ?? id;

  return (
    <>
      {header}
      <section aria-labelledby="freq-title">
        <h2 id="freq-title">Erreurs fréquentes</h2>
        {groups.length ? (
          <ul className="card-list">
            {groups.map((g) => {
              const ids = errors.filter((e) => !e.resolved && e.topicId === g.topicId && e.questionId).map((e) => e.questionId as string);
              return (
                <li key={g.topicId}>
                  <article className="card error-group">
                    <div className="error-group-head">
                      <h3 className="card-title">{topicTitle(g.topicId)}</h3>
                      <span className="count-pill">{plural(g.count, 'erreur', 'erreurs')}</span>
                    </div>
                    <ul className="chips" aria-label="Causes">
                      {g.causes.map((c) => (
                        <li key={c.cause} className="chip">
                          {causeLabel(c.cause)} × {c.count}
                        </li>
                      ))}
                    </ul>
                    <Link className="btn btn-primary btn-sm" to={reworkLink(content, ids, `Retravailler : ${topicTitle(g.topicId)}`, g.topicId)}>
                      Retravailler
                    </Link>
                  </article>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState>Aucune erreur à retravailler. Les réponses fausses aux QCM s’ajoutent ici automatiquement.</EmptyState>
        )}
      </section>

      <section aria-labelledby="all-title">
        <h2 id="all-title">Toutes les erreurs</h2>
        <div className="filters" role="group" aria-label="Filtres">
          <div className="field">
            <label htmlFor="f-topic">Notion</label>
            <select id="f-topic" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">Toutes les notions</option>
              {content.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-cause">Cause</label>
            <select id="f-cause" value={cause} onChange={(e) => setCause(e.target.value)}>
              <option value="">Toutes les causes</option>
              {ERROR_CAUSES.map((c) => (
                <option key={c} value={c}>
                  {causeLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-status">Statut</label>
            <select id="f-status" value={status} onChange={(e) => setStatus(e.target.value as ErrorStatusFilter)}>
              <option value="open">Non résolues</option>
              <option value="resolved">Résolues</option>
              <option value="all">Toutes</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-sort">Tri</label>
            <select id="f-sort" value={sort} onChange={(e) => setSort(e.target.value as 'frequence' | 'date')}>
              <option value="frequence">Par fréquence</option>
              <option value="date">Plus récentes</option>
            </select>
          </div>
        </div>
        <p className="muted small" aria-live="polite">
          {plural(list.length, 'erreur affichée', 'erreurs affichées')}.
        </p>
        {list.length ? (
          <ul className="error-list">
            {list.map((e) => (
              <ErrorItem key={e.id} e={e} content={content} />
            ))}
          </ul>
        ) : (
          <EmptyState>Aucune erreur ne correspond à ces filtres.</EmptyState>
        )}
      </section>

      <details className="card">
        <summary>Ajouter une erreur à la main</summary>
        <form
          className="stack"
          onSubmit={async (ev) => {
            ev.preventDefault();
            await logError({ topicId: addTopic, cause: addCause, note: addNote.trim() || undefined });
            setAddNote('');
            toast('Erreur ajoutée au journal.');
          }}
        >
          <div className="field">
            <label htmlFor="add-topic">Notion</label>
            <select id="add-topic" value={addTopic} onChange={(e) => setAddTopic(e.target.value)}>
              {content.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="add-cause">Cause</label>
            <select id="add-cause" value={addCause} onChange={(e) => setAddCause(e.target.value as ErrorCause)}>
              {ERROR_CAUSES.map((c) => (
                <option key={c} value={c}>
                  {causeLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="add-note">Description</label>
            <textarea
              id="add-note"
              rows={3}
              maxLength={500}
              placeholder="Ex. : confusion entre hauteur et profondeur d’un arbre"
              value={addNote}
              onChange={(e) => setAddNote(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" type="submit">
            Ajouter au journal
          </button>
        </form>
      </details>
    </>
  );
}
