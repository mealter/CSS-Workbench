'use strict';
// Tells an already-open page that a newer version has been deployed. It never reloads by itself and never touches
// localStorage: the student presses "Yangilash", and the page reloads only after the page's guard
// (window.wbUpdateGuard) confirms that every change has reached the server.
// The check reads the static /version.json (no serverless function call): 20 s after opening, every 10 minutes while
// the page is visible, and when the page becomes visible or comes back online.
(function(){
  const current=(document.querySelector('meta[name="wb-version"]')||{}).content||'';
  let latest='',bar=null,snoozedUntil=0,lastCheck=0,checking=false;
  const set=(el,styles)=>{for(const [k,v] of Object.entries(styles))el.style.setProperty(k,v);return el;};
  function button(text,primary){
    const b=document.createElement('button');b.type='button';b.textContent=text;
    return set(b,{font:'inherit','font-weight':'650','min-height':'40px',padding:'0 14px','border-radius':'10px',cursor:'pointer',
      border:primary?'0':'1px solid rgba(255,255,255,.35)',background:primary?'#6366f1':'transparent',color:'#fff'});
  }
  function show(){
    if(bar){bar.hidden=false;return;}
    bar=set(document.createElement('div'),{position:'fixed',left:'50%',bottom:'16px',transform:'translateX(-50%)','z-index':'2147483000',
      display:'flex','flex-wrap':'wrap','align-items':'center',gap:'10px 12px',width:'max-content','max-width':'calc(100vw - 24px)',
      padding:'12px 14px','border-radius':'14px',background:'#111827',color:'#f9fafb','box-shadow':'0 12px 32px rgba(0,0,0,.35)',
      font:'14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'});
    bar.id='appUpdate';bar.setAttribute('role','status');bar.setAttribute('aria-live','polite');
    const text=set(document.createElement('span'),{flex:'1 1 220px'});
    text.id='appUpdateText';text.textContent='Platformaning yangi versiyasi tayyor. Yangilash ishingizni o‘chirmaydi.';
    const now=button('Yangilash',true),later=button('Keyinroq',false);now.id='appUpdateNow';later.id='appUpdateLater';
    later.onclick=()=>{bar.hidden=true;snoozedUntil=Date.now()+30*60000;};
    now.onclick=async()=>{
      const guard=window.wbUpdateGuard;
      now.disabled=later.disabled=true;now.textContent='Saqlanmoqda...';
      let ok=true;
      try{
        if(guard){
          // Wait at most 20 s for the save; never reload on a timeout.
          ok=await Promise.race([Promise.resolve(guard.flush()),new Promise(r=>setTimeout(()=>r(false),20000))]);
          if(ok&&guard.unsaved())ok=false;
        }
      }catch{ok=false;}
      if(ok){location.reload();return;}
      text.textContent=(guard&&guard.blockedText&&guard.blockedText())||(navigator.onLine
        ?'Ishingiz hali serverga saqlanmadi. Bir oz kutib, yana «Yangilash» ni bosing.'
        :'Internet aloqasi yo‘q. Ishingiz qurilmada saqlangan; aloqa tiklangach yangilang.');
      now.disabled=later.disabled=false;now.textContent='Yangilash';
    };
    bar.append(text,now,later);document.body.append(bar);
  }
  async function check(force){
    if(checking||document.hidden||!current)return;
    if(!force&&Date.now()-lastCheck<60000)return;
    checking=true;lastCheck=Date.now();
    try{
      const r=await fetch('/version.json?t='+Date.now(),{cache:'no-store',credentials:'omit'});
      if(r.ok){const v=(await r.json()).version;if(typeof v==='string'&&/^[0-9a-f]{16}$/.test(v))latest=v;}
    }catch{/* Offline or blocked: try again later. */}
    finally{checking=false;}
    if(latest&&latest!==current&&Date.now()>=snoozedUntil)show();
  }
  setTimeout(()=>check(true),20000);
  setInterval(()=>check(false),10*60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check(false);});
  window.addEventListener('online',()=>check(true));
  window.wbAppUpdate={current,check:()=>check(true),get latest(){return latest;}};
})();
