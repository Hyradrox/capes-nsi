import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdown, renderInline, splitDirectives } from '../markdown';
import { StepViz } from './StepViz';

/**
 * Bloc de Markdown. Le HTML injecté vient exclusivement de renderMarkdown, qui échappe tout le texte
 * (aucun HTML du contenu n'est interprété) : l'usage de dangerouslySetInnerHTML est donc sûr ici.
 * Une ligne `[[pasapas:dichotomie]]` insère une animation pas à pas.
 */
export function Markdown({
  text,
  className = 'prose',
  copyButtons = false,
  onTryPython,
}: {
  text: string;
  className?: string;
  copyButtons?: boolean;
  /** Si fourni, chaque bloc de code Python reçoit un bouton « Essayer dans Python ». */
  onTryPython?: (code: string) => void;
}) {
  const segments = useMemo(() => splitDirectives(text).map((s) => (s.kind === 'md' ? { ...s, html: renderMarkdown(s.text) } : s)), [text]);
  const ref = useRef<HTMLDivElement>(null);
  const tryRef = useRef(onTryPython);
  useEffect(() => {
    tryRef.current = onTryPython;
  }, [onTryPython]);

  useEffect(() => {
    const root = ref.current;
    if (!root || (!copyButtons && !onTryPython)) return;
    for (const pre of root.querySelectorAll<HTMLElement>('pre.code')) {
      if (pre.querySelector('.code-tools')) continue;
      const code = pre.querySelector('code')?.textContent ?? '';
      const tools = document.createElement('div');
      tools.className = 'code-tools';
      if (onTryPython && pre.dataset.lang === 'python' && !/^\s*>>>/.test(code)) {
        const tryBtn = document.createElement('button');
        tryBtn.type = 'button';
        tryBtn.className = 'copy-btn try-btn';
        tryBtn.textContent = '▶ Essayer dans Python';
        tryBtn.addEventListener('click', () => tryRef.current?.(code));
        tools.append(tryBtn);
      }
      if (copyButtons) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'copy-btn';
        btn.textContent = 'Copier';
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(code);
            btn.textContent = 'Copié';
          } catch {
            btn.textContent = 'Copie impossible';
          }
          setTimeout(() => (btn.textContent = 'Copier'), 1500);
        });
        tools.append(btn);
      }
      pre.classList.add('has-copy');
      pre.prepend(tools);
    }
    // onTryPython ne change que de référence : seule sa présence compte ici.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segments, copyButtons, Boolean(onTryPython)]);

  return (
    <div ref={ref} className={className}>
      {segments.map((s, i) => (s.kind === 'md' ? <div key={i} dangerouslySetInnerHTML={{ __html: s.html }} /> : <StepViz key={i} id={s.id} />))}
    </div>
  );
}

/** Markdown en ligne (gras, code, liens) pour les choix de QCM et les listes. */
export function InlineMarkdown({ text }: { text: string }) {
  const html = useMemo(() => renderInline(text), [text]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
