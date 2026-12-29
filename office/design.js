// Colours and background pictures for Word, Excel and PowerPoint.
{
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const COLORS=['#111111','#ffffff','#e11d48','#f97316','#facc15','#16a34a','#0891b2','#4f46e5','#c026d3','#fde2e4','#fff3c4','#dcfce7','#dbeafe','#ede9fe'];
const image=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const read=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
// a phone photo is made smaller before it is kept
async function shrink(file){
  const i=await image(await read(file)), k=Math.min(1,1600/Math.max(i.width,i.height));
  const c=el('canvas',{width:Math.round(i.width*k),height:Math.round(i.height*k)});
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.9);
}
// the picture, faded over the background colour, as one image of the given size
async function compose(pic,op,bg,w,h){
  const i=await image(pic), c=el('canvas',{width:w,height:h||Math.round(w*i.height/i.width)}), g=c.getContext('2d');
  g.fillStyle=bg||'#ffffff';g.fillRect(0,0,c.width,c.height);g.globalAlpha=op;
  const k=Math.max(c.width/i.width,c.height/i.height);
  g.drawImage(i,(c.width-i.width*k)/2,(c.height-i.height*k)/2,i.width*k,i.height*k);
  return c.toDataURL('image/jpeg',.85);
}
// keeps doc.back in step with doc.pic, doc.op and doc.bg
async function refresh(doc,w,h){
  const job=doc.job=(doc.job||0)+1;
  const back=doc.pic?await compose(doc.pic,doc.op??.3,doc.bg,w,h):'';
  if(job===doc.job)doc.back=back;
}

// ---- a small box that opens right under the icon that was tapped ----
// where the last tap was: a toolbar icon, or a place in the page
let anchor=null;
document.addEventListener('click',e=>{const b=e.target.closest?.('.app-tools .tb');if(b)anchor=b.getBoundingClientRect()},true);
function drawer(sec){
  if(sec.drawer)return sec.drawer;
  const name=el('strong',{}), body=el('div',{className:'dw-body'});
  const box=el('div',{className:'app-pop',hidden:true},el('div',{className:'dw-head'},name,el('button',{type:'button',textContent:'✕',ariaLabel:'Close',className:'dw-close',onclick:()=>api.close()})),body);
  const place=()=>{
    const a=anchor||sec.querySelector('.app-tools').getBoundingClientRect();
    box.style.left=box.style.top='0';box.style.maxHeight='';
    const w=box.offsetWidth;
    let top=a.bottom+4;
    // with little room below, the box moves up as far as it needs
    const room=innerHeight-top-8, tall=box.scrollHeight;
    if(room<Math.min(tall,220))top=Math.max(8,innerHeight-tall-8);
    box.style.top=top+'px';box.style.maxHeight=innerHeight-top-8+'px';
    box.style.left=Math.max(4,Math.min(innerWidth-w-4,a.left+a.width/2-w/2))+'px';
  };
  const api={
    open(title,...nodes){
      if(!box.hidden&&name.textContent===title)return api.close();   // the same button again closes it
      name.textContent=title;body.replaceChildren(...nodes);box.hidden=false;place();
      const tip=sec.querySelector('.app-tip');if(tip)tip.hidden=true;
    },
    at(rect){anchor=rect},
    place(){if(!box.hidden)place()},
    close(){box.hidden=true},
  };
  // a tap anywhere else closes it
  document.addEventListener('pointerdown',e=>{if(!box.hidden&&!box.contains(e.target)&&!e.target.closest('.app-tools .tb'))api.close()},true);
  addEventListener('resize',api.place);
  sec.append(box);
  return sec.drawer=api;
}
const hex=v=>'#'+v.map(x=>(+x).toString(16).padStart(2,'0')).join('');
// hue (0-360), strength and brightness (0-1) to a colour
const mix=(h,s,v)=>hex([5,3,1].map(n=>{const k=(n+h/60)%6;return Math.round(255*(v-v*s*Math.max(0,Math.min(k,4-k,1))))}));
// a round colour chart: around it the colour, towards the middle it gets paler
function wheel(set){
  const dot=el('i',{}), disc=el('div',{className:'wheel',role:'slider',ariaLabel:'Color wheel',tabIndex:0},dot);
  const light=el('input',{type:'range',min:0,max:100,value:100,className:'wheel-light',ariaLabel:'Brightness'});
  const show=el('b',{className:'rgb-show'}), code=el('code',{textContent:'Tap the circle'});
  let h=0,s=0,down=false;
  const now=()=>mix(h,s,light.value/100);
  const look=()=>{const c=now();show.style.background=c;code.textContent=`R ${parseInt(c.slice(1,3),16)}  G ${parseInt(c.slice(3,5),16)}  B ${parseInt(c.slice(5),16)}`};
  const point=e=>{
    const r=disc.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*2-1, y=(e.clientY-r.top)/r.height*2-1;
    h=(Math.atan2(x,-y)*180/Math.PI+360)%360;s=Math.min(1,Math.hypot(x,y));
    dot.style.left=50+50*s*Math.sin(h*Math.PI/180)+'%';dot.style.top=50-50*s*Math.cos(h*Math.PI/180)+'%';
    look();
  };
  disc.onpointerdown=e=>{e.preventDefault();down=true;disc.setPointerCapture(e.pointerId);point(e)};
  disc.onpointermove=e=>{if(down)point(e)};
  disc.onpointerup=()=>{if(down){down=false;set(now())}};
  disc.onpointercancel=()=>down=false;
  light.oninput=look;light.onchange=()=>set(now());
  return el('div',{className:'wheel-box'},disc,light,el('div',{className:'pn-row'},show,code));
}
// small colour dots, and one rainbow icon that opens the colour chart
function colorBox(label,set){
  const chart=el('div',{hidden:true},wheel(set));
  return el('div',{},
    el('div',{className:'pn-dots'},el('button',{type:'button',className:'pn-none',textContent:'⊘',ariaLabel:'No '+label.toLowerCase(),onmousedown:e=>e.preventDefault(),onclick:e=>{const d=e.target.closest('section').drawer;set('');d.close()}}),
      ...COLORS.map(c=>el('button',{type:'button',style:'background:'+c,ariaLabel:label+' '+c,onmousedown:e=>e.preventDefault(),onclick:e=>{const d=e.target.closest('section').drawer;set(c);d.close()}})),
      el('button',{type:'button',className:'pn-wheel',ariaLabel:'More colors',title:'More colors',onmousedown:e=>e.preventDefault(),onclick:e=>{chart.hidden=!chart.hidden;e.target.closest('section').drawer.place()}})),
    chart);
}
const icon=(path)=>{const s=el('span',{className:'ic'});s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;return s};
const ICON={
  text:'M6 16L12 3l6 13M8.3 11h7.4M4 21h16', fill:'M11 3l8 8-7 7-8-8zM4 10h15M20 15c1 2 2 3 2 4a2 2 0 11-4 0c0-1 1-2 2-4z',
  back:'M3 3h18v18H3zM3 16l5-5 5 5 3-3 5 5M15.5 8h.1',
};
const toolButton=(name,path,fn)=>el('button',{type:'button',className:'tb blank-only',title:name,ariaLabel:name,onmousedown:e=>e.preventDefault(),onclick:fn},icon(path));

