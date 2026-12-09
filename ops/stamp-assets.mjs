// Content-hashed asset URLs and the deployed application version.
//   node ops/stamp-assets.mjs          rewrite the pages and public/version.json
//   node ops/stamp-assets.mjs --check  exit 1 if anything is stale (run by tests/asset-version.test.mjs)
// Each page references its local scripts and stylesheets as `name.js?v=<content hash>`, so a page can never run with an
// older copy of a file it was built for. The version covers every public file plus the server code, so a deploy that
// changes the API also tells open pages to update. Line endings are normalised so every checkout computes the same hashes.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// public/v2/index.html is the integrated React interface (web2/scripts/build-v2.mjs); it loads the same engine files.
const PAGES=['index.html','admin.html','leaderboard.html',...['v2/index.html','v2/leaderboard.html','v2/admin.html'].filter(p=>fs.existsSync(path.join(root,'public',p)))];
const TEXT=/\.(html|js|mjs|cjs|css|json|svg|sql|txt)$/;
const read=file=>{const b=fs.readFileSync(path.join(root,file));return TEXT.test(file)?Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n')):b;};
const hash=data=>createHash('sha256').update(data).digest('hex');
const REF=/(\b(?:src|href)=")(\/?)([a-z0-9-]+\.(?:js|css))(?:\?v=[0-9a-f]+)?(")/g;
const META=/<meta name="wb-version" content="[0-9a-f]*">/;
const normalisePage=html=>html.replace(REF,'$1$2$3$4').replace(META,'<meta name="wb-version" content="">');

function walk(dir){
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>{
    const rel=dir+'/'+e.name;
    return e.isDirectory()?walk(rel):[rel];
  });
}
export function compute(){
  const files=[...walk('public'),...walk('server'),...walk('netlify/functions')]
    .filter(f=>f!=='public/version.json'&&!f.endsWith('.map')).sort();
  const parts=files.map(f=>f+':'+hash(PAGES.includes(f.slice(7))&&f.startsWith('public/')?normalisePage(read(f).toString('utf8')):read(f)));
  const version=hash(parts.join('\n')).slice(0,16);
  const pages={};
  for(const page of PAGES){
    const file='public/'+page,current=read(file).toString('utf8');
    let next=current.replace(REF,(whole,attr,slash,name,end)=>{
      const asset='public/'+name;
      if(!fs.existsSync(path.join(root,asset)))throw new Error(page+' references missing '+name);
      return attr+slash+name+'?v='+hash(read(asset)).slice(0,10)+end;
    });
    next=META.test(next)?next.replace(META,'<meta name="wb-version" content="'+version+'">'):
      next.replace(/(<meta charset="[^"]*">)/i,'$1\n<meta name="wb-version" content="'+version+'">');
    if(!META.test(next))throw new Error(page+' has no <meta charset> to anchor the version');
    pages[page]={current,next};
  }
  return {version,pages,json:JSON.stringify({version})+'\n'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const {version,pages,json}=compute(),check=process.argv.includes('--check');
  const stale=Object.entries(pages).filter(([,p])=>p.current!==p.next).map(([n])=>n);
  const vfile=path.join(root,'public/version.json'),vnow=fs.existsSync(vfile)?fs.readFileSync(vfile,'utf8').replace(/\r\n/g,'\n'):'';
  if(vnow!==json)stale.push('version.json');
  if(check){if(stale.length){console.error('Stale asset stamps: '+stale.join(', ')+'. Run: node ops/stamp-assets.mjs');process.exit(1);}console.log('Asset stamps current: '+version);}
  else{
    for(const [name,p] of Object.entries(pages))if(p.current!==p.next)fs.writeFileSync(path.join(root,'public',name),p.next);
    fs.writeFileSync(vfile,json);console.log('Stamped '+version+(stale.length?' ('+stale.join(', ')+')':' (no changes)'));
  }
}
