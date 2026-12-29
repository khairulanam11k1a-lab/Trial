// PDF editor: pages, tools, undo, saving
const $=id=>document.getElementById(id), stage=$('stage'), ctx=document.createElement('canvas').getContext('2d');
let view=null, sheets=[], sizes=[], cache=new Map(), watcher=null;
const S=1.5, FONT='"Noto Sans Bengali",sans-serif';
let doc, bytes, name='', pages=[], cur=0, tool='pan', sel=null, drag=null, lines=[], history=[], future=[], spare=[], base, box=null, downloads=null, token=0;
const say=t=>$('msg').textContent=t;
let picked=false;$('color').addEventListener('input',()=>picked=true);
(async()=>{downloads=window.claude?.use?await window.claude.use('downloads'):null})();

const trail=[];
function show(v,isBack){const from=document.body.dataset.view;if(!isBack&&from!==v)trail.push(from);['trPanel','opts','splitter','filler','signing','result'].forEach(i=>$(i).hidden=true);document.body.dataset.view=v;scrollTo(0,0);if(v==='edit')dispatchEvent(new Event('scroll'))}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{commit();say('');show(b.dataset.go)});
// Back closes an open panel first, then returns to the previous screen
const PANELS=['trPanel','opts','splitter','filler','signing','result'];
function goBack(){
  commit();say('');
  const open_=PANELS.filter(i=>!$(i).hidden);
  if(open_.length&&document.body.dataset.view!=='tool')return open_.forEach(i=>$(i).hidden=true);
  show(trail.pop()||'home',true);
}
$('navBack').onclick=goBack;
const backState=new MutationObserver(()=>$('navBack').hidden=document.body.dataset.view==='home'&&PANELS.every(i=>$(i).hidden));
backState.observe(document.body,{attributes:true,attributeFilter:['data-view']});
PANELS.forEach(i=>backState.observe($(i),{attributes:true,attributeFilter:['hidden']}));
// swipe right from the left edge of the screen
let swipe=null;
addEventListener('touchstart',e=>{const t=e.touches[0];swipe=e.touches.length===1&&t.clientX<32&&!e.target.closest('#pad,#vBox,.drawing')?[t.clientX,t.clientY]:null},{passive:true});
addEventListener('touchend',e=>{
  if(!swipe)return;
  const t=e.changedTouches[0], dx=t.clientX-swipe[0], dy=Math.abs(t.clientY-swipe[1]);swipe=null;
  if(dx>70&&dy<60&&!$('navBack').hidden)goBack();
},{passive:true});
async function fromPhoto(f){
  const url=URL.createObjectURL(f), im=new Image();
  try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
  const q=Math.min(1,2500/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas');
  c.width=im.naturalWidth*q;c.height=im.naturalHeight*q;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
  const d=await PDFLib.PDFDocument.create(), img=await d.embedJpg(c.toDataURL('image/jpeg',.9));
  const w=595, h=w*c.height/c.width;
  d.addPage([w,h]).drawImage(img,{x:0,y:0,width:w,height:h});
  return d.save();
}
const MAX=100*1024*1024;
async function open(f){
  if(!f)return;
  if(f.size>MAX){say('Too large. The limit is 100 MB.');return}
  say('Opening…');
  try{
    const photo=f.type.startsWith('image/')||/\.(jpe?g|png|heic|webp|gif)$/i.test(f.name);
    const b=photo?await fromPhoto(f):new Uint8Array(await f.arrayBuffer());
    const d=await pdfjsLib.getDocument({data:b.slice()}).promise;
    await PDFLib.PDFDocument.load(b.slice());
    bytes=b;doc=d;name=f.name.replace(/\.pdf$/i,'');
    pages=Array.from({length:d.numPages},(_,i)=>({src:i,rot:0,items:[]}));
    cur=0;history=[];future=[];box?.remove();box=null;cache=new Map();sizes=[];sel=null;drag=null;token++;
    for(let i=1;i<=d.numPages;i++){const v=(await d.getPage(i)).getViewport({scale:S});sizes.push([Math.floor(v.width),Math.floor(v.height)])}
    $('back').hidden=false;$('stage').hidden=false;show('edit');$('tools').hidden=false;$('save').disabled=false;
    layout();await render_(0);say('Pick a tool, then tap or drag on the page.');return true;
  }catch(e){say(/encrypt|password/i.test(e.name+e.message)?'This PDF has a password. Use Tools → Unlock PDF first.':'Couldn\'t open the file. Is it a valid PDF or photo?')}
}
// every page is stacked; a page is drawn when it scrolls near the screen
function layout(){
  watcher?.disconnect();stage.textContent='';
  watcher=new IntersectionObserver(es=>es.forEach(e=>{
    const i=+e.target.dataset.i, s=sheets[i];if(!s)return;
    s.near=e.isIntersecting;
    if(s.near)render_(i);else if(i!==cur&&sheets.length>8)unload(i);
  }),{rootMargin:'900px 0px'});
  sheets=pages.map((P,i)=>{
    const el=document.createElement('div');el.className='sheet';el.dataset.i=i;
    const cv=document.createElement('canvas');cv.setAttribute('aria-label','Page '+(i+1));el.append(cv);stage.append(el);
    return {el,cv,src:P.src};
  });
  sheets.forEach((s,i)=>{shape(i);if(cache.has(s.src))draw(i);watcher.observe(s.el)});
  cur=Math.min(cur,pages.length-1);activate(cur);
}
function shape(i){
  const s=sheets[i], [w,h]=sizes[pages[i].src], side=pages[i].rot%180;
  s.cv.style.width=(side?h:w)+'px';
  if(!cache.has(s.src)){s.cv.width=Math.ceil((side?h:w)/20);s.cv.height=Math.ceil((side?w:h)/20)}
}
function unload(i){
  const s=sheets[i];if(!cache.has(s.src))return;
  cache.delete(s.src);shape(i);if(view===s.cv){base=null;lines=[]}
}
const pending=new Map();
async function render_(i){
  const src=sheets[i]?.src, t=token;
  if(src===undefined)return;
  if(!cache.has(src)){
    if(!pending.has(t+':'+src))pending.set(t+':'+src,(async()=>{
      const p=await doc.getPage(src+1), v=p.getViewport({scale:S});
      const c=document.createElement('canvas');c.width=v.width;c.height=v.height;
      await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;
      const found=await readLines(p,v);
      if(t===token)cache.set(src,{base:c,lines:found});
    })().finally(()=>pending.delete(t+':'+src)));
    await pending.get(t+':'+src);
  }
  const k=sheets.findIndex(s=>s.src===src);
  if(t===token&&k>=0){draw(k);if(k===cur)activate(k)}
}
function activate(i){
  cur=i;view=sheets[i]?.cv||null;
  const c=cache.get(sheets[i]?.src);base=c?.base||null;lines=c?.lines||[];
  status();
}
function status(){
  $('num').textContent=` ${cur+1} / ${pages.length} `;
  $('prev').disabled=!cur;$('next').disabled=cur>=pages.length-1;$('drop').disabled=pages.length<2;
  $('del').disabled=!sel;$('undo').disabled=!history.length;$('redo').disabled=!future.length;
}
// the page in the middle of the screen is the current one
let ticking=false;
addEventListener('scroll',()=>{
  if(ticking)return;ticking=true;
  requestAnimationFrame(()=>{
    ticking=false;
    if(document.body.dataset.view!=='edit'||box||sel||drag||!$('signing').hidden)return;
    const mid=(innerHeight+document.querySelector('header').offsetHeight)/2;
    let best=cur, far=Infinity;
    sheets.forEach((s,i)=>{const r=s.el.getBoundingClientRect(), d=r.top<=mid&&r.bottom>=mid?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));if(d<far){far=d;best=i}});
    if(best!==cur)activate(best);
  });
},{passive:true});
const goTo=n=>{const el=sheets[n].el;scrollTo(0,scrollY+el.getBoundingClientRect().top-document.querySelector('header').offsetHeight-8)};
async function readLines(p,v){
  const tc=await p.getTextContent(), out=[];
  for(const it of tc.items){
    if(!it.str)continue;
    const m=pdfjsLib.Util.transform(v.transform,it.transform), h=Math.hypot(m[2],m[3]), ang=Math.atan2(m[1],m[0]), w=it.width*v.scale;
    const c=Math.cos(ang), s=Math.sin(ang), l=out[out.length-1];
    if(l&&l.font===it.fontName&&Math.abs(l.ang-ang)<.01&&Math.abs(l.h-h)<1){
      const along=(m[4]-l.x)*c+(m[5]-l.y)*s, off=(m[5]-l.y)*c-(m[4]-l.x)*s;
      if(Math.abs(off)<h*.3&&along-l.w<h&&along>=l.w-h){l.text+=it.str;l.w=Math.max(l.w,along+w);continue}
    }
    if(!it.str.trim())continue;
    let font='';try{font=p.commonObjs.get(it.fontName).name}catch(e){}
    out.push({text:it.str,x:m[4],y:m[5],w,h,ang,font:it.fontName,family:tc.styles[it.fontName]?.fontFamily||'sans-serif',bold:/bold|black|heavy/i.test(font)});
  }
  return out;
}
// background = most common colour under the line, ink = the colour furthest from it
function colours(pts){
  const [x,y,w,h]=bounds({pts}).map(Math.round), d=base.getContext('2d').getImageData(x,y,Math.max(1,w),Math.max(1,h)).data, n={};
  for(let i=0;i<d.length;i+=4){const k=d[i]+','+d[i+1]+','+d[i+2];n[k]=(n[k]||0)+1}
  const all=Object.keys(n), bg=all.reduce((a,b)=>n[b]>n[a]?b:a).split(',').map(Number);
  let ink=bg, far=0;
  for(const k of all){const c=k.split(',').map(Number), q=c.reduce((t,v,i)=>t+Math.abs(v-bg[i]),0);if(q>far){far=q;ink=c}}
  const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
  return {fill:hex(bg),ink:hex(ink)};
}
function typing(e,data,value,extra){
  const r=view.getBoundingClientRect(), k=r.width/view.width;
  box=document.createElement('textarea');box.page=cur;box.id='typing';box.value=value;box.data=data;Object.assign(box,extra);
  box.style.left=Math.max(0,Math.min(e.clientX-r.left,r.width-160))+'px';box.style.top=(e.clientY-r.top)+'px';
  box.style.fontSize=Math.max(16,data.size*S*k)+'px';
  view.parentNode.append(box);box.focus();box.onblur=commit;
  say('Type, then tap outside the box.');
}
function editAt(e,x,y){
  const P=pages[cur], inside=a=>{const [bx,by,w,h]=bounds(a);return x>=bx-4&&x<=bx+w+4&&y>=by-4&&y<=by+h+4};
  const mine=[...P.items].reverse().find(a=>a.type==='text'&&inside(a));
  if(mine)return typing(e,mine,mine.text,{target:mine,orig:mine.text});
  for(const l of lines){
    const c=Math.cos(l.ang), s=Math.sin(l.ang), at=(u,d)=>[l.x+u*c-d*s,l.y+u*s+d*c];
    const corners=[at(-1,-l.h),at(l.w+1,-l.h),at(-1,l.h*.3),at(l.w+1,l.h*.3)];
    const [bx,by,w,h]=bounds({pts:corners});
    if(!inside({pts:corners}))continue;
    const col=colours(corners), size=l.h/S, style=(l.bold?'bold ':''), family=l.family+', '+FONT;
    ctx.font=style+l.h+'px '+family;
    const sx=Math.min(1.5,Math.max(.6,l.w/(ctx.measureText(l.text).width||l.w)));
    const [ax,ay]=at(0,-l.h);
    return typing(e,{type:'text',x:ax,y:ay,r:-l.ang*180/Math.PI,size,color:picked?$('color').value:col.ink,style,family,sx,low:true},l.text,
      {orig:l.text,cover:{type:'white',fill:col.fill,pts:[[bx,by],[bx+w,by+h]]}});
  }
  say('No editable text here. Scanned pages and photos have none: use Whiteout, then Add text.');
}
// the most common colour just around a box, so covering it blends into the page
function around(a){
  const [x,y,w,h]=bounds(a).map(Math.round), x0=Math.max(0,x-3), y0=Math.max(0,y-3), x1=Math.min(base.width,x+w+3), y1=Math.min(base.height,y+h+3);
  if(x1<=x0||y1<=y0)return '#ffffff';
  const g=base.getContext('2d'), n={}, W=x1-x0, H=y1-y0;
  for(const [sx,sy,sw,sh] of [[x0,y0,W,3],[x0,Math.max(0,y1-3),W,3],[x0,y0,3,H],[Math.max(0,x1-3),y0,3,H]]){
    const d=g.getImageData(sx,sy,Math.min(sw,base.width-sx),Math.min(sh,base.height-sy)).data;
    for(let i=0;i<d.length;i+=4){const k=d[i]+','+d[i+1]+','+d[i+2];n[k]=(n[k]||0)+1}
  }
  return `rgb(${Object.keys(n).reduce((p,q)=>n[q]>n[p]?q:p)})`;
}
// base-frame <-> screen-frame for the user's extra rotation
function frame(g,rot,w,h){
  if(rot===90)g.transform(0,1,-1,0,h,0);
  if(rot===180)g.transform(-1,0,0,-1,w,h);
  if(rot===270)g.transform(0,-1,1,0,0,w);
}
function paint(g,a){
  g.save();
  if(a.type==='sign'){
    g.translate(a.x,a.y);g.rotate(-a.r*Math.PI/180);
    g.strokeStyle=a.color;g.lineWidth=2*S;g.lineCap=g.lineJoin='round';
    for(const s of a.strokes){g.beginPath();s.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()}
  }else if(a.type==='text'){
    g.translate(a.x,a.y);g.rotate(-a.r*Math.PI/180);
    g.fillStyle=a.color;g.font=(a.style||'')+a.size*S+'px '+(a.family||FONT);g.textBaseline=a.low?'alphabetic':'top';g.scale(a.sx||1,1);
    a.text.split('\n').forEach((l,i)=>g.fillText(l,0,i*a.size*S*1.4+a.size*S*(a.low?1:.15)));
  }else if(a.type==='pen'){
    g.strokeStyle=a.color;g.lineWidth=2.5*S;g.lineCap=g.lineJoin='round';g.beginPath();
    a.pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();
  }else{
    g.fillStyle=a.type==='white'||a.type==='erase'?a.fill||'#fff':'rgba(255,221,0,.38)';
    g.fillRect(...bounds(a));
  }
  g.restore();
}
function bounds(a){
  let pts=a.pts;
  if(a.type==='text'||a.type==='sign'){
    ctx.font=(a.style||'')+a.size*S+'px '+(a.family||FONT);
    const l=(a.text||'').split('\n'), w=a.w??Math.max(...l.map(s=>ctx.measureText(s).width))*(a.sx||1), h=a.h??l.length*a.size*S*1.4;
    const c=Math.cos(-a.r*Math.PI/180), s=Math.sin(-a.r*Math.PI/180);
    pts=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>[a.x+x*c-y*s,a.y+x*s+y*c]);
  }
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]), x=Math.min(...xs), y=Math.min(...ys);
  return [x,y,Math.max(...xs)-x,Math.max(...ys)-y];
}
function draw(i=cur){
  const s=sheets[i], c=s&&cache.get(s.src);
  if(i===cur)status();
  if(!c)return;
  const P=pages[i], b=c.base, side=P.rot%180, g=s.cv.getContext('2d');
  s.cv.width=side?b.height:b.width;s.cv.height=side?b.width:b.height;
  g.save();frame(g,P.rot,b.width,b.height);
  g.drawImage(b,0,0);P.items.forEach(a=>paint(g,a));
  if(sel&&i===cur){g.strokeStyle='#5563e8';g.lineWidth=2;g.setLineDash([6,4]);g.strokeRect(...bounds(sel))}
  g.restore();
}
const snap=()=>({cur,pages:JSON.stringify(pages)});
function keep(){spare=future;future=[];history.push(snap());if(history.length>50)history.shift()}
function toBase(e){
  const r=view.getBoundingClientRect(), x=(e.clientX-r.left)*view.width/r.width, y=(e.clientY-r.top)*view.height/r.height;
  const m=new DOMMatrix(), rot=pages[cur].rot, w=base.width, h=base.height;
  const t=rot===90?[0,1,-1,0,h,0]:rot===180?[-1,0,0,-1,w,h]:rot===270?[0,-1,1,0,0,w]:[1,0,0,1,0,0];
  const p=new DOMMatrix(t).inverse().transformPoint({x,y});
  return [p.x,p.y];
}
function commit(){
  if(!box)return;
  const b=box;box=null;
  const text=b.value.replace(/\s+$/,''), P=pages[b.page];
  if(b.target){
    if(text!==b.orig){keep();if(text)b.target.text=text;else P.items.splice(P.items.indexOf(b.target),1)}
  }else if(b.cover){
    if(text!==b.orig){keep();P.items.push(b.cover);if(text)P.items.push({...b.data,text})}
  }else if(text){keep();P.items.push({...b.data,text})}
  b.remove();draw(b.page);
}
stage.onpointerdown=e=>{
  if(tool==='pan'||e.target.tagName!=='CANVAS')return;
  e.preventDefault();
  if(box){commit();return}
  const i=+e.target.parentNode.dataset.i;
  if(i!==cur){const old=cur, had=sel;sel=null;activate(i);if(had)draw(old)}
  if(!base)return;
  const [x,y]=toBase(e), P=pages[cur], color=$('color').value;
  if(tool==='edit')return editAt(e,x,y);
  if(tool==='text')return typing(e,{type:'text',x,y,r:P.rot,size:+$('size').value,color},'');
  view.setPointerCapture(e.pointerId);
  if(tool==='move'){
    sel=[...P.items].reverse().find(a=>{const [bx,by,w,h]=bounds(a);return x>=bx-6&&x<=bx+w+6&&y>=by-6&&y<=by+h+6})||null;
    if(sel){keep();drag={x,y,moved:false}}
  }else{
    keep();
    const a={type:tool,color,pts:[[x,y],[x,y]]};
    if(tool==='white'||tool==='erase')a.fill=around(a);
    P.items.push(a);drag={a};
  }
  draw();
};
stage.onpointermove=e=>{
  if(!drag)return;
  const [x,y]=toBase(e);
  if(drag.a){if(drag.a.type==='pen')drag.a.pts.push([x,y]);else{drag.a.pts[1]=[x,y];if(drag.a.type==='white'||drag.a.type==='erase')drag.a.fill=around(drag.a)}}
  else{
    const dx=x-drag.x, dy=y-drag.y;drag.x=x;drag.y=y;if(dx||dy)drag.moved=true;
    if(sel.pts===undefined){sel.x+=dx;sel.y+=dy}else sel.pts=sel.pts.map(([a,b])=>[a+dx,b+dy]);
  }
  draw();
};
stage.onpointerup=stage.onpointercancel=()=>{if(drag&&!drag.a&&drag.moved&&base&&(sel.type==='white'||sel.type==='erase'))sel.fill=around(sel);if(drag&&!drag.a&&!drag.moved){history.pop();future=spare}drag=null;draw()};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{
  commit();tool=b.dataset.tool;sel=null;stage.classList.toggle('drawing',tool!=='pan');
  document.querySelectorAll('[data-tool]').forEach(x=>x.classList.toggle('on',x===b));
  if(tool==='edit')say('Tap a line of text to change it.');
  else if(tool==='erase')say('Drag over text to remove it. The downloaded pages become images.');
  else if(tool==='mark'||tool==='white')say('Drag across the area.');else say('');
  draw();
});
$('prev').onclick=()=>{commit();sel=null;const n=cur-1;draw();activate(n);goTo(n)};$('next').onclick=()=>{commit();sel=null;const n=cur+1;draw();activate(n);goTo(n)};
$('rot').onclick=()=>{if(!pages.length)return;commit();keep();pages[cur].rot=(pages[cur].rot+90)%360;shape(cur);draw()};
$('drop').onclick=()=>{commit();keep();pages.splice(cur,1);sel=null;say('Page removed. Tap Undo to restore it.');layout()};
$('del').onclick=()=>{keep();pages[cur].items=pages[cur].items.filter(a=>a!==sel);sel=null;draw()};
function step(from,to){
  commit();const h=from.pop();if(!h)return;
  to.push(snap());pages=JSON.parse(h.pages);cur=h.cur;sel=null;layout();
}
$('undo').onclick=()=>step(history,future);$('redo').onclick=()=>step(future,history);
$('pick').onchange=e=>{open(e.target.files[0]);e.target.value=''};
$('file').onchange=e=>{open(e.target.files[0]);e.target.value=''};
addEventListener('dragover',e=>e.preventDefault());
addEventListener('drop',e=>{e.preventDefault();open(e.dataTransfer.files[0])});

