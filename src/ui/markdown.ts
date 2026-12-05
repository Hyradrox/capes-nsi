/**
 * Rendu Markdown minimal et sûr : tout le texte est échappé avant transformation, les liens
 * non http(s) ou non internes (#/...) sont neutralisés. Titres, listes imbriquées, gras, italique,
 * code en ligne, blocs de code colorés, tableaux, citations et encadrés.
 */
import { escapeHtml, highlight } from './highlight';

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+/;
const FENCE_RE = /^(\s*)(`{3,}|~{3,})\s*([\w+#-]*)/;
const SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const indentOf = (line: string) => line.length - line.trimStart().length;
const isBlank = (line: string) => /^\s*$/.test(line);

export function renderInline(text: string): string {
  const codes: string[] = [];
  let s = text.replace(/`([^`]+)`/g, (_m, c: string) => {
    codes.push(c);
    return `${codes.length - 1}`;
  });
  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, rawUrl: string) => {
    const url = rawUrl.replace(/&amp;/g, '&');
    const external = /^https?:\/\//i.test(url);
    const internal = /^#\//.test(url);
    if (!external && !internal) return label;
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    const hint = external ? '<span class="sr-only"> (nouvel onglet)</span>' : '';
    return `<a href="${escapeHtml(url)}"${attrs}>${label}${hint}</a>`;
  });
  s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\s](?:[^*]*?[^*\s])?)\*(?![\w*])/g, '$1<em>$2</em>');
  return s.replace(/(\d+)/g, (_m, i: string) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
}

function codeBlock(code: string, lang: string): string {
  const label = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
  return `<pre class="code"${label}><code>${highlight(code, lang)}</code></pre>`;
}

