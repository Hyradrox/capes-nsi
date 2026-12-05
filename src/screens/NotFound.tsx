import { Link } from 'react-router';
import { PageHeader } from '../ui/components/basics';

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page introuvable" subtitle="Ce lien ne correspond à aucune page de l’application." />
      <div className="button-row">
        <Link className="btn btn-primary" to="/">
          Accueil
        </Link>
        <Link className="btn btn-secondary" to="/apprendre">
          Thèmes du programme
        </Link>
        <Link className="btn btn-secondary" to="/erreurs">
          Journal des erreurs
        </Link>
      </div>
    </>
  );
}
