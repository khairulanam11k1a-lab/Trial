// Excel: choosing many cells, and the Home toolbar (borders, fonts, number formats, rows and columns).
{
const {el}=design, {tool,svg,letter,menu,sep}=wordTools;
const sec=$('excel'), tools=sec.querySelector('.app-tools'), grid=$('xGrid'), dw=design.drawer(sec);
const icon=(path,cls='')=>{const s=el('span',{className:'ic '+cls});s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;return s};
const path=d=>icon(`<path d="${d}"/>`);

// ---- the selected cells ----
let from=[0,0], to=[0,0], chosen=false, extending=false, dragging=false;
const size=()=>xl.sheet();
const range=()=>({r1:Math.min(from[0],to[0]),r2:Math.min(size().rows-1,Math.max(from[0],to[0])),c1:Math.min(from[1],to[1]),c2:Math.min(size().cols-1,Math.max(from[1],to[1]))});
const paintSel=()=>{
  const {r1,r2,c1,c2}=range(), many=r1!==r2||c1!==c2;
  for(const i of grid.querySelectorAll('input')){
    const [r,c]=i.dataset.k.split(',').map(Number);
    i.parentNode.classList.toggle('sel',chosen&&many&&r>=r1&&r<=r2&&c>=c1&&c<=c2);
  }
  if(chosen&&many)$('xCell').textContent=xl.col(c1)+(r1+1)+':'+xl.col(c2)+(r2+1);
};
const at=node=>node?.closest?.('td')?.querySelector('input')?.dataset.k.split(',').map(Number);
const select=(a,b=a)=>{from=a;to=b;chosen=true;paintSel()};
grid.addEventListener('focusin',e=>{const p=at(e.target);if(p)select(p)});
grid.addEventListener('pointerdown',e=>{
  const th=e.target.closest('th');
  if(th){
    e.preventDefault();document.activeElement?.blur?.();
    const row=th.parentNode.rowIndex-1, column=th.cellIndex-1;
    if(row<0&&column<0)select([0,0],[size().rows-1,size().cols-1]);
    else if(row<0)select([0,column],[size().rows-1,column]);
    else select([row,0],[row,size().cols-1]);
    return;
  }
  const p=at(e.target);if(!p)return;
  if(e.shiftKey||extending){e.preventDefault();to=p;chosen=true;paintSel()}
  else if(e.pointerType==='mouse')dragging=true;
});
grid.addEventListener('pointerover',e=>{const p=at(e.target);if(dragging&&p&&e.buttons){to=p;paintSel()}});
addEventListener('pointerup',()=>dragging=false);

// ---- undo and redo ----
let past=[], future=[], typed=false;
const snap=()=>{const s=xl.sheet();return {s,data:JSON.stringify([s.cells,s.cached,s.style,s.all,s.rows,s.cols])}};
const keep=()=>{past.push(snap());if(past.length>60)past.shift();future=[]};
const step=(a,b)=>{
  const last=a.pop();if(!last)return say('Nothing to '+(a===past?'undo.':'redo.'));
  const s=last.s, now=JSON.stringify([s.cells,s.cached,s.style,s.all,s.rows,s.cols]);b.push({s,data:now});
  [s.cells,s.cached,s.style,s.all,s.rows,s.cols]=JSON.parse(last.data).map(v=>v??undefined);
  xl.build();paintSel();
};
grid.addEventListener('focusin',()=>typed=false);
grid.addEventListener('beforeinput',()=>{if(!typed){keep();typed=true}});
$('xBar').addEventListener('beforeinput',()=>{if(!typed){keep();typed=true}});

// ---- change the selected cells ----
const need_=()=>chosen||(say('Tap a cell first.'),false);
const keys=()=>{const {r1,r2,c1,c2}=range(), out=[];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)out.push([r,c,r+','+c]);return out};
const repaint=()=>{
  xl.paint();paintSel();
  // the cell with the cursor shows what was typed, so it is filled again by hand
  const a=document.activeElement;
  if(grid.contains(a)&&a.dataset.k){a.value=xl.sheet().cells[a.dataset.k]??'';$('xBar').value=a.value}
};
const each=fn=>{
  if(!need_())return;keep();const s=xl.sheet();s.style||={};
  for(const [r,c,k] of keys()){const cell={...s.style[k]};fn(cell,r,c,k);for(const n in cell)if(cell[n]===''||cell[n]===undefined)delete cell[n];s.style[k]=cell}
  repaint();
};
const style=(name,value)=>each(c=>c[name]=value);
const flip=name=>{if(!need_())return;const on=!keys().every(([,,k])=>xl.look(k)[name]);style(name,on||'')};
window.xlEdit={style};

