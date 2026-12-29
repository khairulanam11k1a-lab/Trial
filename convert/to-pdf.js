// Convert to PDF
async function images(f,files){
  const out=await PDFLib.PDFDocument.create();
  for(const x of files){
    const one=await PDFLib.PDFDocument.load(await fromPhoto(x));
    out.addPage((await out.copyPages(one,[0]))[0]);
  }
  await give(stem(f)+'.pdf',new Blob([await out.save()]));
}
async function wordPdf(f){
  await need('mammoth');
  const r=await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()});
  await htmlPdf([r.value],stem(f)+'.pdf','PDF downloaded. Check it: some Word layout is not kept.');
}
async function excelPdf(f){
  await need('xlsx');
  const wb=XLSX.read(await f.arrayBuffer());
  await htmlPdf(wb.SheetNames.map(n=>`<h3>${esc(n)}</h3>`+XLSX.utils.sheet_to_html(wb.Sheets[n],{header:'',footer:''})),stem(f)+'.pdf','PDF downloaded. Check that wide sheets are readable.');
}
async function pptxPdf(f){
  await need('zip');
  const z=await JSZip.loadAsync(await f.arrayBuffer()), num=n=>+n.match(/(\d+)\.xml$/)[1];
  const names=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b));
  const slides=[];
  for(const n of names){
    let html=`<h3>Slide ${slides.length+1}</h3>`+tags(xml(await z.file(n).async('string')),'a:p').map(p=>`<p>${esc(tags(p,'a:t').map(t=>t.textContent).join(''))}</p>`).join('');
    const rel=z.file(n.replace('slides/','slides/_rels/')+'.rels');
    if(rel)for(const r of tags(xml(await rel.async('string')),'Relationship')){
      const t=r.getAttribute('Target'), m=t.match(/media\/[^/]+\.(png|jpe?g|gif)$/i), file=m&&z.file('ppt/'+m[0]);
      if(file)html+=`<p><img src="data:image/${m[1].replace('jpg','jpeg')};base64,${await file.async('base64')}"></p>`;
    }
    slides.push(html);
  }
  await htmlPdf(slides,stem(f)+'.pdf','PDF downloaded. It has slide text and pictures, not the slide design.');
}
TOOLS.images=[images,'image/*'];
TOOLS.wordPdf=[wordPdf,'.docx'];
TOOLS.excelPdf=[excelPdf,'.xlsx,.xls,.csv'];
TOOLS.pptxPdf=[pptxPdf,'.pptx'];
async function htmlFile(f){await htmlPdf([await f.text()],stem(f)+'.pdf','PDF downloaded. Page styling and online images are not kept.')}
async function epubPdf(f){
  await need('zip');
  const z=await JSZip.loadAsync(await f.arrayBuffer()), read=async p=>xml(await z.file(p).async('string'));
  const all=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
  const opfPath=all(await read('META-INF/container.xml'),'rootfile')[0].getAttribute('full-path'), opf=await read(opfPath);
  const items=Object.fromEntries(all(opf,'item').map(i=>[i.getAttribute('id'),i.getAttribute('href')]));
  const path=(from,href)=>decodeURIComponent(new URL(href,'http://z/'+from).pathname.slice(1));
  const sections=[];
  for(const ref of all(opf,'itemref')){
    const p=path(opfPath,items[ref.getAttribute('idref')]), d=new DOMParser().parseFromString(await z.file(p).async('string'),'text/html');
    for(const img of d.querySelectorAll('img')){
      const src=img.getAttribute('src'), file=src&&z.file(path(p,src)), ext=src?.split('.').pop().toLowerCase();
      if(file)img.setAttribute('src',`data:image/${ext==='jpg'?'jpeg':ext};base64,${await file.async('base64')}`);
    }
    sections.push(d.body.innerHTML);
  }
  await htmlPdf(sections,stem(f)+'.pdf');
}
TOOLS.jpgPdf=[images,'.jpg,.jpeg,image/jpeg,image/heic',1];
TOOLS.pngPdf=[images,'.png,image/png',1];
TOOLS.htmlFile=[htmlFile,'.html,.htm'];
TOOLS.epubPdf=[epubPdf,'.epub'];
