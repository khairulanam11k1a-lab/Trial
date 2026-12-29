// PowerPoint: the rest of the Home toolbar, shapes, undo, find, the slide show and the status bar.
{
const {el}=design, {tool,svg,letter,menu,sep}=wordTools;
const sec=$('slides'), tools=sec.querySelector('.app-tools'), card=$('card'), dw=design.drawer(sec);
const path=d=>{const s=el('span',{className:'ic'});s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;return s};
const file=()=>office.views.slides.file;
const now=()=>deck[at_];
const b='blank-only';

// ---- shapes ----
const layer=el('div',{className:'shapes'});card.append(layer);
let picked=-1;
const bar=el('div',{className:'box-bar',role:'toolbar',ariaLabel:'Shape tools',hidden:true});sec.append(bar);
const zoom=()=>card.getBoundingClientRect().width/720||1;
const placeBar=()=>{
  if(bar.hidden)return;
  const r=card.getBoundingClientRect(), stage=card.parentNode.getBoundingClientRect(), h=bar.offsetHeight;
  bar.style.top=(r.top-h-6>=stage.top?r.top-h-6:Math.min(r.bottom+6,innerHeight-h-4))+'px';
  bar.style.left=Math.max(4,Math.min(innerWidth-bar.offsetWidth-4,r.left+r.width/2-bar.offsetWidth/2))+'px';
};
const unpick=()=>{picked=-1;bar.hidden=true;[...layer.children].forEach(n=>n.classList.remove('on'))};
const shapeColor=(key,title)=>()=>{dw.at(bar.getBoundingClientRect());dw.open(title,design.colorBox(title,c=>{const h=now().shapes?.[picked];if(h){h[key]=c;slide()}}))};
const pickShape=n=>{
  pptBox.hide();picked=n;if(now().shapes[n]?.type!=='text')document.activeElement?.blur?.();
  [...layer.children].forEach((node,i)=>node.classList.toggle('on',i===n));
  const move=to=>()=>{const list=now().shapes, [h]=list.splice(picked,1);to?list.push(h):list.unshift(h);picked=to?list.length-1:0;slide()};
  bar.replaceChildren(
    tool('trash','Delete shape',()=>{now().shapes.splice(picked,1);unpick();slide()},'danger'),
    tool(path('M11 3l8 8-7 7-8-8zM4 10h15M20 15c1 2 2 3 2 4a2 2 0 11-4 0c0-1 1-2 2-4z'),'Shape fill',shapeColor('fill','Shape fill')),
    tool(path('M4 20h16M5 16l1-4 9-9 4 4-9 9z'),'Shape outline',shapeColor('line','Shape outline')),
    tool(path('M9 9h11v11H9zM4 4h11v5M4 4v11h5'),'Bring to front',move(true)),
    tool(path('M4 4h11v11H4zM15 9h5v11H9v-5'),'Send to back',move(false)));
  bar.hidden=false;placeBar();
};
const draw=()=>{
  layer.replaceChildren(...(now().shapes||[]).map((h,n)=>{
    const node=shapeNode(h), grip=el('i',{className:'grip'});node.append(grip);
    if(h.type==='text'){
      const area=el('textarea',{className:'tx',value:h.text||'',placeholder:'Type text',ariaLabel:'Text box'});
      area.style.cssText=node.querySelector('.tx').style.cssText;node.querySelector('.tx').replaceWith(area);
      area.onkeydown=keepList;area.oninput=()=>{h.text=area.value;clearTimeout(wait);wait=setTimeout(note,500)};
      node.append(el('i',{className:'mv',textContent:'✥'}));
    }
    if(n===picked)node.classList.add('on');
    node.onpointerdown=e=>{
      e.stopPropagation();
      if(e.target.tagName==='TEXTAREA'){pickShape(n);return}
      e.preventDefault();
      const size=e.target===grip, start={x:e.clientX,y:e.clientY,...h}, k=zoom();
      pickShape(n);const live=layer.children[n];live.setPointerCapture(e.pointerId);
      live.onpointermove=m=>{
        const dx=(m.clientX-start.x)/k, dy=(m.clientY-start.y)/k;
        if(size){h.w=Math.max(20,Math.min(720-h.x,start.w+dx));h.h=Math.max(12,Math.min(405-h.y,start.h+dy))}
        else{h.x=Math.max(0,Math.min(720-h.w,start.x0+dx));h.y=Math.max(0,Math.min(405-h.h,start.y0+dy))}
        Object.assign(live.style,{left:h.x+'px',top:h.y+'px',width:h.w+'px',height:h.h+'px'});
      };
      start.x0=h.x;start.y0=h.y;start.x=e.clientX;start.y=e.clientY;
      live.onpointerup=live.onpointercancel=()=>{live.onpointermove=null;slide()};
    };
    return node;
  }));
};
window.pickedText=()=>{const h=now().shapes?.[picked];return h?.type==='text'?h:null};
const putBox=(h,edit)=>{
  const list=now().shapes||=[], step=list.length%5*16;
  list.push({x:240+step,y:150+step,...h});dw.close();picked=list.length-1;slide();pickShape(picked);
  if(edit)layer.children[picked].querySelector('textarea').focus();
};
const addShape=type=>{
  const list=now().shapes||=[], step=list.length%5*16;
  list.push({type,x:280+step,y:150+step,w:160,h:type==='line'?24:110,fill:type==='line'?'':'#d6246e',line:type==='line'?'#111111':''});
  dw.close();picked=list.length-1;slide();pickShape(picked);
};
const shapeMenu=()=>dw.open('Shapes',menu(Object.entries(SHAPES).map(([type,[name,d]])=>{
  const s=el('span',{className:'ic'});s.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true" style="stroke-width:7">${d}</svg>`;return [s,name,()=>addShape(type)];
})));

// ---- undo and redo: a copy is kept whenever the slides have changed ----
const copy=()=>({at:at_,deck:deck.map(s=>({...s,shapes:s.shapes?.map(h=>({...h}))}))});
const same=(a,b)=>a.length===b.length&&a.every((s,i)=>{const t=b[i];return [...new Set([...Object.keys(s),...Object.keys(t)])].every(k=>k==='job'||(k==='shapes'||k==='tpos'||k==='bpos'?JSON.stringify(s[k]||null)===JSON.stringify(t[k]||null):s[k]===t[k]))});
const past=[], future=[];
let last=copy(), jumping=false, wait;
const note=()=>{
  if(jumping)return;
  if(same(last.deck,deck)){last.at=at_;return}
  past.push(last);if(past.length>40)past.shift();future.length=0;last=copy();
};
const jump=(a,z,what)=>()=>{
  clearTimeout(wait);note();
  const to=a.pop();if(!to)return say('Nothing to '+what+'.');
  z.push(copy());jumping=true;unpick();pptBox.hide();
  deck=to.deck.map(s=>({...s,shapes:s.shapes?.map(h=>({...h}))}));at_=Math.min(to.at,deck.length-1);slide();
  last=copy();jumping=false;
};
const undo=jump(past,future,'undo'), redo=(()=>{const go=()=>{const to=future.pop();if(!to)return say('Nothing to redo.');past.push(copy());jumping=true;unpick();pptBox.hide();deck=to.deck.map(s=>({...s,shapes:s.shapes?.map(h=>({...h}))}));at_=Math.min(to.at,deck.length-1);slide();last=copy();jumping=false};return go})();
for(const f of ['sTitle','sBody'])$(f).addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(note,500)});

