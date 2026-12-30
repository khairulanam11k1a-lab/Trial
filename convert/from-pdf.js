// Convert from PDF
async function pdfWord(f){
  await need('zip');
  const d=await openPdf(f), body=[];let found=false;
  for(let i=1;i<=d.numPages;i++){
    if(i>1)body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    for(const r of await rows(await d.getPage(i))){found=true;body.push(`<w:p><w:r><w:t xml:space="preserve">${esc(r.map(c=>c.text).join('    '))}</w:t></w:r></w:p>`)}
  }
  if(!found)return say('No text found. This looks like a scan: use OCR to Text.');
  const z=new JSZip(), ns='http://schemas.openxmlformats.org/';
  z.file('[Content_Types].xml',`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  z.file('_rels/.rels',`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file('word/document.xml',`<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>${body.join('')}</w:body></w:document>`);
  await give(stem(f)+'.docx',await z.generateAsync({type:'blob'}),'Word file downloaded. Text only; the layout is not kept.');
}
async function pdfExcel(f){
  await need('xlsx');
  const d=await openPdf(f), wb=XLSX.utils.book_new();let found=false;
  for(let i=1;i<=d.numPages;i++){
    const rs=await rows(await d.getPage(i)), cols=[];
    for(const x of rs.flat().map(c=>c.x).sort((a,b)=>a-b))if(!cols.length||x-cols[cols.length-1]>15)cols.push(x);
    const table=rs.map(r=>{const row=[];for(const c of r){let k=cols.findLastIndex(x=>x<=c.x+1);while(row[k]!==undefined)k++;row[k]=c.text}return row});
    found||=rs.length>0;
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(table),'Page '+i);
  }
  if(!found)return say('No text found. This looks like a scan: use OCR to Text.');
  await give(stem(f)+'.xlsx',new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})]),'Excel file downloaded. Check the columns.');
}
TOOLS.pdfWord=[pdfWord,'.pdf'];
TOOLS.pdfExcel=[pdfExcel,'.pdf'];
const pdfImages=(type,ext)=>async f=>{
  const d=await openPdf(f), files=[];
  for(let i=1;i<=d.numPages;i++){
    say(`Page ${i} of ${d.numPages}…`);
    const {c}=await render(await d.getPage(i),2);
    files.push([`page-${i}.${ext}`,await new Promise(r=>c.toBlob(r,type,.9))]);
  }
  if(files.length===1)await give(stem(f)+'.'+ext,files[0][1]);else await zipped(files,stem(f)+'-'+ext+'.zip');
};
async function pdfPptx(f){
  await need('pptx');
  const d=await openPdf(f), out=new PptxGenJS();
  for(let i=1;i<=d.numPages;i++){
    say(`Page ${i} of ${d.numPages}…`);
    const {c,w,h}=await render(await d.getPage(i),2);
    if(i===1){out.defineLayout({name:'PDF',width:10,height:10*h/w});out.layout='PDF'}
    const H=10*c.height/c.width, k=Math.min(1,out.presLayout.height/914400/H);
    out.addSlide().addImage({data:c.toDataURL('image/jpeg',.9),x:(10-10*k)/2,y:0,w:10*k,h:H*k});
  }
  await give(stem(f)+'.pptx',await out.write({outputType:'blob'}),'PowerPoint downloaded. Each page is a picture.');
}
async function pdfHtml(f){
  const pages=await textOf(await openPdf(f));
  if(!pages.flat().length)return say('No text found. For a scan, use OCR first.');
  const body=pages.map(p=>`<section>${p.map(l=>`<p>${esc(l)}</p>`).join('')}</section>`).join('<hr>');
  await give(stem(f)+'.html',new Blob([`<!DOCTYPE html><meta charset="utf-8"><title>${esc(stem(f))}</title><body>${body}`]),'HTML downloaded. Text only.');
}
async function pdfEpub(f){
  await need('zip');
  const pages=await textOf(await openPdf(f));
  if(!pages.flat().length)return say('No text found. For a scan, use OCR first.');
  const z=new JSZip(), title=esc(stem(f));
  const x=(t,b)=>`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>${t}</title></head><body>${b}</body></html>`;
  z.file('mimetype','application/epub+zip',{compression:'STORE'});
  z.file('META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
  pages.forEach((p,i)=>z.file(`p${i}.xhtml`,x(title,p.map(l=>`<p>${esc(l)}</p>`).join(''))));
  z.file('nav.xhtml',x(title,`<nav epub:type="toc"><ol>${pages.map((p,i)=>`<li><a href="p${i}.xhtml">Page ${i+1}</a></li>`).join('')}</ol></nav>`));
  z.file('book.opf',`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${title}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0,19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${pages.map((p,i)=>`<item id="p${i}" href="p${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${pages.map((p,i)=>`<itemref idref="p${i}"/>`).join('')}</spine></package>`);
  await give(stem(f)+'.epub',await z.generateAsync({type:'blob'}),'EPUB downloaded. Text only.');
}
TOOLS.pdfImg=[async f=>{
  ask(`PDF to Image: ${f.name}`,[['kind','Picture type',['JPG','PNG']]],'Convert',v=>pdfImages(v.kind==='PNG'?'image/png':'image/jpeg',v.kind.toLowerCase())(f));
  say('');
},'.pdf'];
TOOLS.pdfPptx=[pdfPptx,'.pdf'];
TOOLS.pdfHtml=[pdfHtml,'.pdf'];
TOOLS.pdfEpub=[pdfEpub,'.pdf'];
async function markdown(f){
  const d=await openPdf(f), all=[];
  for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i);all.push(await readLines(p,p.getViewport({scale:1})))}
  const n={};for(const l of all.flat()){const h=Math.round(l.h);n[h]=(n[h]||0)+l.text.length}
  const body=+Object.keys(n).sort((a,b)=>n[b]-n[a])[0];
  if(!body)return say('No text found. For a scan, use OCR first.');
  const md=all.map(p=>p.map(l=>{const t=l.text.trim();return l.h>body*1.6?`\n# ${t}\n`:l.h>body*1.2?`\n## ${t}\n`:t.replace(/^[•▪◦]\s*/,'- ')}).join('\n')).join('\n\n');
  await give(stem(f)+'.md',new Blob([md]),'Markdown downloaded. Check headings and tables.');
}
TOOLS.markdown=[markdown,'.pdf'];