// ---- borders ----
let lineStyle='thin', lineColor='#000000';
const OPPOSITE={t:['b',-1,0],b:['t',1,0],l:['r',0,-1],r:['l',0,1]};
const borders=kind=>{
  if(!need_())return;keep();const s=xl.sheet(), {r1,r2,c1,c2}=range();s.style||={};
  // a line belongs to the two cells on both sides of it
  const put=(r,c,side,line)=>{
    const [other,dr,dc]=OPPOSITE[side];
    for(const [y,x,e] of [[r,c,side],[r+dr,c+dc,other]]){
      if(y<0||x<0||y>=s.rows||x>=s.cols)continue;
      const k=y+','+x, bd={...s.style[k]?.bd};
      if(line)bd[e]=line;else delete bd[e];
      s.style[k]={...s.style[k],bd};if(!Object.keys(bd).length)delete s.style[k].bd;
    }
  };
  const own=[lineStyle,lineColor], thick=['thick',lineColor], double=['double',lineColor];
  for(const [r,c] of keys()){
    const top=r===r1, bottom=r===r2, left=c===c1, right=c===c2;
    if(kind==='none'){for(const e of 'tblr')put(r,c,e,null);continue}
    if(kind==='all'){for(const e of 'tblr')put(r,c,e,own);continue}
    if(['outside','box'].includes(kind)){const line=kind==='box'?thick:own;if(top)put(r,c,'t',line);if(bottom)put(r,c,'b',line);if(left)put(r,c,'l',line);if(right)put(r,c,'r',line);continue}
    if(kind==='inside'||kind==='insideH'){if(!bottom)put(r,c,'b',own)}
    if(kind==='inside'||kind==='insideV'){if(!right)put(r,c,'r',own)}
    if(kind.startsWith('inside'))continue;
    if(kind==='left'&&left)put(r,c,'l',own);
    if(kind==='right'&&right)put(r,c,'r',own);
    if(top&&['top','topBottom','topThick','topDouble'].includes(kind))put(r,c,'t',own);
    if(bottom){const line={bottom:own,topBottom:own,thickBottom:thick,topThick:thick,doubleBottom:double,topDouble:double}[kind];if(line)put(r,c,'b',line)}
  }
  repaint();
};
// a small picture of each border choice: faint grid, dark where the line goes
const picture=(solid,cls)=>icon(`<path class="faint" d="M4 4h16v16H4zM12 4v16M4 12h16"/><path class="${cls||''}" d="${solid}"/>`,'bd');
const T='M4 4h16', B='M4 20h16', L='M4 4v16', Rt='M20 4v16', H='M4 12h16', V='M12 4v16', BOX='M4 4h16v16H4z', DBL='M4 17h16M4 21h16';
const BORDERS=[
  ['none','No border',''],['bottom','Bottom border',B],['top','Top border',T],['left','Left border',L],['right','Right border',Rt],
  ['all','All borders',BOX+H+V],['outside','Outside borders',BOX],['box','Thick box border',BOX,'heavy'],['doubleBottom','Bottom double border',DBL],['thickBottom','Thick bottom border',B,'heavy'],
  ['topBottom','Top and bottom border',T+B],['topThick','Top and thick bottom border',T+'M4 19h16M4 21h16'],['topDouble','Top and double bottom border',T+DBL],['inside','Inside borders',H+V],['insideH','Inside horizontal border',H],
  ['insideV','Inside vertical border',V]];
