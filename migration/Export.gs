// Editor-only export. No HTTP route dispatches this function.
function buildWorkbenchSnapshot_(ss,expectedId){
  const p=PropertiesService.getScriptProperties(),all=p.getProperties(),capturedAt=Date.now();
  function stop(code){console.error('Workbench export: '+code);throw Error(code);}
  if(!ss||ss.getId()!==expectedId||expectedId!==all.SHEET_ID)stop('EXPORT_WORKBOOK_PIN');
  if(all.WORKBENCH_STAGING_ID&&all.STAGING_SHEET_ID!==expectedId)stop('EXPORT_STAGING_SHEET_PIN');
  if(all.MIGRATION_FROZEN!=='1')stop('EXPORT_FREEZE_REQUIRED');
  const properties={},excluded=['SHEET_ID','STAGING_SHEET_ID','SITE_ORIGIN','GAS_SECRET','WORKBENCH_STAGING_ID','MIGRATION_FROZEN'];
  for(const [key,value] of Object.entries(all)){
    if(excluded.includes(key))continue;
    if(key.startsWith('sync:')){
      if(!/^\d{13}$/.test(value))stop('EXPORT_LEASE_MALFORMED');
      stop(Number(value)>capturedAt?'EXPORT_LEASE_ACTIVE':'EXPORT_LEASE_EXPIRED_REVIEW');
    }
    if(/^[ui](0|[1-9]\d{0,2})$/.test(key)&&Number(key.slice(1))<=255){
      const m=/^([1-9]\d*)\/([1-9]\d*)$/.exec(value);
      if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[2])>(key[0]==='u'?12:160))stop('EXPORT_LEGACY_RATE_MALFORMED');
      if(Number(m[1])>=Math.floor(capturedAt/600000))stop('EXPORT_LEGACY_RATE_WINDOW_OPEN');
    }else if(key==='SITE_https://css-workbench-staging-a5859462c5.netlify.app'){
      if(!all.WORKBENCH_STAGING_ID||key!=='SITE_'+value||all.SITE_ORIGIN&&all.SITE_ORIGIN!==value)stop('EXPORT_STAGING_ORIGIN_MISMATCH');
    }else if(!/^(auth:|admin:|curriculum-)/.test(key))stop('EXPORT_UNKNOWN_PROPERTY');
    properties[key]=value;
  }
  const sheets={};
  for(const sheet of ss.getSheets()){
    const range=sheet.getDataRange();
    sheets[sheet.getName()]={values:range.getValues(),displayIds:range.getDisplayValues().map(r=>r[0]),formulas:range.getFormulas()};
  }
  return {format:1,source:expectedId,capturedAt,properties,sheets};
}
function exportWorkbenchSnapshot_(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  const snapshot=buildWorkbenchSnapshot_(ss,PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const bytes=Utilities.newBlob(JSON.stringify(snapshot)).getBytes();
  const html='<a download="workbench-private-snapshot.json" href="data:application/json;base64,'+Utilities.base64Encode(bytes)+'">Download private snapshot</a>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html),'Workbench migration');
}
