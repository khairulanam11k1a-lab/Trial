// Spreadsheet editor: cells hold text, numbers or formulas.
{
const blank=()=>({name:'Sheet1',rows:30,cols:8,cells:{},cached:{}});
let book=[blank()], sh=book[0], fileName='sheet', focus=null;
const col=c=>(c>25?String.fromCharCode(64+Math.floor(c/26)):'')+String.fromCharCode(65+c%26);
const colNum=s=>[...s].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1;

function value(key,seen){
  const raw=sh.cells[key];
  if(raw===undefined||raw==='')return '';
  if(raw[0]!=='=')return isNaN(Number(raw))?raw:Number(raw);
  if(seen.has(key))return '#LOOP';
  seen.add(key);
  let out;
  try{out=formula(raw.slice(1),seen)}catch(e){out=sh.cached[key]??'#ERR'}
  seen.delete(key);
  return out;
}
function formula(text,seen){
  const t=text.toUpperCase().match(/[A-Z]+\d+|[A-Z]+|\d+(\.\d+)?|[-+*\/^():,]|\S/g)||[];
  let i=0;
  const need_=x=>{if(t[i++]!==x)throw 0};
  const num=v=>{if(typeof v==='string'&&v[0]==='#')throw 0;const n=Number(v);if(isNaN(n))throw 0;return n};
  const ref=s=>{const m=s?.match(/^([A-Z]{1,2})(\d+)$/);if(!m)throw 0;return [+m[2]-1,colNum(m[1])]};
  const sum=()=>{let v=term();while(t[i]==='+'||t[i]==='-')v=t[i++]==='+'?num(v)+num(term()):num(v)-num(term());return v};
  const term=()=>{let v=power();while(t[i]==='*'||t[i]==='/'){if(t[i++]==='*')v=num(v)*num(power());else{const d=num(power());if(!d)throw 0;v=num(v)/d}}return v};
  const power=()=>{let v=unary();while(t[i]==='^'){i++;v=num(v)**num(unary())}return v};
  const unary=()=>{if(t[i]==='-'){i++;return -num(unary())}if(t[i]==='+'){i++;return unary()}return atom()};
  const atom=()=>{
    const x=t[i++];
    if(x==='('){const v=sum();need_(')');return v}
    if(/^\d/.test(x))return Number(x);
    if(/^[A-Z]+\d+$/.test(x)){const [r,c]=ref(x);return value(r+','+c,seen)}
    const fn={SUM:a=>a.reduce((p,q)=>p+q,0),AVERAGE:a=>{if(!a.length)throw 0;return a.reduce((p,q)=>p+q,0)/a.length},MIN:a=>a.length?Math.min(...a):0,MAX:a=>a.length?Math.max(...a):0,COUNT:a=>a.length}[x];
    if(!fn)throw 0;
    need_('(');
    const args=[];
    while(t[i]!==')'){
      if(t[i+1]===':'){
        const [r1,c1]=ref(t[i]), [r2,c2]=ref(t[i+2]);i+=3;
        if((Math.abs(r2-r1)+1)*(Math.abs(c2-c1)+1)>26000)throw 0;
        for(let r=Math.min(r1,r2);r<=Math.max(r1,r2);r++)for(let c=Math.min(c1,c2);c<=Math.max(c1,c2);c++){const v=value(r+','+c,seen);if(typeof v==='number')args.push(v);else if(String(v)[0]==='#')throw 0}
      }else{const v=sum();if(v!=='')args.push(num(v))}
      if(t[i]===',')i++;else break;
    }
    need_(')');return fn(args);
  };
  const out=sum();if(i!==t.length)throw 0;
  return typeof out==='number'?Math.round(out*1e10)/1e10:out;
}
const shown=key=>String(value(key,new Set()));
const grid=$('xGrid');
// colours: one for the whole sheet, and one for single cells on top of it
const look=(s,k)=>({...s.all,...s.style?.[k]});
// how a number is written in a cell
function written(k){
  const v=value(k,new Set()), l=look(sh,k);
  if(typeof v!=='number'||!l.fmt&&l.dp===undefined)return String(v);
  const dp=l.dp??2, n=(l.fmt==='percent'?v*100:v).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp,useGrouping:l.fmt==='comma'||l.fmt==='currency'});
  return l.fmt==='percent'?n+'%':l.fmt==='currency'?(v<0?'-$'+n.slice(1):'$'+n):n;
}
const LINE={thin:'1px solid',medium:'2px solid',thick:'3px solid',dashed:'1px dashed',dotted:'1px dotted',double:'3px double'};
const edge=e=>e?`${LINE[e[0]]} ${e[1]}`:'';
// the CSS of one cell: of the box for borders and fill, of the text for the letters
const boxCss=l=>({background:l.bg||'',borderTop:edge(l.bd?.t),borderBottom:edge(l.bd?.b),borderLeft:edge(l.bd?.l),borderRight:edge(l.bd?.r)});
const textCss=l=>({color:l.color||'',fontWeight:l.b?'700':'',fontStyle:l.i?'italic':'',textDecorationLine:[(l.u||l.du)&&'underline',l.s&&'line-through'].filter(Boolean).join(' '),
  textDecorationStyle:l.du?'double':'',textAlign:l.al||'',fontFamily:l.font||'',fontSize:l.size?l.size*4/3+'px':''});