// ---- lists in the text box ----
const list=numbered=>()=>{
  const h=pickedText(), s=now(), key=h?'text':'body', box=h||s;
  if(!h&&s.noBody)return say('Tap a text box first.');
  const lines=(box[key]||'').split('\n'), mark=numbered?/^\d+\. /:/^• /;
  const off=lines.every(l=>mark.test(l));
  box[key]=lines.map((l,n)=>{const bare=l.replace(/^(•|\d+\.) /,'');return off?bare:(numbered?n+1+'. ':'• ')+bare}).join('\n');
  slide();
};
// Enter keeps the list going
const keepList=e=>{
  if(e.key!=='Enter')return;
  const t=e.target, before=t.value.slice(0,t.selectionStart), line=before.slice(before.lastIndexOf('\n')+1), m=line.match(/^(?:(•)|(\d+)\.) /);
  if(!m)return;
  e.preventDefault();t.setRangeText('\n'+(m[1]?'• ':+m[2]+1+'. '),t.selectionStart,t.selectionEnd,'end');t.dispatchEvent(new Event('input'));
};
$('sBody').addEventListener('keydown',keepList);

// ---- layout, spacing, find ----
const layout=(noTitle,noBody)=>()=>{const s=now();Object.assign(s,{noTitle,noBody});if(noTitle)s.title='';if(noBody)s.body='';pptBox.hide();dw.close();slide()};
const LAYOUTS=[['M3 4h18v16H3zM6 8h12M6 12h12v5H6z','Heading and text',false,false],['M3 4h18v16H3zM6 10h12','Heading only',false,true],['M3 4h18v16H3zM6 8h12v9H6z','Text only',true,false],['M3 4h18v16H3z','Blank',true,true]];
const find=el('input',{type:'search',placeholder:'Find in slides',ariaLabel:'Find in slides',enterKeyHint:'search'});
let found=-1;
const next=()=>{
  const q=find.value.toLowerCase();if(!q)return;
  const hits=deck.flatMap((s,i)=>['title','body'].filter(k=>(s[k]||'').toLowerCase().includes(q)).map(k=>[i,k]));
  if(!hits.length)return say('Not found.');
  found=(found+1)%hits.length;const [i,k]=hits[found];at_=i;slide();
  const box=$(k==='title'?'sTitle':'sBody'), p=box.value.toLowerCase().indexOf(q);box.focus();box.setSelectionRange(p,p+q.length);
};
find.oninput=()=>found=-1;
find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();next()}};

