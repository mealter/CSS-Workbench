// Avatar: initials on a colour chosen deterministically from the name (same person → same colour everywhere).
// Kanagawa tones, all with ≥ 5:1 contrast against the dark ink used for the initials.
const TONES = ['#7e9cd8', '#957fb8', '#7aa89f', '#98bb6c', '#e6c384', '#ffa066', '#d27e99', '#7fb4ca', '#a3d4d5', '#c0a36e'];

export function initials(name: string) {
  const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
  const two = parts.length > 1 ? [...parts[0]][0] + [...parts[1]][0] : [...(parts[0] || '')].slice(0, 2).join('');
  return (two || '?').toUpperCase();
}

export function avatarTone(name: string) {
  let h = 0;
  for (const ch of name) h = (Math.imul(h, 31) + (ch.codePointAt(0) || 0)) >>> 0;
  return TONES[h % TONES.length];
}

/** Fills a plain element as an avatar (for markup not rendered by React). */
export function paintAvatar(el: HTMLElement, name: string) {
  el.textContent = initials(name);
  el.style.setProperty('--av', avatarTone(name));
  el.classList.add('v2-avatar');
  el.setAttribute('aria-hidden', 'true');
}
