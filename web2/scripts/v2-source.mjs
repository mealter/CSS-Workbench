// Hash of every input of the integrated build (public/v2). Dependency-free, so tests/v2-build.test.mjs can run it
// in the normal Node suite: if the hash differs from public/v2/build-info.json, the committed build is stale.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const web2=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const INPUTS=['integrated','src','index.html','package.json','package-lock.json','tsconfig.json','vite.v2.config.ts','scripts/build-v2.mjs','scripts/v2-source.mjs','../legacy/classic/leaderboard.html'];
const TEXT=/\.(html|ts|tsx|js|mjs|css|json|txt|svg)$/;
const lf=s=>s.split('\r\n').join('\n');
function walk(rel){
  const abs=path.join(web2,rel);
  if(!fs.existsSync(abs))return [];
  if(!fs.statSync(abs).isDirectory())return [rel];
  return fs.readdirSync(abs).sort().flatMap(n=>walk(rel+'/'+n));
}
export function sourceHash(){
  const h=createHash('sha256');
  for(const rel of INPUTS.flatMap(walk).sort()){
    const b=fs.readFileSync(path.join(web2,rel));
    h.update(rel+'\0').update(TEXT.test(rel)?Buffer.from(lf(b.toString('utf8'))):b).update('\0');
  }
  return h.digest('hex').slice(0,24);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(sourceHash());

// Classic pages reused with their scripts unchanged (the leaderboard; the teacher dashboard has its own shell,
// integrated/admin.html, which loads the same scripts). Generated on every build from the classic page, which is kept
// outside the published folder in legacy/classic/: same markup and scripts, absolute engine URLs, plus the Serenity skin.
// Their content stamps are written afterwards by ops/stamp-assets.mjs, like every other page.
export const REUSED=['leaderboard.html'];
const unstamp=s=>s.replace(/(\b(?:src|href)=")\/?([a-z0-9-]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"/g,'$1/$2"').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="">');
/** The classic page, normalised: no stamps, absolute engine URLs, LF line endings. */
export const classicSource=page=>unstamp(lf(fs.readFileSync(path.join(web2,'..','legacy','classic',page),'utf8')));
export const SKIN_MARK='<!-- v2: Serenity skin -->';
export function reusedPage(page,outDir){
  const assets=fs.readdirSync(path.join(outDir,'assets'));
  const js=assets.find(f=>/^pages-.*\.js$/.test(f)),css=assets.find(f=>/^pages-.*\.css$/.test(f));
  if(!js||!css)throw new Error('pages bundle missing');
  const head=SKIN_MARK+'\n<link rel="stylesheet" href="/v2/assets/'+css+'">\n<script type="module" src="/v2/assets/'+js+'"></script>\n</head>';
  return classicSource(page).replace('</head>',head);
}
