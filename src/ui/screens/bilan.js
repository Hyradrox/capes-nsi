// @ts-check
import { h, setTitle, pageHeader, progressBar, formatDuration, formatDate, causeLabel, emptyState } from '../dom.js';
import { lineChart, barChart } from '../charts.js';
import { loadContent, loadExam } from '../../content.js';
import { loadProgress } from '../../db/repo.js';
import {
  dailyActivity,
  examCompletion,
  examScore,
  frequentErrors,
  globalMastery,
  masteryByTopic,
  masteryTimeline,
  percent,
  sessionTotalSec,
  timeSpent,
} from '../../stats/stats.js';

/** Tableau de bord. Recalculé à chaque affichage, donc à jour dès qu'une activité est finie. @param {HTMLElement} view */
export async function render(view) {
  setTitle('Bilan');
  const [content, progress] = await Promise.all([loadContent(), loadProgress()]);
  const now = Date.now();
  const mastery = masteryByTopic(content.topics, content.questions, progress.attempts);
  const global = globalMastery(mastery);
  const time = timeSpent(progress, now);
  const week = dailyActivity(progress.attempts, 7, now).reduce((acc, d) => ({ count: acc.count + d.count, correct: acc.correct + d.correct }), { count: 0, correct: 0 });
  const openErrors = progress.errors.filter((e) => !e.resolved).length;

  /** @param {string} value @param {string} label */
  const kpi = (value, label) => h('div', { class: 'kpi' }, h('span', { class: 'kpi-value' }, value), h('span', { class: 'kpi-label' }, label));

  view.append(
    pageHeader('Bilan', 'Votre progression, calculée à partir de vos réponses.'),
    h(
      'section',
      { class: 'kpis', 'aria-label': 'Indicateurs clés' },
      kpi(`${global.pct} %`, 'Maîtrise globale'),
      kpi(`${global.attempted}/${global.total}`, 'Questions tentées'),
      kpi(week.count ? `${percent(week.correct, week.count)} %` : '—', 'Réussite sur 7 jours'),
      kpi(formatDuration(time.total), 'Temps passé'),
      kpi(String(openErrors), 'Erreurs à retravailler'),
    ),
  );

  // Maîtrise par thème
  view.append(
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Maîtrise par thème'),
      h(
        'ul',
        { class: 'mastery-list' },
        content.topics.map((t) => {
          const m = mastery.get(t.id);
          return h('li', {}, h('a', { href: `#/apprendre/${t.id}`, class: 'mastery-link' }, progressBar(m?.pct ?? 0, t.title)));
        }),
      ),
    ),
  );

  // Courbes
  view.append(
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Progression sur 30 jours'),
      progress.attempts.length
        ? [
            h('h3', { class: 'small-title' }, 'Maîtrise globale (%)'),
            lineChart({ title: 'Maîtrise globale sur 30 jours', points: masteryTimeline(content.questions, progress.attempts, 30, now).map((p) => ({ day: p.day, value: p.pct })) }),
            h('h3', { class: 'small-title' }, 'Réponses par jour (14 derniers jours)'),
            barChart({ title: 'Réponses par jour', points: dailyActivity(progress.attempts, 14, now).map((d) => ({ day: d.day, value: d.count, secondary: d.correct })) }),
          ]
        : emptyState('Les courbes apparaîtront après vos premières réponses.'),
    ),
  );

  // Erreurs fréquentes
  const groups = frequentErrors(progress.errors).slice(0, 5);
  view.append(
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Erreurs fréquentes'),
      groups.length
        ? h(
            'ol',
            {},
            groups.map((g) =>
              h('li', {}, h('strong', {}, content.topicById.get(g.topicId)?.title ?? g.topicId), ` : ${g.count} (surtout ${causeLabel(g.causes[0]?.cause ?? '').toLowerCase()})`),
            ),
          )
        : h('p', { class: 'muted' }, 'Aucune erreur non résolue.'),
      h('a', { class: 'btn btn-secondary btn-sm', href: '#/erreurs' }, 'Ouvrir le journal des erreurs'),
    ),
  );

  // Temps passé
  view.append(
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Temps passé'),
      h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Activité'), h('th', { scope: 'col' }, 'Durée'))),
          h(
            'tbody',
            {},
            [
              ['Leçons', time.lessons],
              ['QCM', time.qcm],
              ['Exercices de code', time.code],
              ['Examens blancs', time.exams],
              ['Total', time.total],
            ].map(([label, sec]) => h('tr', {}, h('td', {}, String(label)), h('td', {}, formatDuration(Number(sec))))),
          ),
        ),
      ),
      h('p', { class: 'small muted' }, 'Leçons : temps compté quand vous marquez la leçon comme lue. QCM et code : temps de réponse.'),
    ),
  );

  // Examens blancs
  const sessions = [...progress.examSessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const examIds = [...new Set(sessions.map((s) => s.examId))];
  const exams = new Map(
    await Promise.all(
      examIds
        .map((id) => content.examById.get(id))
        .filter((m) => m !== undefined)
        .map(async (m) => /** @type {[string, import('../../types.js').Exam]} */ ([m.id, await loadExam(m)])),
    ),
  );
  view.append(
    h(
      'section',
      { class: 'card' },
      h('h2', { class: 'card-title' }, 'Historique des examens blancs'),
      sessions.length
        ? h(
            'div',
            { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Historique des examens' },
            h(
              'table',
              {},
              h(
                'thead',
                {},
                h('tr', {}, ['Date', 'Sujet', 'Complétion', 'Note estimée', 'Durée'].map((c) => h('th', { scope: 'col' }, c))),
              ),
              h(
                'tbody',
                {},
                sessions.map((s) => {
                  const exam = exams.get(s.examId);
                  return h(
                    'tr',
                    {},
                    h('td', {}, formatDate(s.startedAt)),
                    h('td', {}, h('a', { href: `#/session/${s.id}` }, exam?.title ?? s.examId)),
                    h('td', {}, exam ? `${examCompletion(exam, s).pct} %` : '—'),
                    h('td', {}, exam && s.endedAt ? `${examScore(exam, s).sur20}/20` : 'En cours'),
                    h('td', {}, formatDuration(sessionTotalSec(s, now))),
                  );
                }),
              ),
            ),
          )
        : h('p', { class: 'muted' }, 'Aucun examen blanc pour l’instant.'),
    ),
  );
}
