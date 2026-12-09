import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {compute} from '../ops/stamp-assets.mjs';

test('asset stamps and version.json are current (run node ops/stamp-assets.mjs after changing public or server files)',()=>{
  const {version,pages,json}=compute();
  for(const [name,p] of Object.entries(pages))assert.equal(p.current,p.next,name+' has stale asset stamps');
  assert.equal(fs.readFileSync(new URL('../public/version.json',import.meta.url),'utf8').replace(/\r\n/g,'\n'),json);
  for(const [name,{next}] of Object.entries(pages)){
    assert.ok(next.includes('<meta name="wb-version" content="'+version+'">'),name+' version meta');
    const local=[...next.matchAll(/\b(?:src|href)="(\/?[a-z0-9-]+\.(?:js|css)[^"]*)"/g)].map(m=>m[1]);
    assert.ok(local.length>0);
    for(const ref of local)assert.match(ref,/\?v=[0-9a-f]{10}$/,name+': '+ref+' is not content-stamped');
    assert.match(next,/app-update\.js\?v=/,name+' loads the update notice');
  }
});
test('pages and version.json revalidate; only hashed /v2/ bundles are immutable',()=>{
  const toml=fs.readFileSync(new URL('../netlify.toml',import.meta.url),'utf8');
  const header=path=>toml.split('[[headers]]').find(b=>b.includes('for = "'+path+'"'))?.match(/Cache-Control = "([^"]+)"/)?.[1];
  assert.equal(header('/'),'no-cache');assert.equal(header('/index.html'),'no-cache');assert.equal(header('/leaderboard.html'),'no-cache');
  assert.equal(header('/admin.html'),'no-store');assert.equal(header('/version.json'),'no-store');
  // Only the content-hashed bundles under /v2/assets/ may be cached as immutable (owner decision, 9 Dec 2026).
  const blocks=toml.split('[[headers]]').filter(b=>/immutable/.test(b));
  assert.deepEqual(blocks.map(b=>b.match(/for = "([^"]+)"/)[1]),['/v2/assets/*']);
  assert.equal(header('/v2/'),'no-cache');assert.equal(header('/v2/index.html'),'no-cache');
});
test('every file under public/v2/assets has a content hash in its name',()=>{
  const dir=new URL('../public/v2/assets/',import.meta.url);
  for(const f of fs.readdirSync(dir))assert.match(f,/-[A-Za-z0-9_-]{8}\.[a-z0-9]+$/,f);
});