// three separate buttons: text colour, background colour, background picture
function designPanel(sec,o){
  const dw=drawer(sec), fillName=o.fillName||'Background color';
  let target=o.targets?.[0];
  const targets=()=>{
    if(!o.targets)return [];
    const row=el('div',{className:'pn-targets'},...o.targets.map(t=>el('button',{type:'button',textContent:t,className:t===target?'here':'',onclick:e=>{target=t;[...row.children].forEach(b=>b.classList.toggle('here',b===e.target))}})));
    return [row];
  };
  const picture=()=>{
    const d=o.current(), percent=el('output',{textContent:Math.round((d.op??.3)*100)+'%'});
    const range=el('input',{type:'range',min:5,max:100,value:Math.round((d.op??.3)*100),ariaLabel:'Picture opacity',disabled:!d.pic,oninput:e=>{percent.textContent=e.target.value+'%';o.opacity(e.target.value/100)}});
    const file=el('input',{type:'file',accept:'image/*',hidden:true,className:'pn-file',onchange:async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      try{await o.picture(await shrink(f));range.disabled=false}catch(err){say('Could not open that picture.')}
    }});
    return [el('div',{className:'pn-row'},el('label',{className:'btn'},'Choose picture',file),
      el('button',{type:'button',textContent:'Remove',onclick:async()=>{await o.picture('');range.disabled=true}}),
      ...(o.extra||[]).map(([text,fn])=>el('button',{type:'button',textContent:text,onclick:fn}))),
      el('div',{className:'pn-row'},el('span',{textContent:'Opacity'}),range,percent)];
  };
  const buttons=[
    toolButton('Text color',ICON.text,()=>dw.open('Text color',...targets(),colorBox('Text color',c=>o.text(c,target)))),
    toolButton(fillName,ICON.fill,()=>dw.open(fillName,...targets(),colorBox(fillName,c=>o.fill(c,target)))),
    toolButton('Background picture',ICON.back,()=>dw.open('Background picture',...picture())),
  ];
  sec.querySelector('.app-tools').children[0].after(...buttons);
}
window.design={compose,refresh,panel:designPanel,el,shrink,drawer,colorBox};

// ---- PowerPoint ----
{
  const sec=$('slides'), W=1280, H=720;
  const paint=()=>{
    const s=deck[at_], card=$('card');
    card.style.background=s.back?`url(${s.back}) center/100% 100%`:s.bg||'#fff';
    $('sTitle').style.color=$('sBody').style.color=s.color||'';
  };
  const base=slide;slide=function(){paint();base()};
  const change=async fn=>{fn(deck[at_]);await refresh(deck[at_],W,H);slide()};
  designPanel(sec,{
    current:()=>deck[at_],
    text:c=>change(s=>s.color=c), fill:c=>change(s=>s.bg=c),
    picture:p=>change(s=>s.pic=p), opacity:v=>change(s=>s.op=v),
    extra:[['Use on all slides',async()=>{const {color,bg,pic,op,back}=deck[at_];deck.forEach(s=>Object.assign(s,{color,bg,pic,op,back}));slide();say('All slides now look like this one.')}]],
  });
  slide();
}

// ---- Excel ----
{
  const sec=$('excel');
  const change=async fn=>{const s=xl.sheet();fn(s);await refresh(s,900);xl.paint()};
  designPanel(sec,{
    fillName:'Fill color',
    current:()=>xl.sheet(),
    text:c=>xlEdit.style('color',c), fill:c=>xlEdit.style('bg',c),
    picture:p=>change(s=>s.pic=p), opacity:v=>change(s=>s.op=v),
  });
}
}
