/** En-tête YAML minimal des leçons (clé: valeur, booléens et entiers reconnus). */
export type FrontValue = string | number | boolean;

const BOM = String.fromCharCode(0xfeff);

export function parseFrontMatter(source: string): { meta: Record<string, FrontValue>; body: string } | null {
  const text = source.startsWith(BOM) ? source.slice(1) : source;
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(text);
  if (!m) return null;
  const meta: Record<string, FrontValue> = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    const raw = line.slice(i + 1).trim();
    let value: FrontValue = raw.replace(/^["']|["']$/g, '');
    if (/^(true|false)$/i.test(raw)) value = raw.toLowerCase() === 'true';
    else if (/^-?\d+$/.test(raw)) value = Number(raw);
    meta[key] = value;
  }
  return { meta, body: text.slice(m[0].length) };
}

export function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}_]+/gu) ?? []).length;
}
