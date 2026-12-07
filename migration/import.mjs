import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {connectionOptions} from '../server/postgres.mjs';
import {project,checksum,canonical} from './source.mjs';

const jsonCols=new Set(['metadata','original','overrides','undo','summary','result','previous','updated','snapshot']);
const temporal=new Set(['at','submitted']);
const big=new Set(['revision','expires','window_id']);
function serialized(table,key,value){
  if(value===null)return null;
  return jsonCols.has(key)&&!(table==='progress'&&key==='updated')?JSON.stringify(value):value;
}
function normalized(table,row){
  return Object.fromEntries(Object.entries(row).filter(([k])=>k!=='seq').map(([k,v])=>[k,v===null?null:big.has(k)?Number(v):temporal.has(k)||table==='progress'&&k==='updated'?new Date(v).toISOString():v]));
}
const digestRows=(name,rows)=>checksum(['admin_history','diagnostics'].includes(name)?rows:rows.map(canonical).sort());
export async function importSnapshot(c,snapshot,{marker,source,verifyOnly=false,activate=false}){
  if(!marker||!source||snapshot.source!==source)throw Error('Missing or mismatched source pin');
  const model=project(snapshot),digest=checksum(snapshot),tables=Object.keys(model);
  await c.query('SET search_path=pg_catalog,workbench');
  const {rows:[lock]}=await c.query('SELECT pg_try_advisory_lock(184795,2) AS acquired');
  if(!lock.acquired)throw Error('Another migration is active');
  try{
    const {rows:[pin]}=await c.query('SELECT * FROM installation WHERE singleton');
    if(!pin||pin.marker!==marker||pin.ready&&!verifyOnly)throw Error('Destination pin or offline state mismatch');
    const {rows:archive}=await c.query('SELECT digest FROM source_archive');
    if(archive.length&&(!archive.some(r=>r.digest===digest)||archive.length!==1))throw Error('Destination belongs to another snapshot');
    if(!archive.length){
      if(verifyOnly)throw Error('Snapshot not installed');
      for(const table of tables){
        const count=Number((await c.query('SELECT count(*) AS n FROM '+table)).rows[0].n);
        if(count!==(table==='teacher'?1:0))throw Error('Destination contains existing data');
      }
      await c.query('INSERT INTO source_archive VALUES($1,$2)',[digest,JSON.stringify(snapshot)]);
    }
    const stored=(await c.query('SELECT snapshot FROM source_archive WHERE digest=$1',[digest])).rows[0];
    if(checksum(stored.snapshot)!==digest)throw Error('Archived source verification failed');
    const report={sourceChecksum:digest,tables:{}};
    for(const table of tables){
      const records=model[table];
      if(!verifyOnly)for(let offset=0;offset<records.length;offset+=100){
        const batch=records.slice(offset,offset+100),entity=table+'/'+offset;
        const prior=(await c.query('SELECT checksum FROM checkpoints WHERE digest=$1 AND entity=$2',[digest,entity])).rows[0];
        if(prior){if(prior.checksum!==checksum(batch))throw Error('Checkpoint mismatch');continue;}
        await c.query('BEGIN');
        try{
          for(const row of batch){
            const keys=Object.keys(row),values=keys.map(k=>serialized(table,k,row[k]));
            const placeholders=keys.map((_,i)=>'$'+(i+1));
            const clause=table==='teacher'?' ON CONFLICT(singleton) DO UPDATE SET '+keys.slice(1).map(k=>k+'=excluded.'+k).join(','):'';
            await c.query('INSERT INTO '+table+'('+keys.join(',')+') VALUES('+placeholders.join(',')+')'+clause,values);
          }
          await c.query('INSERT INTO checkpoints VALUES($1,$2,$3)',[digest,entity,checksum(batch)]);await c.query('COMMIT');
        }catch(e){await c.query('ROLLBACK');throw e;}
      }
      const order=['admin_history','diagnostics'].includes(table)?' ORDER BY seq':'';
      const actual=(await c.query('SELECT * FROM '+table+order)).rows.map(row=>normalized(table,row));
      const src=digestRows(table,records),dst=digestRows(table,actual);
      if(actual.length!==records.length||src!==dst)throw Error('Destination verification failed for '+table);
      report.tables[table]={sourceCount:records.length,destinationCount:actual.length,sourceChecksum:src,destinationChecksum:dst};
    }
    if(activate){
      if(!verifyOnly||pin.ready)throw Error('Destination activation requires verified offline data');
      await c.query('UPDATE installation SET ready=true WHERE singleton AND marker=$1 AND NOT ready',[marker]);
    }
    return report;
  }finally{await c.query('SELECT pg_advisory_unlock(184795,2)');}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  let c;
  try{
    const [mode,file]=process.argv.slice(2);
    if(!['apply','verify','activate'].includes(mode)||!file)throw Error('Use apply, verify or activate with a private snapshot file');
    const snapshot=JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
    c=new pg.Client(connectionOptions(process.env.WORKBENCH_MIGRATION_URL));await c.connect();
    console.log(JSON.stringify(await importSnapshot(c,snapshot,{marker:process.env.WORKBENCH_TARGET_MARKER,source:process.env.WORKBENCH_SOURCE_ID,verifyOnly:mode!=='apply',activate:mode==='activate'}),null,2));
  }catch(e){
    // Database errors and JSON parser excerpts can contain credentials or coursework.
    const safe=/^(Users row |Progress row |WeeklyTests row |WeeklyCorrections row |AdminHistory row |Script Properties: |manifest: |Destination |Missing or mismatched |Checkpoint mismatch|Archived source )/.test(e.message);
    console.error(safe?e.message:'Import stopped. Check source structure, pins, schema and connection.');process.exitCode=1;
  }finally{await c?.end();}
}
