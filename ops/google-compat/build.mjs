// Builds the Google-Sheets-compatible production candidate:
//   base    = exact production commit (git archive <base>), incl. the legacy Apps Script protocol
//   overlay = client/curriculum improvements that need no Apps Script change
//   patches = small asserted edits that keep the legacy protocol
// Usage: node ops/google-compat/build.mjs <outDir> [baseCommit=67b732b]
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const repo = path.resolve(import.meta.dirname, '..', '..');
const out = path.resolve(process.argv[2] || '');
const baseCommit = process.argv[3] || '67b732b34fffb002b6b85ac790ad0555edf1b71f';
if (!process.argv[2]) throw Error('Usage: build.mjs <outDir> [baseCommit]');
if (out.startsWith(repo + path.sep)) throw Error('Output must be outside the repository');
if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('Output directory must be empty: ' + out);
fs.mkdirSync(out, {recursive: true});

// 1. Base = production commit.
const tar = path.join(out, '..', path.basename(out) + '.base.tar');
execFileSync('git', ['-C', repo, 'archive', '--format=tar', '-o', tar, baseCommit]);
execFileSync('tar', ['-xf', tar, '-C', out]);
fs.rmSync(tar);

// Variant "rollback" (WB_VARIANT=rollback): production UI and gateway unchanged; only the validator
// learns the HTML course keys, so students who already saved HTML work can still save after a rollback.
if (process.env.WB_VARIANT === 'rollback') {
  for (const rel of ['server/progress.cjs', 'public/progress-summary.js', 'public/html-topics.js'])
    fs.copyFileSync(path.join(repo, rel), path.join(out, rel));
  fs.copyFileSync(path.join(import.meta.dirname, 'rollback-tests', 'rollback.test.mjs'), path.join(out, 'tests', 'rollback.test.mjs'));
  fs.copyFileSync(path.join(repo, 'tests', 'html-reference-solutions.json'), path.join(out, 'tests', 'html-reference-solutions.json'));
  fs.writeFileSync(path.join(out, 'tests', 'production-progress.cjs'), execFileSync('git', ['-C', repo, 'show', baseCommit + ':server/progress.cjs']));
  writeManifest('rollback variant: production commit + server/progress.cjs, public/progress-summary.js, public/html-topics.js');
  process.exit(0);
}

// 2. Overlay (working tree -> release). Everything else stays at the production commit.
const overlay = [
  'public/index.html', 'public/account.js', 'public/account.css', 'public/progress-summary.js', 'public/weekly.js',
  'public/html-engine.js', 'public/html-topics.js', 'public/lesson-engine.js', 'server/progress.cjs',
  'tests/html-browser.mjs', 'tests/html-isolation.mjs', 'tests/html-merge-browser.mjs',
  'tests/html-reference-solutions.json',
];
// html-progress.test.mjs is left out: it asserts protocol-2 spreadsheet columns; compat.test.mjs covers the legacy path.
const goals = fs.readdirSync(path.join(repo, 'public', 'goals')).filter(f => /^[a-z0-9-]+\.png$/.test(f)).map(f => 'public/goals/' + f);
for (const rel of [...overlay, ...goals]) {
  fs.mkdirSync(path.dirname(path.join(out, rel)), {recursive: true});
  fs.copyFileSync(path.join(repo, rel), path.join(out, rel));
}

// Release-specific tests and production reference copies used by them.
for (const f of fs.readdirSync(path.join(import.meta.dirname, 'tests')))
  fs.copyFileSync(path.join(import.meta.dirname, 'tests', f), path.join(out, 'tests', f));
fs.writeFileSync(path.join(out, 'tests', 'production-progress.cjs'), execFileSync('git', ['-C', repo, 'show', baseCommit + ':server/progress.cjs']));
fs.writeFileSync(path.join(out, 'tests', 'production-api.mjs.txt'), execFileSync('git', ['-C', repo, 'show', baseCommit + ':netlify/functions/api.mjs']));

