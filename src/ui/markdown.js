// @ts-check
/**
 * Rendu Markdown minimal et sûr (tout le texte est échappé avant transformation).
 * Pris en charge : titres, paragraphes, gras, italique, code en ligne, blocs de code
 * colorés, listes (imbriquées), citations / encadrés, tableaux, liens, séparateurs.
 */
import { escapeHtml, highlight } from './highlight.js';

const LIST_RE = /^(\s*)([-*+]|\d+[.)])\s+/;
const FENCE_RE = /^(\s*)(`{3,}|~{3,})\s*([\w+#-]*)/;
const SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** @param {string} line */
const indentOf = (line) => line.length - line.trimStart().length;
/** @param {string} line */
const isBlank = (line) => /^\s*$/.test(line);

/**
 * Éléments en ligne : `code`, **gras**, *italique*, [lien](url).
 * @param {string} text
 */
export function renderInline(text) {
  /** @type {string[]} */
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = escapeHtml(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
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
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
  return s;
}

/** @param {string} code @param {string} lang */
function codeBlock(code, lang) {
  const label = lang ? ` data-lang="${escapeHtml(lang)}"` : '';
  return `<pre class="code"${label}><code>${highlight(code, lang)}</code></pre>`;
}

/** Découpe une ligne de tableau en cellules (gère \| et les | dans le `code`). @param {string} row */
function splitRow(row) {
  let r = row.trim();
  if (r.startsWith('|')) r = r.slice(1);
  if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1);
  /** @type {string[]} */
  const cells = [];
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

/** @param {string[]} lines @param {number} i */
function isTableStart(lines, i) {
  return /^\s*\|.*\|\s*$/.test(lines[i]) && i + 1 < lines.length && SEP_RE.test(lines[i + 1]);
}

/** @param {string[]} rows */
function table(rows) {
  const head = splitRow(rows[0]);
  const aligns = splitRow(rows[1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-+:$/.test(c) ? 'right' : ''));
  /** @param {number} i */
  const al = (i) => (aligns[i] ? ` style="text-align:${aligns[i]}"` : '');
  const th = head.map((c, i) => `<th scope="col"${al(i)}>${renderInline(c)}</th>`).join('');
  const body = rows
    .slice(2)
    .map((r) => `<tr>${splitRow(r).map((c, i) => `<td${al(i)}>${renderInline(c)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="table-wrap" tabindex="0" role="region" aria-label="Tableau"><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/** @param {string[]} lines */
function blockquote(lines) {
  const first = lines.find((l) => !isBlank(l)) ?? '';
  const m = /^\*\*([^*]+)\*\*/.exec(first.trim());
  const kinds = /** @type {Record<string, string>} */ ({
    'à retenir': 'retenir',
    attention: 'attention',
    piège: 'attention',
    'piège fréquent': 'attention',
    méthode: 'methode',
    jury: 'jury',
    'ce qu’attend le jury': 'jury',
    "ce qu'attend le jury": 'jury',
    exemple: 'exemple',
  });
  const kind = m ? kinds[m[1].trim().toLowerCase().replace(/\s*:$/, '')] ?? '' : '';
  return `<blockquote class="callout${kind ? ` callout-${kind}` : ''}">${renderBlocks(lines)}</blockquote>`;
}

/** @param {string[]} lines @param {number} i */
function startsBlock(lines, i) {
  const l = lines[i];
  return (
    FENCE_RE.test(l) ||
    /^#{1,6}\s/.test(l) ||
    /^\s*>/.test(l) ||
    LIST_RE.test(l) ||
    isTableStart(lines, i) ||
    /^\s*([-*_])(\s*\1){2,}\s*$/.test(l)
  );
}

/** @param {string[]} lines @param {number} start */
function parseList(lines, start) {
  const first = /** @type {RegExpExecArray} */ (LIST_RE.exec(lines[start]));
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  /** @type {string[][]} */
  const items = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      let j = i + 1;
      while (j < lines.length && isBlank(lines[j])) j += 1;
      if (j < lines.length) {
        const mm = LIST_RE.exec(lines[j]);
        const sameList = mm && mm[1].length === base && /\d/.test(mm[2]) === ordered;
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

/** @param {string[]} lines */
function renderBlocks(lines) {
  /** @type {string[]} */
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i += 1;
      continue;
    }
    /** @type {RegExpExecArray | null} */
    let m;
    if ((m = FENCE_RE.exec(line))) {
      const fence = m[2];
      const lang = m[3].toLowerCase();
      const indent = m[1].length;
      /** @type {string[]} */
      const code = [];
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
      /** @type {string[]} */
      const q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        q.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      out.push(blockquote(q));
      continue;
    }
    if (isTableStart(lines, i)) {
      /** @type {string[]} */
      const rows = [];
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
    /** @type {string[]} */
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

/**
 * Markdown -> HTML. Les titres de niveau 1 sont rendus en h2 (la page a déjà son h1).
 * @param {string} src
 */
export function renderMarkdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  return renderBlocks(lines);
}