function paintLook(){
  grid.style.backgroundImage=sh.back?`url(${sh.back})`:'';grid.classList.toggle('has-back',!!sh.back);
  for(const i of grid.querySelectorAll('input')){
    const l=look(sh,i.dataset.k), box=boxCss(l);
    Object.assign(i.style,textCss(l));i.style.background=box.background;delete box.background;Object.assign(i.parentNode.style,box);
  }
  paintValues();
}
function paintValues(){
  for(const i of grid.querySelectorAll('input'))if(i!==document.activeElement)i.value=written(i.dataset.k);
}
function build_(){
  grid.textContent='';
  const head=grid.insertRow();head.append(document.createElement('th'));
  for(let c=0;c<sh.cols;c++)head.append(Object.assign(document.createElement('th'),{textContent:col(c)}));
  for(let r=0;r<sh.rows;r++){
    const tr=grid.insertRow();tr.append(Object.assign(document.createElement('th'),{textContent:r+1}));
    for(let c=0;c<sh.cols;c++){
      const i=document.createElement('input');i.dataset.k=r+','+c;i.setAttribute('aria-label',col(c)+(r+1));
      tr.insertCell().append(i);
    }
  }
  focus=null;$('xBar').value='';$('xCell').textContent='';
  const s=$('xSheet');s.textContent='';book.forEach((b,k)=>s.add(new Option(b.name,k)));s.value=book.indexOf(sh);
  paintValues();paintLook();
}
window.xl={sheet:()=>sh,paint:paintLook,build:()=>build_(),col,colNum,value:k=>value(k,new Set()),look:k=>look(sh,k),boxCss,textCss,written,name:()=>fileName};
const set=(key,v)=>{if(v==='')delete sh.cells[key];else sh.cells[key]=v;delete sh.cached[key]};
grid.addEventListener('focusin',e=>{
  focus=e.target;const k=focus.dataset.k, [r,c]=k.split(',').map(Number);
  focus.value=sh.cells[k]??'';$('xBar').value=focus.value;$('xCell').textContent=col(c)+(r+1);
});
grid.addEventListener('input',e=>{set(e.target.dataset.k,e.target.value);$('xBar').value=e.target.value});
grid.addEventListener('focusout',()=>setTimeout(paintValues));
grid.addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  const [r,c]=e.target.dataset.k.split(',').map(Number);
  grid.querySelector(`input[data-k="${r+1},${c}"]`)?.focus();
});
$('xBar').oninput=e=>{if(focus){set(focus.dataset.k,e.target.value);focus.value=e.target.value}};
$('xBar').onchange=paintValues;
$('xRow').onclick=()=>{sh.rows+=10;build_()};
$('xCol').onclick=()=>{if(sh.cols<52){sh.cols+=1;build_()}};
$('xSheet').onchange=e=>{sh=book[+e.target.value];build_()};
$('xOpen').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>MAX)return say('Too large. The limit is 100 MB.');
  say('Opening…');
  try{
    await need('xlsx');
    const wb=XLSX.read(await f.arrayBuffer());let cut=false;
    book=wb.SheetNames.map(name=>{
      const ws=wb.Sheets[name], s={...blank(),name,cells:{},cached:{}};
      for(const [a,cell] of Object.entries(ws)){
        if(a[0]==='!')continue;
        const {r,c}=XLSX.utils.decode_cell(a);
        if(r>=500||c>=52){cut=true;continue}
        const k=r+','+c;
        if(cell.f){s.cells[k]='='+cell.f;s.cached[k]=cell.w??cell.v}else s.cells[k]=String(cell.t==='n'&&!/[\/:-]/.test(cell.w?.slice(1)||'')?cell.v:cell.w??cell.v??'');
        s.rows=Math.max(s.rows,r+1);s.cols=Math.max(s.cols,c+1);
      }
      return s;
    });
    sh=book[0];fileName=stem(f);build_();
    say('Opened. Colours, charts and cell styles are not kept.'+(cut?' Only 500 rows and 52 columns are shown, and saving drops the rest.':''));
  }catch(err){say('Could not open. Choose an .xlsx, .xls or .csv file.')}
};
// the spreadsheet library writes no colours or pictures, so they are added to the file here
async function dress(data){
  if(!book.some(s=>s.all||s.style||s.back))return new Blob([data]);
  await need('zip');
  const z=await JSZip.loadAsync(data), fills=[], borders=['<border/>'], formats=[];
  const id=(list,v)=>{const i=list.indexOf(v);return i<0?list.push(v)-1:i};
  const argb=c=>'FF'+c.slice(1).toUpperCase();
  const font=l=>`<font>${l.b?'<b/>':''}${l.i?'<i/>':''}${l.s?'<strike/>':''}${l.du?'<u val="double"/>':l.u?'<u/>':''}<sz val="${l.size||11}"/>${l.color?`<color rgb="${argb(l.color)}"/>`:''}<name val="${l.font||'Calibri'}"/></font>`;
  const side=(tag,e)=>e?`<${tag} style="${e[0]}"><color rgb="${argb(e[1])}"/></${tag}>`:`<${tag}/>`;
  const fonts=[font({})], xfs=[JSON.stringify([0,0,0,0,''])];
  const numFmt=l=>{
    if(!l.fmt&&l.dp===undefined)return 0;
    const dp=l.dp??2, d=dp?'.'+'0'.repeat(dp):'';
    const code=l.fmt==='percent'?`0${d}%`:l.fmt==='currency'?`"$"#,##0${d}`:l.fmt==='comma'?`#,##0${d}`:`0${d}`;
    return 164+id(formats,code);
  };
  for(const [n,s] of book.entries()){
    const path=`xl/worksheets/sheet${n+1}.xml`;let text=await z.file(path).async('string');
    text=text.replace(/<c r="([A-Z]+)(\d+)"( s="\d+")?/g,(m,a,row)=>{
      const l=look(s,(row-1)+','+colNum(a));
      const xf=[id(fonts,font(l)),l.bg?id(fills,argb(l.bg))+2:0,
        l.bd?id(borders,`<border>${side('left',l.bd.l)}${side('right',l.bd.r)}${side('top',l.bd.t)}${side('bottom',l.bd.b)}<diagonal/></border>`):0,numFmt(l),l.al||''];
      return `<c r="${a}${row}" s="${id(xfs,JSON.stringify(xf))}"`;
    });
    if(s.back){
      z.file(`xl/media/back${n+1}.jpeg`,s.back.split(',')[1],{base64:true});
      const rel=`xl/worksheets/_rels/sheet${n+1}.xml.rels`, ns='http://schemas.openxmlformats.org/';
      const old=z.file(rel)?await z.file(rel).async('string'):`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${ns}package/2006/relationships"></Relationships>`;
      z.file(rel,old.replace('</Relationships>',`<Relationship Id="rIdBack" Type="${ns}officeDocument/2006/relationships/image" Target="../media/back${n+1}.jpeg"/></Relationships>`));
      text=text.replace('</worksheet>',`<picture xmlns:r="${ns}officeDocument/2006/relationships" r:id="rIdBack"/></worksheet>`);
    }
    z.file(path,text);
  }
  const xml=x=>{const [f,fill,border,fmt,al]=JSON.parse(x);return `<xf numFmtId="${fmt}" fontId="${f}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"${al?` applyAlignment="1"><alignment horizontal="${al}"/></xf>`:'/>'}`};
  z.file('xl/styles.xml',`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="${formats.length}">${formats.map((c,i)=>`<numFmt numFmtId="${164+i}" formatCode="${c.replace(/"/g,'&quot;')}"/>`).join('')}</numFmts><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length+2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills.map(c=>`<fill><patternFill patternType="solid"><fgColor rgb="${c}"/></patternFill></fill>`).join('')}</fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.map(xml).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  let types=await z.file('[Content_Types].xml').async('string');
  if(!/Extension="jpeg"/.test(types))types=types.replace('</Types>','<Default Extension="jpeg" ContentType="image/jpeg"/></Types>');
  z.file('[Content_Types].xml',types);
  return z.generateAsync({type:'blob'});
}
$('xSave').onclick=async()=>{
  try{
    await need('xlsx');
    const wb=XLSX.utils.book_new(), keep_=sh;
    for(const s of book){
      sh=s;const ws={};let R=0,C=0;
      for(const [k,raw] of Object.entries(s.cells)){
        const [r,c]=k.split(',').map(Number), v=value(k,new Set()), cell=typeof v==='number'?{t:'n',v}:{t:'s',v:String(v)};
        if(raw[0]==='=')cell.f=raw.slice(1);
        ws[XLSX.utils.encode_cell({r,c})]=cell;R=Math.max(R,r);C=Math.max(C,c);
      }
      // coloured cells are written even when they are empty
      const styled=Object.keys(s.style||{}).map(k=>k.split(',').map(Number));
      if(s.all?.bg)styled.push(...Array.from({length:s.rows*s.cols},(_,n)=>[Math.floor(n/s.cols),n%s.cols]));
      for(const [r,c] of styled){const a=XLSX.utils.encode_cell({r,c});ws[a]||={t:'s',v:''};R=Math.max(R,r);C=Math.max(C,c)}
      ws['!ref']=XLSX.utils.encode_range({s:{r:0,c:0},e:{r:R,c:C}});
      XLSX.utils.book_append_sheet(wb,ws,s.name);
    }
    sh=keep_;
    await give(fileName+'.xlsx',await dress(XLSX.write(wb,{type:'array',bookType:'xlsx'})));
  }catch(e){say('Could not save the file.')}
};
$('xPdf').onclick=async()=>{
  const keys=[...Object.keys(sh.cells),...Object.keys(sh.style||{}).filter(k=>sh.style[k].bd||sh.style[k].bg)].map(k=>k.split(',').map(Number));
  if(!keys.length)return say('The sheet is empty.');
  const R=Math.max(...keys.map(k=>k[0])), C=Math.max(...keys.map(k=>k[1]));
  say('Making the PDF…');
  const stage=document.createElement('div');stage.className='pdf-box';
  try{
    await need('h2c');
    const table=document.createElement('table');table.className='xl-print';
    for(let r=0;r<=R;r++){
      const tr=table.insertRow();
      for(let c=0;c<=C;c++){
        const k=r+','+c, l=look(sh,k), td=tr.insertCell(), text=document.createElement('span');
        text.textContent=written(k);Object.assign(text.style,textCss(l));
        Object.assign(td.style,Object.fromEntries(Object.entries(boxCss(l)).filter(e=>e[1])));
        td.style.textAlign=l.al||(typeof value(k,new Set())==='number'?'right':'');td.append(text);
      }
    }
    stage.append(table);$('excel').append(stage);
    const wide=table.offsetWidth>700, W=wide?842:595, H=wide?595:842, M=30, k=Math.min(.75,(W-2*M)/table.offsetWidth);
    const pdf=await PDFLib.PDFDocument.create(), rows=[...table.rows];
    // whole rows go on each page
    for(let at=0;at<rows.length;){
      let end=at+1;while(end<rows.length&&(rows[end].offsetTop+rows[end].offsetHeight-rows[at].offsetTop)*k<=H-2*M)end++;
      const part=table.cloneNode();part.append(...rows.slice(at,end).map(r=>r.cloneNode(true)));part.style.width=table.offsetWidth+'px';
      const holder=document.createElement('div');holder.append(part);stage.append(holder);
      const shot=await html2canvas(holder,{scale:2,backgroundColor:'#fff'});holder.remove();
      const w=shot.width/2*k, h=shot.height/2*k;
      pdf.addPage([W,H]).drawImage(await pdf.embedPng(shot.toDataURL('image/png')),{x:M,y:H-M-h,width:w,height:h});
      at=end;
    }
    await give(fileName+'.pdf',new Blob([await pdf.save()]));
  }catch(e){say('Could not create the PDF.')}
  stage.remove();
};
build_();
}