// 3. Asserted patches.
function patch(rel, from, to) {
  const file = path.join(out, rel), text = fs.readFileSync(file, 'utf8');
  if (text.includes('\r\n')) { from = from.replaceAll('\n', '\r\n'); to = to.replaceAll('\n', '\r\n'); }
  if (text.split(from).length !== 2) throw Error('Patch anchor not unique/missing in ' + rel + ': ' + from.slice(0, 60));
  fs.writeFileSync(file, text.replace(from, to));
}
// 3a. Gateway: the legacy script stores only CSS summary columns; derive the HTML summary the
//     new client compares against, so a login is not treated as unsynced (no extra Apps Script save).
patch('netlify/functions/api.mjs',
  "  if(['read','save','create'].includes(op))answer.syncedAt=new Date().toISOString();\n  return answer;",
  "  if(['read','save','create'].includes(op))answer.syncedAt=new Date().toISOString();\n" +
  "  // Google-compatible release: the legacy Apps Script keeps only CSS summary columns. Derive the\n" +
  "  // HTML course summary from the stored state; nothing extra is written to the spreadsheet.\n" +
  "  if(['read','create'].includes(op) && answer.state && typeof answer.state==='object'){\n" +
  "    try{const html=validate(structuredClone(answer.state)).html;\n" +
  "      Object.assign(answer,{htmlTotal:html.lessons+html.quizzes,htmlPercentage:Math.round(html.percentage*1000)/10,htmlMarks:html.marks});}\n" +
  "    catch{/* Leave the fields absent; the client re-saves a canonical state. */}\n" +
  "  }\n  return answer;");
// 3b. UI: hide features whose server actions exist only in the protocol-2 backend.
patch('public/index.html', 'id="openChange" type="button">', 'id="openChange" type="button" hidden>');
patch('public/index.html', '<p>Parolingiz esdan chiqdimi? O‘qituvchidan vaqtinchalik parol oling.</p>\n', '');
patch('public/index.html', '<a href="/admin.html">O‘qituvchi kabineti</a>', '');
// 3c. Test preview server must serve the HTML course scripts.
patch('tests/preview.mjs', "'curriculum.js'].includes(name)", "'curriculum.js','html-engine.js','html-topics.js'].includes(name)");

// 3d. Production contract test: the login payload gains three read-only derived fields.
patch('tests/backend.test.mjs', "['lastUpdated','percentage','revision','state','syncedAt','totalSteps','user']",
  "['htmlMarks','htmlPercentage','htmlTotal','lastUpdated','percentage','revision','state','syncedAt','totalSteps','user']");

// 3e. Sync browser test: progress label now shows both courses (intended UI change).
patch('tests/sync-browser.mjs', "assert.equal(await p.textContent('#percent'),'Bajarildi: '+Number((100/(row[2]+row[8])).toFixed(1))+'%');",
  "assert.equal(await p.textContent('#percent'),'CSS: '+Number((100/(row[2]+row[8])).toFixed(1))+'% · HTML: 0%');");

// 4. Manifest.
writeManifest(`overlay ${overlay.length + goals.length} files\npatches api.mjs(html summary), index.html(hide openChange/teacher link/temp-password hint), tests (preview whitelist, contract keys, percent label)`);

function writeManifest(note) {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); }
      else if (e.name !== 'RELEASE-MANIFEST.txt') files.push(path.relative(out, p).replaceAll('\\', '/'));
    }
  })(out);
  const manifest = files.sort().map(f => createHash('sha256').update(fs.readFileSync(path.join(out, f))).digest('hex') + '  ' + f);
  fs.writeFileSync(path.join(out, 'RELEASE-MANIFEST.txt'), `base ${baseCommit}\n${note}\n\n` + manifest.join('\n') + '\n');
  console.log(JSON.stringify({out, base: baseCommit, files: files.length}));
}
