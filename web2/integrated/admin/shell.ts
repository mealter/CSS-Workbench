// Teacher dashboard shell. Arranges the engine-owned elements of admin.html into sections and adds the sign-in card
// behaviour; public/admin.js and public/admin-activity.js keep doing all the work (requests, rendering, routing by
// #oquvchi/<id>). Rules: never write text into an engine element, never call the API, never change the hash except
// to leave a student's page (the engine's own route back to the list).
import '@fontsource-variable/inter/wght.css';
import './admin.css';
import { applyTheme, readPrefs, savePrefs } from '../ui/theme';
import { avatarTone, paintAvatar } from '../ui/avatar';
import { popover } from '../ui/popover';
import { mountReact } from './react';

applyTheme();
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SECTIONS: Record<string, string> = {
  umumiy: 'Umumiy', oquvchilar: 'O‘quvchilar', faollik: 'Sinf faolligi', haftalik: 'Haftalik testlar',
  hisobotlar: 'Hisobotlar', sozlamalar: 'Sozlamalar', profil: 'Mening profilim',
};
const NAME_KEY = 'wb.teacher.name';
const dashboard = $('dashboard'), detail = $('detail');

// Links that the classic page points at the classic pages: keep them inside /v2/ (the classic link stays classic).
($('lbLink') as HTMLAnchorElement).href = '/v2/leaderboard.html?view=teacher';
document.querySelector<HTMLAnchorElement>('.t-auth-foot a')!.href = '/v2/';

