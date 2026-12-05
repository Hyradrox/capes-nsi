import { describe, expect, it } from 'vitest';
import { highlight } from '../src/ui/highlight';
import { renderInline, renderMarkdown } from '../src/ui/markdown';

describe('Markdown', () => {
  it('échappe tout HTML brut', () => {
    const html = renderMarkdown('<script>alert(1)</script> et <b>gras</b>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('# devient h2 (chaque écran a déjà son h1)', () => {
    expect(renderMarkdown('# A')).toBe('<h2>A</h2>');
    expect(renderMarkdown('### B')).toBe('<h3>B</h3>');
  });

  it('gras, italique ; le code en ligne n’est pas interprété ; les multiplications restent intactes', () => {
    expect(renderInline('**a** *b* `**c**`')).toBe('<strong>a</strong> <em>b</em> <code>**c**</code>');
    expect(renderInline('2 * 3 * 4')).toBe('2 * 3 * 4');
  });

  it('liens externes en nouvel onglet ; schémas dangereux neutralisés', () => {
    const ext = renderInline('[site](https://exemple.fr/a?b=1&c=2)');
    expect(ext).toContain('href="https://exemple.fr/a?b=1&amp;c=2"');
    expect(ext).toContain('rel="noopener noreferrer"');
    const dangerous = renderInline('[clic](javascript:alert(1))');
    expect(dangerous).not.toContain('<a');
    expect(renderInline('[thème](#/apprendre/algo)')).toContain('href="#/apprendre/algo"');
  });

  it('listes imbriquées et numérotées', () => {
    expect(renderMarkdown('- a\n  - b\n- c\n\n1. un\n2. deux')).toBe('<ul><li><p>a</p>\n<ul><li>b</li></ul></li><li>c</li></ul>\n<ol><li>un</li><li>deux</li></ol>');
  });

  it('bloc de code coloré', () => {
    const html = renderMarkdown('```python\ndef f(x):\n    return x  # fin\n```');
    expect(html.startsWith('<pre class="code" data-lang="python"><code>')).toBe(true);
    expect(html).toContain('<span class="tok-kw">def</span>');
    expect(html).toContain('<span class="tok-com"># fin</span>');
  });

  it('tableau avec barre verticale échappée', () => {
    const html = renderMarkdown('| op | sens |\n| --- | --- |\n| `a \\| b` | OU |');
    expect(html).toContain('<th scope="col">op</th>');
    expect(html).toContain('<code>a | b</code>');
  });

  it('encadré reconnu par son titre', () => {
    expect(renderMarkdown('> **À retenir**\n> Une idée.').startsWith('<blockquote class="callout callout-retenir">')).toBe(true);
  });

  it('coloration : échappement, SQL insensible à la casse, langage inconnu', () => {
    expect(highlight('print("<b>")', 'python')).toContain('&lt;b&gt;');
    expect(highlight('select nom from T', 'sql')).toContain('<span class="tok-kw">select</span>');
    expect(highlight('<x>', 'inconnu')).toBe('&lt;x&gt;');
  });
});