// ---- the slide show ----
const show=el('div',{className:'ppt-show',hidden:true});sec.append(show);
let page=0;
const pages=()=>file()?[...office.views.slides.page.querySelectorAll('.pptx-preview-slide-wrapper')]:deck;
const paintShow=()=>{
  const all=pages();page=Math.max(0,Math.min(all.length-1,page));
  const node=file()?all[page].cloneNode(true):drawnSlide(all[page]);
  if(file()){node.classList.remove('off');node.removeAttribute('contenteditable');node.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'))}
  const w=file()?960:720, h=file()?all[page].offsetHeight||540:405;
  const holder=el('div',{className:'ppt-page'},node);holder.inert=true;
  holder.style.zoom=Math.min(innerWidth/w,(innerHeight-60)/h);
  show.replaceChildren(holder,el('div',{className:'ppt-nav'},
    el('button',{type:'button',textContent:'‹',ariaLabel:'Previous slide',onclick:e=>{e.stopPropagation();page--;paintShow()}}),
    el('span',{textContent:`${page+1} / ${all.length}`}),
    el('button',{type:'button',textContent:'›',ariaLabel:'Next slide',onclick:e=>{e.stopPropagation();page++;paintShow()}}),
    el('button',{type:'button',textContent:'✕',ariaLabel:'End show',onclick:e=>{e.stopPropagation();end()}})));
};
const end=()=>show.hidden=true;
const present=()=>{dw.close();unpick();pptBox.hide();page=file()?[...document.querySelectorAll('.app-thumbs .th')].findIndex(n=>n.classList.contains('on')):at_;show.hidden=false;paintShow()};
show.onclick=()=>{if(page>=pages().length-1)end();else{page++;paintShow()}};
addEventListener('keydown',e=>{
  if(show.hidden)return;
  if(e.key==='Escape')end();else if(['ArrowRight',' ','Enter','PageDown'].includes(e.key)){e.preventDefault();page++;paintShow()}else if(['ArrowLeft','PageUp'].includes(e.key)){page--;paintShow()}
});

// ---- the status bar ----
const count=el('span',{}), percent=el('output',{textContent:'100%'});
const slider=el('input',{type:'range',min:50,max:200,step:10,value:100,ariaLabel:'Zoom',oninput:e=>{window.slideZoom=e.target.value/100;percent.textContent=e.target.value+'%';fitSlide();office.views.slides.fit();placeBar()}});
const status=el('div',{className:'app-status'},count,el('span',{className:'grow'}),el('div',{className:'zoom blank-only'},slider,percent),el('button',{type:'button',textContent:'▶ Present',onclick:present}));
sec.append(status);
const tally=()=>{const all=sec.querySelectorAll('.app-thumbs .th:not(.add)'), on=[...all].findIndex(n=>n.classList.contains('on'));count.textContent=`Slide ${Math.max(0,on)+1} of ${all.length||1}`};
new MutationObserver(tally).observe(sec.querySelector('.app-thumbs'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});

const base=slide;slide=function(){if(picked>=(now().shapes?.length||0))unpick();draw();base();note();placeBar();tally()};
document.addEventListener('pointerdown',e=>{if(picked>=0&&!e.target.closest('.shape,.box-bar,.app-pop,.app-tools'))unpick()},true);
$('sOpen').addEventListener('change',()=>{past.length=0;future.length=0;unpick()},true);
new ResizeObserver(placeBar).observe(card.parentNode);

// ---- the toolbar, in the order of the desktop app ----
const get=name=>tools.querySelector(`[title="${name}"]`);
const select=(name,options,first,fn,cls)=>{const s=el('select',{className:b+' '+cls,ariaLabel:name,title:name,onchange:()=>fn(s.value)},...options.map(([v,t])=>new Option(t,v)));s.value=first;return s};
const font=select('Font',['Calibri','Arial','Times New Roman','Georgia','Verdana','Courier New'].map(f=>[f,f]),'Calibri',v=>pptBox.set('font',v),'f-font');
const fsize=select('Size',[12,14,16,18,20,24,28,30,32,36,40,44,48].map(n=>[n,n]),18,v=>pptBox.set('size',+v),'f-size');
for(const f of ['sTitle','sBody'])$(f).addEventListener('focus',()=>{const t=f==='sTitle';pptBox.pick(t?'title':'body');const s=now();font.value=(t?s.tfont:s.font)||'Calibri';fsize.value=(t?s.tsize||30:s.size||18)});
const [open,newSlide,del,picture,nopic]=['Open','New slide','Delete','Picture','No picture'].map(get);
const keepNames=['Add box','Larger text','Smaller text','Bold','Italic','Align','Text color','Background color','Background picture'];
const [addBox,larger,smaller,bold,italic,align,textColor,bgColor,bgPic]=keepNames.map(get);
const rest=[...tools.querySelectorAll('.tb')].filter(n=>['Smaller','Bigger','New'].includes(n.title));
del.title='Delete slide';del.ariaLabel='Delete slide';
nopic.hidden=true;sec.append(nopic);
picture.title=picture.ariaLabel='Add picture';
const addText=tool(path('M4 6V4h12v2M10 4v13M7 17h6M19 15v6M16 18h6'),'Add text',()=>putBox({type:'text',w:240,h:60,text:'',size:20},true),b);
// a picture goes into its own box, which can be moved and resized
$('sPic').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const d=await openPdf(new Blob([await fromPhoto(f)])), c=(await render(await d.getPage(1),2)).c;
  const k=Math.min(320/c.width,260/c.height);
  putBox({type:'pic',src:c.toDataURL('image/jpeg',.85),w:Math.round(c.width*k),h:Math.round(c.height*k)});
};
// heading and text boxes get the same two handles
const mv=el('i',{className:'ph mv',textContent:'✥',hidden:true}), rs=el('i',{className:'ph rs',hidden:true});card.append(mv,rs);
let which='body';
const boxBar=()=>sec.querySelector('.box-bar[aria-label="Box tools"]');
const boxOf=()=>$(which==='title'?'sTitle':'sBody');
const grips=()=>{
  const t=boxOf(), off=boxBar().hidden||t.hidden;mv.hidden=rs.hidden=off;if(off)return;
  Object.assign(mv.style,{left:Math.max(0,t.offsetLeft-12)+'px',top:Math.max(0,t.offsetTop-12)+'px'});
  Object.assign(rs.style,{left:Math.min(696,t.offsetLeft+t.offsetWidth-12)+'px',top:Math.min(381,t.offsetTop+t.offsetHeight-12)+'px'});
};
for(const handle of [mv,rs])handle.onpointerdown=e=>{
  e.preventDefault();e.stopPropagation();handle.setPointerCapture(e.pointerId);
  const t=boxOf(), key=which==='title'?'tpos':'bpos', k=zoom(), from={x:e.clientX,y:e.clientY,l:t.offsetLeft,t:t.offsetTop,w:t.offsetWidth,h:t.offsetHeight};
  handle.onpointermove=m=>{
    const dx=(m.clientX-from.x)/k, dy=(m.clientY-from.y)/k, at={x:from.l,y:from.t,w:from.w,h:from.h};
    if(handle===rs){at.w=Math.max(60,Math.min(720-at.x,from.w+dx));at.h=Math.max(30,Math.min(405-at.y,from.h+dy))}
    else{at.x=Math.max(0,Math.min(720-at.w,from.l+dx));at.y=Math.max(0,Math.min(405-at.h,from.t+dy))}
    now()[key]=at;Object.assign(t.style,{left:at.x+'px',top:at.y+'px',width:at.w+'px',height:at.h+'px'});grips();
  };
  handle.onpointerup=handle.onpointercancel=()=>{handle.onpointermove=null;slide()};
};
for(const [f,name] of [['sTitle','title'],['sBody','body']])$(f).addEventListener('focus',()=>{which=name;unpick();grips()});
new MutationObserver(grips).observe(boxBar(),{attributes:true,attributeFilter:['hidden']});
// text colour of an added box
textColor.addEventListener('click',e=>{const h=pickedText();if(!h)return;e.stopImmediatePropagation();dw.open('Text color',design.colorBox('Text color',c=>{h.color=c||'';slide()}))},true);
const drop=(icon,name,fn)=>tool(el('span',{className:'two'},icon,letter('▾')),name,fn,b);
tools.replaceChildren(open,
  tool(path('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'),'Undo',undo,b),tool(path('M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3'),'Redo',redo,b),del,sep(b),
  newSlide,drop(path('M3 4h18v16H3zM3 9h18M10 9v11'),'Layout',()=>dw.open('Layout',menu(LAYOUTS.map(([d,name,t,bd])=>[path(d),name,layout(t,bd)])))),addText,picture,sep(b),
  font,fsize,larger,smaller,bold,italic,tool(letter('U','k-u'),'Underline',()=>pptBox.flip('under'),b),
  tool('mark','Highlight',()=>dw.open('Highlight',design.colorBox('Highlight',c=>pptBox.set('mark',c))),b),textColor,sep(b),
  tool('ul','Bullets',list(false),b),tool('ol','Numbering',list(true),b),align,
  drop(path('M11 6h9M11 12h9M11 18h9M5 5v14M3 7l2-2 2 2M3 17l2 2 2-2'),'Line gap',()=>dw.open('Line gap',menu([1,1.15,1.5,2].map(n=>[letter('↕'),String(n),()=>{(pickedText()||now()).spacing=n===1?0:n;dw.close();slide()}])))),sep(b),
  drop(path('M4 4h9v9H4zM15.5 10a5.5 5.5 0 11-5.5 5.5'),'Shapes',shapeMenu),bgColor,bgPic,sep(b),
  tool(svg('find'),'Find',()=>dw.open('Find',el('div',{className:'pn-row'},find,el('button',{type:'button',textContent:'Next',onclick:next}))),b),
  tool(path('M3 4h18M5 4v11h14V4M12 15v5M8 20h8M10 7l5 3-5 3z'),'Present',present),...rest);
const redrawn=slide;slide=function(){redrawn();grips()};
slide();past.length=0;last=copy();
}
