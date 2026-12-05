import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AuthGate } from './cloud/AuthGate';
import { ContentContext, loadContent, type ContentState } from './content/content';
import { FeedbackProvider } from './ui/components/feedback';
import { applyStoredPreferences } from './ui/preferences';
import './styles/app.css';

applyStoredPreferences();
// Le contenu se télécharge pendant que l'interface s'affiche.
const contentPromise = loadContent();

function ContentProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ContentState>({ content: null, error: null });
  useEffect(() => {
    contentPromise.then(
      (content) => setState({ content, error: null }),
      (error: unknown) => {
        console.error(error);
        setState({ content: null, error });
      },
    );
  }, []);
  return <ContentContext.Provider value={state}>{children}</ContentContext.Provider>;
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ContentProvider>
      <FeedbackProvider>
        <AuthGate>
          <App />
        </AuthGate>
      </FeedbackProvider>
    </ContentProvider>
  </StrictMode>,
);
