// Word and PowerPoint screens laid out like the phone apps: title bar, page, slide list, toolbar.
{
const {views,fulls,savePdf}=window.office;
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const div=(cls,...kids)=>el('div',{className:cls},...kids);
// a toolbar item: big icon with a small name under it
const item=(node,icon,name,cls='')=>{
  const input=node.querySelector?.('input');
  node.replaceChildren(el('b',{textContent:icon}),el('small',{textContent:name}));if(input)node.append(input);
  node.classList.add('tb');if(cls)node.classList.add(cls);node.title=name;return node;
};
const btn=(icon,name,fn,cls)=>item(el('button',{type:'button',onclick:fn}),icon,name,cls);
const go=view=>document.querySelector(`[data-go="${view}"]`).click();
const toast=div('app-toast');toast.hidden=true;toast.setAttribute('role','status');
let timer;
new MutationObserver(()=>{
  const t=$('msg').textContent, sec=$(document.body.dataset.view);
  if(!t||!sec?.classList.contains('app'))return;
  sec.append(toast);toast.textContent=t;toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,3500);
}).observe($('msg'),{childList:true,characterData:true,subtree:true});

function makeApp(id,label,save,open){
  const sec=$(id), v=views[id];
  sec.querySelector('.main-row').lastElementChild.remove();      // old full screen button
  fulls[id]=()=>v.fit();
  const title=el('strong',{textContent:label});
  save.textContent='Save';
  const pdf=el('button',{type:'button',textContent:'PDF'});
  const top=div('app-top',el('button',{type:'button',textContent:'‹',className:'app-back',ariaLabel:'Back to Home',onclick:()=>go('home')}),title,save,pdf);
  const stage=div('app-stage'), tools=div('app-tools');
  const [zoomOut,zoomIn,,fresh]=v.box.firstElementChild.children;
  item(zoomOut,'🔍','Smaller','file-only');item(zoomIn,'🔎','Bigger','file-only');item(fresh,'📄','New','file-only');
  v.box.firstElementChild.remove();
  item(open,'📂','Open');
  return {sec,v,title,pdf,top,stage,tools,end:[zoomOut,zoomIn,fresh]};
}
// the big Home / Word / Excel / PowerPoint bar at the very bottom of each app
const switcher=current=>{
  const bar=el('div',{className:'app-switch',role:'navigation',ariaLabel:'Switch app'});
  for(const [view,icon,name] of [['home','⌂','Home'],['word','W','Word'],['excel','X','Excel'],['slides','P','PowerPoint']]){
    const b=btn(icon,name,()=>{if(view!==current)go(view)},'sw-'+view);
    if(view===current){b.classList.add('here');b.setAttribute('aria-current','page')}
    bar.append(b);
  }
  return bar;
};
function finishApp(a,...middle){
  const head=a.sec.querySelector('.office-sw'), rows=[...a.sec.children].filter(n=>n!==head);
  head.hidden=true;   // its buttons still do the switching
  rows.filter(n=>n.classList.contains('row')).forEach(n=>n.hidden=true);   // slide() still writes to the old controls
  a.sec.append(a.top,a.stage,...middle,a.tools,switcher(a.sec.id));a.sec.classList.add('app','app-'+a.sec.id);
  const named=()=>a.title.textContent=a.v.file?a.v.name:(a.sec.id==='word'?'Word':'PowerPoint');
  new MutationObserver(named).observe(a.sec,{attributes:true,attributeFilter:['class']});
  const size=new ResizeObserver(()=>a.v.fit());size.observe(a.v.box.lastElementChild);
}

