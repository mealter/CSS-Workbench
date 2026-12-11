// Accessible popover/menu for static markup: one or more toggle buttons, one panel. Click outside or Esc closes;
// activating a link or button inside closes it (unless the item has data-keep). Arrow keys move between items.
export function popover(toggles: HTMLElement[], panel: HTMLElement, { onOpen }: { onOpen?: () => void } = {}) {
  let opener: HTMLElement | null = null;
  const items = () => [...panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter(x => !x.hidden && x.offsetParent !== null);
  const set = (open: boolean) => { panel.hidden = !open; for (const t of toggles) t.setAttribute('aria-expanded', String(open)); };
  const close = (focus = false) => { if (panel.hidden) return; set(false); if (focus) opener?.focus(); };
  const open = (from: HTMLElement) => { opener = from; set(true); onOpen?.(); };
  for (const t of toggles) {
    t.setAttribute('aria-expanded', 'false');
    t.addEventListener('click', e => { e.stopPropagation(); if (panel.hidden) open(t); else close(); });
    t.addEventListener('keydown', e => { if (e.key === 'ArrowDown' && panel.hidden) { e.preventDefault(); open(t); items()[0]?.focus(); } });
  }
  document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target as Node)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(true); });
  panel.addEventListener('click', e => { const hit = (e.target as Element).closest('a[href], button'); if (hit && !hit.hasAttribute('data-keep')) close(); });
  panel.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = items(), i = list.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
  });
  return { close, open };
}
