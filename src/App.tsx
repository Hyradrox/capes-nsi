import { lazy } from 'react';
import { createHashRouter, Link, RouterProvider, useRouteError } from 'react-router';
import { Layout } from './ui/components/Layout';
import { PageHeader } from './ui/components/basics';
import Home from './screens/Home';

// L'accueil est inclus dans le premier fichier ; les autres écrans sont chargés à la demande
// (et mis en cache par le service worker pour le hors ligne).
const Learn = lazy(() => import('./screens/Learn'));
const TopicPage = lazy(() => import('./screens/TopicPage'));
const LessonPage = lazy(() => import('./screens/LessonPage'));
const Quiz = lazy(() => import('./screens/Quiz'));
const Exercise = lazy(() => import('./screens/Exercise'));
const ExamsList = lazy(() => import('./screens/Exams').then((m) => ({ default: m.ExamsList })));
const ExamIntro = lazy(() => import('./screens/Exams').then((m) => ({ default: m.ExamIntro })));
const ExamSessionPage = lazy(() => import('./screens/ExamSession'));
const Errors = lazy(() => import('./screens/Errors'));
const Bilan = lazy(() => import('./screens/Bilan'));
const Settings = lazy(() => import('./screens/Settings'));
const NotFound = lazy(() => import('./screens/NotFound'));
const Sandbox = lazy(() => import('./screens/Sandbox'));
const Planning = lazy(() => import('./screens/Planning'));

function RouteError() {
  const error = useRouteError();
  console.error(error);
  return (
    <div className="notice notice-ko">
      <PageHeader title="Un problème est survenu" subtitle="Cette page n’a pas pu s’afficher. Rechargez la page ; si le problème continue, exportez vos données depuis Réglages." />
      <p className="small muted">{error instanceof Error ? error.message : String(error)}</p>
      <Link className="btn btn-secondary" to="/">
        Retour à l’accueil
      </Link>
    </div>
  );
}

const router = createHashRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <Home /> },
          { path: 'apprendre', element: <Learn /> },
          { path: 'apprendre/:topicId', element: <TopicPage /> },
          { path: 'lecon/:lessonId', element: <LessonPage /> },
          { path: 'qcm/:topicId', element: <Quiz /> },
          { path: 'entrainement', element: <Quiz /> },
          { path: 'exercice/:questionId', element: <Exercise /> },
          { path: 'examens', element: <ExamsList /> },
          { path: 'examen/:examId', element: <ExamIntro /> },
          { path: 'session/:sessionId', element: <ExamSessionPage /> },
          { path: 'erreurs', element: <Errors /> },
          { path: 'bilan', element: <Bilan /> },
          { path: 'planning', element: <Planning /> },
          { path: 'reglages', element: <Settings /> },
          { path: 'bac-a-sable', element: <Sandbox /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
