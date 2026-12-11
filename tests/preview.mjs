import http from 'node:http';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {fixture} from './local-backend.mjs';
import handler from '../netlify/functions/api.mjs';

// Loopback-only review server. Student data exists only in this process.
export async function startPreview(port=0) {
  const f=fixture();
  const server=http.createServer(async(req,res)=>{
    try {
      if(req.url==='/api/workbench'){
        const chunks=[];for await(const chunk of req) chunks.push(chunk);
        const r=await handler(new Request(process.env.SITE_ORIGIN+req.url,{method:req.method,headers:req.headers,body:Buffer.concat(chunks)}),{ip:'127.0.0.1'});
        res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());return;
      }
      const path=req.url.split('?')[0],name=path==='/'?'index.html':path.slice(1);
      if(!/^v2\/(index|admin|leaderboard)\.html$|^v2\/assets\/[\w.-]+$/.test(name) && !['index.html','admin.html','admin.css','admin.js','account.css','account.js','weekly.js','weekly.css','progress-summary.js','activity.js','lesson-engine.js','activity-report.js','admin-activity.js','leaderboard.html','leaderboard.js','leaderboard.css','app-update.js','version.json','expanded-topics.js','course-checks.js','curriculum.js','html-engine.js','html-topics.js'].includes(name) && !/^goals\/[a-z0-9-]+\.png$/.test(name) && !/^bg\/[a-z]+\.svg$/.test(name)){
        res.writeHead(404);res.end();return;
      }
      // The classic pages (legacy/classic/, no longer published) stay the fixture these engine tests drive; the
      // production pages (public/index.html, admin.html, leaderboard.html) are reachable here under the test-only
      // alias /v2/ (WB_ADMIN_PATH=/v2/admin.html). The engines and assets are the published files.
      const CLASSIC=['index.html','admin.html','leaderboard.html','account.css'];
      const file=CLASSIC.includes(name)?'../legacy/classic/'+name:/^v2\/[a-z]+\.html$/.test(name)?'../public/'+name.slice(3):'../public/'+name;
      let bytes=await fs.readFile(new URL(file,import.meta.url));
      // The retired pages carry an old version stamp; serve them with the current one, so no update notice appears.
      if(CLASSIC.includes(name)&&name.endsWith('.html'))bytes=Buffer.from(bytes.toString('utf8').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="'+JSON.parse(await fs.readFile(new URL('../public/version.json',import.meta.url),'utf8')).version+'">'));
      res.setHeader('Content-Type',({'css':'text/css','js':'text/javascript','html':'text/html','png':'image/png','svg':'image/svg+xml','json':'application/json','woff2':'font/woff2'})[name.split('.').pop()]);
      res.end(bytes);
    } catch {res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'localhost',resolve));
  const origin=process.env.SITE_ORIGIN='http://localhost:'+server.address().port;
  return {f,origin,close(){server.close();f.close();}};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log((await startPreview(Number(process.env.PORT)||4173)).origin);
}