// ---- Word ----
{
  const a=makeApp('word','Word',$('wordSave'),$('wordOpen').parentElement);
  const format=[...a.sec.querySelectorAll('[data-cmd]')];
  const names={bold:['B','Bold'],italic:['I','Italic'],underline:['U','Underline'],insertUnorderedList:['•≡','Bullets'],insertOrderedList:['1≡','Numbers'],justifyLeft:['⇤','Left'],justifyCenter:['↔','Center'],undo:['↶','Undo'],redo:['↷','Redo']};
  for(const b of format){
    const [icon,name]=b.dataset.arg==='h2'?['H','Heading']:b.dataset.arg==='p'?['¶','Normal']:names[b.dataset.cmd];
    item(b,icon,name,'blank-only');b.classList.add('k-'+b.dataset.cmd);
  }
  const print=$('wordPrint');
  a.pdf.onclick=()=>a.v.file?savePdf(a.v):print.onclick();
  a.stage.append($('paper'),a.v.box);
  a.tools.append($('wordOpen').parentElement,...format,...a.end);
  finishApp(a);
}

// ---- PowerPoint ----
{
  const a=makeApp('slides','PowerPoint',$('sSave'),$('sOpen').parentElement);
  const view=a.v, card=$('card'), strip=div('app-thumbs');
  let cur=0;
  // one slide as a fixed 720 x 405 picture, used for the small list and for the PDF
  const drawn=s=>{
    const d=div('sl'+(s.img?' has-img':''),div('sl-title',s.title),div('sl-body',s.body));
    slideStyle(s,d.children[0],d.children[1]);d.style.color=s.color||'#111';d.style.background=s.back?`url(${s.back}) center/100% 100%`:s.bg||'#fff';
    if(s.img)d.append(el('img',{src:s.img,alt:''}));d.append(...(s.shapes||[]).map(shapeNode));return d;
  };
  const shown=()=>[...view.page.querySelectorAll(view.pages)];
  const small=(n,i)=>{
    const node=view.file?shown()[i].cloneNode(true):n;
    node.classList.remove('off');
    if(view.file){node.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));node.removeAttribute('contenteditable')}
    const inner=div('th-in',node);inner.inert=true;
    inner.style.zoom=96/(view.file?960:720);
    return inner;
  };
  const thumb=(i)=>el('button',{type:'button',className:'th'+(i===(view.file?cur:at_)?' on':''),ariaLabel:'Slide '+(i+1),onclick:()=>pick(i)},el('span',{textContent:i+1}),small(view.file?null:drawn(deck[i]),i));
  const list=()=>{
    const n=view.file?shown().length:deck.length;
    strip.replaceChildren(...Array.from({length:n},(_,i)=>thumb(i)));
    if(!view.file)strip.append(el('button',{type:'button',className:'th add',textContent:'+',ariaLabel:'New slide',onclick:()=>$('sAdd').click()}));
    strip.querySelector('.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  const redraw=i=>strip.children[i]?.replaceWith(thumb(i));
  function pick(i){
    if(!view.file){at_=i;slide();return}
    cur=i;shown().forEach((p,j)=>p.classList.toggle('off',j!==i));
    [...strip.children].forEach((t,j)=>t.classList.toggle('on',j===i));
    view.fit();
  }
  const base=slide;slide=function(){base();list()};
  for(const f of ['sTitle','sBody'])$(f).addEventListener('input',()=>redraw(at_));
  let wait;view.page.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(()=>redraw(cur),300)});
  const openOld=$('sOpen').onchange;
  $('sOpen').onchange=async e=>{await openOld(e);cur=0;if(view.file){pick(0);list();view.fit()}else list()};
  const fresh=a.end[2], shut=fresh.onclick;fresh.onclick=()=>{shut();list();fit()};

  const stage=a.stage, slot=div('card-slot',card);
  const fit=()=>{const k=Math.min((stage.clientWidth-16)/720,(stage.clientHeight-16)/405);if(k>0)card.style.zoom=Math.min(1.5,k)*(window.slideZoom||1)};
  window.fitSlide=fit;window.drawnSlide=drawn;
  new ResizeObserver(fit).observe(stage);
  const oldPdf=async()=>{
    say('Making the PDF…');
    const box=div('pdf-box');document.body.append(box);
    try{
      await need('h2c');
      const pdf=await PDFLib.PDFDocument.create();
      for(const s of deck){
        const d=drawn(s);box.replaceChildren(d);for(const img of d.querySelectorAll('img'))await img.decode();
        if(s.back){const i=new Image();i.src=s.back;await i.decode()}
        const shot=await html2canvas(d,{scale:2,backgroundColor:'#fff'});
        pdf.addPage([720,405]).drawImage(await pdf.embedJpg(shot.toDataURL('image/jpeg',.92)),{x:0,y:0,width:720,height:405});
      }
      await give(deckName+'.pdf',new Blob([await pdf.save()]));
    }catch(e){say('Could not create the PDF.')}
    box.remove();
  };
  a.pdf.onclick=()=>view.file?savePdf(view):oldPdf();

  const add=item($('sAdd'),'＋','New slide','blank-only'), del=item($('sDel'),'🗑','Delete','blank-only');
  const pic=item($('sPic').parentElement,'🖼','Picture','blank-only'), nopic=item($('sNoImg'),'✂','No picture','blank-only');
  stage.append(slot,view.box);
  a.tools.append($('sOpen').parentElement,add,pic,nopic,del,...a.end);
  finishApp(a,strip);
  list();
}

