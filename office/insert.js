// Word: paragraph line colour, tables and pictures.
{
const {el}=design, {tool,svg,letter,menu,back,dw,range,after}=wordTools;
const paper=$('paper');
const changed=()=>paper.dispatchEvent(new Event('input'));
const icon=path=>{const s=el('span',{className:'ic'});s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;return s};
const inPaper=()=>range()&&paper.contains(range().startContainer);

// ---- paragraph line colour: a coloured line under every line of the paragraph ----
const lineColor=color=>{
  back();
  if(!inPaper())return say('Tap inside a paragraph first.');
  // typed text that is not yet in a paragraph gets one
  if([...paper.childNodes].some(n=>n.nodeType===3&&n.data.trim()&&range().intersectsNode(n)))document.execCommand('formatBlock',false,'div');
  const r=getSelection().getRangeAt(0);
  const blocks=[...paper.querySelectorAll('div:not(.pb),p,h1,h2,h3,li,td')].filter(b=>r.intersectsNode(b)&&!b.querySelector('div,p,h1,h2,h3,li,table'));
  for(const b of blocks){
    let span=b.querySelector(':scope>span.ln');
    if(!color){if(span)span.replaceWith(...span.childNodes);continue}
    if(!span){span=el('span',{className:'ln'});span.append(...b.childNodes);b.append(span)}
    span.style.textDecorationColor=color;
  }
  if(blocks[0]){const s=getSelection();s.removeAllRanges();const c=document.createRange();c.selectNodeContents(blocks.at(-1));c.collapse(false);s.addRange(c)}
  changed();
};
const lineButton=tool(icon('M4 7h16M4 11h11M4 17h16M4 20h16'),'Paragraph line color',()=>dw.open('Paragraph line color',design.colorBox('Line color',lineColor)),'blank-only');

// ---- put something where the cursor is, or at the end ----
const insert=node=>{
  back();
  let at=inPaper()?range().endContainer:null;
  while(at&&at.parentNode!==paper)at=at.parentNode;
  const line=el('div',{},el('br'));
  if(at&&at.nodeType===1&&!at.textContent.trim()&&!at.querySelector('img,table')&&!at.classList.contains('pb'))at.replaceWith(node,line);
  else if(at)at.after(node,line);
  else paper.append(node,line);
  getSelection().collapse(node.tagName==='TABLE'?node.rows[0].cells[0]:line,0);changed();
};

// ---- tables ----
const cell=()=>el('td',{},el('br'));
const addTable=(rows,cols)=>{
  rows=Math.max(1,Math.min(30,Math.round(rows)||1));cols=Math.max(1,Math.min(10,Math.round(cols)||1));
  const body=el('tbody',{},...Array.from({length:rows},()=>el('tr',{},...Array.from({length:cols},cell))));
  const t=el('table',{className:'dt'},body);insert(t);paintTable(t);dw.close();
};
const current=()=>{if(!inPaper())return null;const n=range().startContainer;return (n.nodeType===1?n:n.parentElement).closest('#paper td')};
const tablePanel=()=>{
  const size=el('output',{textContent:'Tap a size'});
  const grid=el('div',{className:'tg'});
  for(let r=1;r<=5;r++)for(let c=1;c<=6;c++){
    const box=el('button',{type:'button',ariaLabel:`${r} by ${c} table`,onmousedown:e=>e.preventDefault(),onclick:()=>addTable(r,c)});
    box.onpointerenter=()=>{size.textContent=`${r} × ${c}`;[...grid.children].forEach((b,i)=>b.classList.toggle('on',Math.floor(i/6)<r&&i%6<c))};
    grid.append(box);
  }
  const rows=el('input',{type:'number',min:1,max:30,value:3,ariaLabel:'Rows'}), cols=el('input',{type:'number',min:1,max:10,value:3,ariaLabel:'Columns'});
  const custom=el('div',{className:'pn-row'},el('span',{textContent:'Custom'}),rows,el('span',{textContent:'rows ×'}),cols,el('span',{textContent:'columns'}),el('button',{type:'button',textContent:'Insert',onclick:()=>addTable(+rows.value,+cols.value)}));
  const td=current();
  dw.open('Table',...(td?[tableOptions(td)]:[]),grid,size,custom);
};
// draws the chosen borders on every cell
const paintTable=t=>{
  const {border='all',color='#808080',size='1'}=t.dataset, rows=[...t.rows];
  const line=on=>on?`${size}px solid ${color}`:'0 solid transparent';
  rows.forEach((row,y)=>[...row.cells].forEach((c,x)=>{
    const edge=outer=>border==='all'||(border==='outer'&&outer)||(border==='inner'&&!outer);
    Object.assign(c.style,{borderTop:line(edge(y===0)),borderBottom:line(edge(y===rows.length-1)),borderLeft:line(edge(x===0)),borderRight:line(edge(x===row.cells.length-1))});
  }));
  changed();
};
function tableOptions(td){
  const t=td.closest('table'), y=td.parentNode.rowIndex, x=td.cellIndex;
  const style=(key,value)=>()=>{t.dataset[key]=value;paintTable(t)};
  const chips=(label,items)=>[el('div',{className:'tg-label',textContent:label}),menu(items)];
  const lines=d=>icon(d);
  return el('div',{},
    ...chips('Borders',[
      [lines('M4 4h16v16H4zM12 4v16M4 12h16'),'All',style('border','all')],
      [lines('M4 4h16v16H4z'),'Outside',style('border','outer')],
      [lines('M12 4v16M4 12h16'),'Inside',style('border','inner')],
      [lines('M4 4h2M11 4h2M18 4h2M4 12h2M18 12h2M4 20h2M11 20h2M18 20h2'),'None',style('border','none')],
      [letter('―'),'Thin',style('size','1')],[letter('▬'),'Thick',style('size','3')],
    ]),
    el('div',{className:'tg-label',textContent:'Border color'}),design.colorBox('Border color',c=>{t.dataset.color=c||'#808080';paintTable(t)}),
    ...chips('Rows and columns',[
      [letter('＋'),'Add row',()=>{const row=t.rows[y];row.after(el('tr',{},...Array.from(row.cells,cell)));paintTable(t);dw.close()}],
      [letter('＋'),'Add column',()=>{for(const row of t.rows)row.cells[x]?.after(cell());paintTable(t);dw.close()}],
      [letter('－'),'Delete row',()=>{t.deleteRow(y);if(!t.rows.length)t.remove();else paintTable(t);changed();dw.close()}],
      [letter('－'),'Delete column',()=>{for(const row of t.rows)row.cells[x]?.remove();if(!t.rows[0].cells.length)t.remove();else paintTable(t);changed();dw.close()}],
      [letter('✕'),'Delete table',()=>{t.remove();changed();dw.close()}],
    ]));
}
// right click with a mouse, or press and hold with a finger, on a cell
const cellMenu=(td,px,py)=>{dw.close();dw.at({left:px,right:px,width:0,bottom:py});dw.open('Table options',tableOptions(td))};
let hold=0, held=null;
const release=()=>clearTimeout(hold);
paper.addEventListener('contextmenu',e=>{const td=e.target.closest('td');if(!td)return;e.preventDefault();release();cellMenu(td,e.clientX,e.clientY)});
paper.addEventListener('pointerdown',e=>{
  const td=e.target.closest('td');if(!td||e.pointerType==='mouse')return;
  held=[e.clientX,e.clientY];hold=setTimeout(()=>cellMenu(td,...held),550);
});
paper.addEventListener('pointermove',e=>{if(held&&Math.hypot(e.clientX-held[0],e.clientY-held[1])>8)release()});
paper.addEventListener('pointerup',release);paper.addEventListener('pointercancel',release);
const tableButton=tool(icon('M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14'),'Table',tablePanel,'blank-only');

// ---- pictures in the text ----
const file=el('input',{type:'file',accept:'image/*',hidden:true,className:'ins-file',onchange:async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const img=el('img',{src:await design.shrink(f),alt:'Picture'});await img.decode();
    img.style.width='50%';
    insert(el('div',{},img));
  }catch(err){say('Could not open that picture.')}
}});
$('word').append(file);
const picButton=tool(icon('M3 5h13v14H3zM3 16l4-4 3 3 2-2 4 4M19 3v6M16 6h6'),'Insert picture',()=>file.click(),'blank-only');
// a tap on a picture shows its size choices
paper.addEventListener('click',e=>{
  const img=e.target.closest('img');if(!img)return;
  const to=w=>()=>{img.style.width=w;changed()};
  dw.close();dw.at(img.getBoundingClientRect());
  dw.open('Picture',menu([[letter('S'),'Small',to('33%')],[letter('M'),'Half',to('50%')],[letter('L'),'Full width',to('100%')],[letter('✕'),'Remove picture',()=>{img.remove();changed();dw.close()}]]));
});

after.after(lineButton);
$('word').querySelector('.app-tools [title="Page color"]').before(tableButton,picButton);
}
