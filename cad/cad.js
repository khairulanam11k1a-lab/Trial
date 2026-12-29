// cad
function stl(buf){
  const d=new DataView(buf), n=buf.byteLength>84?d.getUint32(80,true):0, tris=[];
  if(n&&84+n*50===buf.byteLength){
    for(let i=0;i<n;i++){const o=96+i*50;tris.push([0,12,24].map(k=>[0,4,8].map(j=>d.getFloat32(o+k+j,true))))}
  }else{
    const v=[...new TextDecoder().decode(buf).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].map(m=>[+m[1],+m[2],+m[3]]);
    for(let i=0;i+2<v.length;i+=3)tris.push([v[i],v[i+1],v[i+2]]);
  }
  return {tris,lines:[]};
}
let occt;
async function stepIges(f,buf){
  if(!window.occtimportjs)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='occt-import-js.js';s.onload=ok;s.onerror=()=>no(new Error('net'));document.head.append(s)});
  occt||=await occtimportjs({locateFile:()=>'occt-import-js.wasm'});
  const r=occt[/\.ig(e?)s$/i.test(f.name)?'ReadIgesFile':'ReadStepFile'](new Uint8Array(buf),null), tris=[];
  if(!r.success)throw new Error('bad');
  for(const m of r.meshes){
    const p=m.attributes.position.array, x=m.index.array, at=i=>[p[i*3],p[i*3+1],p[i*3+2]];
    for(let i=0;i<x.length;i+=3)tris.push([at(x[i]),at(x[i+1]),at(x[i+2])]);
  }
  return {tris,lines:[]};
}
function inp(text){
  const nodes={}, seen=new Set(), lines=[];let mode='', type='', held='';
  const edge=(a,b)=>{const k=a<b?a+' '+b:b+' '+a;if(!seen.has(k)&&nodes[a]&&nodes[b]){seen.add(k);lines.push([nodes[a],nodes[b]])}};
  for(let l of text.split(/\r?\n/)){
    l=l.trim();if(!l||l.startsWith('**'))continue;
    if(l[0]==='*'){const k=l.split(',')[0].toUpperCase();mode=k==='*NODE'?'n':k==='*ELEMENT'?'e':'';type=(l.match(/type\s*=\s*([^,\s]+)/i)||[])[1]||'';held='';continue}
    if(mode==='n'){const [id,x,y=0,z=0]=l.split(',').map(Number);nodes[id]=[x,y,z]}
    else if(mode==='e'){
      held+=l;if(l.endsWith(','))continue;
      const n=held.split(',').filter(s=>s.trim()).map(Number).slice(1);held='';
      const solid=/^C3D/i.test(type);
      if(solid&&(n.length===4||n.length===10))[[0,1],[1,2],[2,0],[0,3],[1,3],[2,3]].forEach(([a,b])=>edge(n[a],n[b]));
      else if(solid&&n.length>=8)for(let i=0;i<4;i++){edge(n[i],n[(i+1)%4]);edge(n[i+4],n[(i+1)%4+4]);edge(n[i],n[i+4])}
      else{const c=n.length===6?3:n.length===8?4:n.length;for(let i=0;i<c;i++)edge(n[i],n[(i+1)%c])}
    }
  }
  return {tris:[],lines};
}
function dxf(text){
  const r=text.split(/\r?\n/), lines=[], texts=[], ents=[];let on=false, e=null, skipped=0;
  for(let i=0;i+1<r.length;i+=2){
    const c=+r[i], v=r[i+1].trim();
    if(c===2&&v==='ENTITIES'){on=true;continue}
    if(!on)continue;
    if(c===0){if(v==='ENDSEC')break;e={type:v,g:[]};ents.push(e)}else e?.g.push([c,v]);
  }
  const arc=(x,y,rad,a,b)=>{if(b<=a)b+=360;const n=Math.ceil((b-a)/5), at=i=>{const t=(a+(b-a)*i/n)*Math.PI/180;return [x+rad*Math.cos(t),y+rad*Math.sin(t),0]};for(let i=0;i<n;i++)lines.push([at(i),at(i+1)])};
  let poly=null;
  const close=()=>{if(!poly)return;for(let i=1;i<poly.p.length;i++)lines.push([poly.p[i-1],poly.p[i]]);if(poly.shut&&poly.p.length>2)lines.push([poly.p.at(-1),poly.p[0]]);poly=null};
  for(const {type,g} of ents){
    const n=c=>+(g.find(x=>x[0]===c)?.[1]||0);
    if(type==='LINE')lines.push([[n(10),n(20),0],[n(11),n(21),0]]);
    else if(type==='CIRCLE')arc(n(10),n(20),n(40),0,360);
    else if(type==='ARC')arc(n(10),n(20),n(40),n(50),n(51));
    else if(type==='LWPOLYLINE'){const p=[];for(const [c,v] of g){if(c===10)p.push([+v,0,0]);if(c===20&&p.length)p.at(-1)[1]=+v}poly={p,shut:n(70)&1};close()}
    else if(type==='POLYLINE'){poly={p:[],shut:n(70)&1}}
    else if(type==='VERTEX'&&poly)poly.p.push([n(10),n(20),0]);
    else if(type==='SEQEND')close();
    else if(type==='TEXT'||type==='MTEXT')texts.push({at:[n(10),n(20),0],h:n(40),text:(g.find(x=>x[0]===1)?.[1]||'').replace(/\\P/g,' ').replace(/\\[A-Za-z][^;\\]*;|[{}]/g,'')});
    else skipped++;
  }
  return {tris:[],lines,texts,skipped,flat:true};
}
function drawView(g,m,project,x,y,w,h,label){
  const tris=m.tris.map(t=>({p:t.map(project),t})), lines=m.lines.map(l=>l.map(project)), texts=(m.texts||[]).map(t=>({...t,p:project(t.at)}));
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  const see=p=>{a=Math.min(a,p[0]);b=Math.min(b,p[1]);c=Math.max(c,p[0]);d=Math.max(d,p[1])};
  tris.forEach(t=>t.p.forEach(see));lines.forEach(l=>l.forEach(see));texts.forEach(t=>{see(t.p);see([t.p[0]+t.h*t.text.length*.6,t.p[1]+t.h])});
  const k=Math.min((w-40)/(c-a||1),(h-60)/(d-b||1)), X=p=>x+w/2+(p[0]-(a+c)/2)*k, Y=p=>y+h/2+10-(p[1]-(b+d)/2)*k;
  tris.sort((s,t)=>s.p[0][2]+s.p[1][2]+s.p[2][2]-t.p[0][2]-t.p[1][2]-t.p[2][2]);
  for(const {p} of tris){
    const u=[0,1,2].map(i=>p[1][i]-p[0][i]), v=[0,1,2].map(i=>p[2][i]-p[0][i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], lit=Math.abs(n[0]*.27+n[1]*.53+n[2]*.8)/(Math.hypot(...n)||1);
    g.fillStyle=g.strokeStyle=`hsl(205 30% ${35+lit*45}%)`;g.lineWidth=.7;g.beginPath();p.forEach((q,i)=>i?g.lineTo(X(q),Y(q)):g.moveTo(X(q),Y(q)));g.closePath();g.fill();g.stroke();
  }
  g.strokeStyle='#111';g.lineWidth=1;g.beginPath();for(const [p,q] of lines){g.moveTo(X(p),Y(p));g.lineTo(X(q),Y(q))}g.stroke();
  g.fillStyle='#111';for(const t of texts){g.font=Math.max(6,t.h*k)+'px sans-serif';g.fillText(t.text,X(t.p),Y(t.p))}
  g.font='20px sans-serif';g.fillText(label,x+16,y+26);
}
async function cad(f){
  const ext=f.name.split('.').pop().toLowerCase(), buf=await f.arrayBuffer();
  if(/^(catpart|catproduct|catdrawing|sldprt|sldasm|slddrw|dwg|cae|odb|wbpj|mechdb)$/.test(ext))return say(`.${ext.toUpperCase()} can't be read here. Export it from your CAD program first (see the list below).`);
  say('Reading the model…');
  const m=ext==='stl'?stl(buf):/^(step|stp|igs|iges)$/.test(ext)?await stepIges(f,buf):ext==='inp'?inp(new TextDecoder().decode(buf)):ext==='dxf'?dxf(new TextDecoder().decode(buf)):null;
  if(!m)return say('This file type is not supported.');
  if(!m.tris.length&&!m.lines.length&&!m.texts?.length)return say('No drawable geometry found in this file.');
  const c=document.createElement('canvas'), g=c.getContext('2d');c.width=1684;c.height=1191;g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  if(m.flat)drawView(g,m,p=>p,0,0,1684,1191,f.name);
  else{
    const s=Math.SQRT1_2, t=Math.atan(s), views=[['Front',p=>[p[0],p[2],-p[1]]],['Right',p=>[p[1],p[2],p[0]]],['Top',p=>p],
      ['Isometric',([x,y,z])=>{const u=(x-y)*s, v=(x+y)*s;return [u,v*Math.sin(t)+z*Math.cos(t),z*Math.sin(t)-v*Math.cos(t)]}]];
    views.forEach(([n,fn],i)=>drawView(g,m,fn,(i%2)*842,Math.floor(i/2)*595,842,595,n));
  }
  const out=await PDFLib.PDFDocument.create();
  out.addPage([842,595.5]).drawImage(await out.embedPng(c.toDataURL('image/png')),{x:0,y:0,width:842,height:595.5});
  await give(stem(f)+'.pdf',new Blob([await out.save()]),m.skipped?`PDF downloaded. ${m.skipped} items (blocks, splines, dimensions, etc.) were left out.`:'PDF downloaded.');
}
function toSTL(tris){
  const b=new ArrayBuffer(84+tris.length*50), d=new DataView(b);d.setUint32(80,tris.length,true);
  tris.forEach(([p,q,r],i)=>{
    const u=q.map((v,k)=>v-p[k]), v=r.map((x,k)=>x-p[k]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], len=Math.hypot(...n)||1;
    [...n.map(x=>x/len),...p,...q,...r].forEach((x,k)=>d.setFloat32(84+i*50+k*4,x,true));
  });
  return new Blob([b]);
}
function obj(text){
  const v=[], tris=[];
  for(const line of text.split(/\r?\n/)){
    const [k,...a]=line.trim().split(/\s+/);
    if(k==='v')v.push(a.slice(0,3).map(Number));
    else if(k==='f'){
      const f=a.map(t=>{const i=parseInt(t,10);return v[i<0?v.length+i:i-1]});
      if(f.some(x=>!x))throw new Error('bad');
      for(let i=1;i+1<f.length;i++)tris.push([f[0],f[i],f[i+1]]);
    }
  }
  return tris;
}
async function read3mf(buf){
  await need('zip');
  const z=await JSZip.loadAsync(buf), docs={}, tris=[];
  const all=(n,name)=>[...n.getElementsByTagNameNS('*',name)];
  const load=async path=>docs[path]||=xml(await z.file(path).async('string'));
  const root=Object.keys(z.files).find(n=>/^3D\/[^/]+\.model$/i.test(n));
  const move=(p,m)=>m?[0,1,2].map(k=>p[0]*m[k]+p[1]*m[3+k]+p[2]*m[6+k]+m[9+k]):p;
  const matrix=el=>el.getAttribute('transform')?.trim().split(/\s+/).map(Number);
  async function add(path,id,chain,depth){
    if(depth>20||tris.length>3e6)throw new Error('bad');
    const o=all(await load(path),'object').find(e=>e.getAttribute('id')===id), mesh=all(o,'mesh')[0];
    if(mesh){
      const v=all(mesh,'vertex').map(e=>chain.reduce(move,['x','y','z'].map(k=>+e.getAttribute(k))));
      for(const t of all(mesh,'triangle'))tris.push(['v1','v2','v3'].map(k=>v[+t.getAttribute(k)]));
    }
    for(const c of all(o,'component')){
      const other=[...c.attributes].find(x=>x.localName==='path')?.value.replace(/^\//,'');
      await add(other||path,c.getAttribute('objectid'),[matrix(c),...chain],depth+1);
    }
  }
  const doc=await load(root), unit=doc.documentElement.getAttribute('unit')||'millimeter';
  const k={micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000}[unit]||1;
  for(const item of all(doc,'item'))await add(root,item.getAttribute('objectid'),[matrix(item)],0);
  return tris.map(t=>t.map(p=>p.map(x=>x*k)));
}
async function make3mf(tris){
  await need('zip');
  const ids=new Map(), verts=[], faces=[];
  for(const t of tris){
    const [a,b,c]=t.map(p=>{const key=p.join(' ');let i=ids.get(key);if(i===undefined){i=verts.length;ids.set(key,i);verts.push(`<vertex x="${p[0]}" y="${p[1]}" z="${p[2]}"/>`)}return i});
    if(a!==b&&b!==c&&a!==c)faces.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  }
  const z=new JSZip(), ns='http://schemas.openxmlformats.org/package/2006/';
  z.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${ns}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`);
  z.file('_rels/.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`);
  z.file('3D/3dmodel.model',`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${verts.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`);
  return z.generateAsync({type:'blob',compression:'DEFLATE'});
}
const mesh=(want,to)=>[async f=>{
  const ext=f.name.split('.').pop().toLowerCase();
  if(!want.includes(ext))return say(`Please choose a ${want.map(e=>'.'+e.toUpperCase()).join(' or ')} file.`);
  say('Converting…');
  const buf=await f.arrayBuffer();
  const tris=ext==='stl'?stl(buf).tris:ext==='obj'?obj(new TextDecoder().decode(buf)):ext==='3mf'?await read3mf(buf):(await stepIges(f,buf)).tris;
  if(!tris.length)return say('No 3D shape found in this file.');
  await give(stem(f)+'.'+to,to==='stl'?toSTL(tris):await make3mf(tris),to.toUpperCase()+' downloaded.');
},''];
TOOLS.cad=[cad,''];
TOOLS.stepStl=mesh(['step','stp'],'stl');
TOOLS.igesStl=mesh(['iges','igs'],'stl');
TOOLS.objStl=mesh(['obj'],'stl');
TOOLS.mfStl=mesh(['3mf'],'stl');
TOOLS.stl3mf=mesh(['stl'],'3mf');
