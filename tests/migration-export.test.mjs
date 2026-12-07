import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {project} from '../migration/source.mjs';

const exportCode=fs.readFileSync(new URL('../migration/Export.gs',import.meta.url),'utf8');
const origin='https://css-workbench-staging-a5859462c5.netlify.app';
function snapshot(extra={},book='staging'){
  const all={SHEET_ID:'staging',STAGING_SHEET_ID:'staging',WORKBENCH_STAGING_ID:'test',MIGRATION_FROZEN:'1',...extra};
  const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperties:()=>all})},console:{error(){}}});
  vm.runInContext(exportCode,ctx);
  const tables={Users:['Username','PasswordHash'],Progress:['Username','CompletedLessons','TotalLessons','CompletionPercentage','QuizMarks','ProgressJSON','LastUpdated','CompletedQuizzes','TotalQuizzes','MaximumQuizMarks','Revision']};
  const ss={getId:()=>book,getSheets:()=>Object.entries(tables).map(([name,headers])=>({getName:()=>name,getDataRange:()=>({getValues:()=>[headers],getDisplayValues:()=>[headers],getFormulas:()=>[headers.map(()=> '')]})}))};
  return JSON.parse(JSON.stringify(ctx.buildWorkbenchSnapshot_(ss,'staging')));
}
test('confirmed legacy configuration archives exactly; no expired limiter reactivated',()=>{
  const properties={u255:'1/12',i0:'2/160',['SITE_'+origin]:origin};
  const exportData=snapshot(properties);
  assert.deepEqual(exportData.properties,properties);
  assert.deepEqual(project(exportData).rate_limits,[]);
  exportData.properties.u255='9999999999/1';
  assert.throws(()=>project(exportData),/unexpired/);
});
test('freeze, identity, active writes and unclassified records fail closed',()=>{
  for(const [props,code] of [
    [{MIGRATION_FROZEN:'0'},'FREEZE_REQUIRED'],[{STAGING_SHEET_ID:'wrong'},'STAGING_SHEET_PIN'],
    [{'sync:id':String(Date.now()+600000)},'LEASE_ACTIVE'],[{'sync:id':'1000000000000'},'LEASE_EXPIRED_REVIEW'],
    [{'sync:id':'?'},'LEASE_MALFORMED'],[{other:'value'},'UNKNOWN_PROPERTY'],[{u256:'1/1'},'UNKNOWN_PROPERTY'],
    [{i1:'1/161'},'LEGACY_RATE_MALFORMED'],[{u1:Math.floor(Date.now()/600000)+'/1'},'LEGACY_RATE_WINDOW_OPEN'],
    [{['SITE_'+origin]:'wrong'},'STAGING_ORIGIN_MISMATCH']
  ])assert.throws(()=>snapshot(props),new RegExp('EXPORT_'+code));
  assert.throws(()=>snapshot({},'wrong'),/EXPORT_WORKBOOK_PIN/);
});
