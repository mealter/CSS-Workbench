// One formatting convention for the whole platform: the curriculum (web2/scripts/format-curriculum.mjs, run once)
// and the editor's "Formatlash" action (lazy-loaded in the browser) both call formatCode() from here.
// Prettier standalone with its locally bundled HTML and CSS parsers: no network, no service.
import * as prettier from 'prettier/standalone';
import * as html from 'prettier/plugins/html';
import * as postcss from 'prettier/plugins/postcss';

const BASE = { plugins: [html, postcss], printWidth: 80, tabWidth: 2, useTabs: false, endOfLine: 'lf' };
const VOID = /<(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)(\s[^<>]*?)?\s*\/>/gi;
// Elements whose whitespace-only content never renders: "<head> </head>" is printed as "<head></head>".
const EMPTY_BLOCK = /<(html|head|body|div|section|article|main|header|footer|nav|aside|ul|ol|table|thead|tbody|tr)(\s[^<>]*)?> <\/\1>/gi;

/** Blank line between rule blocks (Prettier keeps existing blank lines but does not add them). Only after a line
 *  that is exactly a closing brace, before the next line at the same indentation that is not itself a closing brace. */
export function separateRules(css) {
  const lines = css.split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    const m = /^(\s*)\}$/.exec(lines[i]), next = lines[i + 1];
    if (m && next !== undefined && next.trim() && !/^\s*\}/.test(next) && next.startsWith(m[1]) && !next.startsWith(m[1] + ' ')) out.push('');
  }
  return out.join('\n');
}

/**
 * Formats HTML or CSS. Never throws: returns { ok: false, error } and leaves the caller's code alone when the code
 * cannot be parsed (incomplete or invalid code), so formatting can never erase anything.
 * @param {string} code
 * @param {'html'|'css'} language
 * @returns {Promise<{ok: true, code: string} | {ok: false, error: string}>}
 */
export async function formatCode(code, language) {
  try {
    if (!code.trim()) return { ok: true, code };
    let out = await prettier.format(code, { ...BASE, parser: language === 'css' ? 'css' : 'html', htmlWhitespaceSensitivity: 'css', bracketSameLine: false });
    if (language === 'css') out = separateRules(out);
    // The lessons' HTML style: <br>, not <br />.
    else out = out.replace(VOID, (_, name, attrs) => '<' + name + (attrs || '').trimEnd() + '>').replace(EMPTY_BLOCK, (m, name, attrs) => '<' + name + (attrs || '') + '></' + name + '>');
    // Keep the source's convention for the final newline (an empty last line in the editor is the student's).
    out = out.replace(/\n+$/, '') + (/\n$/.test(code) ? '\n' : '');
    return { ok: true, code: out };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e).split('\n')[0] };
  }
}
