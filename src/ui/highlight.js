// @ts-check
/**
 * Coloration syntaxique légère (Python, SQL, Java, JavaScript, shell, assembleur, HTML).
 * Renvoie du HTML échappé : seules les balises <span class="tok-..."> sont ajoutées.
 */

/** @param {string} s */
export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** @param {string} s */
const words = (s) => new Set(s.split(/\s+/).filter(Boolean));

const NUM = String.raw`(?<num>\b0[xXbBoO][0-9a-fA-F_]+\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)`;
const ID = String.raw`(?<id>[\p{L}_$][\p{L}\p{N}_$]*)`;
const DQ = String.raw`"(?:\\.|[^"\\\n])*"`;
const SQ = String.raw`'(?:\\.|[^'\\\n])*'`;

/**
 * @typedef {{re: RegExp, kw: Set<string>, builtins?: Set<string>, ci?: boolean}} LangSpec
 */

/** @type {Record<string, LangSpec>} */
const LANGS = {
  python: {
    re: new RegExp(
      String.raw`(?<com>#[^\n]*)|(?<str>(?:[rRbBfFuU]{1,2})?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|${DQ}|${SQ}))|${NUM}|${ID}`,
      'gu',
    ),
    kw: words(
      'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case',
    ),
    builtins: words(
      'print len range int str float bool list dict set tuple min max sum abs sorted reversed enumerate zip map filter isinstance type round any all chr ord hex bin divmod pow super object iter next repr hash id format self',
    ),
  },
  sql: {
    re: new RegExp(String.raw`(?<com>--[^\n]*)|(?<str>'(?:''|[^'])*')|${NUM}|${ID}`, 'gu'),
    kw: words(
      'SELECT FROM WHERE AND OR NOT IN IS NULL AS JOIN INNER LEFT RIGHT OUTER FULL ON GROUP BY HAVING ORDER ASC DESC LIMIT OFFSET DISTINCT INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE PRIMARY KEY FOREIGN REFERENCES UNIQUE CHECK DEFAULT DROP ALTER ADD CONSTRAINT INTEGER INT TEXT VARCHAR CHAR DATE REAL FLOAT BOOLEAN EXISTS BETWEEN LIKE UNION INTERSECT EXCEPT CASE WHEN THEN ELSE END COUNT SUM AVG MIN MAX ALL ANY NATURAL CASCADE',
    ),
    ci: true,
  },
  java: {
    re: new RegExp(String.raw`(?<com>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<str>${DQ}|${SQ})|${NUM}|${ID}`, 'gu'),
    kw: words(
      'abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws try void while true false var record',
    ),
    builtins: words('String System Math Object Integer List ArrayList Map HashMap Override'),
  },
  javascript: {
    re: new RegExp(
      String.raw`(?<com>\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(?<str>${DQ}|${SQ}|\x60(?:\\.|[^\x60\\])*\x60)|${NUM}|${ID}`,
      'gu',
    ),
    kw: words(
      'async await break case catch class const continue default delete do else export extends false finally for function if import in instanceof let new null of return super switch this throw true try typeof undefined var void while yield',
    ),
    builtins: words('console document window fetch JSON Math Array Object Promise addEventListener querySelector'),
  },
  bash: {
    re: new RegExp(String.raw`(?<com>#[^\n]*)|(?<str>${DQ}|${SQ})|${NUM}|${ID}`, 'gu'),
    kw: words('if then else elif fi for in do done while case esac function return export sudo'),
    builtins: words(
      'ls cd pwd mkdir rmdir rm cp mv cat less head tail grep find chmod chown echo touch ps kill top man wc sort uniq cut ssh ping ip ifconfig traceroute',
    ),
  },
  asm: {
    re: new RegExp(String.raw`(?<com>;[^\n]*)|${NUM}|${ID}`, 'gu'),
    kw: words(
      'MOV ADD SUB MUL DIV CMP JMP JE JNE JZ JNZ JG JL B BEQ BNE BGT BLT BAL LDR STR LOAD STORE HALT INP OUT PUSH POP CALL RET AND OR XOR NOT INC DEC NOP',
    ),
    ci: true,
  },
  html: {
    re: /(?<com><!--[\s\S]*?-->)|(?<str>"[^"\n]*")|(?<kw><\/?[A-Za-z][\w-]*|\/?>)/gu,
    kw: new Set(),
  },
};

/** @type {Record<string, string>} */
const ALIASES = { py: 'python', python3: 'python', js: 'javascript', sh: 'bash', shell: 'bash', console: 'bash', xml: 'html', assembleur: 'asm', nasm: 'asm' };

/**
 * @param {string} code @param {string} [lang]
 * @returns {string} HTML échappé et coloré
 */
export function highlight(code, lang = '') {
  const name = ALIASES[lang] ?? lang;
  const spec = LANGS[name];
  if (!spec) return escapeHtml(code);
  const re = new RegExp(spec.re.source, spec.re.flags);
  let out = '';
  let last = 0;
  /** @type {RegExpExecArray | null} */
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    if (m.index > last) out += escapeHtml(code.slice(last, m.index));
    const g = m.groups ?? {};
    const t = m[0];
    /** @type {string | null} */
    let cls = null;
    if (g.com !== undefined) cls = 'com';
    else if (g.str !== undefined) cls = 'str';
    else if (g.num !== undefined) cls = 'num';
    else if (g.kw !== undefined) cls = 'kw';
    else if (g.id !== undefined) {
      const k = spec.ci ? t.toUpperCase() : t;
      if (spec.kw.has(k)) cls = 'kw';
      else if (spec.builtins?.has(t)) cls = 'bi';
      else if (code[re.lastIndex] === '(') cls = 'fn';
    }
    out += cls ? `<span class="tok-${cls}">${escapeHtml(t)}</span>` : escapeHtml(t);
    last = re.lastIndex;
  }
  out += escapeHtml(code.slice(last));
  return out;
}
