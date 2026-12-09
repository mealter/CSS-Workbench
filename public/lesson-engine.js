'use strict';
// Lesson engine shared by the classic page (public/index.html) and the React interface (/v2/): syntax highlighting,
// the isolated result window (shadow DOM) and the automatic CSS checks. Moved here unchanged from the inline script
// of public/index.html; the classic page reads the same functions from window.wbLessonEngine.
window.wbLessonEngine = (function () {
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ===== Sintaksis boʻyoqlari ===== */
const span = (c, t) => t ? '<span class="' + c + '">' + esc(t) + '</span>' : '';
const VAL_RE = /\s+|"[^"]*"?|'[^']*'?|#[0-9a-fA-F]{3,8}\b|-?(?:\d+\.?\d*|\.\d+)(?:%|[a-zA-Z]+)?|!important|[a-zA-Z_-][\w-]*|[\s\S]/y;

function hlSel(seg) {
  if (/^\s*@/.test(seg)) return esc(seg).replace(/^(\s*)(@[\w-]+)/, '$1<span class="t-at">$2</span>');
  return seg.replace(/(\/\*[\s\S]*?\*\/)|(\.[\w-]+|#[\w-]+)|(::?[\w-]+(?:\([^)]*\))?)|([a-zA-Z][\w-]*)|(\[[^\]]*\])|([\s\S])/g,
    (m, com, sel, ps, tag, attr, other) => com ? span('t-com', com) : sel ? span('t-sel', sel) : ps ? span('t-prop', ps) : tag ? span('t-sel', tag) : attr ? span('t-val', attr) : span('t-pun', other));
}

function hlCSS(src, declsOnly) {
  let out = '', i = 0, depth = declsOnly ? 1 : 0, mode = declsOnly ? 'prop' : 'sel';
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out += span('t-com', src.slice(i, j)); i = j; continue; }
    if (ch === '{') { depth++; mode = 'prop'; out += span('t-pun', ch); i++; continue; }
    if (ch === '}') { depth = Math.max(0, depth - 1); mode = depth ? 'prop' : 'sel'; out += span('t-pun', ch); i++; continue; }
    if (/\s/.test(ch)) { out += ch; i++; continue; }
    if (mode === 'val') {
      if (ch === ';') { out += span('t-pun', ch); mode = 'prop'; i++; continue; }
      VAL_RE.lastIndex = i;
      const t = VAL_RE.exec(src)[0];
      i += t.length;
      if (t[0] === '"' || t[0] === "'") out += span('t-str', t);
      else if (t[0] === '#' || /^-?(\d|\.\d)/.test(t)) out += span('t-num', t);
      else if (t === '!important') out += span('t-at', t);
      else if (/^[a-zA-Z_-]/.test(t)) out += span(src[i] === '(' ? 't-prop' : 't-val', t);
      else out += span('t-pun', t);
      continue;
    }
    const rest = src.slice(i);
    const k = rest.search(/[;{}]/);
    if (mode === 'sel') {
      const end = rest.search(/[{}]/);
      const seg = end < 0 ? rest : rest.slice(0, end);
      out += hlSel(seg); i += seg.length; continue;
    }
    // mode === 'prop'
    if (ch === ';') { out += span('t-pun', ch); i++; continue; }
    if (k >= 0 && rest[k] === '{') { const seg = rest.slice(0, k); out += hlSel(seg); i += seg.length; continue; }
    const colon = rest.indexOf(':');
    const end = (colon >= 0 && (k < 0 || colon < k)) ? colon : (k < 0 ? rest.length : k);
    const name = rest.slice(0, end), trimmed = name.replace(/\s+$/, '');
    out += span('t-prop', trimmed) + name.slice(trimmed.length);
    i += end;
    if (src[i] === ':') { out += span('t-pun', ':'); mode = 'val'; i++; }
  }
  return out;
}