const borderPanel=()=>{
  const styles=['thin','medium','thick','dashed','dotted','double'];
  const list=el('select',{ariaLabel:'Line style',onchange:e=>lineStyle=e.target.value},...styles.map(v=>new Option(v[0].toUpperCase()+v.slice(1),v)));list.value=lineStyle;
  dw.open('Borders',
    el('div',{className:'bd-grid'},...BORDERS.map(([kind,name,d,cls])=>el('button',{type:'button',title:name,ariaLabel:name,onclick:()=>{borders(kind);dw.close()}},picture(d,cls)))),
    el('div',{className:'pn-row'},el('span',{textContent:'Line style'}),list),
    el('div',{className:'tg-label',textContent:'Line color'}),
    // choosing a colour keeps the box open, so a border can be picked next
    lineColors());
};
const lineColors=()=>el('div',{className:'bd-colors'},...['#000000','#6b7280','#e11d48','#f97316','#16a34a','#2563eb','#7c3aed'].map(c=>el('button',{type:'button',ariaLabel:'Line color '+c,className:c===lineColor?'on':'',style:'background:'+c,onclick:e=>{lineColor=c;[...e.target.parentNode.children].forEach(b=>b.classList.toggle('on',b===e.target))}})),
  el('input',{type:'color',ariaLabel:'Any line color',value:lineColor,onchange:e=>lineColor=e.target.value}));

// ---- rows and columns ----
// move cells, styles and the cell names inside formulas when a row or column comes or goes
const shift=(axis,index,by)=>{
  keep();const s=xl.sheet();
  const move=map=>Object.fromEntries(Object.entries(map||{}).flatMap(([k,v])=>{
    const p=k.split(',').map(Number);
    if(by<0&&p[axis]===index)return [];
    if(p[axis]>=index+(by<0?1:0))p[axis]+=by;
    return [[p.join(),v]];
  }));
  const fix=text=>text.replace(/\b([A-Z]{1,2})(\d+)(?::([A-Z]{1,2})(\d+))?\b/gi,(m,a,b,c,d)=>{
    const read=(a,b)=>[+b-1,xl.colNum(a.toUpperCase())], write=p=>xl.col(p[1])+(p[0]+1);
    const one=read(a,b), two=c?read(c,d):null;
    if(by>0){for(const p of [one,two])if(p&&p[axis]>=index)p[axis]++}
    else{
      if(!two){if(one[axis]===index)return '#REF!';if(one[axis]>index)one[axis]--}
      else{if(one[axis]===index&&two[axis]===index)return '#REF!';if(one[axis]>index)one[axis]--;if(two[axis]>=index)two[axis]--}
    }
    return write(one)+(two?':'+write(two):'');
  });
  s.cells=move(s.cells);s.style=move(s.style);s.cached={};
  for(const k in s.cells)if(s.cells[k][0]==='=')s.cells[k]='='+fix(s.cells[k].slice(1));
  if(axis===0)s.rows=Math.max(1,s.rows+by);else s.cols=Math.max(1,Math.min(52,s.cols+by));
  chosen=false;xl.build();paintSel();
};
const line=(axis,by)=>()=>{if(!need_())return;const r=range();shift(axis,axis?r.c1:r.r1,by);dw.close()};

