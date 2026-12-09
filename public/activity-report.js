'use strict';
// Shared helpers for the teacher's activity views and exports. Dates are Asia/Tashkent calendar days
// (UTC+5, no daylight saving); weeks start on Monday.
(function(root){
const DAY=86400000,TZ=5*3600000;
const MONTHS=['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
const WEEKDAYS=['Dushanba','Seshanba','Chorshanba','Payshanba','Juma','Shanba','Yakshanba'];
const SHORT=['Du','Se','Ch','Pa','Ju','Sh','Ya'];
const tashkentDay=ms=>new Date(ms+TZ).toISOString().slice(0,10);
const toMs=day=>Date.parse(day+'T00:00:00Z');
const addDays=(day,n)=>new Date(toMs(day)+n*DAY).toISOString().slice(0,10);
const weekday=day=>(new Date(toMs(day)).getUTCDay()+6)%7; // 0 = Monday
const mondayOf=day=>addDays(day,-weekday(day));
const daysBetween=(a,b)=>Math.round((toMs(b)-toMs(a))/DAY);
// Tashkent wall time "YYYY-MM-DD" + "HH:MM" → UTC ISO instant.
const instant=(day,time)=>new Date(toMs(day)+Number(time.slice(0,2))*3600000+Number(time.slice(3,5))*60000-TZ).toISOString();
const clockTime=iso=>new Date(Date.parse(iso)+TZ).toISOString().slice(11,16);

function duration(ms){
  if(!Number.isFinite(ms)||ms<=0)return '0 daqiqa';
  if(ms<60000)return '1 daqiqadan kam';
  const minutes=Math.round(ms/60000),h=Math.floor(minutes/60),m=minutes%60;
  if(!h)return m+' daqiqa';
  return m?h+' soat '+m+' daqiqa':h+' soat';
}
const shortDuration=ms=>{const m=Math.round((ms||0)/60000);return m<60?m+' daq':Math.floor(m/60)+' s '+(m%60?m%60+' daq':'').trim();};
const longDate=day=>{const d=new Date(toMs(day));return d.getUTCDate()+'-'+MONTHS[d.getUTCMonth()]+', '+d.getUTCFullYear();};
const dayLabel=day=>WEEKDAYS[weekday(day)]+', '+longDate(day);
const dateTime=iso=>{if(!iso)return 'Ma’lumot yo‘q';const t=Date.parse(iso)+TZ,d=new Date(t).toISOString();return longDate(d.slice(0,10))+', '+d.slice(11,16);};

function presets(today,started){
  const monday=mondayOf(today),first=started?tashkentDay(Date.parse(started)):today;
  return {
    bugun:['Bugun',today,today],kecha:['Kecha',addDays(today,-1),addDays(today,-1)],
    hafta:['Bu hafta',monday,today],otgan:['O‘tgan hafta',addDays(monday,-7),addDays(monday,-1)],
    oy:['Bu oy',today.slice(0,8)+'01',today],yil:['Bu yil',today.slice(0,5)+'01-01',today],
    jami:['Jami',first<today?first:today,today]
  };
}
const KEYS=['active','coding','reading','quiz','other','idle','away','active_html','active_css','checks','checks_ok','exercises','exercises_html','quizzes','quizzes_html','visited','visited_html'];
// Totals for [from,to]. Days before the feature start are unavailable (null), never zero.
function summarize(days,from,to,started,weekly=[]){
  const startDay=started?tashkentDay(Date.parse(started)):null;
  const byDay=new Map(days.map(d=>[d.day,d]));
  const totals=Object.fromEntries(KEYS.map(k=>[k,0]));
  let activeDays=0,available=0,weeklyAttempts=0,weeklyTests=0;
  const series=[];
  for(let day=from;day<=to;day=addDays(day,1)){
    if(!startDay||day<startDay){series.push({day,available:false});continue;}
    available++;
    const d=byDay.get(day)||{};
    for(const k of KEYS)totals[k]+=d[k]||0;
    if(d.active>0)activeDays++;
    series.push({day,available:true,...Object.fromEntries(KEYS.map(k=>[k,d[k]||0]))});
  }
  for(const w of weekly)if(w.day>=from&&w.day<=to){weeklyAttempts+=w.attempts;weeklyTests+=w.tests;}
  return {...totals,engaged:totals.reading+totals.other,activeDays,availableDays:available,unavailableDays:series.length-available,
    average:activeDays?totals.active/activeDays:0,weeklyAttempts,weeklyTests,series,startDay};
}
function weeks(series){
  const out=new Map();
  for(const d of series){
    const m=mondayOf(d.day),w=out.get(m)||{week:m,available:false,active:0,coding:0,idle:0,away:0};
    if(d.available){w.available=true;for(const k of ['active','coding','idle','away'])w[k]+=d[k];}
    out.set(m,w);
  }
  return [...out.values()];
}

// CSV (UTF-8 with BOM; semicolon separator, which Excel uses where the decimal separator is a comma, as in uz-UZ).
function csv(rows){
  const cell=v=>{const s=v===null||v===undefined?'':String(v);return /[";\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
  return '﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n';
}
// Minimal Office Open XML workbook (stored ZIP, no compression, no external library).
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=CRC[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function zip(files){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0;
  const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
  for(const [name,text] of files){
    const data=enc.encode(text),fname=enc.encode(name),crc=crc32(data);
    const common=[...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(fname.length),...u16(0)];
    const local=new Uint8Array([...u32(0x04034b50),...common,...fname]);
    parts.push(local,data);
    central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...common,...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...fname]));
    offset+=local.length+data.length;
  }
  const size=central.reduce((s,c)=>s+c.length,0);
  const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(size),...u32(offset),...u16(0)]);
  const out=new Uint8Array(offset+size+end.length);let p=0;
  for(const part of [...parts,...central,end]){out.set(part,p);p+=part.length;}
  return out;
}
const xml=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function xlsx(sheetName,rows){
  const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
  const body=rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((v,ci)=>{
    const ref=col(ci)+(ri+1),style=ri===0?' s="1"':'';
    return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"'+style+'><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+xml(v??'')+'</t></is></c>';
  }).join('')+'</row>').join('');
  return zip([
    ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+xml(sheetName.slice(0,31))+'" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'],
    ['xl/worksheets/sheet1.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+body+'</sheetData></worksheet>']
  ]);
}
// The parent report table: one row per day of the period, durations in minutes.
function reportRows(name,summary,from,to){
  const minutes=ms=>Math.round(ms/60000);
  const rows=[['Sana','Hafta kuni','Faol o‘qish (daq)','Kod yozish (daq)','O‘qish va dars (daq)','Testlar (daq)','HTML faol (daq)','CSS faol (daq)','Harakatsiz (daq)','Boshqa oynada (daq)','Bajarilgan mashqlar','Mavzu testlari','Kod tekshiruvlari','Muvaffaqiyatli tekshiruvlar','Ochilgan darslar']];
  for(const d of summary.series){
    if(!d.available){rows.push([d.day,WEEKDAYS[weekday(d.day)],'Ma’lumot yo‘q']);continue;}
    rows.push([d.day,WEEKDAYS[weekday(d.day)],minutes(d.active),minutes(d.coding),minutes(d.reading+d.other),minutes(d.quiz),minutes(d.active_html),minutes(d.active_css),minutes(d.idle),minutes(d.away),d.exercises,d.quizzes,d.checks,d.checks_ok,d.visited]);
  }
  rows.push(['Jami','',minutes(summary.active),minutes(summary.coding),minutes(summary.engaged),minutes(summary.quiz),minutes(summary.active_html),minutes(summary.active_css),minutes(summary.idle),minutes(summary.away),summary.exercises,summary.quizzes,summary.checks,summary.checks_ok,summary.visited]);
  return [['Web Workbench — qayd etilgan platforma faolligi'],['O‘quvchi',name],['Davr',from+' — '+to+' (Toshkent vaqti)'],
    ['Izoh','Bu Web Workbench ichida qayd etilgan faollik. U o‘quvchi platformadan tashqarida nima qilganini ko‘rsatmaydi va diqqatning isboti emas.'],[],...rows];
}
const api={DAY,tashkentDay,addDays,weekday,mondayOf,daysBetween,instant,clockTime,duration,shortDuration,longDate,dayLabel,dateTime,presets,summarize,weeks,csv,xlsx,zip,crc32,reportRows,MONTHS,WEEKDAYS,SHORT};
root.ActivityReport=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
