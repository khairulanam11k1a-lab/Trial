// word
const paper=$('paper');
document.querySelectorAll('[data-cmd]').forEach(b=>{
  b.onmousedown=e=>e.preventDefault();
  b.onclick=()=>{paper.focus();document.execCommand(b.dataset.cmd,false,b.dataset.arg)};
});
$('wordOpen').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    await need('mammoth','purify');
    const r=await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()});
    paper.innerHTML=DOMPurify.sanitize(r.value,{FORBID_TAGS:['style','form','input'],FORBID_ATTR:['style']});
    wordName=stem(f);say('Opened. Some Word layout (fonts, headers, pictures on save) is not kept.');
  }catch(err){say('Could not open. Choose a .docx file.')}
};
let wordName='document';
function table(t,f){
  const rows=[...t.rows], cols=Math.max(1,...rows.map(r=>r.cells.length));
  const {border='all',color='#808080',size='1'}=t.dataset;
  const on=side=>border==='all'||border===(side.startsWith('inside')?'inner':'outer');
  const edge=side=>on(side)?`<w:${side} w:val="single" w:sz="${size*6}" w:space="0" w:color="${color.slice(1)}"/>`:`<w:${side} w:val="nil"/>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(edge).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${Math.floor(9026/cols)}"/>`.repeat(cols)}</w:tblGrid>${rows.map(r=>`<w:tr>${Array.from({length:cols},(_,i)=>`<w:tc><w:tcPr><w:tcW w:w="${Math.floor(9026/cols)}" w:type="dxa"/></w:tcPr>${(r.cells[i]&&docxBody(r.cells[i],f))||'<w:p/>'}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;
}
function picture(img,pics){
  if(!pics||!img.src.startsWith('data:image/jpeg'))return '';
  const share=parseFloat(img.style.width)/100, full=602;
  let w=share?full*share:Math.min(full,img.naturalWidth||full), h=w*(img.naturalHeight||1)/(img.naturalWidth||1);
  if(h>880){w*=880/h;h=880}
  const n=pics.push(img.src), size=`cx="${Math.round(w*9525)}" cy="${Math.round(h*9525)}"`, a='http://schemas.openxmlformats.org/drawingml/2006/';
  return `<w:r><w:drawing><wp:inline xmlns:wp="${a}wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent ${size}/><wp:docPr id="${n+10}" name="Picture ${n}"/><a:graphic xmlns:a="${a}main"><a:graphicData uri="${a}picture"><pic:pic xmlns:pic="${a}picture"><pic:nvPicPr><pic:cNvPr id="${n+10}" name="pic${n}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdPic${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
}
function docxBody(node,base={}){
  const out=[];let runs='';
  let broke=false;
  const flush=(jc='')=>{if(runs||jc){const pr=(broke?'<w:pageBreakBefore/>':'')+jc;out.push(`<w:p>${pr?`<w:pPr>${pr}</w:pPr>`:''}${runs}</w:p>`);broke=false}runs=''};
  const hex=c=>{const m=c.match(/^#([0-9a-f]{6})$/i);if(m)return m[1];const n=c.match(/\d+/g);return n?n.slice(0,3).map(x=>(+x).toString(16).padStart(2,'0')).join(''):''};
  const walk=(n,f)=>{
    if(n.nodeType===3){if(n.data)runs+=`<w:r><w:rPr>${f.font?`<w:rFonts w:ascii="${f.font}" w:hAnsi="${f.font}" w:cs="${f.font}"/>`:''}${f.b?'<w:b/>':''}${f.i?'<w:i/>':''}${f.s?'<w:strike/>':''}${f.color?`<w:color w:val="${f.color}"/>`:''}${f.size?`<w:sz w:val="${f.size}"/>`:''}${f.line?`<w:u w:val="thick" w:color="${f.line}"/>`:f.u?'<w:u w:val="single"/>':''}${f.mark?`<w:shd w:val="clear" w:color="auto" w:fill="${f.mark}"/>`:''}${f.va?`<w:vertAlign w:val="${f.va}"/>`:''}</w:rPr><w:t xml:space="preserve">${esc(n.data)}</w:t></w:r>`;return}
    if(n.nodeType!==1)return;
    const t=n.tagName, g={...f};
    if(n.classList?.contains('pb')){flush();if(broke)out.push('<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>');broke=true;return}
    const color=n.style.color||n.getAttribute('color');if(color&&hex(color))g.color=hex(color);
    if(t==='BR'){runs+='<w:r><w:br/></w:r>';return}
    if(t==='B'||t==='STRONG'||n.style.fontWeight==='bold')g.b=1;
    if(t==='I'||t==='EM'||n.style.fontStyle==='italic')g.i=1;
    if(t==='U'||n.style.textDecoration.includes('underline'))g.u=1;
    if(t==='S'||t==='STRIKE'||n.style.textDecoration.includes('line-through'))g.s=1;
    const face=n.style.fontFamily||n.getAttribute('face');if(face)g.font=face.split(',')[0].replace(/["']/g,'').trim();
    const px=parseFloat(n.style.fontSize);if(px)g.size=Math.round(px*1.5);
    const mark=n.style.backgroundColor;if(mark&&mark!=='transparent'&&hex(mark))g.mark=hex(mark);
    if(t==='BLOCKQUOTE')g.indent=(g.indent||0)+720;
    if(t==='SUB')g.va='subscript';if(t==='SUP')g.va='superscript';
    if(n.classList.contains('ln')&&n.style.textDecorationColor)g.line=hex(n.style.textDecorationColor);
    if(t==='TABLE'){flush();out.push(table(n,f));return}
    if(t==='IMG'){runs+=picture(n,f.pics);return}
    const head={H1:36,H2:30,H3:26}[t];if(head){g.b=1;g.size=head}
    const block=/^(P|DIV|H[1-6]|LI)$/.test(t);
    if(block)flush();
    // an empty line is one empty paragraph
    if(block&&n.childNodes.length===1&&n.firstChild.nodeName==='BR'){out.push('<w:p/>');return}
    if(t==='LI')walk(document.createTextNode(n.parentNode.tagName==='OL'?[...n.parentNode.children].indexOf(n)+1+'. ':'• '),g);
    n.childNodes.forEach(c=>walk(c,g));
    if(block){const a={center:'center',right:'right',justify:'both'}[n.style.textAlign];flush((n.dataset.gap?`<w:spacing w:line="${Math.round(n.dataset.gap*240)}" w:lineRule="auto"/>`:'')+(g.indent?`<w:ind w:left="${g.indent}"/>`:'')+(a?`<w:jc w:val="${a}"/>`:''))}
    else if(t==='BLOCKQUOTE')flush(`<w:ind w:left="${g.indent}"/>`);
  };
  node.childNodes.forEach(c=>walk(c,base));flush();
  if(broke)out.push('<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>');
  return out.join('');
}
$('wordSave').onclick=async()=>{
  if(!paper.textContent.trim())return say('Write something first.');
  await need('zip');
  const z=new JSZip(), ns='http://schemas.openxmlformats.org/';
  z.file('[Content_Types].xml',`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  z.file('_rels/.rels',`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file('word/document.xml',`<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>${docxBody(paper)}</w:body></w:document>`);
  await give(wordName+'.docx',await z.generateAsync({type:'blob'}));
};
$('wordPrint').onclick=async()=>{
  if(!paper.textContent.trim())return say('Write something first.');
  try{await htmlPdf([paper.innerHTML],wordName+'.pdf')}catch(e){say('Could not create the PDF.')}
};
