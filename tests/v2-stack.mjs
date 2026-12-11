// Local staging stack for the integrated interface: a fresh database on a disposable localhost PostgreSQL cluster,
// the real API handler (netlify/functions/api.mjs) and every file in public/ (classic pages and public/v2).
// Synthetic accounts only. Nothing here can reach a hosted database: the cluster must be on 127.0.0.1.
//   WORKBENCH_LOCAL_TEST_URL=postgres://postgres@127.0.0.1:PORT/postgres node tests/v2-stack.mjs   (prints the origin)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import {createHash,randomBytes,scryptSync} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import pg from 'pg';
import {fixture} from './local-backend.mjs';
import {gzipSync} from 'node:zlib';

const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
const legacyDir=path.join(publicDir,'..','legacy','classic');
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',webp:'image/webp',avif:'image/avif',jpg:'image/jpeg'};

/** latency: added to every API response (ms), to model the distance to the hosted function and database. */
/** The [[redirects]] and [[headers]] of netlify.toml (the small TOML subset that file uses). */
function readNetlifyToml(){
  const toml=fsSync.readFileSync(new URL('../netlify.toml',import.meta.url),'utf8').replace(/\r\n/g,'\n');
  const redirects=[],headers=[];let cur=null;
  for(const line of toml.split('\n')){
    const t=line.trim();if(!t||t.startsWith('#'))continue;
    if(t==='[[redirects]]'){cur={kind:'r',v:{}};redirects.push(cur.v);continue;}
    if(t==='[[headers]]'){cur={kind:'h',v:{values:{}}};headers.push(cur.v);continue;}
    if(t.startsWith('[')){if(t!=='[headers.values]')cur=null;continue;}
    const m=t.match(/^([\w-]+)\s*=\s*(.+)$/);if(!m||!cur)continue;
    const val=m[2].startsWith('"')?JSON.parse(m[2]):m[2]==='true'?true:Number(m[2]);
    if(cur.kind==='r')cur.v[m[1]]=val;else if(m[1]==='for')cur.v.for=val;else cur.v.values[m[1]]=val;
  }
  return {redirects,headers};
}
export async function startStack({latency=0,port=0}={}){
  const uri=new URL(process.env.WORKBENCH_LOCAL_TEST_URL);
  assert.equal(uri.hostname,'127.0.0.1','v2 stack runs only against a localhost cluster');
  const db='wb_v2_'+randomBytes(6).toString('hex'),marker=randomBytes(16).toString('hex'),role='wb_rt_'+db;
  const admin=new pg.Client({connectionString:uri.href});await admin.connect();await admin.query('CREATE DATABASE '+db);await admin.end();
  const dbUri=new URL(uri.href);dbUri.pathname='/'+db;
  const c=new pg.Client({connectionString:dbUri.href});await c.connect();
  const sql=async name=>(await fs.readFile(new URL('../db/'+name,import.meta.url),'utf8')).replaceAll('workbench_runtime',role);
  await c.query(await sql('001-workbench.sql'));await c.query('SET search_path=pg_catalog,workbench');
  await c.query(await sql('002-activity.sql'));await c.query('SET search_path=pg_catalog,workbench');
  const loginRole='wb_login_'+db,runtimePass=randomBytes(24).toString('hex');
  await c.query('CREATE ROLE '+loginRole+" LOGIN PASSWORD '"+runtimePass+"' IN ROLE "+role);
  await c.query('INSERT INTO installation VALUES(true,$1,true)',[marker]);
  const f=fixture();
  const runtime=new URL(dbUri.href);runtime.username=loginRole;runtime.password=runtimePass;
  Object.assign(process.env,{WORKBENCH_STORAGE:'postgres',WORKBENCH_DATABASE_URL:runtime.href,WORKBENCH_STAGING_ID:marker,WORKBENCH_PROOF_SECRET:process.env.GAS_SECRET});
  delete process.env.GAS_URL;delete process.env.GAS_SECRET;
  const teacherPassword=randomBytes(16).toString('hex')+'Z',salt=randomBytes(16).toString('hex');
  process.env.ADMIN_USERNAME='teacher';
  process.env.ADMIN_PASSWORD_HASH=['scrypt',32768,8,3,salt,scryptSync(teacherPassword,salt,64,{N:32768,r:8,p:3,maxmem:67108864}).toString('hex')].join('$');
  const {default:handler}=await import('../netlify/functions/api.mjs');
  const stats={api:{},static:0,notModified:0,paths:{}};
  const NETLIFY=readNetlifyToml();
  /** Headers netlify.toml gives a path: every matching [[headers]] block, a later (more specific) block overriding the
   *  same header, as the live site shows (/admin.html gets only its own Content-Security-Policy). */
  const netlifyHeaders=p=>{const out={};for(const h of NETLIFY.headers){const re=new RegExp('^'+h.for.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*')+'$');if(re.test(p))Object.assign(out,h.values);}return out;};
  const control={latency,offline:false,apiDelay:null};
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://x');
      if(url.pathname==='/api/workbench'){
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const body=Buffer.concat(chunks);let action='';try{action=JSON.parse(body).action;}catch{}
        stats.api[action]=(stats.api[action]||0)+1;
        if(control.offline){req.socket.destroy();return;}
        // The staging marker header is added here, in place of the hosted gateway, so the page sends nothing extra.
        const headers={...req.headers,'x-workbench-staging':marker};
        const r=await handler(new Request(process.env.SITE_ORIGIN+url.pathname,{method:req.method,headers,body}),{ip:'127.0.0.1'});
        const text=await r.text();
        const wait=(control.apiDelay?.(action)??0)+control.latency;if(wait)await new Promise(s=>setTimeout(s,wait));
        res.writeHead(r.status,Object.fromEntries(r.headers));res.end(text);return;
      }
      // As Netlify: netlify.toml redirects first (the query string is kept), then its headers on every page and file.
      const hop=NETLIFY.redirects.find(r=>r.from===url.pathname);
      if(hop){stats.redirects=(stats.redirects||0)+1;res.writeHead(hop.status,{Location:hop.to+url.search});res.end();return;}
      for(const [k,v] of Object.entries(netlifyHeaders(url.pathname)))if(k.toLowerCase()!=='cache-control')res.setHeader(k,v);
      let rel=decodeURIComponent(url.pathname);
      if(rel==='/')rel='/index.html';else if(rel.endsWith('/'))rel+='index.html';
      let file=path.join(publicDir,path.normalize(rel));
      // Test-only: the retired classic pages (legacy/classic/, not published) under /classic/, so the comparison suites
      // can still open them beside the production pages with the same engines and the same session.
      if(rel.startsWith('/classic/')||rel==='/account.css'){
        const name=path.normalize(rel.replace(/^\/classic\//,'/'));   // the classic page loads the engines by relative URL
        file=fsSync.existsSync(path.join(legacyDir,name))?path.join(legacyDir,name):path.join(publicDir,name);
      }
      else if(!file.startsWith(publicDir)){res.writeHead(404);res.end();return;}
      if(!file.startsWith(publicDir)&&!file.startsWith(legacyDir)){res.writeHead(404);res.end();return;}
      let bytes=await fs.readFile(file);
      // The retired pages carry an old version stamp; serve them with the current one, so no update notice appears.
      if(file.startsWith(legacyDir)&&file.endsWith('.html'))bytes=Buffer.from(bytes.toString('utf8').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="'+JSON.parse(await fs.readFile(path.join(publicDir,'version.json'),'utf8')).version+'">'));
      // As netlify.toml: content-hashed /v2/assets/* are immutable; everything else revalidates (ETag, 304).
      const etag='"'+createHash('sha1').update(bytes).digest('hex')+'"';
      stats.static++;stats.paths[rel]=(stats.paths[rel]||0)+1;
      res.setHeader('ETag',etag);res.setHeader('Cache-Control',rel.startsWith('/v2/assets/')?'public, max-age=31536000, immutable':rel.endsWith('.html')?'no-cache':'public, max-age=0, must-revalidate');
      if(req.headers['if-none-match']===etag){stats.notModified++;res.writeHead(304);res.end();return;}
      const ext=rel.split('.').pop();
      res.setHeader('Content-Type',TYPES[ext]||'application/octet-stream');
      // Netlify compresses text responses; do the same so transfer sizes are comparable.
      if(['html','js','css','json','svg'].includes(ext)&&/gzip/.test(req.headers['accept-encoding']||'')){res.setHeader('Content-Encoding','gzip');res.end(gzipSync(bytes));return;}
      res.end(bytes);
    }catch{if(!res.headersSent){res.writeHead(404);res.end();}}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'localhost',resolve));
  const origin=process.env.SITE_ORIGIN='http://localhost:'+server.address().port;
  const sqlq=(q,p)=>c.query(q,p);
  // Direct API call for seeding synthetic students (a distinct client address per student, so rate limits behave as in a class).
  const call=async(data,{cookie='',ip='127.0.0.1'}={})=>{
    const r=await handler(new Request(origin+'/api/workbench',{method:'POST',headers:{origin,'content-type':'application/json',cookie,'x-workbench-staging':marker},body:JSON.stringify(data)}),{ip});
    return {status:r.status,body:await r.json().catch(()=>null),cookie:(r.headers.get('set-cookie')||'').split(';')[0]};
  };
  return {origin,stats,control,teacherPassword,sql:sqlq,f,call,
    async close(){server.closeAllConnections?.();server.close();f.close();
      try{const {closeDatabase}=await import('../server/postgres.mjs');await closeDatabase();}catch{}
      await c.end();const a=new pg.Client({connectionString:uri.href});await a.connect();
      await a.query('DROP DATABASE IF EXISTS '+db+' WITH (FORCE)').catch(()=>{});await a.query('DROP ROLE IF EXISTS '+loginRole).catch(()=>{});await a.query('DROP ROLE IF EXISTS '+role).catch(()=>{});await a.end();}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const s=await startStack({port:Number(process.env.PORT)||4173,latency:Number(process.env.LATENCY)||0});
  console.log(s.origin+'  (classic: /  ·  integrated: /v2/  ·  teacher: /admin.html, user "teacher", password printed only to the local console)');
  console.log('teacher password: '+s.teacherPassword);
  const stop=async()=>{await s.close();process.exit(0);};process.on('SIGINT',stop);process.on('SIGTERM',stop);
}
