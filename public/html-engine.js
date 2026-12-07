'use strict';

// Parse in an inert template. Its contents are never inserted into the application.
function htmlFragment(source) {
  const template = document.createElement('template');
  template.innerHTML = source;
  return template.content;
}

// Only these elements and attributes are needed by the first HTML course.
// The iframe has an opaque origin, scripts disabled and a restrictive CSP.
function htmlPreviewDocument(source) {
  const fragment = htmlFragment(source);
  const allowed = new Set(['article','section','main','header','footer','div','span','p','h1','h2','h3','h4','h5','h6','br','hr','b','strong','i','em','mark','small','del','ins','u','sup','sub','ul','ol','li','pre','code','blockquote']);
  for (const element of Array.from(fragment.querySelectorAll('*'))) {
    if (!allowed.has(element.localName)) {
      element.remove();
      continue;
    }
    const safeStyle = [];
    for (const property of ['color','background-color','font-weight','font-style','text-decoration','font-size']) {
      const value = element.style.getPropertyValue(property);
      if (value && !/url\s*\(|var\s*\(|\\/i.test(value) && CSS.supports(property,value)) safeStyle.push(property+':'+value);
    }
    for (const attr of Array.from(element.attributes)) {
      if (!['id','class','title','lang'].includes(attr.name.toLowerCase())) element.removeAttribute(attr.name);
    }
    if (safeStyle.length) element.setAttribute('style',safeStyle.join(';'));
  }
  // Comments have no visible output. Removing them also avoids interpreting
  // their serialized contents a second time when the preview document loads.
  const walker=document.createTreeWalker(fragment,NodeFilter.SHOW_COMMENT),comments=[];
  while(walker.nextNode())comments.push(walker.currentNode);
  comments.forEach(comment=>comment.remove());
  const wrapper = document.createElement('template');
  wrapper.content.append(fragment);
  return '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><style>body{font:16px/1.5 system-ui,sans-serif;color:#17243b;background:white;margin:16px}</style></head><body>'+wrapper.innerHTML+'</body></html>';
}

function htmlSetPreview(frame, source) {
  frame.setAttribute('sandbox', '');
  frame.setAttribute('referrerpolicy', 'no-referrer');
  frame.srcdoc = htmlPreviewDocument(source);
}

// Source tokens are used only when a task explicitly asks for document tags,
// a closing tag, or correct nesting. The parsed fragment handles the rest.
function htmlTokens(source) {
  const tokens=[];
  for (let i=0;i<source.length;) {
    if (source.startsWith('<!--',i)) {
      const end=source.indexOf('-->',i+4);
      tokens.push({type:'comment',value:source.slice(i+4,end<0?source.length:end),closed:end>=0,start:i,end:end<0?source.length:end+3});
      i=end<0?source.length:end+3;
      continue;
    }
    if (source[i]!=='<') {i++;continue;}
    let quote='',end=i+1;
    for (;end<source.length;end++) {
      const ch=source[end];
      if (quote) {if(ch===quote)quote='';}
      else if (ch==='"'||ch==="'") quote=ch;
      else if (ch==='>') break;
    }
    if (end===source.length) {tokens.push({type:'broken'});break;}
    const raw=source.slice(i,end+1),match=/^<\s*(\/?)\s*([a-z][\w:-]*)\b/i.exec(raw);
    if (/^<!doctype\s+html\s*>$/i.test(raw)) tokens.push({type:'doctype',start:i,end:end+1});
    else if (match) {
      const name=match[2].toLowerCase();
      tokens.push({type:match[1]?'close':'open',name,raw,start:i,end:end+1});
      if (!match[1] && ['script','style','textarea','title','xmp','iframe','noembed','noframes','template'].includes(name)) {
        const close=new RegExp('</\\s*'+name+'\\s*>','ig');
        close.lastIndex=end+1;
        const found=close.exec(source);
        if (found) {tokens.push({type:'close',name,raw:found[0],start:found.index,end:close.lastIndex});i=close.lastIndex;continue;}
        break;
      }
    }
    i=end+1;
  }
  return tokens;
}

function htmlCheck(source, checks) {
  const fragment=htmlFragment(source),tokens=htmlTokens(source);
  fragment.querySelectorAll('script,style,template,iframe,object,embed,svg,math,noscript').forEach(el=>el.remove());
  const voidTags=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  const normalized=s=>String(s).replace(/\s+/g,' ').trim();
  return checks.map(check=>{
    try {
      const elements=check.selector?Array.from(fragment.querySelectorAll(check.selector)):[];
      let ok=false;
      switch(check.kind) {
        case 'count': ok=check.minimum?elements.length>=check.count:elements.length===check.count;break;
        case 'text': ok=elements.some(el=>normalized(el.textContent)===normalized(check.text));break;
        case 'changed-text': ok=elements.some(el=>normalized(el.textContent).length>0 && normalized(el.textContent)!==normalized(check.text));break;
        case 'contains': ok=elements.some(el=>normalized(el.textContent).includes(normalized(check.text)));break;
        case 'no-text': ok=!normalized(fragment.textContent).includes(normalized(check.text));break;
        case 'attribute': ok=elements.some(el=>{
          const value=el.getAttribute(check.name);
          return value!==null && (check.name==='lang'?value.toLowerCase()===check.value.toLowerCase():value===check.value);
        });break;
        case 'class': ok=elements.some(el=>el.classList.contains(check.value));break;
        case 'lines': ok=elements.some(el=>{
          let text='';
          const walk=node=>{
            if(node.nodeType===Node.TEXT_NODE)text+=node.data;
            else if(node.nodeType===Node.ELEMENT_NODE && node.localName==='br')text+='\n';
            else node.childNodes.forEach(walk);
          };
          walk(el);
          return text.split('\n').map(normalized).join('\n')===check.lines.map(normalized).join('\n');
        });break;
        case 'style': ok=elements.some(el=>{
          const actual=el.style.getPropertyValue(check.name);
          if(check.name==='color'||check.name==='background-color'){
            if(!actual || !CSS.supports('color',actual))return false;
            const context=document.createElement('canvas').getContext('2d');
            context.fillStyle=actual;const color=context.fillStyle;
            context.fillStyle=check.value;return color===context.fillStyle;
          }
          return actual===check.value;
        });break;
        case 'document-attribute': {
          const tag=tokens.find(t=>t.type==='open'&&t.name===check.tag);
          if(tag){
            const surrogate=htmlFragment(tag.raw.replace(/^<\s*[\w:-]+/,'<div')+'</div>');
            const value=surrogate.querySelector('div')?.getAttribute(check.name);
            ok=value!=null && (check.name==='lang'?value.toLowerCase()===check.value.toLowerCase():value===check.value);
          }
          break;
        }
        case 'title': {
          const head=tokens.findIndex(t=>t.type==='open'&&t.name==='head');
          const end=tokens.findIndex((t,i)=>i>head&&t.type==='close'&&t.name==='head');
          const startTitle=tokens.findIndex((t,i)=>i>head&&i<end&&t.type==='open'&&t.name==='title');
          const endTitle=tokens.findIndex((t,i)=>i>startTitle&&i<end&&t.type==='close'&&t.name==='title');
          if(head>=0&&end>=0&&startTitle>=0&&endTitle>=0){
            const title=htmlFragment(source.slice(tokens[startTitle].end,tokens[endTitle].start));
            ok=normalized(title.textContent)===normalized(check.text);
          }
          break;
        }
        case 'body-text': {
          const start=tokens.findIndex(t=>t.type==='open'&&t.name==='body');
          const end=tokens.findIndex((t,i)=>i>start&&t.type==='close'&&t.name==='body');
          if(start>=0&&end>=0){
            const body=htmlFragment(source.slice(tokens[start].end,tokens[end].start));
            body.querySelectorAll('script,style,template').forEach(el=>el.remove());
            ok=Array.from(body.querySelectorAll(check.selector)).some(el=>normalized(el.textContent)===normalized(check.text));
          }
          break;
        }
        case 'unique-id': ok=elements.length===1;break;
        case 'order': {
          const a=fragment.querySelector(check.first),b=fragment.querySelector(check.second);
          ok=!!a && !!b && !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING);break;
        }
        case 'comment': ok=tokens.some(t=>t.type==='comment' && t.closed && t.value.includes(check.text));break;
        case 'comment-multiline': ok=tokens.some(t=>t.type==='comment' && t.closed && /\r?\n/.test(t.value) && t.value.includes(check.text));break;
        case 'comment-before': {
          const target=fragment.querySelector(check.selector),walker=document.createTreeWalker(fragment,NodeFilter.SHOW_COMMENT);
          let comment;
          while((comment=walker.nextNode()))if(comment.data.includes(check.text) && target && comment.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING){ok=true;break;}
          break;
        }
        case 'commented': ok=tokens.some(t=>{
          if(t.type!=='comment'||!t.closed)return false;
          return Array.from(htmlFragment(t.value).querySelectorAll(check.selector)).some(el=>!check.text||normalized(el.textContent)===normalized(check.text));
        }) && !Array.from(fragment.querySelectorAll(check.selector)).some(el=>!check.text||normalized(el.textContent)===normalized(check.text));break;
        case 'doctype': ok=tokens.find(t=>t.type==='doctype')?.start < (tokens.find(t=>t.type==='open'&&t.name==='html')?.start ?? Infinity);break;
        case 'source-tag': ok=tokens.some(t=>t.type===check.tagType && t.name===check.name);break;
        case 'void-closing': ok=!tokens.some(t=>t.type==='close'&&voidTags.has(t.name));break;
        case 'no-tag': ok=!tokens.some(t=>t.name===check.name);break;
        case 'attribute-syntax': {
          ok=tokens.filter(t=>t.type==='open').every(t=>{
            let rest=t.raw.replace(/^<\s*[a-z][\w:-]*/i,'').replace(/\/?>$/,'');
            while(rest.trim()){
              const space=/^\s+/.exec(rest);
              if(!space)return false;
              rest=rest.slice(space[0].length);
              if(!rest)break;
              const name=/^[^\s"'<>\/=]+/.exec(rest);
              if(!name)return false;
              rest=rest.slice(name[0].length);
              const equal=/^\s*=\s*/.exec(rest);
              if(!equal)continue;
              rest=rest.slice(equal[0].length);
              const value=/^(?:"[^"]*"|'[^']*'|[^\s"'\x60=<>]+)/.exec(rest);
              if(!value)return false;
              rest=rest.slice(value[0].length);
            }
            return true;
          });
          break;
        }
        case 'document': {
          const wanted=['html','head','head','body','body','html'],types=['open','open','close','open','close','close'];
          const relevant=tokens.filter(t=>['html','head','body'].includes(t.name));
          ok=relevant.length===wanted.length && relevant.every((t,i)=>t.name===wanted[i]&&t.type===types[i]);
          if(ok){
            let part='before';
            const headTags=new Set(['title','base','link','meta','style','script','noscript','template']);
            for(const token of tokens){
              if(token.name==='html'&&token.type==='open'){part='html';continue;}
              if(token.name==='head'&&token.type==='open'){part='head';continue;}
              if(token.name==='head'&&token.type==='close'){part='between';continue;}
              if(token.name==='body'&&token.type==='open'){part='body';continue;}
              if(token.name==='body'&&token.type==='close'){part='after';continue;}
              if(token.name==='html'&&token.type==='close'){part='end';continue;}
              if(token.type==='open' && ((part!=='head'&&part!=='body') || (part==='head'&&!headTags.has(token.name)))){ok=false;break;}
            }
          }
          break;
        }
        case 'nesting': {
          const stack=[];
          const optional=new Set(['p','li','dt','dd','rt','rp','optgroup','option','thead','tbody','tfoot','tr','td','th','colgroup','head','body','html']);
          const closesParagraph=new Set(['address','article','aside','blockquote','div','dl','fieldset','footer','form','h1','h2','h3','h4','h5','h6','header','hr','main','nav','ol','p','pre','section','table','ul']);
          ok=tokens.every(t=>{
            if(t.type==='broken'||t.type==='comment'&&!t.closed)return false;
            if(t.type==='open'){
              if(!check.explicit && stack.at(-1)==='p' && closesParagraph.has(t.name))stack.pop();
              if(!check.explicit && ['li','dt','dd','option'].includes(t.name) && stack.at(-1)===t.name)stack.pop();
              if(!voidTags.has(t.name))stack.push(t.name);
            }
            if(t.type==='close'){
              if(!check.explicit)while(stack.length && stack.at(-1)!==t.name && optional.has(stack.at(-1)))stack.pop();
              return stack.pop()===t.name;
            }
            return true;
          }) && (check.explicit?stack.length===0:stack.every(name=>optional.has(name)));break;
        }
        default: throw new Error('Unknown HTML validation check');
      }
      return ok?{ok:true}:{ok:false,msg:check.message};
    } catch {return {ok:false,msg:check.message};}
  });
}

if (typeof module !== 'undefined') module.exports = {htmlFragment,htmlPreviewDocument,htmlSetPreview,htmlTokens,htmlCheck};
