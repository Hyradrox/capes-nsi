// @ts-check
import { h, setTitle, breadcrumb, md, progressBar, formatClock, formatDuration, confirmDialog, toast, badge, addCopyButtons } from '../dom.js';
import { loadContent, loadExam } from '../../content.js';
import { get, put } from '../../db/db.js';
import { examCompletion, examScore, finishSession, nextPhase, pauseSession, phaseElapsedSec, resumeSession, sessionTotalSec } from '../../stats/stats.js';
import { KIND_LABELS } from './exams.js';
import { renderNotFound } from './notFound.js';

/** @typedef {import('../../types.js').ExamSession} ExamSession */
/** @typedef {import('../../types.js').AnswerStatus} AnswerStatus */

const STATUS_OPTIONS = /** @type {[AnswerStatus, string][]} */ ([
  ['fait', 'Fait'],
  ['partiel', 'Partiel'],
  ['non-fait', 'Non fait'],
]);

/**
 * Examen blanc en cours ou terminé (correction + auto-évaluation).
 * @param {HTMLElement} view @param {{sessionId: string}} params
 */
export async function render(view, { sessionId }) {
  /** @type {ExamSession | undefined} */
  let session = await get('examSessions', sessionId);
  const content = await loadContent();
  const meta = session ? content.examById.get(session.examId) : undefined;
  if (!session || !meta) return renderNotFound(view);
  const exam = await loadExam(meta);
  setTitle(exam.title);

  /** @param {ExamSession} next */
  const save = async (next) => {
    session = { ...next, selfScore: examScore(exam, next).sur20, updatedAt: new Date().toISOString() };
    await put('examSessions', session);
  };

  // --- Barre d'état (chronomètre + complétion), toujours visible ---
  const phaseLabel = h('span', { class: 'timer-phase' });
  const clock = h('span', { class: 'timer-clock', role: 'timer', 'aria-live': 'off' });
  const pauseBtn = h('button', { class: 'btn btn-secondary btn-sm', type: 'button' });
  const completionZone = h('div', { class: 'exam-completion' });
  const alertZone = h('p', { class: 'sr-only', 'aria-live': 'assertive' });
  const bar = h('div', { class: 'exam-bar' }, h('div', { class: 'exam-bar-row' }, h('span', { class: 'timer' }, phaseLabel, clock), pauseBtn), completionZone, alertZone);
  let announced = -1;

  const updateClock = () => {
    const s = /** @type {ExamSession} */ (session);
    if (s.endedAt) {
      phaseLabel.textContent = 'Terminé · durée ';
      clock.textContent = formatClock(s.totalSec);
      clock.classList.remove('overtime');
      pauseBtn.hidden = true;
      return;
    }
    const phase = exam.phases[s.phaseIndex] ?? exam.phases[exam.phases.length - 1];
    const remaining = phase.min * 60 - phaseElapsedSec(s, Date.now());
    phaseLabel.textContent = `${phase.label}${exam.phases.length > 1 ? ` (${s.phaseIndex + 1}/${exam.phases.length})` : ''} · `;
    clock.textContent = remaining >= 0 ? formatClock(remaining) : `+${formatClock(-remaining)}`;
    clock.classList.toggle('overtime', remaining < 0);
    clock.setAttribute('aria-label', remaining >= 0 ? `Temps restant ${formatClock(remaining)}` : `Dépassement ${formatClock(-remaining)}`);
    if (remaining < 0 && announced !== s.phaseIndex) {
      announced = s.phaseIndex;
      alertZone.textContent = `Temps écoulé pour la phase « ${phase.label} ».`;
    }
    pauseBtn.hidden = false;
    pauseBtn.textContent = s.runningSince ? 'Pause' : 'Reprendre';
  };
  const updateCompletion = () => {
    const c = examCompletion(exam, /** @type {ExamSession} */ (session));
    completionZone.replaceChildren(progressBar(c.pct, `Complétion : ${c.done}/${c.total} questions traitées`));
  };
  pauseBtn.addEventListener('click', async () => {
    const s = /** @type {ExamSession} */ (session);
    await save(s.runningSince ? pauseSession(s, Date.now()) : resumeSession(s, Date.now()));
    updateClock();
  });
  const interval = setInterval(updateClock, 1000);

  // --- Corps du sujet ---
  const body = h('div', { class: 'exam-body' });
  const summaryZone = h('div', {});
  const actions = h('div', { class: 'actionbar' });

  const renderSummary = () => {
    const s = /** @type {ExamSession} */ (session);
    if (!s.endedAt) {
      summaryZone.replaceChildren();
      return;
    }
    const c = examCompletion(exam, s);
    const sc = examScore(exam, s);
    summaryZone.replaceChildren(
      h(
        'section',
        { class: 'card summary', 'aria-label': 'Résultat' },
        h('h2', { class: 'card-title' }, 'Résultat'),
        h(
          'div',
          { class: 'kpis' },
          h('div', { class: 'kpi' }, h('span', { class: 'kpi-value' }, `${c.pct} %`), h('span', { class: 'kpi-label' }, 'Complétion')),
          h('div', { class: 'kpi' }, h('span', { class: 'kpi-value' }, `${sc.sur20}/20`), h('span', { class: 'kpi-label' }, 'Note estimée')),
          h('div', { class: 'kpi' }, h('span', { class: 'kpi-value' }, formatDuration(sessionTotalSec(s, Date.now()))), h('span', { class: 'kpi-label' }, 'Durée')),
        ),
        h('p', { class: 'small muted' }, `Auto-évaluation : ${sc.graded}/${sc.total} questions notées (${sc.points}/${sc.max} points). Comparez votre copie au corrigé et saisissez vos points.`),
      ),
    );
  };

  const renderActions = () => {
    const s = /** @type {ExamSession} */ (session);
    if (s.endedAt) {
      actions.replaceChildren(h('a', { class: 'btn btn-secondary', href: '#/examens' }, 'Retour aux examens'), h('a', { class: 'btn btn-secondary', href: '#/bilan' }, 'Voir le bilan'));
      return;
    }
    const finishBtn = h('button', { class: 'btn btn-primary', type: 'button' }, 'Terminer l’épreuve');
    finishBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Terminer l’épreuve ?', message: 'Le chronomètre s’arrête et le corrigé s’affiche pour l’auto-évaluation.', confirmLabel: 'Terminer' });
      if (!ok) return;
      await save(finishSession(/** @type {ExamSession} */ (session), Date.now()));
      toast('Épreuve terminée. Notez-vous avec le corrigé.');
      build();
      window.scrollTo({ top: 0 });
    });
    const items = [];
    if (s.phaseIndex < exam.phases.length - 1) {
      const nextBtn = h('button', { class: 'btn btn-secondary', type: 'button' }, `Phase suivante : ${exam.phases[s.phaseIndex + 1].label}`);
      nextBtn.addEventListener('click', async () => {
        await save(nextPhase(/** @type {ExamSession} */ (session), exam, Date.now()));
        updateClock();
        renderActions();
      });
      items.push(nextBtn);
    }
    items.push(finishBtn);
    actions.replaceChildren(...items);
  };

  const build = () => {
    const s = /** @type {ExamSession} */ (session);
    const finished = Boolean(s.endedAt);
    body.replaceChildren(h('details', { class: 'card', open: !finished && s.totalSec === 0 }, h('summary', {}, 'Consignes'), md(exam.intro)));
    if (exam.documents) body.append(h('details', { class: 'card documents' }, h('summary', {}, 'Documents annexes'), md(exam.documents)));
    exam.parts.forEach((part, pi) => {
      const section = h('section', { class: 'exam-part' }, h('h2', {}, part.title));
      if (part.intro) section.append(md(part.intro));
      part.questions.forEach((q, qi) => {
        const name = `st-${q.id}`;
        const group = h(
          'fieldset',
          { class: 'segmented', 'aria-label': `Statut de la question ${pi + 1}.${qi + 1}` },
          STATUS_OPTIONS.map(([value, label]) => {
            const id = `${name}-${value}`;
            const input = h('input', { type: 'radio', name, id, value, checked: s.answered[q.id] === value });
            input.addEventListener('change', async () => {
              const cur = /** @type {ExamSession} */ (session);
              await save({ ...cur, answered: { ...cur.answered, [q.id]: value } });
              updateCompletion();
              renderSummary();
            });
            return h('span', { class: 'segment' }, input, h('label', { for: id }, label));
          }),
        );
        const qCard = h(
          'article',
          { class: 'card exam-question', id: `q-${q.id}` },
          h('h3', { class: 'exam-q-title' }, `Question ${pi + 1}.${qi + 1}`, badge(`${q.points} pt${q.points > 1 ? 's' : ''}`, 'info')),
          md(q.prompt),
          group,
        );
        if (finished) {
          const inputId = `score-${q.id}`;
          const scoreInput = /** @type {HTMLInputElement} */ (
            h('input', { type: 'number', id: inputId, min: '0', max: String(q.points), step: '0.25', inputmode: 'decimal', value: s.scores[q.id] ?? '' })
          );
          /** @type {ReturnType<typeof setTimeout> | undefined} */
          let scoreTimer;
          scoreInput.addEventListener('input', () => {
            clearTimeout(scoreTimer);
            scoreTimer = setTimeout(async () => {
              const cur = /** @type {ExamSession} */ (session);
              const v = scoreInput.value === '' ? NaN : Number(scoreInput.value.replace(',', '.'));
              const scores = { ...cur.scores };
              if (Number.isFinite(v)) scores[q.id] = Math.min(Math.max(v, 0), q.points);
              else delete scores[q.id];
              await save({ ...cur, scores });
              renderSummary();
            }, 300);
          });
          const corrige = md(q.corrige);
          addCopyButtons(corrige);
          qCard.append(
            h('details', { class: 'corrige', open: true }, h('summary', {}, 'Corrigé et barème'), corrige),
            h('div', { class: 'field field-inline' }, h('label', { for: inputId }, `Points obtenus (sur ${q.points})`), scoreInput),
          );
        }
        section.append(qCard);
      });
      body.append(section);
    });
    updateClock();
    updateCompletion();
    renderSummary();
    renderActions();
  };

  view.append(
    breadcrumb([{ label: 'Examens blancs', href: '#/examens' }, { label: exam.title }]),
    h('header', { class: 'page-header' }, h('h1', { tabindex: '-1' }, exam.title), h('p', { class: 'page-subtitle' }, KIND_LABELS[exam.kind] ?? '')),
    bar,
    summaryZone,
    body,
    actions,
  );
  build();
  return () => clearInterval(interval);
}
