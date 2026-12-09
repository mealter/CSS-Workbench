// Hash of every input of the integrated build (public/v2). Dependency-free, so tests/v2-build.test.mjs can run it
// in the normal Node suite: if the hash differs from public/v2/build-info.json, the committed build is stale.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const web2=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const INPUTS=['integrated','src','index.html','package.json','package-lock.json','tsconfig.json','vite.v2.config.ts','scripts/build-v2.mjs','scripts/v2-source.mjs'];
const TEXT=/\.(html|ts|tsx|js|mjs|css|json|txt|svg)$/;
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
    h.update(rel+'\0').update(TEXT.test(rel)?Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n')):b).update('\0');
  }
  return h.digest('hex').slice(0,24);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(sourceHash());
