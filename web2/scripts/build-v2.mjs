// Builds the integrated interface into public/v2 and re-stamps the pages.
//   node scripts/build-v2.mjs            build, write public/v2/build-info.json, run ops/stamp-assets.mjs
//   node scripts/build-v2.mjs --verify   rebuild into a temporary folder and compare it byte for byte with the
//                                        committed public/v2 (reproducibility + staleness; exit 1 on any difference)
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sourceHash,web2,REUSED,reusedPage} from './v2-source.mjs';

const root=path.resolve(web2,'..'),committed=path.join(root,'public/v2');
const verify=process.argv.includes('--verify');
const node=process.execPath,bin=m=>path.join(web2,'node_modules',m);
const run=(args,env={})=>execFileSync(node,args,{cwd:web2,stdio:'inherit',env:{...process.env,...env}});

run([bin('typescript/bin/tsc'),'-p','tsconfig.v2.json']);
const out=verify?fs.mkdtempSync(path.join(os.tmpdir(),'wb-v2-')):committed;
run([bin('vite/bin/vite.js'),'build','-c','vite.v2.config.ts','--logLevel','warn'],{WB_V2_OUT:out});
fs.writeFileSync(path.join(out,'build-info.json'),JSON.stringify({source:sourceHash()})+'\n');
for(const page of REUSED)fs.writeFileSync(path.join(out,page),reusedPage(page,out));
if(!verify){run([path.join(root,'ops/stamp-assets.mjs')]);process.exit(0);}

// Git may check text files out with CRLF on Windows: compare them with line endings normalised.
const lf=s=>s.replace(/\r+\n/g,'\n');   // also "\r\r\n": Vite copies a CRLF source line next to its own newline
// The pages carry the content stamps written by ops/stamp-assets.mjs; compare them with the stamps removed.
const unstamp=s=>lf(s).replace(/(\b(?:src|href)="\/?[a-z0-9-]+\.(?:js|css))\?v=[0-9a-f]+"/g,'$1"').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="">');
const list=dir=>fs.readdirSync(dir,{recursive:true}).map(String).filter(f=>fs.statSync(path.join(dir,f)).isFile()).map(f=>f.split(path.sep).join('/')).sort();
const a=list(committed),b=list(out),diff=[];
for(const f of new Set([...a,...b])){
  if(!a.includes(f)||!b.includes(f)){diff.push(f+' (only in '+(a.includes(f)?'committed':'fresh')+' build)');continue;}
  let x=fs.readFileSync(path.join(committed,f)),y=fs.readFileSync(path.join(out,f));
  if(f.endsWith('.html')){x=unstamp(x.toString());y=unstamp(y.toString());}
  else if(/\.(js|css|json|html|svg)$/.test(f)){x=lf(x.toString());y=lf(y.toString());}
  if(Buffer.compare(Buffer.from(x),Buffer.from(y)))diff.push(f);
}
fs.rmSync(out,{recursive:true,force:true});
if(diff.length){console.error('public/v2 differs from a fresh build: '+diff.join(', ')+'\nRun: cd web2; npm run build:v2');process.exit(1);}
console.log('public/v2 is reproducible and current ('+a.length+' files, source '+sourceHash()+')');
