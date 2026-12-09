// Shared by the reused classic pages in /v2/ (leaderboard.html, admin.html). Their scripts are the unchanged
// public/*.js files; this adds the Serenity skin and keeps navigation inside /v2/.
import '@fontsource-variable/inter/wght.css';
import './pages.css';

// The classic scripts write absolute links to the classic pages ('/', '/admin.html', '/#leaderboard', ...).
// Rewritten at click time, so links the scripts create or change later are covered too. Same origin only.
const MAP: Array<[RegExp, string]> = [
  [/^\/(index\.html)?(#.*)?$/, '/v2/$2'],
  [/^\/admin\.html(.*)$/, '/v2/admin.html$1'],
  [/^\/leaderboard\.html(.*)$/, '/v2/leaderboard.html$1'],
];
document.addEventListener('click', e => {
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || a.origin !== location.origin || a.target || e.defaultPrevented) return;
  const path = a.pathname + a.search + a.hash;
  for (const [re, to] of MAP) if (re.test(path)) { a.href = path.replace(re, to); return; }
}, true);
