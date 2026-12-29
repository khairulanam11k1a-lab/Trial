// Photo editor: change text already in a photo, add text, highlight, draw, shapes, adjust, crop, download.
{
const el=(tag,props,...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const canvas=(w,h)=>el('canvas',{width:Math.max(1,Math.round(w)),height:Math.max(1,Math.round(h))});
const FONTS={'Sans':'Arial, Helvetica, "Noto Sans Bengali", sans-serif','Serif':'"Times New Roman", Georgia, "Noto Serif Bengali", serif','Typewriter':'"Courier New", monospace','Bangla':'"Noto Sans Bengali", "Hind Siliguri", sans-serif','Handwriting':'"Comic Sans MS", "Dancing Script", cursive','Heavy':'Impact, "Arial Black", sans-serif'};
const MARKS=['#ffe600','#5cff6b','#ff6bd0','#4dd8ff','#ff9f1c'];

async function photo(f){
  const url=URL.createObjectURL(f), im=new Image();
  try{im.src=url;await im.decode()}catch(e){return say('Choose a photo (JPG, PNG or WebP).')}finally{URL.revokeObjectURL(url)}
  const k=Math.min(1,3000/Math.max(im.naturalWidth,im.naturalHeight));
  let base=canvas(im.naturalWidth*k,im.naturalHeight*k);base.getContext('2d').drawImage(im,0,0,base.width,base.height);
  // base is never changed in place, so undo can keep a reference to it
  let objs=[], adj={light:0,contrast:0,colour:0,grey:false}, undo=[], redo=[], sel=null, mode='move', drag=null, zoom=1, unit=1;
  const resetUnit=()=>unit=Math.max(base.width,base.height)/1000;resetUnit();
  const style={color:'#111111',font:'Sans',size:0,bold:false,italic:false,mark:MARKS[0],pen:'#e11d48',width:6};
  const view=canvas(1,1), g=view.getContext('2d');

  // ---- drawing ----
  let cache=null;
  function adjusted(){
    const key=JSON.stringify(adj);
    if(!adj.light&&!adj.contrast&&!adj.colour&&!adj.grey)return base;
    if(cache&&cache.base===base&&cache.key===key)return cache.c;
    const c=canvas(base.width,base.height), x=c.getContext('2d');x.drawImage(base,0,0);
    const data=x.getImageData(0,0,c.width,c.height), d=data.data, co=1+adj.contrast/100, sa=adj.grey?0:1+adj.colour/100, li=adj.light*1.28;
    for(let i=0;i<d.length;i+=4){
      const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];
      for(let j=0;j<3;j++)d[i+j]=((y+(d[i+j]-y)*sa)-128)*co+128+li;
    }
    x.putImageData(data,0,0);cache={base,key,c};return c;
  }
  const fontOf=o=>`${o.italic?'italic ':''}${o.bold?'bold ':''}${o.size}px ${FONTS[o.font]}`;
  function textBox(x,o){
    x.font=fontOf(o);x.textBaseline='alphabetic';
    const lines=o.text.split('\n'), m=lines.map(l=>x.measureText(l||' '));
    const asc=m[0].actualBoundingBoxAscent, w=Math.max(...m.map(a=>a.width))*o.sx, h=asc+m.at(-1).actualBoundingBoxDescent+(lines.length-1)*o.size*1.3;
    return {lines,asc,w,h};
  }
  function bounds(o){
    if(o.t==='text'){const b=textBox(g,o);return [o.x,o.y,b.w,b.h]}
    if(o.t==='pic')return [o.x,o.y,o.w,o.w*o.im.naturalHeight/o.im.naturalWidth];
    if(o.t==='box'||o.t==='arrow')return [Math.min(o.x,o.x+o.w),Math.min(o.y,o.y+o.h),Math.abs(o.w),Math.abs(o.h)];
    const xs=o.pts.map(p=>p[0]), ys=o.pts.map(p=>p[1]), r=o.width/2;
    return [o.x+Math.min(...xs)-r,o.y+Math.min(...ys)-r,Math.max(...xs)-Math.min(...xs)+2*r,Math.max(...ys)-Math.min(...ys)+2*r];
  }
  function drawObj(x,o){
    x.save();
    if(o.t==='text'){
      const b=textBox(x,o);
      if(o.bg){x.fillStyle=o.bg;x.globalAlpha=.6;x.fillRect(o.x-o.size*.15,o.y-o.size*.15,b.w+o.size*.3,b.h+o.size*.3);x.globalAlpha=1}
      x.fillStyle=o.color;x.translate(o.x,o.y+b.asc);x.scale(o.sx,1);
      b.lines.forEach((l,i)=>x.fillText(l,0,i*o.size*1.3));
    }else if(o.t==='pic'){x.drawImage(o.im,...bounds(o))}
    else{
      x.strokeStyle=o.color;x.lineWidth=o.width;x.lineCap=o.t==='mark'?'butt':'round';x.lineJoin='round';
      if(o.t==='mark'){x.globalCompositeOperation='multiply';x.globalAlpha=.6}
      x.beginPath();
      if(o.t==='box')x.rect(o.x,o.y,o.w,o.h);
      else if(o.t==='arrow'){
        const ex=o.x+o.w, ey=o.y+o.h, a=Math.atan2(o.h,o.w), n=o.width*4;
        x.moveTo(o.x,o.y);x.lineTo(ex,ey);
        for(const s of [-.5,.5]){x.moveTo(ex,ey);x.lineTo(ex-n*Math.cos(a+s),ey-n*Math.sin(a+s))}
      }else o.pts.forEach(([px,py],i)=>i?x.lineTo(o.x+px,o.y+py):x.moveTo(o.x+px,o.y+py));
      x.stroke();
    }
    x.restore();
  }
  function compose(c){
    c.width=base.width;c.height=base.height;const x=c.getContext('2d');
    x.drawImage(adjusted(),0,0);objs.forEach(o=>drawObj(x,o));return c;
  }
  function paint_(){
    compose(view);
    g.save();g.strokeStyle='#5563e8';g.lineWidth=2*unit;g.setLineDash([9*unit,6*unit]);
    if(sel)g.strokeRect(...bounds(sel));
    if(drag&&drag.area)g.strokeRect(...drag.area);
    g.restore();
  }

  // ---- history ----
  const snap=()=>({base,objs:objs.map(o=>({...o})),adj:{...adj}});
  const save=()=>{undo.push(snap());if(undo.length>25)undo.shift();redo=[];sync()};
  const step=(from,to)=>{if(!from.length)return;to.push(snap());const s=from.pop();base=s.base;objs=s.objs;adj=s.adj;sel=null;resetUnit();panel();adjustPanel();paint_();sync()};

  // ---- old text: read the colours, cover it, type again ----
  const lum=(d,i)=>.299*d[i]+.587*d[i+1]+.114*d[i+2];
  function removeArea([x,y,w,h]){
    const src=canvas(base.width,base.height), s=src.getContext('2d');s.drawImage(base,0,0);
    x=Math.max(0,Math.round(x));y=Math.max(0,Math.round(y));w=Math.min(base.width-x,Math.round(w));h=Math.min(base.height-y,Math.round(h));
    const inside=s.getImageData(x,y,w,h).data;
    // background = the middle colour of the pixels on the edge of the box
    const edge=[[],[],[]];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(i<2||j<2||i>w-3||j>h-3)for(let c=0;c<3;c++)edge[c].push(inside[(j*w+i)*4+c]);
    const bg=edge.map(a=>a.sort((p,q)=>p-q)[a.length>>1]);
    let x0=w,y0=h,x1=0,y1=0, ink=[];
    const counts=new Array(w*h).fill(0);let far=0;
    for(let i=0;i<w*h;i++){const d=Math.hypot(inside[i*4]-bg[0],inside[i*4+1]-bg[1],inside[i*4+2]-bg[2]);counts[i]=d;if(d>far)far=d}
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const d=counts[j*w+i];
      if(d>Math.max(45,far*.45)){x0=Math.min(x0,i);y0=Math.min(y0,j);x1=Math.max(x1,i);y1=Math.max(y1,j);if(d>far*.75){const o=(j*w+i)*4;ink.push([inside[o],inside[o+1],inside[o+2]])}}
    }
    const hex=a=>'#'+a.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
    const colour=ink.length?hex([0,1,2].map(c=>ink.reduce((n,p)=>n+p[c],0)/ink.length)):(lum(bg,0)>128?'#111111':'#ffffff');
    // fill each column by blending the background just above and just below the box
    const band=Math.max(2,Math.round(h*.12));
    const strip=top=>{
      const sy=top?Math.max(0,y-band):Math.min(base.height-band,y+h);
      const d=s.getImageData(x,sy,w,band).data;
      const col=Array.from({length:w},(_,i)=>[0,1,2].map(c=>{const v=[];for(let j=0;j<band;j++)v.push(d[(j*w+i)*4+c]);return v.sort((p,q)=>p-q)[v.length>>1]}));
      // ignore columns that run into neighbouring text
      col.forEach(p=>{if(Math.hypot(p[0]-bg[0],p[1]-bg[1],p[2]-bg[2])>60)p.splice(0,3,...bg)});
      const r=Math.max(3,band);
      return col.map((_,i)=>{const near=col.slice(Math.max(0,i-r),i+r+1);return [0,1,2].map(c=>near.reduce((n,p)=>n+p[c],0)/near.length)});
    };
    const top=strip(true), bottom=strip(false), fill=s.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const t=(j+.5)/h, o=(j*w+i)*4;
      for(let c=0;c<3;c++)fill.data[o+c]=top[i][c]*(1-t)+bottom[i][c]*t;
      fill.data[o+3]=255;
    }
    s.putImageData(fill,x,y);
    const crop=canvas(w,h);crop.getContext('2d').drawImage(base,x,y,w,h,0,0,w,h);
    base=src;
    return {colour,crop,found:x1>x0&&y1>y0?[x+x0,y+y0,x1-x0+1,y1-y0+1]:[x,y+h*.15,w,h*.7]};
  }
  // make the new text as tall (and about as wide) as the old one
  function matchSize(o,[,,iw,ih],widthToo){
    o.size=100;o.sx=1;const b=textBox(g,o);o.size=Math.max(6,Math.round(ih*100/b.h));
    if(widthToo)o.sx=Math.max(.75,Math.min(1.3,iw/textBox(g,o).w));
  }
  async function changeText(area){
    save();
    const r=removeArea(area), [ix,iy]=r.found;
    const o={t:'text',x:ix,y:iy,text:'New text',size:100,sx:1,font:style.font,color:r.colour,bold:false,italic:false,bg:null};
    matchSize(o,[0,0,0,r.found[3]]);objs.push(o);sel=o;setMode('move',true);
    const caps=sample&&await sample.limits().catch(()=>null);
    if(!caps?.images)return say('Old text removed. Type the new text in the box above.');
    say('Reading the old text…');
    try{
      const blob=await new Promise(ok=>r.crop.toBlob(ok,'image/png'));
      const t=(await sample('Reply with only the exact text shown in this image, in its original language. If there is no text, reply with nothing.',{images:[blob]})).text.trim();
      // keep what the person has already typed
      if(t&&o.text==='New text'&&objs.includes(o)){o.text=t;matchSize(o,r.found,!t.includes('\n'));panel();paint_()}
      say('Now edit the text in the box above.');
    }catch(e){say('Type the new text in the box above.')}
  }

  // ---- screen ----
  const box=$('opts');box.textContent='';
  const root=el('div',{className:'photo'}), bar=el('div',{className:'row'}), props=el('div',{className:'ph-props'});
  const scroller=el('div',{className:'ph-view'},view);
  const MODES=[['move','✋ Move'],['change','✎ Change old text'],['text','T Add text'],['mark','🖍 Highlight'],['pen','✏ Pen'],['erase','⌫ Remove'],['box','▭ Box'],['arrow','➔ Arrow'],['pick','💧 Pick colour']];
  const HELP={move:'Tap an item to select it, drag to move it.',change:'Drag a box tightly around the old text.',text:'Tap the photo where the text should go.',mark:'Draw over the words to highlight them.',pen:'Draw on the photo.',erase:'Drag a box around what you want to remove.',box:'Drag to draw a box.',arrow:'Drag from the tail to the tip.',pick:'Tap a colour in the photo to use it.'};
  const modeButtons=MODES.map(([m,label])=>{const b=el('button',{textContent:label});b.onclick=()=>{sel=null;setMode(m)};return b});
  bar.append(...modeButtons);
  function setMode(m,quiet){mode=m;MODES.forEach(([k],i)=>modeButtons[i].classList.toggle('on',k===m));scroller.classList.toggle('drawing',m!=='move');panel();paint_();if(!quiet)say(HELP[m])}

  let sliding=false;
  const slider=(label,value,min,max,set,history=true)=>{
    const i=el('input',{type:'range',min,max,value}), n=el('b',{textContent:Math.round(value)});
    i.setAttribute('aria-label',label);
    i.oninput=()=>{if(history&&!sliding){save();sliding=true}set(+i.value);n.textContent=i.value;paint_()};
    i.onchange=()=>sliding=false;
    return el('label',{className:'ph-slide'},el('span',{textContent:label}),i,n);
  };
  const button=(text,fn)=>{const b=el('button',{textContent:text});b.onclick=fn;return b};
  const colour=(label,value,set)=>{
    const i=el('input',{type:'color',value});i.setAttribute('aria-label',label);let open=false;
    i.oninput=()=>{if(!open){save();open=true}set(i.value);paint_()};i.onchange=()=>open=false;
    return el('label',{className:'ph-slide'},el('span',{textContent:label}),i);
  };
  // the settings shown depend on the selected item or the current tool
  function panel(){
    props.textContent='';
    if(sel&&!objs.includes(sel))sel=null;
    const o=sel, t=o?o.t:mode, big=Math.round(Math.max(base.width,base.height)/4);
    if(t==='text'){
      const target=o||style;
      if(o){
        const area=el('textarea',{value:o.text,rows:2});area.setAttribute('aria-label','Text');let typed=false;
        area.oninput=()=>{if(!typed){save();typed=true}o.text=area.value;paint_()};
        props.append(area);
      }
      const font=el('select',{},...Object.keys(FONTS).map(n=>el('option',{textContent:n})));font.value=target.font;font.setAttribute('aria-label','Font');
      font.onchange=()=>{if(o)save();target.font=style.font=font.value;paint_()};
      const toggle=(text,key)=>{const b=button(text,()=>{if(o)save();target[key]=!target[key];if(o)style[key]=target[key];b.classList.toggle('on',target[key]);paint_()});b.classList.toggle('on',!!target[key]);return b};
      const row=el('div',{className:'row'},font,toggle('B','bold'),toggle('I','italic'));
      props.append(row,slider('Font size',o?o.size:style.size||Math.round(36*unit),6,Math.max(big,o?o.size:0),v=>{if(o)o.size=v;else style.size=v},!!o));
      if(o){
        props.append(slider('Letter width %',o.sx*100,50,160,v=>o.sx=v/100),colour('Text colour',o.color,v=>o.color=style.color=v));
        const hl=el('div',{className:'row'},el('span',{textContent:'Highlight:'}));
        for(const c of [null,...MARKS]){const b=button(c?'':'None',()=>{save();o.bg=c;panel();paint_()});if(c){b.style.background=c;b.className='ph-chip'}if(o.bg===c)b.classList.add('sel');hl.append(b)}
        props.append(hl);
      }else props.append(colour('Text colour',style.color,v=>style.color=v));
    }else if(t==='mark'){
      const chips=el('div',{className:'row'});
      for(const c of MARKS){const b=button('',()=>{if(o){save();o.color=c}style.mark=c;panel();paint_()});b.style.background=c;b.className='ph-chip'+((o?o.color:style.mark)===c?' sel':'');b.setAttribute('aria-label','Highlight '+c);chips.append(b)}
      props.append(chips,slider('Thickness',(o?o.width:style.width*6*unit)/unit,8,90,v=>{if(o)o.width=v*unit;else style.width=v/6},!!o));
    }else if(t==='pen'||t==='box'||t==='arrow'){
      props.append(colour('Colour',o?o.color:style.pen,v=>{style.pen=v;if(o)o.color=v}),slider('Thickness',o?o.width/unit:style.width,1,40,v=>{if(o)o.width=v*unit;else style.width=v},!!o));
    }else if(t==='pic'){props.append(slider('Picture size',o.w,Math.round(base.width/20),base.width,v=>o.w=v))}
    if(o)props.append(el('div',{className:'row'},
      button('Copy',()=>{save();sel={...o,x:o.x+20*unit,y:o.y+20*unit};objs.push(sel);panel();paint_()}),
      button('Delete',()=>{save();objs=objs.filter(a=>a!==o);sel=null;panel();paint_()}),
      button('Done',()=>{sel=null;panel();paint_()})));
  }

  // ---- touch and mouse ----
  const at=e=>{const r=view.getBoundingClientRect();return [(e.clientX-r.left)*view.width/r.width,(e.clientY-r.top)*view.height/r.height]};
  const hit=([x,y])=>objs.findLast(o=>{const [a,b,w,h]=bounds(o), p=8*unit;return x>=a-p&&x<=a+w+p&&y>=b-p&&y<=b+h+p});
  view.addEventListener('touchstart',e=>{if(mode!=='move'||hit(at(e.touches[0])))e.preventDefault()},{passive:false});
  view.onpointerdown=e=>{
    const p=at(e), [x,y]=p;
    if(mode==='move'){
      const o=hit(p)||null;sel=o;panel();paint_();
      if(o)drag={o,dx:x-o.x,dy:y-o.y,moved:false};
    }else if(mode==='pick'){
      const d=compose(canvas(1,1)).getContext('2d').getImageData(Math.max(0,Math.min(base.width-1,x)),Math.max(0,Math.min(base.height-1,y)),1,1).data;
      const c='#'+[0,1,2].map(i=>d[i].toString(16).padStart(2,'0')).join('');
      style.color=style.pen=c;paint_();say('Colour '+c+' picked. New text and drawing will use it.');return;
    }else if(mode==='text'){
      save();
      sel={t:'text',x,y,text:'New text',size:style.size||Math.round(36*unit),sx:1,font:style.font,color:style.color,bold:style.bold,italic:style.italic,bg:null};
      objs.push(sel);setMode('move');say('Type your text in the box above. Drag it to move.');return;
    }else if(mode==='mark'||mode==='pen'){
      save();
      const o={t:mode,x:0,y:0,pts:[p,[x+.1,y]],color:mode==='mark'?style.mark:style.pen,width:mode==='mark'?style.width*6*unit:style.width*unit};
      objs.push(o);drag={stroke:o};
    }else if(mode==='box'||mode==='arrow'){
      save();const o={t:mode,x,y,w:0,h:0,color:style.pen,width:style.width*unit};objs.push(o);drag={shape:o};
    }else drag={from:p,area:[x,y,0,0]};
    view.setPointerCapture(e.pointerId);paint_();
  };
  view.onpointermove=e=>{
    if(!drag)return;
    const [x,y]=at(e);
    if(drag.o){if(!drag.moved){save();drag.moved=true}drag.o.x=x-drag.dx;drag.o.y=y-drag.dy}
    else if(drag.stroke)drag.stroke.pts.push([x,y]);
    else if(drag.shape){drag.shape.w=x-drag.shape.x;drag.shape.h=y-drag.shape.y}
    else{const [a,b]=drag.from;drag.area=[Math.min(a,x),Math.min(b,y),Math.abs(x-a),Math.abs(y-b)]}
    paint_();
  };
  view.onpointerup=view.onpointercancel=e=>{
    const d=drag;drag=null;if(!d)return;
    if(d.shape&&Math.hypot(d.shape.w,d.shape.h)<8*unit){objs.pop();undo.pop();sync()}
    if(d.area&&e.type==='pointerup'&&d.area[2]>6&&d.area[3]>6){
      if(mode==='change')return changeText(d.area);
      save();removeArea(d.area);say('Removed. Tap Undo if it does not look right.');
    }
    paint_();
  };

  // ---- whole photo ----
  const flat=()=>compose(canvas(1,1));
  const replace=c=>{base=c;objs=[];adj={light:0,contrast:0,colour:0,grey:false};sel=null;resetUnit();panel();adjustPanel();paint_()};
  const turn=(deg,flip)=>{
    const s=flat(), side=deg%180, c=canvas(side?s.height:s.width,side?s.width:s.height), x=c.getContext('2d');
    save();x.translate(c.width/2,c.height/2);x.rotate(deg*Math.PI/180);if(flip)x.scale(-1,1);x.drawImage(s,-s.width/2,-s.height/2);replace(c);
  };
  const crop=async()=>{
    const blob=await new Promise(ok=>flat().toBlob(ok,'image/png')), file=new File([blob],'photo.png',{type:'image/png'});
    const r=await cropImage(file);if(r.file===file)return;
    const n=new Image(), u=URL.createObjectURL(r.file);
    try{n.src=u;await n.decode()}finally{URL.revokeObjectURL(u)}
    const c=canvas(n.naturalWidth,n.naturalHeight);c.getContext('2d').drawImage(n,0,0);save();replace(c);
  };
  const pic=el('input',{type:'file',accept:'image/*',hidden:true});
  // added pictures are used as they are, without the crop question
  pic.addEventListener('change',async()=>{
    const file=pic.files[0];if(!file)return;
    const n=new Image();n.src=URL.createObjectURL(file);await n.decode();
    save();sel={t:'pic',im:n,x:base.width*.3,y:base.height*.3,w:base.width*.4};objs.push(sel);setMode('move');pic.value='';
  });
  const undoB=button('↶ Undo',()=>step(undo,redo)), redoB=button('↷ Redo',()=>step(redo,undo));
  function sync(){undoB.disabled=!undo.length;redoB.disabled=!redo.length}
  const zoomTo=z=>{zoom=Math.max(1,Math.min(5,z));view.style.width=zoom*100+'%'};
  const zoomRow=el('div',{className:'row'},undoB,redoB,button('🔍−',()=>zoomTo(zoom/1.5)),button('🔍+',()=>zoomTo(zoom*1.5)));
  const adjust=el('details',{},el('summary',{textContent:'Crop, rotate, brightness'}));
  const adjustBody=el('div',{className:'ph-props'});adjust.append(adjustBody);
  const adjustPanel=()=>{
    adjustBody.textContent='';
    const grey=button('Black & white',()=>{save();adj.grey=!adj.grey;adjustPanel();paint_()});grey.classList.toggle('on',adj.grey);
    adjustBody.append(el('div',{className:'row'},button('✂ Crop',crop),button('⟳ Rotate',()=>turn(90)),button('⇋ Flip',()=>turn(0,true)),grey,button('＋ Picture',()=>pic.click())),
      slider('Brightness',adj.light,-60,60,v=>adj.light=v),slider('Contrast',adj.contrast,-60,80,v=>adj.contrast=v),slider('Colour strength',adj.colour,-100,100,v=>adj.colour=v));
  };
  adjust.ontoggle=adjustPanel;

  const name=(f.name||'photo').replace(/\.\w+$/,'')+'-edited';
  const out=type=>new Promise(ok=>flat().toBlob(ok,type,.93));
  const jpg=button('Download JPG',async()=>give(name+'.jpg',await out('image/jpeg')));jpg.className='primary';
  const png=button('PNG',async()=>give(name+'.png',await out('image/png')));
  const pdf=button('PDF',async()=>{
    const d=await PDFLib.PDFDocument.create(), img=await d.embedJpg(await (await out('image/jpeg')).arrayBuffer());
    const s=Math.min(1,842/Math.max(img.width,img.height));
    d.addPage([img.width*s,img.height*s]).drawImage(img,{x:0,y:0,width:img.width*s,height:img.height*s});
    await give(name+'.pdf',new Blob([await d.save()]));
  });
  root.append(bar,zoomRow,props,scroller,adjust,el('div',{className:'row'},jpg,png,pdf),pic);
  box.append(root);box.hidden=false;sync();setMode('move');
  scroller.scrollIntoView({block:'nearest'});
}
TOOLS.photo=[photo,'image/*'];
}
