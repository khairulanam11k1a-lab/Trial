// The toolbar for an uploaded Word or PowerPoint file. It formats the real page, and Save puts it into the file.
{
const {el}=design, {tool,letter,menu,sep,svg}=wordTools;
// put a value in a font or size box, adding it to the list if it is not there
window.showIn=(box,value)=>{
  if(!box||!value)return;
  if(![...box.options].some(o=>o.value===String(value))){box.querySelector('[data-extra]')?.remove();const o=new Option(value,value);o.dataset.extra='1';box.add(o)}
  box.value=value;
};
const gapIcon=()=>{const s=el('span',{className:'ic'});s.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 6h9M11 12h9M11 18h9M5 5v14M3 7l2-2 2 2M3 17l2 2 2-2"/></svg>';return s};
const gapMenu=fn=>menu([1,1.15,1.5,2,2.5,3].map(n=>[letter('↕'),String(n),()=>fn(n)]));
const OFF='Not available for an uploaded file yet. Tap the New file icon to use it.';
const FONTS=['Calibri','Arial','Times New Roman','Georgia','Verdana','Courier New'];

// the look of one choice on screen
const paint=(node,f,pt)=>Object.assign(node.style,{
  ...('b' in f&&{fontWeight:f.b?'700':'400'}),...('i' in f&&{fontStyle:f.i?'italic':'normal'}),
  ...(('u' in f||'s' in f)&&{textDecoration:[f.u&&'underline',f.s&&'line-through'].filter(Boolean).join(' ')||'none'}),
  ...(f.font&&{fontFamily:`"${f.font}"`}),...(f.size&&{fontSize:pt(f.size)}),...(f.color&&{color:f.color}),
  ...('mark' in f&&{backgroundColor:f.mark||'transparent'}),
  ...('va' in f&&{verticalAlign:f.va||'baseline'}),
});
// everything chosen on the way up from a piece of text
const chosenAt=(node,line)=>{const all=[];for(let n=node.parentNode;n&&n!==line;n=n.parentNode)if(n.dataset?.f)all.push(JSON.parse(n.dataset.f));return Object.assign({},...all.reverse())};

function toolbar(id,icons){
  const sec=$(id), v=office.views[id], normal=sec.querySelector('.app-tools'), dw=design.drawer(sec);
  const pt=n=>id==='word'?n+'pt':n*(v.scale||4/3)+'px';
  let range=null, past=[], future=[];
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&v.page.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()});
  const lineOf=n=>(n.nodeType===1?n:n.parentElement)?.closest('p');
  const ready=()=>{if(range&&v.page.contains(range.startContainer))return true;say('Tap a line or select some words first.')};
  // the selected words, or the whole line where the cursor is
  const picked=()=>{
    if(!ready())return [];
    let r=range;
    if(r.collapsed){const p=lineOf(r.startContainer);if(!p)return [];r=document.createRange();r.selectNodeContents(p)}
    const root=r.commonAncestorContainer, walk=document.createTreeWalker(root,4), found=root.nodeType===3?[root]:[];
    let n;while((n=walk.nextNode()))found.push(n);
    const cuts=found.filter(t=>r.intersectsNode(t)&&lineOf(t)).map(t=>[t,t===r.startContainer?r.startOffset:0,t===r.endContainer?r.endOffset:t.data.length]).filter(c=>c[2]>c[1]);
    return cuts.map(([t,a,z])=>{if(z<t.data.length)t.splitText(z);return a?t.splitText(a):t});
  };
  const select=nodes=>{if(!nodes.length)return;range=document.createRange();range.setStart(nodes[0],0);range.setEnd(nodes.at(-1),nodes.at(-1).data.length);const s=getSelection();s.removeAllRanges();s.addRange(range)};
  const apply=change=>{
    const nodes=picked();if(!nodes.length)return;
    const made=nodes.map(t=>{
      const f=typeof change==='function'?change(t):change, span=el('span',{});span.dataset.f=JSON.stringify(f);
      paint(span,{...chosenAt(t,lineOf(t)),...f},pt);t.replaceWith(span);span.append(t);return [span,t];
    });
    past.push({undo:()=>made.forEach(([s,t])=>s.replaceWith(t)),redo:()=>made.forEach(([s,t])=>{t.replaceWith(s);s.append(t)})});future=[];
    select(nodes);
  };
  const flip=key=>apply(t=>{const c=chosenAt(t,lineOf(t)), css=getComputedStyle(t.parentElement);
    const on=c[key]??(key==='b'?+css.fontWeight>=600:key==='i'?css.fontStyle==='italic':css.textDecorationLine.includes(key==='u'?'underline':'line-through'));return {[key]:!on}});
  const sizeNow=()=>{const t=range&&(range.startContainer.nodeType===3?range.startContainer.parentElement:range.startContainer);return t?Math.round(parseFloat(getComputedStyle(t).fontSize)/(id==='word'?4/3:v.scale||4/3)):18};
  const step=d=>{if(ready())apply({size:Math.max(8,Math.min(96,sizeNow()+d))})};
  const align=value=>{
    if(!ready())return;
    const lines=[...v.page.querySelectorAll('p')].filter(p=>range.intersectsNode(p)), was=lines.map(p=>[p,p.dataset.al,p.style.textAlign]);
    const set=()=>lines.forEach(p=>{p.dataset.al=value;p.style.textAlign=value});
    set();past.push({undo:()=>was.forEach(([p,al,css])=>{if(al===undefined)delete p.dataset.al;else p.dataset.al=al;p.style.textAlign=css}),redo:set});future=[];dw.close();
  };
  const gap=value=>{
    if(!ready())return;
    const lines=[...v.page.querySelectorAll('p')].filter(p=>range.intersectsNode(p)), was=lines.map(p=>[p,p.dataset.gap,p.style.lineHeight]);
    const set=()=>lines.forEach(p=>{p.dataset.gap=value;p.style.lineHeight=String(1.2*value)});
    set();past.push({undo:()=>was.forEach(([p,g,css])=>{if(g===undefined)delete p.dataset.gap;else p.dataset.gap=g;p.style.lineHeight=css}),redo:set});future=[];dw.close();
  };
  const recase=fn=>{if(!range||range.collapsed)return say('Select some words first.');const nodes=picked(), was=nodes.map(n=>n.data);
    const set=()=>nodes.forEach((n,i)=>n.data=fn(was[i]));set();past.push({undo:()=>nodes.forEach((n,i)=>n.data=was[i]),redo:set});future=[];select(nodes)};
  const undo=()=>{const op=past.pop();if(op){op.undo();future.push(op)}else document.execCommand('undo')};
  const redo=()=>{const op=future.pop();if(op){op.redo();past.push(op)}else document.execCommand('redo')};
  const clear=()=>{if(!ready())return;const spans=[...v.page.querySelectorAll('[data-f]')].filter(s=>range.intersectsNode(s));if(!spans.length)return say('Nothing you added here.');
    const was=spans.map(s=>[s,s.dataset.f,s.style.cssText]);const set=()=>spans.forEach(s=>{delete s.dataset.f;s.style.cssText=''});set();
    past.push({undo:()=>was.forEach(([s,f,css])=>{s.dataset.f=f;s.style.cssText=css}),redo:set});future=[]};

  // Enter starts a new line, which Save turns into a new paragraph
  const enter=()=>{
    const s=getSelection();if(!s.rangeCount)return;
    const r=s.getRangeAt(0), p=lineOf(r.startContainer);if(!p||!v.page.contains(p)||p.closest('header,footer'))return;
    r.deleteContents();
    const rest=document.createRange();rest.setStart(r.startContainer,r.startOffset);rest.setEnd(p,p.childNodes.length);
    const next=p.cloneNode(false);next.dataset.cont='1';next.removeAttribute('id');
    let inner=r.startContainer.nodeType===3?r.startContainer.parentNode:r.startContainer;
    next.append(rest.extractContents());
    // an empty new line keeps the look of the line it came from
    let empty=null;
    if(!next.textContent){next.textContent='';let child=null;for(;inner&&inner!==p;inner=inner.parentNode){const c=inner.cloneNode(false);c.removeAttribute('id');if(child)c.append(child);else empty=c;child=c}if(child)next.append(child)}
    const holder=n=>{if(!n.textContent&&!n.querySelector('br'))n.append(el('br',{className:'hold'}))};
    holder(p);if(empty)empty.append(el('br',{className:'hold'}));else holder(next);p.after(next);
    const at=document.createRange();at.setStart(next,0);at.collapse(true);
    if(empty)at.setStart(empty,0),at.collapse(true);
    const first=document.createTreeWalker(next,4).nextNode();if(first)at.setStart(first,0),at.collapse(true);
    s.removeAllRanges();s.addRange(at);
    past.push({undo:()=>{p.querySelectorAll('br.hold').forEach(b=>b.remove());next.querySelectorAll('br.hold').forEach(b=>b.remove());p.append(...next.childNodes);next.remove()},redo:()=>{p.after(next)}});future=[];
  };
  v.page.addEventListener('beforeinput',e=>{
    if(/insertParagraph|insertLineBreak/.test(e.inputType)){e.preventDefault();return enter()}
    // two lines that are separate in the file cannot be joined
    const s=getSelection(), back=e.inputType==='deleteContentBackward';
    if(!s.isCollapsed||!(back||e.inputType==='deleteContentForward'))return;
    const p=lineOf(s.anchorNode);if(!p)return;
    const r=document.createRange();r.selectNodeContents(p);
    if(back)r.setEnd(s.anchorNode,s.anchorOffset);else r.setStart(s.anchorNode,s.anchorOffset);
    if(!r.toString()&&!(back?p:p.nextElementSibling)?.dataset.cont)e.preventDefault();
  });
  // the font and size boxes show what is selected
  document.addEventListener('selectionchange',()=>{
    const s=getSelection();if(!s.rangeCount||!v.page.contains(s.anchorNode))return;
    let n=s.getRangeAt(0).startContainer;
    if(n.nodeType===3&&s.getRangeAt(0).startOffset===n.data.length&&!s.isCollapsed)n=document.createTreeWalker(v.page,4).nextNode()&&n;
    const node=n.nodeType===1?n:n.parentElement, css=getComputedStyle(node);
    showIn(bar.querySelector('.f-font'),css.fontFamily.split(',')[0].replace(/["']/g,'').trim());
    showIn(bar.querySelector('.f-size'),Math.round(parseFloat(css.fontSize)/(id==='word'?4/3:v.scale||4/3)));
  });

  const find=el('input',{type:'search',placeholder:'Find in file',ariaLabel:'Find in file',enterKeyHint:'search'});
  const next=()=>{
    const q=find.value.toLowerCase();if(!q)return;
    const nodes=[], walk=document.createTreeWalker(v.page,4);let n;while((n=walk.nextNode()))nodes.push(n);
    const from=range?Math.max(0,nodes.indexOf(range.endContainer)):0;
    for(let k=0;k<=nodes.length;k++){
      const node=nodes[(from+k)%nodes.length];if(!node)break;
      const at=node.data.toLowerCase().indexOf(q,k===0&&range?range.endOffset:0);if(at<0)continue;
      range=document.createRange();range.setStart(node,at);range.setEnd(node,at+q.length);
      const s=getSelection();s.removeAllRanges();s.addRange(range);node.parentElement.scrollIntoView({block:'center'});return;
    }
    say('Not found.');
  };
  find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();next()}};

  const colors=(name,key)=>()=>dw.open(name,design.colorBox(name,c=>apply({[key]:c||''})));
  const list=(name,options,first,fn,cls)=>{const s=el('select',{className:cls,ariaLabel:name,title:name,onchange:()=>{if(s.value)fn(s.value)}},new Option(first,''),...options.map(o=>new Option(o,o)));return s};
  const off=(icon,name)=>tool(icon,name,()=>say(OFF),'off');
  const bar=el('div',{className:'app-tools file-tools',role:'toolbar',ariaLabel:'Tools'});
  bar.append(
    tool(svg('open'),'Open',()=>$(id==='word'?'wordOpen':'sOpen').click()),tool(svg('undo'),'Undo',undo),tool(svg('redo'),'Redo',redo),sep(),
    list('Font',FONTS,'Font',f=>apply({font:f}),'f-font'),list('Size',[10,12,14,16,18,20,24,28,32,36,44,54],'Size',n=>apply({size:+n}),'f-size'),
    tool(letter('A˄'),'Larger text',()=>step(2)),tool(letter('A˅'),'Smaller text',()=>step(-2)),sep(),
    tool(letter('B','k-b'),'Bold',()=>flip('b')),tool(letter('I','k-i'),'Italic',()=>flip('i')),tool(letter('U','k-u'),'Underline',()=>flip('u')),
    tool(letter('ab ▾','k-s'),'Text effects',()=>dw.open('Text effects',menu([
      [letter('ab','k-s'),'Strikethrough',()=>flip('s')],[letter('x₂'),'Subscript',()=>apply({va:'sub'})],[letter('x²'),'Superscript',()=>apply({va:'super'})],
      [letter('AB'),'UPPERCASE',()=>recase(t=>t.toUpperCase())],[letter('ab'),'lowercase',()=>recase(t=>t.toLowerCase())]]))),
    tool(svg('mark'),'Highlight',colors('Highlight','mark')),tool(letter('A','k-u'),'Text color',colors('Text color','color')),tool(svg('clear'),'Clear formatting',clear),sep(),
    tool(el('span',{className:'two'},svg('left'),letter('▾')),'Align',()=>dw.open('Align',menu([
      [svg('left'),'Align left',()=>align('left')],[svg('center'),'Align center',()=>align('center')],[svg('right'),'Align right',()=>align('right')]]))),
    tool(gapIcon(),'Line gap',()=>dw.open('Line gap',gapMenu(gap))),
    tool(svg('find'),'Find',()=>dw.open('Find',el('div',{className:'pn-row'},find,el('button',{type:'button',textContent:'Next',onclick:next})))),
    ...(id==='slides'?[tool(normal.querySelector('[title="Present"] .ic').cloneNode(true),'Present',()=>normal.querySelector('[title="Present"]').click())]:[]),
    sep(),...['Smaller','Bigger','New'].map((n,i)=>tool(svg(['zoomout','zoomin','fresh'][i]),n,()=>normal.querySelector(`.file-only[title="${n}"]`).click())),
    sep(),...icons.map(([ic,name])=>off(ic,name)));
  normal.after(bar);
  $(id==='word'?'wordOpen':'sOpen').addEventListener('change',()=>{past=[];future=[];range=null},true);
}
toolbar('word',[[svg('ul'),'Bullets'],[svg('ol'),'Numbering'],[svg('picture'),'Insert picture'],[svg('colors'),'Page color'],[svg('addpage'),'Add page']]);
toolbar('slides',[[svg('newslide'),'New slide'],[svg('trash'),'Delete slide'],[svg('picture'),'Picture'],[svg('ul'),'Bullets'],[svg('colors'),'Background color']]);

// ---- putting the choices into the file ----
const RPR={w:['rStyle','rFonts','b','bCs','i','iCs','caps','smallCaps','strike','dstrike','outline','shadow','emboss','imprint','noProof','snapToGrid','vanish','webHidden','color','spacing','w','kern','position','sz','szCs','highlight','u','effect','bdr','shd','fitText','vertAlign','rtl','cs','em','lang','eastAsianLayout','specVanish','oMath'],
  a:['ln','noFill','solidFill','gradFill','blipFill','pattFill','grpFill','effectLst','effectDag','highlight','uLnTx','uLn','uFillTx','uFill','latin','ea','cs','sym','hlinkClick','hlinkMouseOver','rtl','extLst']};
const hex=c=>{const m=c.match(/^#([0-9a-f]{6})$/i);if(m)return m[1].toUpperCase();const n=c.match(/\d+/g);return n?n.slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join('').toUpperCase():'000000'};
function style(doc,run,f){
  const ns=run.namespaceURI, p=run.prefix, make=(name,attrs={})=>{const n=doc.createElementNS(ns,p+':'+name);for(const [k,v] of Object.entries(attrs))p==='w'?n.setAttributeNS(ns,'w:'+k,v):n.setAttribute(k,v);return n};
  let rpr=[...run.children].find(c=>c.localName==='rPr');if(!rpr){rpr=make('rPr');run.prepend(rpr)}
  const order=RPR[p];
  const drop=(...names)=>[...rpr.children].filter(c=>names.includes(c.localName)).forEach(c=>c.remove());
  const put=node=>{drop(node.localName);const at=order.indexOf(node.localName);rpr.insertBefore(node,[...rpr.children].find(c=>order.indexOf(c.localName)>at)||null)};
  if(p==='w'){
    for(const k of ['b','i'])if(k in f){put(make(k,f[k]?{}:{val:'0'}));put(make(k+'Cs',f[k]?{}:{val:'0'}))}
    if('s' in f)put(make('strike',f.s?{}:{val:'0'}));
    if('u' in f)put(make('u',{val:f.u?'single':'none'}));
    if(f.font)put(make('rFonts',{ascii:f.font,hAnsi:f.font,cs:f.font}));
    if(f.color)put(make('color',{val:hex(f.color)}));
    if(f.size){put(make('sz',{val:f.size*2}));put(make('szCs',{val:f.size*2}))}
    if('mark' in f){drop('highlight');put(make('shd',{val:'clear',color:'auto',fill:f.mark?hex(f.mark):'auto'}))}
    if('va' in f)put(make('vertAlign',{val:{sub:'subscript',super:'superscript'}[f.va]||'baseline'}));
  }else{
    for(const k of ['b','i'])if(k in f)rpr.setAttribute(k,f[k]?'1':'0');
    if('u' in f)rpr.setAttribute('u',f.u?'sng':'none');
    if('s' in f)rpr.setAttribute('strike',f.s?'sngStrike':'noStrike');
    if(f.size)rpr.setAttribute('sz',f.size*100);
    if('va' in f)rpr.setAttribute('baseline',{sub:'-25000',super:'30000'}[f.va]||'0');
    const clr=c=>{const n=make('srgbClr');n.setAttribute('val',hex(c));return n};
    if(f.color){drop('noFill','gradFill','pattFill');const n=make('solidFill');n.append(clr(f.color));put(n)}
    if('mark' in f){drop('highlight');if(f.mark){const n=make('highlight');n.append(clr(f.mark));put(n)}}
    if(f.font){const n=make('latin');n.setAttribute('typeface',f.font);put(n)}
  }
}
// split a paragraph after its n-th letter and give back the second half
function cut(doc,para,n){
  const texts=[...para.getElementsByTagNameNS(para.namespaceURI,'t')];
  let seen=0, t=null, at=0;
  for(const node of texts){
    const chars=[...node.textContent];let i=0;
    for(;i<chars.length;i++)if(/\S/.test(chars[i])){if(seen===n)break;seen++}
    if(i<chars.length){t=node;at=chars.slice(0,i).join('').length;break}
  }
  const next=para.cloneNode(false), ppr=[...para.children].find(c=>c.localName==='pPr');
  if(ppr)next.append(ppr.cloneNode(true));
  const end=[...para.children].find(c=>c.localName==='endParaRPr');
  if(t){
    let run=t.parentNode;
    // the run is cut in two when the cut falls inside it
    const rpr=[...run.children].find(c=>c.localName==='rPr'), second=run.cloneNode(false);
    if(rpr)second.append(rpr.cloneNode(true));
    const tail=t.cloneNode(false);tail.textContent=t.textContent.slice(at);t.textContent=t.textContent.slice(0,at);
    for(const x of [t,tail])if(x.prefix==='w')x.setAttribute('xml:space','preserve');
    second.append(tail);while(t.nextSibling)second.append(t.nextSibling);
    run.after(second);
    // move this run and all after it, through a link if there is one
    let from=second;
    while(from.parentNode!==para){const outer=from.parentNode, half=outer.cloneNode(false);while(from.nextSibling)half.append(from.nextSibling);half.prepend(from);outer.after(half);from=half}
    while(from){const after=from.nextSibling;if(from!==end)next.append(from);from=after}
  }
  if(end)next.append(end.cloneNode(true));
  para.after(next);return next;
}
function space(doc,p,gap){
  const ns=p.namespaceURI, pre=p.prefix, make=n=>doc.createElementNS(ns,pre+':'+n);
  let ppr=[...p.children].find(c=>c.localName==='pPr');if(!ppr){ppr=make('pPr');p.prepend(ppr)}
  if(pre==='a'){
    [...ppr.children].filter(c=>c.localName==='lnSpc').forEach(c=>c.remove());
    const box=make('lnSpc'), pct=make('spcPct');pct.setAttribute('val',Math.round(gap*100000));box.append(pct);return ppr.prepend(box);
  }
  let s=[...ppr.children].find(c=>c.localName==='spacing');
  if(!s){s=make('spacing');ppr.insertBefore(s,[...ppr.children].find(c=>['ind','contextualSpacing','mirrorIndents','jc','textDirection','textAlignment','outlineLvl','rPr','sectPr','pPrChange'].includes(c.localName))||null)}
  s.setAttributeNS(ns,'w:line',Math.round(gap*240));s.setAttributeNS(ns,'w:lineRule','auto');
}
function aline(doc,p,al){
  const ns=p.namespaceURI, pre=p.prefix;
  let ppr=[...p.children].find(c=>c.localName==='pPr');if(!ppr){ppr=doc.createElementNS(ns,pre+':pPr');p.prepend(ppr)}
  if(pre==='a')return ppr.setAttribute('algn',{left:'l',center:'ctr',right:'r'}[al]);
  [...ppr.children].filter(c=>c.localName==='jc').forEach(c=>c.remove());
  const jc=doc.createElementNS(ns,'w:jc');jc.setAttributeNS(ns,'w:val',al);
  ppr.insertBefore(jc,[...ppr.children].find(c=>['textDirection','textAlignment','textboxTightWrap','outlineLvl','divId','cnfStyle','rPr','sectPr','pPrChange'].includes(c.localName))||null);
}
window.fileFormat={
  has:line=>line.dataset.al!==undefined||line.dataset.gap!==undefined||!!line.querySelector('[data-f]'),
  // texts are the pieces of this line in the file, in order
  write(doc,lines,texts){
    const marks=[], sizes=[];
    for(const line of lines){
      const walk=document.createTreeWalker(line,4);let n, count=0;
      while((n=walk.nextNode())){const f=chosenAt(n,line);for(const ch of n.data)if(/\S/.test(ch)){marks.push(f);count++}}
      sizes.push(count);
    }
    let para=texts[0];while(para&&para.localName!=='p')para=para.parentNode;
    if(!para)return;
    const touched=marks.some(f=>Object.keys(f).length);
    let at=0, last=marks[0]||{};
    for(const t of touched?texts:[]){
      const parts=[];
      for(const ch of t.textContent){
        if(/\S/.test(ch))last=marks[at++]||last;
        const key=JSON.stringify(last);
        if(parts.at(-1)?.key===key)parts.at(-1).text+=ch;else parts.push({key,f:last,text:ch});
      }
      if(!parts.some(x=>x.key!=='{}'))continue;
      const run=t.parentNode, kids=[...run.children].filter(c=>c.localName!=='rPr'), here=kids.indexOf(t);
      const rpr=[...run.children].find(c=>c.localName==='rPr');
      parts.forEach((part,i)=>{
        const copy=run.cloneNode(false), text=t.cloneNode(false);
        if(rpr)copy.append(rpr.cloneNode(true));
        text.textContent=part.text;if(t.prefix==='w')text.setAttribute('xml:space','preserve');
        // tabs and line breaks stay on their side of the text
        if(!i)copy.append(...kids.slice(0,here));
        copy.append(text);
        if(i===parts.length-1)copy.append(...kids.slice(here+1));
        style(doc,copy,part.f);run.before(copy);
      });
      run.remove();
    }
    // cut the paragraph where Enter was pressed, last cut first
    const paras=[para];
    for(let i=lines.length-1;i>0;i--)paras.splice(1,0,cut(doc,para,sizes.slice(0,i).reduce((a,b)=>a+b,0)));
    lines.forEach((line,i)=>{if(line.dataset.al!==undefined)aline(doc,paras[i],line.dataset.al);if(line.dataset.gap!==undefined)space(doc,paras[i],+line.dataset.gap)});
  },
};

// ---- the same boxes in the new-file editors ----
{
  const paper=$('paper'), bar=$('word').querySelector('.app-tools:not(.file-tools)');
  document.addEventListener('selectionchange',()=>{
    const s=getSelection();if(!s.rangeCount||!paper.contains(s.anchorNode))return;
    let n=s.anchorNode;if(n.nodeType!==1)n=n.parentElement;
    const css=getComputedStyle(n);
    showIn(bar.querySelector('.f-font'),css.fontFamily.split(',')[0].replace(/["']/g,'').trim());
    showIn(bar.querySelector('.f-size'),Math.round(parseFloat(css.fontSize)*.75));
  });
  const deckBar=$('slides').querySelector('.app-tools:not(.file-tools)'), redraw=slide;
  const sync=()=>{const s=deck[at_], k=pptBox.keys();showIn(deckBar.querySelector('.f-font'),s[k.font]||'Calibri');showIn(deckBar.querySelector('.f-size'),s[k.size]||k.start)};
  slide=function(){redraw();sync()};
  for(const f of ['sTitle','sBody'])$(f).addEventListener('focus',sync);
}
// ---- line gap while writing a new document ----
{
  const paper=$('paper'), bar=$('word').querySelector('.app-tools:not(.file-tools)'), dw=design.drawer($('word'));
  let range=null;
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&paper.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()});
  const BLOCK='p,div,li,h1,h2,h3,h4,blockquote';
  const set=n=>{
    if(!range)return say('Tap a line first.');
    const inside=node=>{const e=(node.nodeType===1?node:node.parentElement).closest(BLOCK);return e&&e!==paper&&paper.contains(e)};
    const s=getSelection();paper.focus();s.removeAllRanges();s.addRange(range);
    if(!inside(range.startContainer))document.execCommand('formatBlock',false,'div');
    const r=s.getRangeAt(0), own=(r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement).closest(BLOCK);
    const hit=[...paper.querySelectorAll(BLOCK)].filter(e=>r.intersectsNode(e)&&!e.querySelector(BLOCK));
    for(const e of hit.length?hit:[own])if(e&&e!==paper&&paper.contains(e)){e.dataset.gap=n;e.style.lineHeight=String(1.2*n)}
    dw.close();paper.dispatchEvent(new Event('input',{bubbles:true}));
  };
  bar.querySelector('[title="Align"]').after(tool(gapIcon(),'Line gap',()=>dw.open('Line gap',gapMenu(set)),'blank-only'));
}
// ---- close an opened file and go back to writing ----
for(const id of ['word','slides']){
  const sec=$(id), top=sec.querySelector('.app-top');
  top.querySelector('strong').after(el('button',{type:'button',className:'close-file',textContent:'✕ Close file',onclick:()=>sec.querySelector('.file-only[title="New"]').click()}));
}
// ---- a tool says its name: pointing at it, or pressing and holding on a phone ----
{
  const tip=el('div',{className:'app-tip hover',role:'tooltip',hidden:true});document.body.append(tip);
  const find=e=>e.target.closest?.('.app-tools .tb, .app-tools select, .box-bar .tb');
  let on=null, hold, held=false;
  const show=b=>{
    on=b;const name=b.title||b.dataset.tip;if(!name)return;
    b.dataset.tip=name;b.title='';tip.textContent=name;tip.hidden=false;
    const r=b.getBoundingClientRect();
    tip.style.top=(r.bottom+4+tip.offsetHeight>innerHeight?r.top-tip.offsetHeight-4:r.bottom+4)+'px';
    tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,r.left+r.width/2-tip.offsetWidth/2))+'px';
  };
  const hide=()=>{clearTimeout(hold);tip.hidden=true;if(on?.dataset.tip)on.title=on.dataset.tip;on=null};
  document.addEventListener('pointerover',e=>{const b=find(e);if(e.pointerType==='touch'||b===on)return;hide();if(b)show(b)});
  document.addEventListener('pointerdown',e=>{hide();held=false;const b=find(e);if(b&&e.pointerType==='touch')hold=setTimeout(()=>{held=true;show(b)},450)},true);
  for(const t of ['pointerup','pointercancel'])document.addEventListener(t,e=>{clearTimeout(hold);if(e.pointerType==='touch'&&on)setTimeout(hide,900)},true);
  // holding only reads the name, it does not use the tool
  document.addEventListener('click',e=>{if(held&&find(e)){e.preventDefault();e.stopImmediatePropagation();held=false}else if(on)hide()},true);
  addEventListener('scroll',hide,true);
}
}
