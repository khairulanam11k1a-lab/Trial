// Word: real A4 pages. Text flows on to a new page by itself, with colours and a background picture.
{
const {el,panel,refresh}=design;
const W=794, H=1123, M=96, GAP=20, PITCH=H+GAP, MAX=150;
const paper=$('paper'), doc={color:'',bg:'',pic:'',op:.3,back:''};
// Full-width floats sit where one page ends and the next begins, so the lines of text step over them.
const floats=el('div',{className:'wp-floats'});
for(let i=0;i<MAX;i++)floats.append(el('i',{style:`width:0;height:${H-2*M}px`}),el('i',{style:`width:100%;height:${2*M+GAP}px`}));
const sheets=el('div',{className:'wp-sheets'}), flow=el('div',{className:'wp-flow'},floats);
const pages=el('div',{className:'wp-pages'},sheets,flow), desk=el('div',{className:'wp-desk'},pages);
paper.before(desk);flow.append(paper);
paper.removeAttribute('data-empty');

let count=1, zoom=1;
const look=n=>{n.style.background=doc.back?`url(${doc.back}) center/100% 100%`:doc.bg||'#fff'};
// how far down the written text reaches
const bottom=()=>{
  const r=document.createRange();r.selectNodeContents(paper);
  const top=pages.getBoundingClientRect().top, k=pages.getBoundingClientRect().width/W||1;
  return Math.max(0,...[...r.getClientRects()].map(x=>(x.bottom-top)/k));
};
function paginate(){
  const k=pages.getBoundingClientRect().width/W||1;
  // a chosen page break fills the rest of its page
  for(const b of paper.querySelectorAll('.pb')){
    b.style.height='0';
    const y=(b.getBoundingClientRect().top-pages.getBoundingClientRect().top)/k;
    const next=(Math.floor((y-M)/PITCH)+1)*PITCH+M;
    b.style.height=Math.max(0,next-y)+'px';
  }
  const end=bottom();
  count=Math.min(MAX,Math.max(1,Math.floor((end-M-1)/PITCH)+1));
  while(sheets.children.length<count)sheets.append(el('div',{className:'wp-sheet'},el('span')));
  while(sheets.children.length>count)sheets.lastChild.remove();
  [...sheets.children].forEach((s,i)=>{look(s);s.firstChild.textContent=`${i+1} / ${count}`});
  pages.style.height=count*PITCH-GAP+'px';
}
const fit=()=>{
  if(!desk.clientWidth)return;
  pages.style.zoom=Math.min(1,(desk.clientWidth-12)/W)*zoom;paginate();
};
new ResizeObserver(fit).observe(desk);
let wait=0;const later=()=>{clearTimeout(wait);wait=setTimeout(paginate,60)};
paper.addEventListener('input',later);
new MutationObserver(later).observe(paper,{childList:true,subtree:true,characterData:true});
paper.addEventListener('load',later,true);
// a tap on the empty part of a page starts writing
desk.addEventListener('click',e=>{if(!paper.contains(e.target))paper.focus()});

const addPage=()=>{
  const brk=el('div',{className:'pb',contentEditable:'false'}), line=el('div',{},el('br'));
  if(!paper.lastChild)paper.append(el('div',{},el('br')));
  paper.append(brk,line);paper.focus({preventScroll:true});
  getSelection().collapse(line,0);paginate();
  line.scrollIntoView({block:'center'});
};

// remember what was selected, because the colour panel takes the focus away
let range=null;
document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&paper.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()});
const textColor=c=>{
  if(range&&!range.collapsed&&paper.contains(range.startContainer)){
    paper.focus({preventScroll:true});const s=getSelection();s.removeAllRanges();s.addRange(range);
    document.execCommand('styleWithCSS',false,true);
    document.execCommand('foreColor',false,c||doc.color||'#111111');
    document.execCommand('styleWithCSS',false,false);
  }else{doc.color=c;paper.style.color=c}
};
const change=async fn=>{fn(doc);await refresh(doc,W,H);paginate()};
panel($('word'),{
  fillName:'Page color', current:()=>doc,
  text:textColor, fill:c=>change(d=>d.bg=c),
  picture:p=>change(d=>d.pic=p), opacity:v=>change(d=>d.op=v),
});

// ---- toolbar ----
const tools=$('word').querySelector('.app-tools');
const tool=(icon,name,fn,cls)=>el('button',{type:'button',className:'tb '+cls,title:name,onclick:fn},el('b',{textContent:icon}),el('small',{textContent:name}));
tools.children[1].after(tool('＋','Add page',addPage,'blank-only'));
tools.append(tool('🔍','Smaller',()=>{zoom=Math.max(1,zoom/1.4);fit()},'blank-only'),tool('🔎','Bigger',()=>{zoom=Math.min(4,zoom*1.4);fit()},'blank-only'));