// ---- sum, sort, clear ----
const number=(r,c)=>typeof xl.value(r+','+c)==='number';
const total=fn=>()=>{
  dw.close();if(!need_())return;
  let {r1,r2,c1,c2}=range(), target, a, b;
  if(r1!==r2||c1!==c2){                                   // many cells: the answer goes under them, or to the right of one row
    if(r1!==r2){target=[r2+1,c1];a=[r1,c1];b=[r2,c1]}else{target=[r1,c2+1];a=[r1,c1];b=[r1,c2]}
  }else{
    let y=r1,x=c1;while(number(y-1,c1))y--;
    if(y===r1)while(number(r1,x-1))x--;
    if(y===r1&&x===c1)return say('Select the numbers, or the empty cell under them.');
    target=[r1,c1];a=[y,x];b=y<r1?[r1-1,c1]:[r1,c1-1];
  }
  keep();const s=xl.sheet();s.rows=Math.max(s.rows,target[0]+1);s.cols=Math.max(s.cols,target[1]+1);
  const put=(t,a,b)=>s.cells[t.join()]=`=${fn}(${xl.col(a[1])}${a[0]+1}:${xl.col(b[1])}${b[0]+1})`;
  if((r2>r1)&&c2>c1)for(let x=c1;x<=c2;x++)put([r2+1,x],[r1,x],[r2,x]);else put(target,a,b);
  xl.build();chosen=false;paintSel();
};
const sort=down=>()=>{
  dw.close();const {r1,r2,c1,c2}=range();
  if(!chosen||r1===r2)return say('Select the rows to sort first.');
  const s=xl.sheet(), rows=Array.from({length:r2-r1+1},(_,n)=>Array.from({length:c2-c1+1},(_,x)=>{const k=(r1+n)+','+(c1+x);return [s.cells[k],s.style?.[k]&&{...s.style[k]},xl.value(k)]}));
  if(rows.some(r=>r.some(c=>c[0]?.[0]==='=')))return say('Cells with formulas cannot be sorted.');
  keep();
  const key=r=>r[0][2];
  rows.sort((a,b)=>{const x=key(a),y=key(b);if(x===''||y==='')return (x==='')-(y==='');return (typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y)))*(down?-1:1)});
  s.style||={};
  const lines=rows.map((_,n)=>Array.from({length:c2-c1+1},(_,x)=>s.style[(r1+n)+','+(c1+x)]?.bd));
  rows.forEach((row,n)=>row.forEach(([raw,was],x)=>{const k=(r1+n)+','+(c1+x), look={...was,bd:lines[n][x]};if(!look.bd)delete look.bd;if(raw===undefined)delete s.cells[k];else s.cells[k]=raw;if(Object.keys(look).length)s.style[k]=look;else delete s.style[k]}));
  repaint();
};
const clear=what=>()=>{
  dw.close();if(!need_())return;keep();const s=xl.sheet();
  for(const [,,k] of keys()){if(what!=='look'){delete s.cells[k];delete s.cached[k]}if(what!=='text')delete s.style?.[k]}
  repaint();
};

// ---- number formats ----
const format=v=>each(c=>{c.fmt=v;if(!v)c.dp=undefined});
const decimals=d=>{if(!need_())return;const now=xl.look(range().r1+','+range().c1);const dp=Math.max(0,Math.min(6,(now.dp??(now.fmt?2:0))+d));style('dp',dp)};

// ---- find ----
const find=el('input',{type:'search',placeholder:'Find in sheet',ariaLabel:'Find in sheet',enterKeyHint:'search'});
const next=()=>{
  const q=find.value.toLowerCase();if(!q)return;
  const all=[...grid.querySelectorAll('input')], now=chosen?from[0]*size().cols+from[1]:-1;
  for(let n=1;n<=all.length;n++){
    const i=all[(now+n)%all.length];
    if(i.value.toLowerCase().includes(q)){select(i.dataset.k.split(',').map(Number));i.parentNode.scrollIntoView({block:'center',inline:'center'});$('xCell').textContent=i.getAttribute('aria-label');$('xBar').value=xl.sheet().cells[i.dataset.k]??'';i.parentNode.classList.add('sel');return}
  }
  say('Not found.');
};
find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();next()}};

