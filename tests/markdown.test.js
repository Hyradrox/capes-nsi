// @ts-check
import { describe, it, eq, assert } from './harness.js';
import { renderMarkdown, renderInline } from '../src/ui/markdown.js';
import { highlight } from '../src/ui/highlight.js';

describe('Markdown', () => {
  it('échappe le HTML brut', () => {
    const html = renderMarkdown('<script>alert(1)</script> et <b>gras</b>');
    assert(!html.includes('<script>'), html);
    assert(html.includes('&lt;script&gt;'), html);
  });

  it('titres : # devient h2 (la page a déjà son h1)', () => {
    eq(renderMarkdown('# A'), '<h2>A</h2>');
    eq(renderMarkdown('### B'), '<h3>B</h3>');
  });

  it('gras, italique, code en ligne non interprété', () => {
    eq(renderInline('**a** *b* `**c**`'), '<strong>a</strong> <em>b</em> <code>**c**</code>');
    eq(renderInline('2 * 3 * 4'), '2 * 3 * 4');
  });

  it('liens : externes en nouvel onglet, schémas dangereux neutralisés', () => {
    const ext = renderInline('[site](https://exemple.fr/a?b=1&c=2)');
    assert(ext.includes('href="https://exemple.fr/a?b=1&amp;c=2"'), ext);
    assert(ext.includes('rel="noopener noreferrer"'), ext);
    const dangerous = renderInline('[clic](javascript:alert(1))');
    assert(!dangerous.includes('<a') && !dangerous.includes('href'), dangerous);
    assert(renderInline('[thème](#/apprendre/algo)').includes('href="#/apprendre/algo"'));
  });

  it('listes imbriquées et numérotées', () => {
    const html = renderMarkdown('- a\n  - b\n- c\n\n1. un\n2. deux');
    eq(html, '<ul><li><p>a</p>\n<ul><li>b</li></ul></li><li>c</li></ul>\n<ol><li>un</li><li>deux</li></ol>');
  });

  it('bloc de code coloré avec langage', () => {
    const html = renderMarkdown('```python\ndef f(x):\n    return x  # fin\n```');
    assert(html.startsWith('<pre class="code" data-lang="python"><code>'), html);
    assert(html.includes('<span class="tok-kw">def</span>'), html);
    assert(html.includes('<span class="tok-com"># fin</span>'), html);
  });

  it('tableau avec barre verticale échappée', () => {
    const html = renderMarkdown('| op | sens |\n| --- | --- |\n| `a \\| b` | OU |');
    assert(html.includes('<th scope="col">op</th>'), html);
    assert(html.includes('<code>a | b</code>'), html);
  });

  it('encadré reconnu par son titre', () => {
    const html = renderMarkdown('> **À retenir**\n> Une idée.');
    assert(html.startsWith('<blockquote class="callout callout-retenir">'), html);
  });

  it('coloration : échappement des chaînes et des chevrons', () => {
    const out = highlight('print("<b>")', 'python');
    assert(out.includes('&lt;b&gt;'), out);
    assert(out.includes('<span class="tok-bi">print</span>'), out);
    eq(highlight('<x>', 'inconnu'), '&lt;x&gt;');
  });

  it('coloration SQL insensible à la casse', () => {
    assert(highlight('select nom from T', 'sql').includes('<span class="tok-kw">select</span>'));
  });
});
