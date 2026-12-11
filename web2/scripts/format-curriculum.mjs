// One-time curriculum formatting (Prettier conventions, web2/integrated/format/format-core.mjs).
//   node scripts/format-curriculum.mjs            report only
//   node scripts/format-curriculum.mjs --write    rewrite the string literals in place
//
// Touches only code strings: starter and read-only `html` / `css`, `example`, quiz `code`, and the test reference
// solutions (tests/*reference-solutions.json). IDs, checks, answers and every other byte of the files stay as they are:
// each changed string literal is replaced at its exact source range, keeping its quote style.
//
// Safety: a formatted string is used only when the change is pure layout.
// - CSS: identical after normalising whitespace, quotes and letter case (Prettier lowercases hex colours and units).
// - HTML: identical tag sequence (names, open/close, attributes and values), comments, doctype and normalised text.
// Code that Prettier cannot parse, or would *repair* (an unclosed tag in a debugging exercise), is left untouched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import { formatCode } from '../integrated/format/format-core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const write = process.argv.includes('--write');

// ── Safety comparisons ─────────────────────────────────────────────────────────────────────────────────────────
const cssKey = s => s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/\s+/g, ' ')).replace(/'/g, '"').replace(/\s+/g, ' ')
  .replace(/\s*([{}:;,()>+~])\s*/g, '$1').replace(/;}/g, '}').replace(/(^|[^\d.])\.(\d)/g, '$10.$2').trim().toLowerCase();