// ---- the toolbar ----
const get=name=>tools.querySelector(`[title="${name}"]`);
const open=get('Open'), text=get('Text color'), fill=get('Fill color'), back=get('Background picture'), addRows=get('Add rows'), addCol=get('Add column');
const drop=(icon_,name,items)=>tool(el('span',{className:'two'},icon_,letter('▾')),name,()=>dw.open(name,menu(items())));
const list=(name,options,first,fn,cls)=>{const s=el('select',{ariaLabel:name,title:name,className:cls,onchange:()=>fn(s.value)},...options.map(([v,t])=>new Option(t,v)));s.value=first;return s};
const SIZES=[8,9,10,11,12,14,16,18,20,24,28,36];
const font=list('Font',['Calibri','Arial','Times New Roman','Georgia','Verdana','Courier New'].map(f=>[f,f]),'Calibri',v=>style('font',v),'f-font');
const fsize=list('Size',SIZES.map(n=>[n,n]),11,v=>style('size',+v),'f-size');
const grow=d=>()=>{if(!need_())return;const n=Math.max(0,Math.min(SIZES.length-1,SIZES.indexOf(xl.look(range().r1+','+range().c1).size||11)+d));fsize.value=SIZES[n];style('size',SIZES[n])};
const numbers=list('Number format',[['','General'],['number','Number'],['comma','1,000'],['currency','Currency'],['percent','Percent']],'',format,'f-style');
const rangeButton=tool(path('M4 4h7M4 4v7M20 20h-7M20 20v-7M14 4h6v6M4 14v6h6'),'Select range',()=>{
  extending=!extending;rangeButton.classList.toggle('on',extending);
  say(extending?'Now tap the last cell. Tap this icon again to stop.':'');
});
const bordersButton=tool(el('span',{className:'two'},picture(BOX+H+V),letter('▾')),'Borders',borderPanel);
tools.replaceChildren(open,
  tool(path('M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3'),'Undo',()=>step(past,future)),tool(path('M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3'),'Redo',()=>step(future,past)),rangeButton,sep(),
  font,fsize,tool(letter('A˄'),'Larger text',grow(1)),tool(letter('A˅'),'Smaller text',grow(-1)),sep(),
  tool(letter('B','k-b'),'Bold',()=>flip('b')),tool(letter('I','k-i'),'Italic',()=>flip('i')),tool(letter('U','k-u'),'Underline',()=>flip('u')),
  tool(letter('ab','k-s'),'Strikethrough',()=>flip('s')),tool(letter('D','k-du'),'Double underline',()=>flip('du')),bordersButton,fill,text,sep(),
  drop(svg('left'),'Align',()=>[[svg('left'),'Align left',()=>style('al','left')],[svg('center'),'Align center',()=>style('al','center')],[svg('right'),'Align right',()=>style('al','right')]]),
  numbers,tool(letter('.0+'),'More decimals',()=>decimals(1)),tool(letter('.0−'),'Fewer decimals',()=>decimals(-1)),sep(),
  drop(path('M12 5v14M5 12h14'),'Insert',()=>[[letter('＋'),'Row above',line(0,1)],[letter('＋'),'Column to the left',line(1,1)],[svg('rows'),'10 more rows',()=>{$('xRow').click();dw.close()}],[svg('cols'),'Column at the end',()=>{$('xCol').click();dw.close()}]]),
  drop(path('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'),'Delete',()=>[[letter('－'),'Delete row',line(0,-1)],[letter('－'),'Delete column',line(1,-1)]]),
  drop(svg('sum'),'Sum',()=>[['SUM','Sum'],['AVERAGE','Average'],['COUNT','Count'],['MAX','Max'],['MIN','Min']].map(([f,n])=>[letter('Σ'),n,total(f)])),
  drop(path('M7 4v16M3 16l4 4 4-4M14 6h7M14 12h5M14 18h3'),'Sort',()=>[[letter('A↓'),'Smallest to largest',sort(false)],[letter('Z↓'),'Largest to smallest',sort(true)]]),
  drop(path('M5 19h14M7 15l7-9 5 4-6 8H9zM11 9l5 5'),'Clear',()=>[[letter('✕'),'Text',clear('text')],[letter('✕'),'Formats',clear('look')],[letter('✕'),'Everything',clear('all')]]),
  tool(svg('find'),'Find',()=>dw.open('Find',el('div',{className:'pn-row'},find,el('button',{type:'button',textContent:'Next',onclick:next})))),
  back);
// the old add buttons stay in the page, out of sight, for the menu to press
for(const b of [addRows,addCol]){b.hidden=true;sec.append(b)}
// another sheet or file: forget the selection and the history of the old one
$('xSheet').addEventListener('change',()=>{chosen=false});
$('xOpen').addEventListener('change',()=>{past=[];future=[];chosen=false},true);
}
