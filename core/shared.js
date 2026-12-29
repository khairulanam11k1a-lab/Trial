// Helpers used by several tools
const CDN='https://cdnjs.cloudflare.com/ajax/libs/';
const LIB={zip:CDN+'jszip/3.10.1/jszip.min.js',mammoth:CDN+'mammoth/1.6.0/mammoth.browser.min.js',h2c:CDN+'html2canvas/1.4.1/html2canvas.min.js',xlsx:CDN+'xlsx/0.18.5/xlsx.full.min.js',purify:CDN+'dompurify/3.2.4/purify.min.js',pptx:'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'};
const loaded={};
const need=(...n)=>Promise.all(n.map(k=>loaded[k]||=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB[k];s.onload=ok;s.onerror=()=>{delete loaded[k];no(new Error('net'))};document.head.append(s)})));
const stem=f=>f.name.replace(/\.[^.]+$/,'');
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
const openPdf=async f=>pdfjsLib.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
async function render(p,scale){
  const v0=p.getViewport({scale:1}), v=p.getViewport({scale:Math.min(scale,3000/Math.max(v0.width,v0.height))});
  const c=document.createElement('canvas');c.width=v.width;c.height=v.height;
  await p.render({canvasContext:c.getContext('2d'),viewport:v,intent:'print'}).promise;
  return {c,w:v0.width,h:v0.height};
}
async function rows(p){
  const items=(await p.getTextContent()).items.filter(i=>i.str.trim()), out=[];
  items.sort((a,b)=>b.transform[5]-a.transform[5]||a.transform[4]-b.transform[4]);
  for(const it of items){
    const r=out[out.length-1];
    if(r&&Math.abs(r.y-it.transform[5])<(it.height||10)*.5)r.items.push(it);else out.push({y:it.transform[5],items:[it]});
  }
  return out.map(r=>{
    const cells=[];
    for(const it of r.items.sort((a,b)=>a.transform[4]-b.transform[4])){
      const x=it.transform[4], c=cells[cells.length-1], h=it.height||10;
      if(c&&x-c.end<h*.9){c.text+=(x-c.end>h*.15?' ':'')+it.str;c.end=x+it.width}else cells.push({x,end:x+it.width,text:it.str});
    }
    return cells;
  });
}
async function htmlPdf(sections,name,note){
  await need('h2c','purify');
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-10000px;top:0;width:794px;background:#fff;color:#000;font:14px/1.5 "Noto Sans Bengali",sans-serif';
  document.body.append(host);
  try{
    const out=await PDFLib.PDFDocument.create();
    for(const html of sections){
      host.innerHTML='<style>.pg table{border-collapse:collapse;font-size:11px}.pg td,.pg th{border:1px solid #999;padding:2px 5px}.pg img{max-width:100%;max-height:900px}.pg .code p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:11px/1.45 monospace}</style><div class="pg" style="padding:0 48px;display:flow-root"></div>';
      const pg=host.lastChild;pg.innerHTML=DOMPurify.sanitize(html,{FORBID_TAGS:['style','form','input'],FORBID_ATTR:['style']});
      await Promise.all([...pg.querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));
      if(pg.scrollWidth>794)pg.style.zoom=794/pg.scrollWidth;
      const top=pg.getBoundingClientRect().top, H=pg.getBoundingClientRect().height, PH=1027;
      const stops=[...pg.querySelectorAll('p,li,tr,h1,h2,h3,h4,img')].map(e=>e.getBoundingClientRect().bottom-top);
      for(let y=0;y<H-1;){
        let end=Math.min(H,y+PH);
        if(end<H){const s=Math.max(0,...stops.filter(b=>b>y+200&&b<=end));if(s)end=s}
        say(`Making page ${out.getPageCount()+1}…`);
        if(out.getPageCount()>=60)throw new Error('long');
        const c=await html2canvas(pg,{y,height:end-y,scale:1.5,backgroundColor:'#fff'});
        const h=595*c.height/c.width;
        out.addPage([595,842]).drawImage(await out.embedJpg(c.toDataURL('image/jpeg',.9)),{x:0,y:842-36-h,width:595,height:h});
        y=end;
      }
    }
    if(!out.getPageCount())return say('Nothing to convert in this file.');
    await give(name,new Blob([await out.save()]),note);
  }finally{host.remove()}
}
const xml=s=>new DOMParser().parseFromString(s,'application/xml');
const tags=(node,name)=>[...node.getElementsByTagName(name)];
let sample=null;
(async()=>{sample=window.claude?.use?await window.claude.use('sample'):null})();
$('txt').onclick=()=>give($('txt').dataset.name||'scanned-text.txt',new Blob([$('out').value]));
const TOOLS={};
let job=null, busy=false;
const zipped=async(files,name,note)=>{await need('zip');const z=new JSZip();for(const [n,d] of files)z.file(n,d);await give(name,await z.generateAsync({type:'blob'}),note)};
const pdfLoad=async f=>PDFLib.PDFDocument.load(new Uint8Array(await f.arrayBuffer()));
const isPdf=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
const textOf=async d=>{const out=[];for(let i=1;i<=d.numPages;i++)out.push((await rows(await d.getPage(i))).map(r=>r.map(c=>c.text).join('  ')));return out};
function ask(title,fields,button,run){
  const box=$('opts');box.textContent='';
  const h=document.createElement('b');h.textContent=title;box.append(h);
  const el={};
  for(const [key,label,type,value] of fields){
    const l=document.createElement('label');l.textContent=label;
    let i;
    if(Array.isArray(type)){i=document.createElement('select');for(const o of type)i.add(new Option(o,o))}
    else{i=document.createElement('input');i.type=type}
    if(value!==undefined)i.value=value;
    l.append(i);box.append(l);el[key]=i;
  }
  const b=document.createElement('button');b.className='primary';b.textContent=button;box.append(b);
  b.onclick=async()=>{
    b.disabled=true;say('Working…');
    try{await run(Object.fromEntries(Object.entries(el).map(([k,i])=>[k,i.value.trim()])))}
    catch(e){say(e.message==='net'?'Could not load the tool. Try again.':'Could not process this file.')}
    b.disabled=false;
  };
  box.hidden=false;
}
const save=async(doc,f,tag,note)=>give(`${stem(f)}-${tag}.pdf`,new Blob([await doc.save()]),note);
function pageList(text,n){
  const out=[];
  for(const part of text.split(',')){
    const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/), a=m&&+m[1], b=m&&+(m[2]||m[1]);
    if(!m||a<1||b>n||b<a)return null;
    for(let i=a;i<=b;i++)out.push(i-1);
  }
  return out;
}
function showText(name,text){$('result').hidden=false;$('out').value=text;$('txt').dataset.name=name}