function hlHTML(src) {
  return src.replace(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+|</g, tok => {
    if (tok.slice(0, 4) === '<!--') return span('t-com', tok);
    const m = /^<(\/?)([a-zA-Z][\w-]*)([\s\S]*?)(\/?)>$/.exec(tok);
    if (!m) return esc(tok);
    const attrs = esc(m[3]).replace(/([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)/g, '<span class="t-attr">$1</span>$2<span class="t-str">$3</span>');
    return '<span class="t-pun">&lt;' + m[1] + '</span><span class="t-tag">' + m[2] + '</span>' + attrs + '<span class="t-pun">' + m[4] + '&gt;</span>';
  });
}

/* ===== Natija oynasi (shadow DOM oʻquvchi CSS ini sahifadan ajratib turadi) ===== */
const BASE_CSS =
  ':host{all:initial}:where(.workshop [data-frame]){background:#edf2fc}:where(.workshop [data-piece]){background:#dbeafe}' +
  '.stage{position:absolute;inset:0;overflow:auto;padding:16px;background:#fff;color:#1b1f24;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}';

function stripComments(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ''); }

// Oʻquvchi CSS idagi body, html va :root natija oynasining oʻziga qaratiladi.
function scopeCss(css) {
  return stripComments(css).replace(/([^{}]+)\{/g, (m, sel) => {
    if (sel.trim().charAt(0) === '@') return m;
    const out = sel.replace(/(^|[\s,>+~(])(html|body|:root)(?![\w-])/gi, '$1.stage').replace(/\.stage(\s*>?\s*)\.stage/g, '.stage');
    return out + '{';
  });
}

function renderInto(host, html, css) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const base = document.createElement('style'); base.textContent = BASE_CSS;
  const user = document.createElement('style'); user.textContent = scopeCss(css);
  const stage = document.createElement('div'); stage.className = 'stage'; stage.innerHTML = html;
  root.replaceChildren(base, user, stage);
}

/* ===== Avtomatik tekshiruvlar ===== */
const SIDES = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const SIDE_UZ = { top: 'yuqori', right: 'oʻng', bottom: 'pastki', left: 'chap' };
const CORNER_UZ = { 'top-left': 'yuqori chap', 'top-right': 'yuqori oʻng', 'bottom-right': 'pastki oʻng', 'bottom-left': 'pastki chap' };
const PROP_UZ = { width: 'qalinligi', style: 'uslubi', color: 'rangi' };
const probe = document.createElement('span');
function normColor(c) {
  probe.style.color = ''; probe.style.color = c;
  if (!probe.style.color) return c;
  document.body.appendChild(probe);
  const out = getComputedStyle(probe).color;
  probe.remove();
  return out;
}

function makeCtx(root, src) {
  const tk = s => '`' + s + '`';
  const fail = m => { throw new Error(m); };
  const q = sel => root.querySelector(sel) || fail('Natija oynasida ' + tk(sel) + ' topilmadi. Selektor va HTML ni oʻzgartirmang.');
  const qa = sel => { const l = Array.from(root.querySelectorAll(sel)); return l.length ? l : fail('Natija oynasida ' + tk(sel) + ' topilmadi.'); };
  const toEl = x => typeof x === 'string' ? q(x) : x;
  const val = (x, prop) => getComputedStyle(toEl(x)).getPropertyValue(prop).trim();
  const side = (x, s, p) => val(x, 'border-' + s + '-' + p);
  const nameOf = x => typeof x === 'string' ? x : (x.className ? '.' + String(x.className).split(' ')[0] : x.tagName.toLowerCase());
  // Read the student and a known length through the same CSSOM and pixel grid.
  // A second read on the disposable host separates widths that share a device pixel.
  function strokeMeasurement(x, prop, want, minimum = false) {
    const reference = document.createElement('span');
    reference.style.cssText = 'all:initial !important;position:absolute !important;border-style:solid !important;outline-style:solid !important';
    reference.style.setProperty(prop, want, 'important');
    root.appendChild(reference);
    const host = root.host;
    function read() {
      const got = val(x, prop), expected = val(reference, prop);
      return {got, ok: minimum ? parseFloat(got) >= parseFloat(expected) : got === expected};
    }
    try {
      const native = read();
      if (!native.ok) return native;
      host.style.zoom = '256';
      return read();
    } finally {
      host.style.removeProperty('zoom');
      reference.remove();
    }
  }
  // Layout lengths can differ in the last fraction of a CSS layout unit.
  function sameLength(got, want) {
    return got === want || (got.endsWith('px') && want.endsWith('px') &&
      Math.abs(parseFloat(got) - parseFloat(want)) < 0.025);
  }
  function expectSide(x, s, p, want, label) {
    const width = p === 'width' && strokeMeasurement(x, 'border-' + s + '-width', want);
    const got = width ? width.got : side(x, s, p);
    const w = p === 'color' ? normColor(want) : want;
    if (width ? !width.ok : got !== w) {
      let m = tk(nameOf(x)) + ' elementining ' + SIDE_UZ[s] + ' chegarasining ' + PROP_UZ[p] + ' ' + tk(got) + ', lekin ' + tk(label || want) + ' boʻlishi kerak.';
      if (p === 'width' && got === '0px') m += ' Chegara faqat `border-style` qiymati `none` boʻlmaganda koʻrinadi.';
      fail(m);
    }
  }
  function radius(x, k) {
    const raw = val(x, 'border-' + k + '-radius').split(' ')[0];
    return { raw: raw, n: parseFloat(raw) || 0, unit: raw.slice(-1) === '%' ? '%' : 'px' };
  }
  function expectCorner(x, k, want) {
    const got = radius(x, k).raw;
    if (!sameLength(got, want)) fail(tk(nameOf(x)) + ' elementining ' + CORNER_UZ[k] + ' burchagining radiusi ' + tk(got) + ', lekin ' + tk(want) + ' boʻlishi kerak.');
  }
  const pf = v => parseFloat(v) || 0;
  const rect = x => toEl(x).getBoundingClientRect();
  function room(x) {
    const el = toEl(x), p = el.parentElement, r = el.getBoundingClientRect(), pr = p.getBoundingClientRect(), cs = getComputedStyle(p);
    return {
      left: r.left - (pr.left + pf(cs.borderLeftWidth) + pf(cs.paddingLeft)),
      right: (pr.right - pf(cs.borderRightWidth) - pf(cs.paddingRight)) - r.right
    };
  }
  function parentWidth(x) { const p = toEl(x).parentElement, cs = getComputedStyle(p); return p.clientWidth - pf(cs.paddingLeft) - pf(cs.paddingRight); }
  function expectMargin(x, s, want, label) {
    const got = val(x, 'margin-' + s);
    if (!sameLength(got, want)) fail(tk(nameOf(x)) + ' elementining ' + SIDE_UZ[s] + ' margini ' + tk(got) + ', lekin ' + tk(label || want) + ' boʻlishi kerak.');
  }
  return {
    src: src, CORNERS: CORNERS,
    rect: rect, room: room, parentWidth: parentWidth,
    gap: (a, b) => rect(b).top - rect(a).bottom,
    hgap: (a, b) => rect(b).left - rect(a).right,
    n1: v => Math.round(v * 10) / 10,
    expectMargin: expectMargin,
    allMargins: (x, want) => SIDES.forEach(s => expectMargin(x, s, want)), q: q, qa: qa, val: val, side: side, radius: radius,
    px: v => parseFloat(v) || 0,
    color: normColor,
    assert: (cond, msg) => { if (!cond) fail(msg); },
    strokeMatches: (x, prop, want, minimum) => strokeMeasurement(x, prop, want, minimum).ok,
    lengthMatches: (x, prop, want) => sameLength(val(x, prop), want),
    expectSide: expectSide,
    expectCorner: expectCorner,
    allSides: (x, p, want, label) => SIDES.forEach(s => expectSide(x, s, p, want, label)),
    allCorners: (x, want) => CORNERS.forEach(k => expectCorner(x, k, want))
  };
}

function runTests(lesson, css) {
  const host = document.createElement('div');
  host.className = 'test-host';
  host.setAttribute('aria-hidden', 'true');
  document.body.appendChild(host);
  try {
    renderInto(host, lesson.html, css);
    const ctx = makeCtx(host.shadowRoot, stripComments(css));
    ctx.raw = css;
    return lesson.tests.map(t => {
      try { t[1](ctx); return { ok: true }; }
      catch (e) { return { ok: false, msg: e && e.message ? e.message : String(e) }; }
    });
  } catch (e) {
    return lesson.tests.map(() => ({ ok: false, msg: 'CSS kodingizdagi xato tekshiruvni toʻxtatdi.' }));
  } finally { host.remove(); }
}

return Object.freeze({ hlCSS, hlHTML, BASE_CSS, stripComments, scopeCss, renderInto, normColor, makeCtx, runTests });
})();
