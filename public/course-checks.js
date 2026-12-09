'use strict';
const courseLabels = {
  repair:'Berilgan yaroqsiz deklaratsiyani tuzating', balanced:'Figurali qavslar juft bo‘lsin', comment:'CSS izohini saqlang', group:'Bitta qoida ikkala turga qo‘llansin',
  'no-important':'Ustunlikni !important ishlatmay hal qiling', 'inline-box':'Element satr ichida kenglik qabul qilsin',
  'same-row':'Ustunlar yonma-yon tursin', 'focus-ring':'Fokusdagi elementda tashqi kontur va oraliq 3px bo‘lsin',
  'width-at':'Ota kengligi o‘zgarganda quti moslashsin', 'height-at':'Balandlik ota qutiga moslashsin',
  'padding-at':'Ichki bo‘shliq ota kengligiga moslashsin', grow:'Quti qisqa va uzun matnga moslashsin',
  'scroll-cap':'Uzun matnni panel ichida oxirigacha aylantirish mumkin bo‘lsin',
  'rect-width':'Qutining umumiy kengligi', 'rect-height':'Qutining umumiy balandligi',
  'box-width':'Kontent kengligiga ichki bo‘shliq va chegaralar qo‘shilsin',
  'box-height':'Kontent balandligiga ichki bo‘shliq va chegaralar qo‘shilsin'
};
function courseTest([selector, mode, want, detail]) {
  const title = selector + ' — ' + (courseLabels[mode] || (mode==='format' ? want+' yozuvi' : mode)) +
    (mode==='format' ? ' ('+({named:'rang nomi',one:'bitta qiymat',two:'ikkita qiymat',three:'uchta qiymat',four:'to‘rtta qiymat',shorthand:'qisqa yozuv',hex6:'olti xonali HEX',hex3:'uch xonali HEX'}[detail]||detail.toUpperCase())+')' : want&&!detail && want!=='viewport' ? ' '+want : '');
  // New modes: 'image' compares the background-image file, 'same' compares a computed value with the value the
  // browser computes for the wanted declaration on the same element (so equivalent spellings pass).
  const shown = mode==='image' ? selector+' — background-image: url('+want+')' : mode==='same' ? selector+' — '+want+': '+detail : title;
  return [shown, c => {
    const nodes=c.qa(selector), root=nodes[0].getRootNode();
    const assert=(ok, reason)=>c.assert(ok, title+'. '+(reason||'Qiymatni va selektorni tekshiring.'));
    const close=(a,b)=>Math.abs(a-b)<0.065;
    const sheet=root.querySelectorAll('style')[1];
    if(mode==='image'){
      for(const e of nodes){const v=c.val(e,'background-image'),file=(v.match(/url\(["']?([^"')]*)/)||[])[1]||'';
        c.assert(file.endsWith('/'+want),shown+'. Hozirgi qiymat: '+v+'.');}
      return;
    }
    if(mode==='same'){
      for(const e of nodes){
        const probe=e.cloneNode(false);
        probe.style.setProperty('position','absolute','important');probe.style.setProperty('visibility','hidden','important');
        probe.style.setProperty(want,detail,'important');e.after(probe);
        const zero=v=>v.replace(/(^|[\s,(])-?0(?:px|%|em|rem)?(?=[\s,)]|$)/g,'$10');
        try{c.assert(c.val(probe,want)!==''&&zero(c.val(e,want))===zero(c.val(probe,want)),shown+'. Hozirgi qiymat: '+c.val(e,want)+'.');}finally{probe.remove();}
      }
      return;
    }
    const sides=['top','right','bottom','left'];
    function matchesFormat(value) {
      const v=value.replace(/\s*!important\s*$/i,'').trim();
      if(detail==='named') return /^[a-z]+$/i.test(v) && CSS.supports('color',v) && !/^(initial|inherit|unset|revert|currentcolor)$/i.test(v);
      if(detail==='rgb' || detail==='hsl') return new RegExp('^'+detail+'a?\\(','i').test(v);
      if(detail==='hex3'||detail==='hex6') return new RegExp('^#[0-9a-f]{'+detail.slice(3)+'}$','i').test(v);
      if(detail==='shorthand') return CSS.supports(want,v);
      const tokens=v.match(/(?:[^\s(]|\([^)]*\))+/g)||[];
      return tokens.length===['','one','two','three','four'].indexOf(detail);
    }
    if(mode==='format'){
      // Mutate only matching authored declarations. A losing or unrelated rule cannot supply the format.
      const original=sheet.textContent;
      const color=want.endsWith('color');
      const props=want==='border-color'?sides.map(side=>'border-'+side+'-color'):
        [want==='padding'?'padding-top':want==='outline'?'outline-color':want];
      const before=nodes.map(e=>props.map(p=>c.val(e,p)));
      const names=want==='border-color'?'border(?:-(?:top|right|bottom|left))?(?:-color)?':
        want==='background-color'?'background(?:-color)?':want;
      try {
        sheet.textContent=original.replace(new RegExp('([;{]\\s*)('+names+')(\\s*:\\s*)([^;}]+)','gi'),
          (whole,prefix,property,colon,value)=>{
            const priority=value.match(/\s*!\s*important\s*$/i)?.[0]||'';
            const raw=priority?value.slice(0,-priority.length):value;
            let revised=raw;
            if(color){
              // Handle the color token in border/background shorthands and individual border sides.
              // Replace only valid color tokens of the requested spelling.
              revised=raw.replace(/#[\da-f]+\b|[\w-]+\([^()]*\)|[\w-]+/gi,token=>
                CSS.supports('color',token) && matchesFormat(token)?'rgb(1, 2, 3)':token);
            }else if(matchesFormat(raw))revised=want==='padding'?'37px':'7px dotted lime';
            return prefix+property+colon+revised+priority;
          });
        assert(nodes.every((e,i)=>props.every((p,j)=>c.val(e,p)!==before[i][j])),'So‘ralgan yozuv aynan shu elementga ta’sir qilishi kerak.');
      } finally { sheet.textContent=original; }
      return;
    }
    if(mode==='group'){
      const grouped=Array.from(sheet.sheet.cssRules).filter(rule=>rule.selectorText?.includes(',') &&
        rule.style.getPropertyValue(want) && nodes.every(e=>e.matches(rule.selectorText)));
      const before=nodes.map(e=>c.val(e,want));
      const saved=grouped.map(rule=>[rule,rule.style.getPropertyValue(want),rule.style.getPropertyPriority(want)]);
      try{
        for(const [rule,,priority] of saved)rule.style.setProperty(want,'rgb(1, 2, 3)',priority);
        assert(nodes.every((e,i)=>c.val(e,want)!==before[i]));
      }finally{for(const [rule,value,priority] of saved)rule.style.setProperty(want,value,priority);}
      return;
    }
    if(mode==='balanced'){
      let depth=0;
      for(const ch of c.src.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,'')){
        if(ch==='{') depth++;
        if(ch==='}') assert(--depth>=0);
      }
      assert(depth===0);return;
    }
    if(mode==='repair'){
      // Check the errors taught by these lessons, keeping legal strings, comments and optional final semicolons.
      const tokens=c.src.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,'""');
      const broken=/(?:[;{]\s*)(?:(?:color|background-color)\s*=|font-wieght\s*:|font-size\s*:\s*(?:18|20|24|26)\s*(?=[;}])|(?:color|background-color)\s*:\s*(?:[;}]|#ffeezz\b|navy\s+font-size\s*:))/i;
      assert(!broken.test(tokens));return;
    }
    if(mode==='comment'){assert(/\/\*[\s\S]*?\*\//.test(c.raw));return;}
    if(mode==='no-important'){assert(!/!\s*important/i.test(c.src));return;}
    if(mode==='same-row'){assert(nodes.every(e=>close(c.rect(e).top,c.rect(nodes[0]).top)));return;}
    if(mode.endsWith('-at')){
      const parent=c.q(want), axis=mode==='height-at'?'height':'width', original=parent.style.cssText;
      try{
        for(const pair of detail.split(',')){
          const [size,expected]=pair.split(':').map(Number);
          parent.style.setProperty(axis,size+'px','important');
          for(const e of nodes){
            const got=mode==='padding-at'?sides.map(s=>parseFloat(c.val(e,'padding-'+s))):[c.rect(e)[axis]];
            assert(got.every(n=>close(n,expected)),size+'px li ota qutida '+expected+'px kutilgan, natija '+got.map(n=>+n.toFixed(2)).join(', ')+'px.');
          }
        }
      }finally{parent.style.cssText=original;}
      return;
    }
    for(const e of nodes){
      if(mode==='grow'||mode==='scroll-cap'){
        const children=Array.from(e.childNodes);
        try{
          e.textContent='Bir satr';const short=c.rect(e).height;
          e.replaceChildren(...Array.from({length:40},()=>Object.assign(document.createElement('div'),{textContent:'Navbatdagi satr'})));
          const long=c.rect(e).height;
          if(mode==='grow') assert((+want?close(short,+want):short<=40) && long>short && e.scrollHeight<=e.clientHeight+1);
          else {
            const measure=document.createElement('div');
            measure.style.cssText='position:absolute!important;height:'+ (want==='viewport'?'min(30vh, 240px)':want+'px')+'!important;padding:0!important;border:0!important';
            root.append(measure);const limit=measure.getBoundingClientRect().height;measure.remove();
            e.scrollTop=e.scrollHeight;
            assert(short<limit && close(long,limit) && /^(auto|scroll)$/.test(c.val(e,'overflow-y')) && e.scrollTop>0);
          }
        }finally{e.replaceChildren(...children);}
      }else if(mode==='focus-ring'){
        const previous=document.activeElement, rect=c.rect(e);
        const ring=()=>c.val(e,'outline-style')==='solid' && c.val(e,'outline-color')===c.color('navy') && c.strokeMatches(e,'outline-width','3px') && c.strokeMatches(e,'outline-offset','3px');
        try{
          assert(!ring(),'Fokusdan oldingi holatni tekshiring.');
          // Focusing a text input first establishes keyboard-visible focus for programmatic transfers.
          const input=document.createElement('input');root.append(input);input.focus({preventScroll:true});e.focus({focusVisible:true,preventScroll:true});input.remove();
          assert(root.activeElement===e && ring() && close(c.rect(e).width,rect.width) && close(c.rect(e).height,rect.height));
          e.blur();assert(!ring(),'Fokus ko‘chganda kontur yo‘qolsin.');
        }finally{previous?.focus({preventScroll:true});}
      }else if(mode==='inline-box')assert(/^inline-(block|flex|grid|table)$/.test(c.val(e,'display')));
      else if(mode==='padding'||mode==='margin'){
        const [a,b=a,d=a,f=b]=want.split(' ');
        [a,b,d,f].forEach((v,i)=>assert(c.lengthMatches(e,mode+'-'+sides[i],v),['Yuqori','O‘ng','Pastki','Chap'][i]+' tomonida '+v+' kutilgan.'));
      }else if(mode==='border'||mode==='outline'){
        const [width,style,color]=want.split(' ');
        if(mode==='border') for(const [p,v] of Object.entries({width,style,color}))c.allSides(e,p,v);
        else assert(c.strokeMatches(e,'outline-width',width) && c.val(e,'outline-style')===style && c.val(e,'outline-color')===c.color(color));
      }else if(mode==='outline-offset')assert(c.strokeMatches(e,mode,want));
      else if(mode.startsWith('border-'))c.allSides(e,mode.slice(7),want);
      else if(mode.startsWith('rect-'))assert(close(c.rect(e)[mode.slice(5)],+want));
      else if(mode.startsWith('box-') && mode!=='box-sizing'){
        const axis=mode.slice(4), edges=axis==='width'?['left','right']:['top','bottom'];
        const extra=edges.reduce((sum,s)=>sum+parseFloat(c.val(e,'padding-'+s))+parseFloat(c.side(e,s,'width')),0);
        assert(close(c.rect(e)[axis],+want+extra));
      }else{
        const expected=mode.includes('color')?c.color(want):want;
        assert(c.lengthMatches(e,mode,expected),'Hozirgi qiymat: '+c.val(e,mode)+'.');
      }
    }
  }];
}
if(typeof module!=='undefined')module.exports=courseTest;