/** Découpe une ligne de tableau en cellules (gère \| et les | dans le `code`). */
function splitRow(row: string): string[] {
  let r = row.trim();
  if (r.startsWith('|')) r = r.slice(1);
  if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < r.length; i += 1) {
    const c = r[i];
    if (c === '\\' && r[i + 1] === '|') {
      cur += '|';
      i += 1;
    } else if (c === '`') {
      inCode = !inCode;
      cur += c;
    } else if (c === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

function isTableStart(lines: string[], i: number): boolean {
  return /^\s*\|.*\|\s*$/.test(lines[i]) && i + 1 < lines.length && SEP_RE.test(lines[i + 1]);
}

function table(rows: string[]): string {
  const head = splitRow(rows[0]);
  const aligns = splitRow(rows[1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : ''));
  const al = (i: number) => (aligns[i] ? ` style="text-align:${aligns[i]}"` : '');
  const th = head.map((c, i) => `<th scope="col"${al(i)}>${renderInline(c)}</th>`).join('');
  const body = rows
    .slice(2)
    .map((r) => `<tr>${splitRow(r).map((c, i) => `<td${al(i)}>${renderInline(c)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
}

const CALLOUTS: Record<string, string> = {
  'à retenir': 'retenir',
  attention: 'attention',
  piège: 'attention',
  'piège fréquent': 'attention',
  méthode: 'methode',
  jury: 'jury',
  'ce qu’attend le jury': 'jury',
  "ce qu'attend le jury": 'jury',
  exemple: 'exemple',
  'avec python': 'python',
  'à faire avec python': 'python',
  'pour bien comprendre': 'ressources',
  'en partant de zéro': 'zero',
};

function blockquote(lines: string[]): string {
  const first = lines.find((l) => !isBlank(l)) ?? '';
  const m = /^\*\*([^*]+)\*\*/.exec(first.trim());
  const kind = m ? (CALLOUTS[m[1].trim().toLowerCase().replace(/\s*:$/, '')] ?? '') : '';
  return `<blockquote class="callout${kind ? ` callout-${kind}` : ''}">${renderBlocks(lines)}</blockquote>`;
}

function startsBlock(lines: string[], i: number): boolean {
  const l = lines[i];
  return FENCE_RE.test(l) || /^#{1,6}\s/.test(l) || /^\s*>/.test(l) || LIST_RE.test(l) || isTableStart(lines, i) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);
}

function parseList(lines: string[], start: number): { html: string; next: number } {
  const first = LIST_RE.exec(lines[start]) as RegExpExecArray;
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items: string[][] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      let j = i + 1;
      while (j < lines.length && isBlank(lines[j])) j += 1;
      if (j < lines.length) {
        const mm = LIST_RE.exec(lines[j]);
        const sameList = mm !== null && mm[1].length === base && /\d/.test(mm[2]) === ordered;
        if (sameList || indentOf(lines[j]) > base) {
          if (items.length && !sameList) items[items.length - 1].push('');
          i = j;
          continue;
        }
      }
      break;
    }
    const m = LIST_RE.exec(line);
    if (m && m[1].length === base) {
      if (/\d/.test(m[2]) !== ordered) break;
      items.push([line.slice(m[0].length)]);
      i += 1;
    } else if (indentOf(line) > base && items.length) {
      items[items.length - 1].push(line.slice(Math.min(indentOf(line), base + 2)));
      i += 1;
    } else if (!m && items.length && !startsBlock(lines, i)) {
      items[items.length - 1].push(line.trim());
      i += 1;
    } else break;
  }
  const tag = ordered ? 'ol' : 'ul';
  const startNum = ordered ? parseInt(first[2], 10) : 1;
  const startAttr = ordered && startNum !== 1 ? ` start="${startNum}"` : '';
  const lis = items
    .map((itemLines) => {
      const simple = itemLines.slice(1).every((l) => !isBlank(l) && !LIST_RE.test(l) && !FENCE_RE.test(l) && !/^\s*\|/.test(l));
      if (simple) return `<li>${renderInline(itemLines.map((l) => l.trim()).join(' '))}</li>`;
      return `<li>${renderBlocks(itemLines)}</li>`;
    })
    .join('');
  return { html: `<${tag}${startAttr}>${lis}</${tag}>`, next: i };
}

function renderBlocks(lines: string[]): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i += 1;
      continue;
    }
    let m: RegExpExecArray | null;
    if ((m = FENCE_RE.exec(line))) {
      const fence = m[2];
      const lang = m[3].toLowerCase();
      const indent = m[1].length;
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence)) {
        code.push(lines[i].slice(Math.min(indent, indentOf(lines[i]))));
        i += 1;
      }
      i += 1;
      out.push(codeBlock(code.join('\n'), lang));
      continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line))) {
      const level = Math.max(2, m[1].length);
      out.push(`<h${level}>${renderInline(m[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const q: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      out.push(blockquote(q));
      continue;
    }
    if (isTableStart(lines, i)) {
      const rows: string[] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        rows.push(lines[i]);
        i += 1;
      }
      out.push(table(rows));
      continue;
    }
    if (LIST_RE.test(line)) {
      const { html, next } = parseList(lines, i);
      out.push(html);
      i = next;
      continue;
    }
    const para = [line.trim()];
    i += 1;
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines, i)) {
      para.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${renderInline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

export type Segment = { kind: 'md'; text: string } | { kind: 'viz'; id: string };

/** Découpe le texte autour des lignes `[[pasapas:nom]]` (hors blocs de code). */
export function splitDirectives(src: string): Segment[] {
  const out: Segment[] = [];
  let buf: string[] = [];
  let inCode = false;
  for (const line of src.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*(`{3,}|~{3,})/.test(line)) inCode = !inCode;
    const m = inCode ? null : /^\s*\[\[pasapas:([\w-]+)\]\]\s*$/.exec(line);
    if (m) {
      if (buf.length) out.push({ kind: 'md', text: buf.join('\n') });
      out.push({ kind: 'viz', id: m[1] });
      buf = [];
    } else buf.push(line);
  }
  if (buf.length) out.push({ kind: 'md', text: buf.join('\n') });
  return out;
}

/** Markdown -> HTML. Les titres de niveau 1 sont rendus en h2 (chaque écran a déjà son h1). */
export function renderMarkdown(src: string): string {
  return renderBlocks(src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'));
}
