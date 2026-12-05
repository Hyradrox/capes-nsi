import { useEffect, useMemo, useRef } from 'react';
import { renderMarkdown, renderInline } from '../markdown';

/**
 * Bloc de Markdown. Le HTML injecté vient exclusivement de renderMarkdown, qui échappe tout le texte
 * (aucun HTML du contenu n'est interprété) : l'usage de dangerouslySetInnerHTML est donc sûr ici.
 */
export function Markdown({ text, className = 'prose', copyButtons = false }: { text: string; className?: string; copyButtons?: boolean }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || !copyButtons) return;
    for (const pre of root.querySelectorAll('pre.code')) {
      if (pre.querySelector('.copy-btn')) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = 'Copier';
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? '');
          btn.textContent = 'Copié';
        } catch {
          btn.textContent = 'Copie impossible';
        }
        setTimeout(() => (btn.textContent = 'Copier'), 1500);
      });
      pre.classList.add('has-copy');
      pre.prepend(btn);
    }
  }, [html, copyButtons]);
  return <div ref={ref} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Markdown en ligne (gras, code, liens) pour les choix de QCM et les listes. */
export function InlineMarkdown({ text }: { text: string }) {
  const html = useMemo(() => renderInline(text), [text]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}
