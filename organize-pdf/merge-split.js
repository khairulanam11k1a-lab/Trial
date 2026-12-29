// Merge, split, remove, extract, organize, scan to PDF
async function join(buffers){
  const out=await PDFLib.PDFDocument.create();
  for(const b of buffers){const d=await PDFLib.PDFDocument.load(b);(await out.copyPages(d,d.getPageIndices())).forEach(p=>out.addPage(p))}
  return out.save();
}
async function merge(f,files){
  if(files.length<2)return say('Choose two or more PDF files at once.');
  await give('merged.pdf',new Blob([await join(await Promise.all(files.map(x=>x.arrayBuffer())))]),`${files.length} files merged, in the order they were chosen.`);
}
$('merge').onclick=()=>{commit();$('mergeFile').click()};
$('mergeFile').onchange=async e=>{
  const more=[...e.target.files];e.target.value='';
  if(!more.length)return;
  say('Merging…');
  try{
    const all=await join([await build(),...await Promise.all(more.map(x=>x.arrayBuffer()))]);
    if(await open(new File([all],name+'.pdf',{type:'application/pdf'})))say('Merged. Earlier edits are now part of the pages.');
  }catch(err){say('Could not merge. Check that each file is a PDF without a password.')}
};
let splitting;
async function split(f){
  splitting={f,doc:await pdfLoad(f)};
  $('splitN').textContent=`${f.name}: ${splitting.doc.getPageCount()} pages`;$('range').value='';$('splitter').hidden=false;
  say('Enter pages, or leave empty to get every page separately.');
}
$('splitGo').onclick=async()=>{
  const {f,doc}=splitting, n=doc.getPageCount(), text=$('range').value.trim();
  const pick=async list=>{const out=await PDFLib.PDFDocument.create();(await out.copyPages(doc,list)).forEach(p=>out.addPage(p));return out.save()};
  if(!text){
    const files=[];for(let i=0;i<n;i++)files.push([`page-${i+1}.pdf`,await pick([i])]);
    return zipped(files,stem(f)+'-pages.zip');
  }
  const list=[];
  for(const part of text.split(',')){
    const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if(!m||+m[1]<1||+(m[2]||m[1])>n||+(m[2]||m[1])<+m[1])return say(`Use page numbers from 1 to ${n}, like 1-3, 5.`);
    for(let i=+m[1];i<=+(m[2]||m[1]);i++)list.push(i-1);
  }
  await give(stem(f)+'-split.pdf',new Blob([await pick(list)]));
};
TOOLS.merge=[merge,'.pdf',1];
TOOLS.split=[split,'.pdf'];
const picker=remove=>async f=>{
  const doc=await pdfLoad(f), n=doc.getPageCount();
  ask(`${remove?'Remove':'Extract'} pages: ${f.name} (${n} pages)`,[['pages','Pages, e.g. 1-3, 5','text']],remove?'Remove pages':'Extract pages',async v=>{
    const list=pageList(v.pages,n);
    if(!list)return say(`Use page numbers from 1 to ${n}, like 1-3, 5.`);
    const keep=remove?doc.getPageIndices().filter(i=>!list.includes(i)):list;
    if(!keep.length)return say('At least one page must remain.');
    const out=await PDFLib.PDFDocument.create();(await out.copyPages(doc,keep)).forEach(p=>out.addPage(p));
    await save(out,f,remove?'trimmed':'extracted');
  });
  say('');
};
async function organize(f){
  const doc=await pdfLoad(f), view_=await openPdf(f);
  if(view_.numPages>100)return say('Organize works with up to 100 pages.');
  let list=[];
  for(let i=1;i<=view_.numPages;i++){
    say(`Loading page ${i}…`);
    list.push({i:i-1,rot:0,img:(await render(await view_.getPage(i),.25)).c.toDataURL()});
  }
  const box=$('opts');
  const draw_=()=>{
    box.textContent='';
    list.forEach((p,k)=>{
      const row=document.createElement('div');row.className='thumb';
      const img=document.createElement('img');img.src=p.img;img.alt='Page '+(p.i+1);img.style.transform=`rotate(${p.rot}deg)`;
      row.append(img,Object.assign(document.createElement('span'),{textContent:'Page '+(p.i+1)}));
      for(const [t,label,fn,off] of [['↑','Move up',()=>list.splice(k-1,0,...list.splice(k,1)),!k],['↓','Move down',()=>list.splice(k+1,0,...list.splice(k,1)),k===list.length-1],['⟳','Rotate',()=>p.rot=(p.rot+90)%360,false],['✕','Remove',()=>list.splice(k,1),list.length<2]]){
        const b=Object.assign(document.createElement('button'),{textContent:t,disabled:off});b.setAttribute('aria-label',label);b.onclick=()=>{fn();draw_()};row.append(b);
      }
      box.append(row);
    });
    const go=Object.assign(document.createElement('button'),{textContent:'Save PDF',className:'primary'});
    go.onclick=async()=>{
      const out=await PDFLib.PDFDocument.create(), pages=await out.copyPages(doc,list.map(p=>p.i));
      pages.forEach((pg,k)=>{if(list[k].rot)pg.setRotation(PDFLib.degrees((pg.getRotation().angle+list[k].rot)%360));out.addPage(pg)});
      await save(out,f,'organized');
    };
    box.append(go);
  };
  draw_();box.hidden=false;say('Reorder, rotate or remove pages, then save.');
}
function scanPdf(){
  const shots=[], box=$('opts');box.textContent='';
  const el=(tag,props)=>Object.assign(document.createElement(tag),props);
  const count=el('b',{textContent:'No pages yet'});
  const list=el('div',{className:'scan-list'});
  // the small pictures of the pages, each with a button to take it out
  const draw=()=>{
    count.textContent=shots.length?`${shots.length} page(s) added`:'No pages yet';
    list.querySelectorAll('img').forEach(i=>URL.revokeObjectURL(i.src));
    list.replaceChildren(...shots.map((f,n)=>{
      const item=el('figure',{});
      item.append(el('img',{src:URL.createObjectURL(f),alt:'Page '+(n+1)}),el('figcaption',{textContent:n+1}),el('button',{type:'button',textContent:'✕',ariaLabel:'Remove page '+(n+1),onclick:()=>{shots.splice(n,1);draw()}}));
      return item;
    }));
  };
  const picker=(text,camera)=>{
    const label=el('label',{className:'btn',textContent:text});
    const input=el('input',{type:'file',accept:'image/*',hidden:true,multiple:!camera});
    if(camera)input.setAttribute('capture','environment');
    input.onchange=()=>{shots.push(...input.files);input.value='';draw();say('')};
    label.append(input);return label;
  };
  const row=el('div',{className:'row'});row.append(picker('📷 Take photo',true),picker('🖼 Upload pictures',false));
  const go=el('button',{textContent:'Make PDF',className:'primary'});
  go.onclick=async()=>{if(!shots.length)return say('Add a photo or picture first.');say('Making PDF…');try{await images(new File([],'scan.jpg'),shots)}catch(e){say('Could not read a photo.')}};
  box.append(row,count,list,go);box.hidden=false;say('');
}
TOOLS.removePages=[picker(true),'.pdf'];
TOOLS.extractPages=[picker(false),'.pdf'];
TOOLS.organize=[organize,'.pdf'];