// ---- Excel ----
{
  const sec=$('excel');
  sec.querySelector('.main-row').lastElementChild.remove();      // old full screen button
  fulls.excel=()=>{};
  const head=sec.querySelector('.office-sw'), rows=[...sec.children].filter(n=>n.classList.contains('row'));
  const title=el('strong',{textContent:'Excel'}), save=$('xSave'), pdf=$('xPdf');
  save.textContent='Save';pdf.textContent='PDF';
  const top=div('app-top',el('button',{type:'button',textContent:'‹',className:'app-back',ariaLabel:'Back to Home',onclick:()=>go('home')}),title,save,pdf);
  const formulaBar=$('xBar').parentElement;formulaBar.className='app-fx';formulaBar.insertBefore(el('i',{textContent:'fx'}),$('xBar'));
  $('xOpen').addEventListener('change',()=>{const f=$('xOpen').files[0];if(f)title.textContent=stem(f)},true);

  // sheet tabs like Excel, driving the hidden list
  const select=$('xSheet'), sheets=div('app-sheets');select.hidden=true;
  const tabs=()=>sheets.replaceChildren(...[...select.options].map(o=>el('button',{type:'button',textContent:o.text,className:o.value===select.value?'here':'',onclick:()=>{select.value=o.value;select.dispatchEvent(new Event('change'))}})),select);
  new MutationObserver(tabs).observe(select,{childList:true});

  let cell=null;
  $('xGrid').addEventListener('focusin',e=>cell=e.target);
  const sum=()=>{
    if(!cell?.isConnected)return say('Tap the empty cell under the numbers first.');
    const [r,c]=cell.dataset.k.split(',').map(Number), at=(r,c)=>$('xGrid').querySelector(`input[data-k="${r},${c}"]`);
    const name=(r,c)=>at(r,c).getAttribute('aria-label'), number=(r,c)=>{const v=at(r,c)?.value.trim();return !!v&&!isNaN(v)};
    let y=r,x=c;while(number(y-1,c))y--;
    if(y===r)while(number(r,x-1))x--;
    if(y===r&&x===c)return say('No numbers above or to the left of this cell.');
    const into=cell;into.focus();
    into.value=`=SUM(${y<r?name(y,c):name(r,x)}:${y<r?name(r-1,c):name(r,c-1)})`;
    into.dispatchEvent(new Event('input',{bubbles:true}));into.blur();
  };

  const add=item($('xRow'),'⤓','Add rows'), col=item($('xCol'),'⇥','Add column');
  const tools=div('app-tools',item($('xOpen').parentElement,'📂','Open'),btn('Σ','Sum',sum),add,col);
  head.hidden=true;
  sec.append(top,formulaBar,div('app-stage',$('xWrap')),sheets,tools,switcher('excel'));
  rows.filter(n=>n!==formulaBar).forEach(n=>n.hidden=true);
  sec.classList.add('app','app-excel');
  tabs();
}
}