function htmlKey(s) {
  const out = [];
  for (const m of s.matchAll(/<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?[a-zA-Z][^>]*>|[^<]+|</gi)) {
    const t = m[0];
    if (t.startsWith('<!--')) out.push('C' + t);
    else if (/^<!doctype/i.test(t)) out.push('D' + t.toLowerCase().replace(/\s+/g, ' '));
    else if (/^<\/?[a-zA-Z]/.test(t)) {
      const close = t[1] === '/', name = /^<\/?([a-zA-Z][\w-]*)/.exec(t)[1].toLowerCase();
      const attrs = [...t.replace(/^<\/?[\w-]+/, '').replace(/\/?>$/, '').matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
        .map(a => a[1] + '=' + (a[2] ?? a[3] ?? a[4] ?? ''));
      out.push((close ? '/' : '') + name + '|' + attrs.join(' '));
    } else { const x = t.replace(/\s+/g, ' ').trim(); if (x) out.push('T' + x); }
  }
  return out.join('\n');
}
// Whitespace-sensitive text: a text node that uses line breaks or repeated spaces inside it (a poem under
// `white-space: pre`, aligned columns) can render differently once re-wrapped, and Prettier cannot see the CSS that
// makes it significant. Such text must survive byte for byte, or the field stays unformatted.
const keepsSignificantText = (before, after) => [...before.matchAll(/>([^<]+)</g)].map(m => m[1].trim())
  .filter(x => /\s{2,}|\n|\t/.test(x)).every(x => after.includes(x));
async function formatSafe(code, lang) {
  const r = await formatCode(code, lang);
  if (!r.ok) return { skip: 'parse: ' + r.error };
  if (r.code === code) return { same: true };
  if (lang === 'css' ? cssKey(r.code) !== cssKey(code) : htmlKey(r.code) !== htmlKey(code)) return { skip: 'not layout-only' };
  if (lang === 'html' && !keepsSignificantText(code, r.code)) return { skip: 'whitespace-sensitive text' };
  return { code: r.code };
}

// ── Curriculum files ───────────────────────────────────────────────────────────────────────────────────────────
const FILES = [
  { file: 'public/curriculum.js', course: 'css' },
  { file: 'public/expanded-topics.js', course: 'css' },
  { file: 'public/html-topics.js', course: 'html' },
];
const report = { changed: [], skipped: [], same: 0 };
const keyName = p => p.key.type === 'Identifier' ? p.key.name : p.key.type === 'StringLiteral' ? p.key.value : null;
const strValue = v => v.type === 'StringLiteral' ? v.value : v.type === 'TemplateLiteral' && !v.expressions.length ? v.quasis[0].value.cooked : null;
function encode(value, raw) {
  const q = raw[0];
  if (q === '`') return '`' + value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${') + '`';
  if (q === '"') return JSON.stringify(value);
  // JSON escaping, then single quotes instead of double quotes.
  return "'" + JSON.stringify(value).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'") + "'";
}

for (const { file, course } of FILES) {
  const abs = path.join(root, file), src = fs.readFileSync(abs, 'utf8');
  const ast = parse(src, { sourceType: 'script', errorRecovery: false });
  const edits = [];
  const visit = async (node, ctx) => {
    if (!node || typeof node.type !== 'string') return;
    // html-topics.js: htmlLesson(id, title, learn, task, hint, html, checks): the 6th argument is the starter HTML.
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'htmlLesson') {
      const id = strValue(node.arguments[0]), arg = node.arguments[5], v = arg && strValue(arg);
      if (v !== null && v !== undefined) {
        const where = file + ' ' + (ctx.at ? ctx.at + '/' : '') + id + ' html';
        const r = await formatSafe(v, 'html');
        if (r.same) report.same++;
        else if (r.skip) report.skipped.push(where + ' (' + r.skip + ')');
        else { report.changed.push(where); edits.push([arg.start, arg.end, encode(r.code, src.slice(arg.start, arg.end))]); }
      }
      return;
    }
    if (node.type === 'ObjectExpression') {
      const props = Object.fromEntries(node.properties.filter(p => p.type === 'ObjectProperty').map(p => [keyName(p), p]));
      const id = props.id && strValue(props.id.value);
      const here = { ...ctx, ...(id ? { at: (ctx.at ? ctx.at + '/' : '') + id } : {}) };
      const isStep = !!(props.task || props.questions);
      const isQuestion = !!(props.q && props.options);
      for (const p of node.properties) {
        if (p.type !== 'ObjectProperty') continue;
        const k = keyName(p), v = strValue(p.value);
        let lang = null;
        if (v !== null && isStep && (k === 'html' || k === 'css')) lang = k;
        else if (v !== null && isStep && k === 'example') lang = course;
        else if (v !== null && isQuestion && k === 'code') lang = /^\s*</.test(v) ? 'html' : 'css';
        if (lang) {
          const where = file + ' ' + here.at + ' ' + (isQuestion ? 'quiz code' : k);
          const r = await formatSafe(v, lang);
          if (r.same) report.same++;
          else if (r.skip) report.skipped.push(where + ' (' + r.skip + ')');
          else { report.changed.push(where); edits.push([p.value.start, p.value.end, encode(r.code, src.slice(p.value.start, p.value.end))]); }
        } else await visit(p.value, here);
      }
      return;
    }
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'start' || key === 'end') continue;
      const child = node[key];
      if (Array.isArray(child)) for (const c of child) await visit(c, ctx);
      else if (child && typeof child.type === 'string') await visit(child, ctx);
    }
  };
  await visit(ast.program, {});
  let out = src;
  for (const [s, e, text] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, s) + text + out.slice(e);
  if (write && out !== src) fs.writeFileSync(abs, out);
}

// ── Reference solutions (tests) ────────────────────────────────────────────────────────────────────────────────
for (const [file, lang] of [['tests/reference-solutions.json', 'css'], ['tests/html-reference-solutions.json', 'html']]) {
  const abs = path.join(root, file), src = fs.readFileSync(abs, 'utf8'), data = JSON.parse(src);
  for (const [k, v] of Object.entries(data)) {
    const r = await formatSafe(v, lang);
    if (r.same) report.same++;
    else if (r.skip) report.skipped.push(file + ' ' + k + ' (' + r.skip + ')');
    else { report.changed.push(file + ' ' + k); data[k] = r.code; }
  }
  const indent = /\n( +)"/.exec(src)?.[1] ?? '';
  if (write) fs.writeFileSync(abs, JSON.stringify(data, null, indent.length || undefined) + (src.endsWith('\n') ? '\n' : ''));
}

console.log(JSON.stringify({ written: write, changed: report.changed.length, unchanged: report.same, skipped: report.skipped.length }));
if (process.argv.includes('--list')) { console.log('SKIPPED\n' + report.skipped.join('\n')); console.log('CHANGED\n' + report.changed.join('\n')); }
