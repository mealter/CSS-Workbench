// The committed integrated build (public/v2) must match its sources, and its page must keep the engine contract.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sourceHash,REUSED,classicSource,SKIN_MARK} from '../web2/scripts/v2-source.mjs';

const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page=read('public/v2/index.html');

test('public/v2 is built from the current web2 sources (run: cd web2; npm run build:v2)',()=>{
  assert.equal(JSON.parse(read('public/v2/build-info.json')).source,sourceHash());
});

test('every element account.js manages exists exactly once, outside the React slots',()=>{
  const ids=[...new Set([...read('public/account.js').matchAll(/el\('([A-Za-z]+)'\)/g)].map(m=>m[1]))];
  assert.ok(ids.length>=35,'found '+ids.length+' managed ids');
  const doc=page.replace(/<!--[\s\S]*?-->/g,'');
  for(const id of [...ids,'activityInfo','activityNotice','activityOk'])
    assert.equal(doc.split('id="'+id+'"').length-1,1,'#'+id);
  // React slots are empty in the page and carry no ids.
  for(const m of doc.matchAll(/<([a-z]+)([^>]*data-react-slot="[^"]+"[^>]*)>(.*?)<\/\1>/g)){
    assert.doesNotMatch(m[2],/\bid=/,'slot has no id');assert.equal(m[3],'','slot is empty');
  }
});

test('the integrated page loads the same engine files, in the classic order, before the React bundle',()=>{
  const scripts=html=>[...html.matchAll(/<script\b[^>]*\bsrc="\/?([a-z0-9-]+\.js)\?v=([0-9a-f]+)"/g)].map(m=>m[1]+'?v='+m[2]);
  const classic=scripts(read('public/index.html'));
  assert.deepEqual(scripts(page),classic);
  assert.ok(page.indexOf('app-update.js')<page.indexOf('/v2/assets/'),'engines are deferred before the module');
  assert.match(page,/<meta name="robots" content="noindex">/);
  assert.doesNotMatch(page,/fonts\.googleapis/);
  assert.match(page,/<link rel="stylesheet" href="\/weekly\.css\?v=[0-9a-f]+">/,'weekly styles');
});

test('the classic page does not link to /v2/ (teacher-only access while it is tested)',()=>{
  for(const p of ['public/index.html','public/leaderboard.html','public/admin.html'])assert.doesNotMatch(read(p),/\/v2\//,p);
});

test('reused classic pages in /v2/ are the current classic page plus only the skin block',()=>{
  const unstamp=s=>s.split('\r\n').join('\n').replace(/\?v=[0-9a-f]+"/g,'"').replace(/<meta name="wb-version" content="[0-9a-f]*">/,'<meta name="wb-version" content="">');
  for(const p of REUSED){
    const v2=unstamp(read('public/v2/'+p)),start=v2.indexOf(SKIN_MARK),end=v2.indexOf('</head>');
    assert.ok(start>0,p+': skin block');
    const skin=v2.slice(start,end);
    assert.equal(v2.slice(0,start)+v2.slice(end),classicSource(p),p+' differs from public/'+p+' (rebuild: cd web2; npm run build:v2)');
    // The skin adds exactly: noindex, one stylesheet and one module script, all from /v2/assets/.
    assert.deepEqual(skin.split('\n').filter(Boolean).slice(1).map(l=>l.replace(/pages-[\w-]+\./,'pages-*.')),
      ['<meta name="robots" content="noindex">','<link rel="stylesheet" href="/v2/assets/pages-*.css">','<script type="module" src="/v2/assets/pages-*.js"></script>']);
  }
});

test('the /v2/ teacher dashboard shell loads the classic engine files in order and keeps every classic element id once',()=>{
  const admin=read('public/v2/admin.html'),classic=read('public/admin.html');
  const scripts=html=>[...html.matchAll(/<script\b[^>]*\bsrc="\/?([a-z0-9-]+\.js)\?v=([0-9a-f]+)"/g)].map(m=>m[1]+'?v='+m[2]);
  assert.deepEqual(scripts(admin),scripts(classic),'same engine files, same stamps, same order');
  assert.ok(admin.indexOf('app-update.js')<admin.indexOf('/v2/assets/'),'engines are deferred before the module');
  assert.match(admin,/<link rel="stylesheet" href="\/admin\.css\?v=[0-9a-f]+">/,'classic widget styles');
  assert.match(admin,/<meta name="robots" content="noindex,nofollow">/);
  const ids=html=>html.replace(/<!--[\s\S]*?-->/g,'').match(/\bid="[^"]+"/g).map(s=>s.slice(4,-1));
  const shell=ids(admin);
  for(const id of new Set(ids(classic)))assert.equal(shell.filter(x=>x===id).length,1,'#'+id);
  // Every byId('…') the engines use resolves in the shell.
  const used=new Set([...read('public/admin.js').matchAll(/byId\('([A-Za-z]+)'\)/g),...read('public/admin-activity.js').matchAll(/byId\('([A-Za-z]+)'\)/g)].map(m=>m[1]));
  for(const id of used)assert.ok(shell.includes(id),'#'+id+' used by the engine');
});