// ---- saving ----
const empty=()=>!paper.textContent.trim()&&!paper.querySelector('img,.pb,table')&&!doc.back&&!doc.bg;
const name=()=>($('word').querySelector('.app-top strong').textContent==='Word'?'document':$('word').querySelector('.app-top strong').textContent);
async function saveDocx(){
  if(empty())return say('Write something first.');
  await need('zip');
  const z=new JSZip(), ns='http://schemas.openxmlformats.org/', wns=ns+'wordprocessingml/2006/main', rns=ns+'officeDocument/2006/relationships';
  const xmlType='application/vnd.openxmlformats-officedocument.wordprocessingml.';
  const rels=list=>`<Relationships xmlns="${ns}package/2006/relationships">${list.map(([id,type,target])=>`<Relationship Id="${id}" Type="${rns}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
  const parts=[['main+xml','/word/document.xml'],['styles+xml','/word/styles.xml'],['settings+xml','/word/settings.xml'],...(doc.back?[['header+xml','/word/header1.xml']]:[])];
  z.file('[Content_Types].xml',`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="jpeg" ContentType="image/jpeg"/>${parts.map(([t,p])=>`<Override PartName="${p}" ContentType="${xmlType}${t.startsWith('main')?'document.':''}${t}"/>`).join('')}</Types>`);
  z.file('_rels/.rels',rels([['rId1','officeDocument','word/document.xml']]));
  z.file('word/styles.xml',`<w:styles xmlns:w="${wns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="282" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`);
  z.file('word/settings.xml',`<w:settings xmlns:w="${wns}">${doc.bg?'<w:displayBackgroundShape/>':''}</w:settings>`);
  const links=[['rId1','styles','styles.xml'],['rId2','settings','settings.xml']];
  let header='';
  if(doc.back){
    // the background picture sits behind the text on every page, placed through the page header
    links.push(['rId3','header','header1.xml']);header='<w:headerReference w:type="default" r:id="rId3"/>';
    z.file('word/media/back.jpeg',doc.back.split(',')[1],{base64:true});
    z.file('word/_rels/header1.xml.rels',rels([['rId1','image','media/back.jpeg']]));
    const size='cx="7560000" cy="10692000"', a=ns+'drawingml/2006/';
    z.file('word/header1.xml',`<w:hdr xmlns:w="${wns}" xmlns:r="${rns}" xmlns:wp="${a}wordprocessingDrawing" xmlns:a="${a}main" xmlns:pic="${a}picture"><w:p><w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent ${size}/><wp:wrapNone/><wp:docPr id="1" name="Background"/><a:graphic><a:graphicData uri="${a}picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="back.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p></w:hdr>`);
  }
  const base=doc.color?{color:doc.color.slice(1)}:{};
  if(paper.style.fontFamily)base.font=paper.style.fontFamily.split(',')[0].replace(/["']/g,'').trim();
  if(paper.style.fontSize)base.size=Math.round(parseFloat(paper.style.fontSize)*1.5);
  base.pics=[];
  const body=docxBody(paper,base);
  base.pics.forEach((src,i)=>{z.file(`word/media/pic${i+1}.jpeg`,src.split(',')[1],{base64:true});links.push([`rIdPic${i+1}`,'image',`media/pic${i+1}.jpeg`])});
  z.file('word/_rels/document.xml.rels',rels(links));
  z.file('word/document.xml',`<w:document xmlns:w="${wns}" xmlns:r="${rns}">${doc.bg?`<w:background w:color="${doc.bg.slice(1)}"/>`:''}<w:body>${body}<w:sectPr>${header}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  await give(name()+'.docx',await z.generateAsync({type:'blob'}));
}
async function savePdf(){
  if(empty())return say('Write something first.');
  say('Making the PDF…');
  const stage=el('div',{className:'pdf-box'});
  try{
    await need('h2c');paginate();
    const copy=pages.cloneNode(true);copy.style.zoom=1;
    copy.querySelector('#paper').removeAttribute('contenteditable');
    copy.querySelectorAll('.wp-sheet>span').forEach(n=>n.remove());
    copy.querySelectorAll('.wp-sheet').forEach(n=>n.style.boxShadow='none');   // h2c would paint it over the page
    const sheet=el('div',{style:`width:${W}px;height:${H}px;overflow:hidden;position:relative`},copy);
    stage.append(sheet);$('word').append(stage);
    const origin=copy.getBoundingClientRect();
    for(const span of copy.querySelectorAll('.ln')){
      for(const r of span.getClientRects())copy.append(el('div',{style:`position:absolute;left:${r.left-origin.left}px;top:${r.bottom-origin.top-1}px;width:${r.width}px;height:4px;background:${span.style.textDecorationColor}`}));
      span.style.textDecoration='none';
    }
    const pdf=await PDFLib.PDFDocument.create();
    for(let i=0;i<count;i++){
      copy.style.marginTop=-i*PITCH+'px';
      const shot=await html2canvas(sheet,{scale:1.6,backgroundColor:'#fff'});
      pdf.addPage([595,842]).drawImage(await pdf.embedJpg(shot.toDataURL('image/jpeg',.9)),{x:0,y:0,width:595,height:842});
    }
    await give(name()+'.pdf',new Blob([await pdf.save()]));
  }catch(e){say('Could not create the PDF.')}
  stage.remove();
}
const openedSave=$('wordSave').onclick, openedPdf=$('word').querySelector('.app-top button:last-child').onclick;
$('wordSave').onclick=e=>office.views.word.file?openedSave(e):saveDocx();
$('word').querySelector('.app-top button:last-child').onclick=e=>office.views.word.file?openedPdf(e):savePdf();
paginate();
}