// ── Sections ────────────────────────────────────────────────────────────────────────────────────────────────────
let current = sessionStorage.getItem('wb.teacher.section') || 'umumiy';
if (!SECTIONS[current]) current = 'umumiy';
function paint() {
  const inStudent = !detail.hidden;
  for (const el of document.querySelectorAll<HTMLElement>('[data-sec]')) el.hidden = el.dataset.sec !== current;
  const navKey = inStudent ? 'oquvchilar' : current;
  for (const b of document.querySelectorAll<HTMLElement>('.t-nav [data-go]')) {
    if (b.dataset.go === navKey) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  $('tTitle').textContent = inStudent ? ($('student').textContent || 'O‘quvchi') : SECTIONS[current];
  $('tCrumb').textContent = inStudent ? 'O‘quvchilar · o‘quvchi sahifasi' : 'O‘qituvchi kabineti';
  document.title = (inStudent ? ($('student').textContent || 'O‘quvchi') : SECTIONS[current]) + ' · O‘qituvchi kabineti';
}
function show(sec: string, focusId?: string) {
  if (!SECTIONS[sec]) return;
  current = sec;
  sessionStorage.setItem('wb.teacher.section', sec);
  // On a student's page: go back to the list the way the page's own "back" button does.
  if (!detail.hidden) location.hash = '';
  paint();
  window.scrollTo({ top: 0 });
  if (focusId) requestAnimationFrame(() => $(focusId)?.focus());
}
document.addEventListener('click', e => {
  const go = (e.target as Element).closest<HTMLElement>('[data-go]');
  if (go) { e.preventDefault(); show(go.dataset.go!, go.dataset.focus); return; }
  const proxy = (e.target as Element).closest<HTMLElement>('[data-proxy]');
  if (proxy) $(proxy.dataset.proxy!).click();
});
new MutationObserver(paint).observe(detail, { attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(paint).observe($('student'), { childList: true, characterData: true, subtree: true });

// ── Teacher identity (the name typed at sign-in; no API returns it) ─────────────────────────────────────────────
function identity() {
  const name = sessionStorage.getItem(NAME_KEY) || 'O‘qituvchi';
  for (const el of document.querySelectorAll<HTMLElement>('[data-teacher-name]')) el.textContent = name;
  for (const el of document.querySelectorAll<HTMLElement>('[data-avatar]')) paintAvatar(el, name);
}
identity();

// ── Sign-in card: validation, loading state, error placement, password visibility ──────────────────────────────
const form = $('teacherLogin') as HTMLFormElement, card = $('tAuthCard'), nameIn = $<HTMLInputElement>('teacherName'), passIn = $<HTMLInputElement>('teacherPass');
const fieldError = (input: HTMLInputElement, text: string) => {
  const p = $(input.id + 'Err');
  p.textContent = text; p.hidden = !text;
  if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
};
const setBusy = (busy: boolean) => {
  card.setAttribute('aria-busy', String(busy));
  $('tSubmit').querySelector('.t-submit-label')!.textContent = busy ? 'Tekshirilmoqda…' : 'Kirish';
};
// Capture phase on document: runs before admin.js's own submit handler, and stops it while the form is incomplete.
document.addEventListener('submit', e => {
  if (e.target !== form) return;
  const missingName = !nameIn.value.trim(), missingPass = !passIn.value;
  fieldError(nameIn, missingName ? 'Foydalanuvchi nomini kiriting.' : '');
  fieldError(passIn, missingPass ? 'Parolni kiriting.' : '');
  if (missingName || missingPass) { e.preventDefault(); e.stopPropagation(); (missingName ? nameIn : passIn).focus(); return; }
  sessionStorage.setItem(NAME_KEY, nameIn.value.trim());
  ($('tShowPass') as HTMLInputElement).checked = false; passIn.type = 'password';
  setBusy(true);
}, true);
for (const input of [nameIn, passIn]) input.addEventListener('input', () => fieldError(input, ''));
$('tShowPass').addEventListener('change', e => { passIn.type = (e.target as HTMLInputElement).checked ? 'text' : 'password'; });
// admin.js marks the page inert while a request runs: its end is the end of the sign-in attempt, whatever the result.
new MutationObserver(() => { if (!document.body.inert) setBusy(false); }).observe(document.body, { attributes: true, attributeFilter: ['inert'] });

// The page notice (#notice) sits in the sign-in card or above the dashboard content, wherever the teacher is.
function placeNotice() {
  const signedIn = !dashboard.hidden;
  $('tAuth').hidden = signedIn;
  ($(signedIn ? 'tAppNotice' : 'tAuthNotice')).append($('notice'));
  if (signedIn) { identity(); paint(); }
  else { const t = $('notice').textContent; if (t && /noto|rad|topilmadi|xato|Xizmat|Ulanish/i.test(t)) passIn.focus(); }
}
new MutationObserver(placeNotice).observe(dashboard, { attributes: true, attributeFilter: ['hidden'] });

// ── Overview mirror: the live class tiles (engine #actTiles), shown again on "Umumiy" ──────────────────────────
function mirror() {
  const tiles = $('actTiles');
  if (!tiles.childElementCount) return;
  const copy = tiles.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  $('tActMirror').replaceChildren(copy);
  $('tActMirrorStatus').textContent = $('actStatus').textContent || '';
}
new MutationObserver(mirror).observe($('actTiles'), { childList: true, subtree: true, characterData: true });

// ── Roster: activity status with freshness, taken from the engine's live activity cards (same request) ─────────
function decorate() {
  const live = new Map<string, { s: string; label: string; fresh: string }>();
  for (const c of document.querySelectorAll<HTMLElement>('#actCards .act-card')) {
    const name = c.querySelector('.act-card-head strong')?.textContent || '';
    const s = ['ok', 'warn', 'away', 'off'].find(k => c.classList.contains(k)) || 'off';
    live.set(name, { s, label: c.querySelector('.pill')?.textContent?.trim() || '', fresh: c.querySelector('.fresh')?.textContent?.replace('Holat yangilangan: ', '') || '' });
  }
  for (const row of document.querySelectorAll<HTMLElement>('#cards > button')) {
    row.querySelector('[data-shell]')?.remove();
    const name = row.querySelector('strong')?.textContent || '';
    const av = row.querySelector<HTMLElement>('.avatar');
    av?.style.setProperty('--av', avatarTone(name));   // colour only: the initials stay the engine's text
    const a = live.get(name), span = document.createElement('span');
    span.className = 't-act'; span.dataset.shell = ''; span.dataset.s = a?.s || 'none';
    const b = document.createElement('b'); b.textContent = a?.label || 'Ma’lumot yo‘q';
    const i = document.createElement('i'); i.textContent = a?.fresh ? 'yangilangan: ' + a.fresh : 'faollik yuklanmagan';
    span.append(b, i);
    row.insertBefore(span, row.lastElementChild);
  }
}
new MutationObserver(decorate).observe($('cards'), { childList: true });
new MutationObserver(decorate).observe($('actCards'), { childList: true });

// ── Menus and preferences ─────────────────────────────────────────────────────────────────────────────────────
popover([$('tUserBtn')], $('tUserMenu'));
for (const box of document.querySelectorAll<HTMLInputElement>('[data-pref]')) {
  const sync = () => { const p = readPrefs(); box.checked = box.dataset.pref === 'solid' ? p.solid : p.motion === 'reduced'; };
  sync(); window.addEventListener('wb-prefs', sync);
  box.addEventListener('change', () => {
    const p = readPrefs();
    savePrefs(box.dataset.pref === 'solid' ? { ...p, solid: box.checked } : { ...p, motion: box.checked ? 'reduced' : 'system' });
  });
}

mountReact(document.querySelector<HTMLElement>('.t-backdrop')!);
paint();
placeNotice();