// Erased content must not survive in the file, so every page is redrawn as an image in a new document
async function flatten(){
  const {PDFDocument,degrees}=PDFLib, out=await PDFDocument.create();
  await document.fonts.ready;
  for(const P of pages){
    const p=await doc.getPage(P.src+1), v=p.getViewport({scale:S});
    const q=Math.min(2,4000/Math.max(v.width,v.height)), big=p.getViewport({scale:S*q});
    const c=document.createElement('canvas');c.width=big.width;c.height=big.height;
    const g=c.getContext('2d');
    await p.render({canvasContext:g,viewport:big,intent:'print'}).promise;
    g.setTransform(q,0,0,q,0,0);P.items.forEach(a=>paint(g,a));
    const img=await out.embedJpg(c.toDataURL('image/jpeg',.92));
    const page=out.addPage([v.width/S,v.height/S]);
    page.drawImage(img,{x:0,y:0,width:v.width/S,height:v.height/S});
    page.setRotation(degrees(P.rot));
  }
  return out.save();
}
async function build(){
  if(pages.some(P=>P.items.some(a=>a.type==='erase')))return flatten();
  const {PDFDocument,degrees}=PDFLib, out=await PDFDocument.load(bytes.slice()), all=out.getPages();
  await document.fonts.ready;
  for(const P of pages){
    const page=all[P.src], R=page.getRotation().angle;
    if(P.items.length){
      const v=(await doc.getPage(P.src+1)).getViewport({scale:S});
      const c=document.createElement('canvas'), q=Math.min(2,4000/Math.max(v.width,v.height));
      c.width=v.width*q;c.height=v.height*q;
      const g=c.getContext('2d');g.scale(q,q);P.items.forEach(a=>paint(g,a));
      const img=await out.embedPng(c.toDataURL('image/png'));
      const [x,y]=v.convertToPdfPoint(0,v.height);
      page.drawImage(img,{x,y,width:v.width/S,height:v.height/S,rotate:degrees(v.rotation)});
    }
    if(P.rot)page.setRotation(degrees((R+P.rot)%360));
  }
  const used=new Set(pages.map(p=>p.src));
  for(let i=all.length-1;i>=0;i--)if(!used.has(i))out.removePage(i);
  return out.save();
}
async function give(filename,data,done){
  try{
    if(downloads){await downloads.save({filename,data});say(done||'Downloaded.')}
    else if(!window.claude){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();say(done||'Download started.')}
    else say('Download isn\'t available in this view.');
  }catch(e){say(e.code==='declined'?'Download cancelled.':'Download failed. Try again.')}
}
$('save').onclick=async()=>{
  commit();say('Creating file…');$('save').disabled=true;
  try{await give((name||'document')+'-edited.pdf',new Blob([await build()],{type:'application/pdf'}))}
  catch(e){say('Could not create the file. Try again.')}
  $('save').disabled=false;
};
