// Open Word and PowerPoint files as real pages / slides, edit the text in place, and full screen.
{
LIB.docx='https://cdn.jsdelivr.net/npm/docx-preview@0.3.6/dist/docx-preview.min.js';
LIB.pptxview='https://cdn.jsdelivr.net/npm/pptx-preview@1.0.7/dist/pptx-preview.umd.js';
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const button=(text,fn)=>el('button',{type:'button',textContent:text,onclick:fn});

// ---- full screen for all three editors ----
const fulls={};
for(const id of ['word','excel','slides']){
  const sec=$(id);
  const b=button('⛶ Full screen',()=>set(!sec.classList.contains('full')));
  const set=on=>{sec.classList.toggle('full',on);b.textContent=on?'✕ Close full screen':'⛶ Full screen';views[id]?.fit()};
  const main=sec.querySelector('.row');main.classList.add('main-row');main.append(b);fulls[id]=set;
}
$('xOpen').addEventListener('change',()=>{if($('xOpen').files.length)fulls.excel(true)});

// ---- the page view ----
const views={};
function makeView(id){
  const page=el('div',{className:'fp-page'}), scroll=el('div',{className:'fp-scroll'},page);
  let zoom=1;
  const fit=()=>{
    if(box.hidden)return;
    page.style.zoom=1;
    const w=Math.max(...[...page.querySelectorAll(v.pages)].map(p=>p.offsetWidth),1);
    page.style.width=w+'px';
    let k=(scroll.clientWidth-12)/w;
    if(id==='slides'){const h=Math.max(...[...page.querySelectorAll(v.pages)].map(p=>p.offsetHeight),1);k=Math.min(k,(scroll.clientHeight-12)/h)}
    page.style.zoom=Math.max(.05,Math.min(1.5,k))*zoom;
  };
  const tools=el('div',{className:'row'},
    button('🔍−',()=>{zoom=Math.max(.5,zoom/1.3);fit()}),button('🔍+',()=>{zoom=Math.min(5,zoom*1.3);fit()}),
    button('Save PDF',()=>savePdf(v)),button('✚ New',()=>close()));
  const box=el('div',{className:'fp',hidden:true},tools,scroll);
  $(id).append(box);
  const close=()=>{box.hidden=true;page.textContent='';v.file=null;$(id).classList.remove('viewing')};
  const v={id,page,box,fit,file:null,name:'',close,reset:()=>zoom=1};
  return views[id]=v;
}
addEventListener('resize',()=>Object.values(views).forEach(v=>v.fit()));
window.office={views,fulls,savePdf:v=>savePdf(v)};

// ---- writing edited text back into the original file ----
const plain=t=>t.replace(/\u2003/g,'').replace(/\u00a0/g,' ');
const key=t=>t.replace(/\s/g,'');
// change only the letters that differ, so that each part keeps its own style
function patch(runs,before,after){
  const joined=runs.map(r=>r.textContent).join('');
  if(joined!==before){runs.forEach((r,i)=>r.textContent=i?'':after);return}
  let a=0;while(a<before.length&&before[a]===after[a])a++;
  let z=0;while(z<before.length-a&&z<after.length-a&&before[before.length-1-z]===after[after.length-1-z])z++;
  const cut=before.length-z, add=after.slice(a,after.length-z);
  // edits in several places: keep every letter that stayed in its own part
  const old=before.slice(a,cut), n=old.length, m=add.length;
  if(n&&m&&n*m<4e6){
    const L=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=old[i]===add[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    const out=runs.map(()=>''), owner=[];runs.forEach((r,k)=>{for(let c=0;c<r.textContent.length;c++)owner.push(k)});
    let at=owner[a-1]??owner[0]??0;
    const keep=(pos,ch)=>{at=owner[pos];out[at]+=ch};
    for(let c=0;c<a;c++)keep(c,before[c]);
    for(let i=0,j=0;i<n||j<m;){
      if(i<n&&j<m&&old[i]===add[j]){keep(a+i,old[i]);i++;j++}
      else if(j<m&&(i===n||L[i][j+1]>=L[i+1][j]))out[at]+=add[j++];
      else i++;
    }
    for(let c=cut;c<before.length;c++)keep(c,before[c]);
    runs.forEach((r,k)=>{if(r.textContent!==out[k]){r.textContent=out[k];if(r.tagName==='w:t')r.setAttribute('xml:space','preserve')}});
    return;
  }
  let pos=0, done=false;
  for(const r of runs){
    const t=r.textContent, s=pos, e=pos+t.length;pos=e;
    let mid='';if(!done&&a>=s&&a<=e){mid=add;done=true}
    const next=t.slice(0,Math.max(0,a-s))+mid+t.slice(Math.max(0,cut-s));
    if(next!==t){r.textContent=next;if(r.tagName==='w:t')r.setAttribute('xml:space','preserve')}
  }
}
// pair the lines on screen with the lines in the file, in order
function pair(screen,doc,paraTag,runTag,text){
  let from=0, blank=[];const out=[];
  // empty lines are matched in order between the lines that have words
  const fill=(a,z)=>{for(let i=a;i<z&&blank.length;i++)if(!key(text(screen[i])))out.push({el:screen[i],p:blank.shift(),runs:[]});blank=[]};
  for(const p of tags(doc,paraTag)){
    if(tags(p,paraTag).length)continue;
    const runs=tags(p,runTag), k=key(runs.map(r=>r.textContent).join(''));
    if(!k){blank.push(p);continue}
    for(let i=from;i<screen.length;i++)if(key(text(screen[i]))===k){fill(from,i);out.push({el:screen[i],runs});from=i+1;break}
    blank=[];
  }
  fill(from,screen.length);
  return out;
}
// the pieces of a line, one for each differently styled part
const pieces=e=>{const w=document.createTreeWalker(e,4), out=[];let n;while((n=w.nextNode())){const t=plain(n.data);if(t)out.push(t)}return out};
const remember=v=>{v.lines=[...v.page.querySelectorAll(v.text)].map(e=>({e,was:plain(e.textContent),parts:pieces(e)}))};
async function saveOriginal(v,parts){
  await need('zip');
  const z=await JSZip.loadAsync(await v.file.arrayBuffer());
  // the lines made with Enter belong to the line above them
  const group=e=>{const all=[e];for(let n=e.nextElementSibling;n?.dataset.cont;n=n.nextElementSibling)all.push(n);return all};
  const whole=e=>group(e).map(n=>plain(n.textContent)).join('');
  const retyped=l=>whole(l.e)!==l.was;
  const changed=v.lines.filter(l=>retyped(l)||group(l.e).length>1||group(l.e).some(fileFormat.has)), done=new Set();
  // lines are matched to the file by the text they had when opened
  const before=new Map(v.lines.map(l=>[l.e,l.was])), was=e=>before.get(e)??'';
  if(changed.length)for(const {name,screen,para,run} of await parts(z)){
    const doc=xml(await z.file(name).async('string'));let touched=false;
    for(let {el:line,runs,p} of pair(screen,doc,para,run,was)){
      const l=changed.find(c=>c.e===line);if(!l)continue;
      // an empty line gets a place for its words
      if(!runs.length){
        const make=n=>doc.createElementNS(p.namespaceURI,p.prefix+':'+n), r=make('r'), t=make('t');r.append(t);
        p.insertBefore(r,[...p.children].find(c=>c.localName==='endParaRPr')||null);runs=[t];
      }
      // the paragraph is found before its pieces are replaced
      if(retyped(l)){
        const now=pieces(line);
        // same parts as before: change each one by itself, so bold and colour stay where they were
        if(group(line).length===1&&now.length===runs.length&&l.parts.length===runs.length&&runs.every((r,i)=>r.textContent===l.parts[i]))
          runs.forEach((r,i)=>{if(r.textContent!==now[i]){r.textContent=now[i];if(r.tagName==='w:t')r.setAttribute('xml:space','preserve')}});
        else patch(runs,l.was,whole(line));
      }
      fileFormat.write(doc,group(line),runs);
      touched=true;done.add(l);
    }
    if(touched)z.file(name,new XMLSerializer().serializeToString(doc));
  }
  const ext=v.id==='word'?'.docx':'.pptx';
  await give(v.name+ext,await z.generateAsync({type:'blob'}));
  if(done.size<changed.length)say('Saved, but some changed lines could not be written into the file.');
}

async function savePdf(v){
  say('Making the PDF…');
  try{
    await need('h2c');
    const zoom=v.page.style.zoom;v.page.style.zoom=1;v.page.classList.add('all');
    let pdf;
    try{
      pdf=await PDFLib.PDFDocument.create();
      for(const p of v.page.querySelectorAll(v.pages)){
        const shot=await html2canvas(p,{scale:2,backgroundColor:'#fff',useCORS:true});
        const w=p.offsetWidth, h=parseFloat(getComputedStyle(p).minHeight)||p.offsetHeight;
        const step=Math.round(shot.width*h/w);
        // a long section is cut into paper pages
        for(let y=0;y<shot.height-8;y+=step){
          const c=el('canvas',{width:shot.width,height:step}), x=c.getContext('2d');
          x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(shot,0,-y);
          const img=await pdf.embedJpg(c.toDataURL('image/jpeg',.92));
          pdf.addPage([w*.75,h*.75]).drawImage(img,{x:0,y:0,width:w*.75,height:h*.75});
        }
      }
    }finally{v.page.style.zoom=zoom;v.page.classList.remove('all')}
    await give(v.name+'.pdf',new Blob([await pdf.save()]));
  }catch(e){say('Could not create the PDF.')}
}

async function show(v,f){
  v.file=f;v.name=stem(f);v.reset();v.box.hidden=false;$(v.id).classList.add('viewing');fulls[v.id](true);
}

// ---- Word ----
const word=makeView('word');word.pages='section.docx';word.text='section.docx>article p';
const oldWordOpen=$('wordOpen').onchange, oldWordSave=$('wordSave').onclick;
$('wordOpen').onchange=async e=>{
  const input=e.target, f=input.files[0];if(!f)return;
  try{
    say('Opening…');
    await need('zip');await need('docx','purify');   // docx-preview needs JSZip to be there first
    word.page.textContent='';await show(word,f);
    await docx.renderAsync(await f.arrayBuffer(),word.page,null,{ignoreLastRenderedPageBreak:false,useBase64URL:true});
    // links in a file must not be able to run anything
    word.page.querySelectorAll('a[href]').forEach(a=>{if(!/^(https?:|mailto:|#)/i.test(a.getAttribute('href')))a.removeAttribute('href')});
    word.page.querySelectorAll('iframe,object,embed,script').forEach(n=>n.remove());
    word.page.contentEditable='true';
    word.page.querySelectorAll('header,footer').forEach(n=>n.contentEditable='false');
    remember(word);word.fit();input.value='';say('Opened. Tap any line to change it, then Save .docx.');
  }catch(err){word.close();fulls.word(false);await oldWordOpen(e)}
};
$('wordSave').onclick=async e=>{
  if(!word.file)return oldWordSave(e);
  try{await saveOriginal(word,async()=>[{name:'word/document.xml',screen:[...word.page.querySelectorAll(word.text)],para:'w:p',run:'w:t'}])}
  catch(err){say('Could not save the file.')}
};

// ---- PowerPoint ----
const deckView=makeView('slides');deckView.pages='.pptx-preview-slide-wrapper';deckView.text='.slide-wrapper p';
const oldSlidesOpen=$('sOpen').onchange, oldSlidesSave=$('sSave').onclick;
$('sOpen').onchange=async e=>{
  const input=e.target, f=input.files[0];if(!f)return;
  try{
    say('Opening…');
    await need('zip');await need('pptxview');
    deckView.page.textContent='';await show(deckView,f);
    const viewer=pptxPreview.init(deckView.page,{width:960,height:540});
    await viewer.preview(await f.arrayBuffer());
    const zz=await JSZip.loadAsync(await f.arrayBuffer()), sz=tags(xml(await zz.file('ppt/presentation.xml').async('string')),'p:sldSz')[0];
    deckView.scale=960/((+sz?.getAttribute('cx')||12192000)/12700);
    if(!deckView.page.querySelector(deckView.pages))throw new Error('empty');
    deckView.page.contentEditable='true';
    deckView.page.querySelectorAll('.slide-master-wrapper,.slide-layout-wrapper').forEach(n=>n.contentEditable='false');
    remember(deckView);deckView.fit();input.value='';say('Opened. Tap any line to change it, then Save .pptx.');
  }catch(err){deckView.close();fulls.slides(false);await oldSlidesOpen(e)}
};
// slide files in the order they are shown
async function slideOrder(z){
  const rels=new Map(tags(xml(await z.file('ppt/_rels/presentation.xml.rels').async('string')),'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
  return tags(xml(await z.file('ppt/presentation.xml').async('string')),'p:sldId').map(s=>'ppt/'+rels.get(s.getAttribute('r:id')).replace(/^\/?(ppt\/)?/,''));
}
$('sSave').onclick=async e=>{
  if(!deckView.file)return oldSlidesSave(e);
  try{
    await saveOriginal(deckView,async z=>{
      const slides=[...deckView.page.querySelectorAll(deckView.pages)];
      return (await slideOrder(z)).map((name,i)=>({name,screen:[...slides[i]?.querySelectorAll(deckView.text)||[]],para:'a:p',run:'a:t'}));
    });
  }catch(err){say('Could not save the file.')}
};
}
