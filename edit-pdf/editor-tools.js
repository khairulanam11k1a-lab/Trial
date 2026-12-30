// Select, move, resize and re-edit what was added; several PDFs at once.
{
const el=(tag,props,...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const itemAt=(x,y,types)=>[...pages[cur].items].reverse().find(a=>{
  if(types&&!types.includes(a.type))return false;
  const [bx,by,w,h]=bounds(a);return x>=bx-6&&x<=bx+w+6&&y>=by-6&&y<=by+h+6;
});
// where a box of the page is on screen (the page may be turned)
function onScreen(a){
  const [x,y,w,h]=bounds(a), W=base.width, H=base.height, rot=pages[cur].rot, k=view.clientWidth/view.width;
  const map=([px,py])=>rot===90?[H-py,px]:rot===180?[W-px,H-py]:rot===270?[py,W-px]:[px,py];
  const [a1,b1]=map([x,y]), [a2,b2]=map([x+w,y+h]);
  return [view.offsetLeft+Math.min(a1,a2)*k,view.offsetTop+Math.min(b1,b2)*k,Math.abs(a2-a1)*k,Math.abs(b2-b1)*k];
}
const move=(a,dx,dy)=>{if(a.pts===undefined){a.x+=dx;a.y+=dy}else a.pts=a.pts.map(([px,py])=>[px+dx,py+dy])};
function grow(a,from,k){
  if(a.type==='text')a.size=Math.max(4,from.size*k);
  else if(a.type==='sign'){a.w=from.w*k;a.h=from.h*k;a.strokes=from.strokes.map(s=>s.map(([x,y])=>[x*k,y*k]))}
  else{const x0=Math.min(...from.pts.map(p=>p[0])), y0=Math.min(...from.pts.map(p=>p[1]));a.pts=from.pts.map(([x,y])=>[x0+(x-x0)*k,y0+(y-y0)*k])}
}
const drag=(node,onMove,onEnd)=>node.onpointerdown=e=>{
  e.preventDefault();e.stopPropagation();node.setPointerCapture(e.pointerId);
  let moved=false;const sx=e.clientX, sy=e.clientY;
  node.onpointermove=m=>{if(!moved&&Math.hypot(m.clientX-sx,m.clientY-sy)<4)return;moved=true;onMove(m,e)};
  node.onpointerup=node.onpointercancel=()=>{node.onpointermove=node.onpointerup=node.onpointercancel=null;onEnd?.(moved)};
};

// ---- the frame around the selected thing ----
const frameBox=el('div',{className:'pick',hidden:true});
const size=el('i',{className:'pick-size',title:'Drag to resize'});
const edit=el('button',{type:'button',textContent:'✎ Edit'});
const remove=el('button',{type:'button',textContent:'🗑',title:'Delete',ariaLabel:'Delete'});
const done=el('button',{type:'button',textContent:'✓',title:'Done',ariaLabel:'Done'});
const bar=el('span',{className:'pick-bar'},edit,remove,done);
frameBox.append(bar,size);
let chosenAt=0, tapped=0, shown=null;
const place=()=>{
  if(!sel||box||!base||!view||!pages[cur]?.items.includes(sel)){frameBox.hidden=true;shown=null;stage.classList.remove('picking');return}
  if(sel!==shown){shown=sel;chosenAt=Date.now()}
  if(frameBox.parentNode!==view.parentNode)view.parentNode.append(frameBox);
  const [x,y,w,h]=onScreen(sel);
  Object.assign(frameBox.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  bar.classList.toggle('below',y<44);edit.hidden=sel.type!=='text';frameBox.hidden=false;stage.classList.add('picking');
};
const drawn=draw;draw=function(...a){drawn(...a);place()};
const unselect=()=>{sel=null;draw()};
let last, was;
drag(frameBox,m=>{
  if(!was){keep();was=true;last=toBase({clientX:m.clientX,clientY:m.clientY})}
  const now=toBase(m);move(sel,now[0]-last[0],now[1]-last[1]);last=now;draw();
},moved=>{
  if(moved){was=false;if(sel.type==='white'||sel.type==='erase')sel.fill=around(sel);return draw()}
  // tap twice to let go of it
  const t=Date.now();if(t-tapped<350&&t-chosenAt>400)unselect();tapped=t;
});
drag(size,(m,start)=>{
  if(!was){keep();was=JSON.parse(JSON.stringify(sel))}
  const r=frameBox.getBoundingClientRect(), far=Math.hypot(start.clientX-r.left,start.clientY-r.top)||1;
  if(!start.base)start.base=far;
  grow(sel,was,Math.max(.25,Math.min(8,Math.hypot(m.clientX-r.left,m.clientY-r.top)/start.base)));draw();
},()=>{was=false;draw()});
for(const b of [edit,remove,done])b.onpointerdown=e=>e.stopPropagation();
done.onclick=unselect;
remove.onclick=()=>{keep();pages[cur].items=pages[cur].items.filter(a=>a!==sel);unselect()};
edit.onclick=()=>{
  const item=sel, [x,y]=onScreen(item), r=view.parentNode.getBoundingClientRect();
  sel=null;draw();typing({clientX:r.left+x,clientY:r.top+y},item,item.text,{target:item,orig:item.text});
};

// ---- a handle that moves the writing box while typing ----
const typed=typing;
typing=function(...args){
  typed(...args);
  const b=box, handle=el('i',{className:'type-move',textContent:'✥ Move',title:'Drag to move'});
  const put=()=>Object.assign(handle.style,{left:b.style.left,top:(parseFloat(b.style.top)-28)+'px'});
  b.parentNode.append(handle);put();b.handle=handle;b.shift=[0,0];
  let from;
  drag(handle,(m,start)=>{
    from||={left:parseFloat(b.style.left),top:parseFloat(b.style.top),at:toBase(start),shift:[...b.shift]};
    const now=toBase(m);b.shift=[from.shift[0]+now[0]-from.at[0],from.shift[1]+now[1]-from.at[1]];
    b.style.left=from.left+m.clientX-start.clientX+'px';b.style.top=from.top+m.clientY-start.clientY+'px';put();
  },()=>from=null);
};
const written=commit;
commit=function(){
  const b=box;if(!b)return;
  const [dx,dy]=b.shift||[0,0], P=pages[b.page], text=b.value.replace(/\s+$/,'');
  b.handle?.remove();
  let item=b.target;
  if(item){
    if(dx||dy||text!==b.orig){keep();item.text=text;item.x+=dx;item.y+=dy;if(!text)P.items.splice(P.items.indexOf(item),1)}
    box=null;b.remove();
  }else{
    if(dx||dy){b.data.x+=dx;b.data.y+=dy;if(b.cover)b.orig=null}
    const n=P.items.length;written();
    item=P.items.length>n?P.items[P.items.length-1]:null;
  }
  if(item?.text&&b.page===cur)sel=item;
  draw(b.page);
};

// ---- tapping the page ----
const pressed=stage.onpointerdown;let before={t:0};
const twice=e=>{const t=Date.now(), yes=t-before.t<350&&Math.hypot(e.clientX-before.x,e.clientY-before.y)<30;before={t:yes?0:t,x:e.clientX,y:e.clientY};return yes};
const goTo_=e=>{const i=+e.target.parentNode.dataset.i;if(i!==cur){sel=null;const old=cur;activate(i);draw(old)}return !!base};
stage.onpointerdown=e=>{
  if(e.target.tagName!=='CANVAS')return;
  if(box){e.preventDefault();return commit()}
  if(tool==='pan')return;
  if(['text','edit','move'].includes(tool)){
    if(!goTo_(e))return;
    const hit=itemAt(...toBase(e),tool==='move'?null:['text','sign']);
    if(hit){e.preventDefault();before={t:0};sel=hit;draw();return say('Drag to move. Pull the dot to resize. Tap twice to let go.')}
    // the first tap outside only lets go
    if(sel){e.preventDefault();return unselect()}
    if(tool==='move')return;
  }else sel=null;
  pressed(e);
};
// while scrolling, tap twice to select
stage.addEventListener('pointerup',e=>{
  if(tool!=='pan'||e.target.tagName!=='CANVAS'||!twice(e)||!goTo_(e))return;
  const hit=itemAt(...toBase(e));
  sel=hit&&hit!==sel?hit:null;draw();
});
for(const b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>stage.classList.toggle('penning',b.dataset.tool==='pen'));
addEventListener('resize',place);

// ---- several files ----
const docs=[];let at=0, busyAll=false;
const tabs=el('div',{id:'docTabs',hidden:true});stage.before(tabs);
const store=()=>{docs[at]={doc,bytes,name,pages,cur,history,future,sizes}};
const load=d=>({doc,bytes,name,pages,cur,history,future,sizes}=d);
const showTabs=()=>{
  tabs.hidden=docs.length<2;
  tabs.replaceChildren(...docs.map((d,i)=>el('span',{className:'doc-tab'+(i===at?' on':'')},
    el('button',{type:'button',textContent:d.name,onclick:()=>swap(i)}),
    el('button',{type:'button',textContent:'✕',ariaLabel:'Close '+d.name,onclick:()=>shut(i)}))),
    el('button',{type:'button',className:'primary',textContent:`Download all (${docs.length})`,onclick:all}));
};
const reveal=()=>{box=null;sel=null;cache=new Map();token++;layout();render_(cur);showTabs()};
function swap(i){if(i===at||busyAll)return;commit();sel=null;store();at=i;load(docs[i]);reveal()}
function shut(i){
  if(busyAll)return;commit();store();docs.splice(i,1);
  if(i<at)at--;at=Math.min(at,docs.length-1);load(docs[at]);reveal();
}
async function all(){
  if(busyAll)return;commit();sel=null;draw();store();busyAll=true;stage.style.pointerEvents='none';
  try{
    for(let i=0;i<docs.length;i++){
      load(docs[i]);say(`Creating file ${i+1} of ${docs.length}…`);
      await give((name||'document')+'-edited.pdf',new Blob([await build()],{type:'application/pdf'}));
    }
    say(`Done: ${docs.length} files.`);
  }catch(e){say('Could not create the files. Try again.')}
  load(docs[at]);busyAll=false;stage.style.pointerEvents='';
}
const one=open;let queue=Promise.resolve();
open=function(f){
  return queue=queue.catch(()=>{}).then(async()=>{
    if(!f||busyAll)return;
    commit();sel=null;if(docs.length)store();
    const ok=await one(f);
    if(ok){docs.push(null);at=docs.length-1;store();showTabs()}
    return ok;
  });
};
const several=e=>{for(const f of [...e.target.files])open(f);e.target.value=''};
for(const id of ['pick','file']){$(id).multiple=true;$(id).onchange=several}
}
