// Put the front and back of an ID card on one A4 page; each photo can be moved, resized, turned and cropped.
{
async function idcard(f,files){
  const load=async file=>{
    const url=URL.createObjectURL(file), im=new Image();
    try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
    return im;
  };
  let cards;
  try{cards=[await load(files[0]),await load(files[1])].map((im,i)=>({im,file:files[i],turn:0,w:1011,x:(2480-1011)/2,y:300+i*800}))}
  catch(e){return say('Choose two photos (JPG or PNG).')}
  // A4 at 300 dpi; a real card is 85.6 mm = 1011 px wide
  const page=document.createElement('canvas');page.width=2480;page.height=3508;
  page.style.cssText='width:100%;height:auto;background:#fff;border:1px solid var(--line);cursor:move';
  const g=page.getContext('2d');let pick=0, drag_=null;
  const height=s=>{const side=s.turn%180, r=s.im.naturalHeight/s.im.naturalWidth;return s.w*(side?1/r:r)};
  const paint_=(mark=true)=>{
    g.fillStyle='#fff';g.fillRect(0,0,2480,3508);
    cards.forEach((s,i)=>{
      const h=height(s), side=s.turn%180;
      g.save();g.translate(s.x+s.w/2,s.y+h/2);g.rotate(s.turn*Math.PI/180);
      const w0=side?h:s.w, h0=side?s.w:h;g.drawImage(s.im,-w0/2,-h0/2,w0,h0);g.restore();
      if(mark&&i===pick){g.strokeStyle='#0f766e';g.lineWidth=10;g.setLineDash([30,20]);g.strokeRect(s.x,s.y,s.w,h);g.setLineDash([])}
    });
  };
  const at=(x,y)=>{const r=page.getBoundingClientRect();return [(x-r.left)*2480/r.width,(y-r.top)*3508/r.height]};
  const hit=(x,y)=>cards.findLastIndex(s=>x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+height(s));
  // only a touch that starts on a card stops the screen from scrolling
  page.addEventListener('touchstart',e=>{if(hit(...at(e.touches[0].clientX,e.touches[0].clientY))>=0)e.preventDefault()},{passive:false});
  page.onpointerdown=e=>{
    const [x,y]=at(e.clientX,e.clientY), i=hit(x,y);
    if(i<0)return;
    choose(i);drag_={x:x-cards[i].x,y:y-cards[i].y};page.setPointerCapture(e.pointerId);
  };
  page.onpointermove=e=>{
    if(!drag_)return;
    const [x,y]=at(e.clientX,e.clientY), s=cards[pick];
    s.x=Math.max(0,Math.min(2480-s.w,x-drag_.x));s.y=Math.max(0,Math.min(3508-height(s),y-drag_.y));paint_();
  };
  page.onpointerup=page.onpointercancel=()=>drag_=null;
  const el=(tag,props)=>Object.assign(document.createElement(tag),props);
  const box=$('opts');box.textContent='';
  const sides=el('div',{className:'row'}), tabs=['Front','Back'].map((n,i)=>{const b=el('button',{textContent:n});b.onclick=()=>choose(i);return b});
  const turn=el('button',{textContent:'⟳ Turn'}), crop=el('button',{textContent:'✂ Crop'});sides.append(...tabs,turn,crop);
  const size=el('input',{type:'range',min:400,max:2400,step:10});size.setAttribute('aria-label','Photo size');
  const sizeRow=el('label',{textContent:'Size'});sizeRow.append(size);
  const fit=()=>{const s=cards[pick];s.w=Math.min(s.w,2480,s.w*3508/height(s));s.x=Math.max(0,Math.min(2480-s.w,s.x));s.y=Math.max(0,Math.min(3508-height(s),s.y))};
  // size in real millimetres on the A4 paper
  const MM=2480/210;
  const wide=el('input',{type:'number',min:34,max:203,step:.1,inputMode:'decimal'}), tall=el('b',{});
  wide.setAttribute('aria-label','Width in millimetres');wide.style.cssText='width:6em;margin:0 6px';
  const same=el('button',{textContent:'Same size for both'});
  const sizeBox=el('div',{className:'row'}), wideRow=el('label',{textContent:'Width'});wideRow.append(wide,'mm × ',tall);
  wideRow.style.cssText='display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:4px';
  sizeBox.append(wideRow,same);
  const show_=()=>{const s=cards[pick];size.value=s.w;if(document.activeElement!==wide)wide.value=(s.w/MM).toFixed(1);tall.textContent=(height(s)/MM).toFixed(1)+' mm high'};
  // change the width but keep the centre where it is
  const resize=(s,w)=>{
    const cx=s.x+s.w/2, cy=s.y+height(s)/2;s.w=w;
    s.w=Math.min(s.w,2480,s.w*3508/height(s));
    s.x=Math.max(0,Math.min(2480-s.w,cx-s.w/2));s.y=Math.max(0,Math.min(3508-height(s),cy-height(s)/2));
  };
  function choose(i){pick=i;tabs.forEach((b,k)=>b.classList.toggle('on',k===i));show_();paint_()}
  size.oninput=()=>{resize(cards[pick],+size.value);show_();paint_()};
  wide.onchange=()=>{const v=+wide.value;if(v>0)resize(cards[pick],Math.max(34,Math.min(203,v))*MM);wide.blur();show_();paint_()};
  same.onclick=()=>{resize(cards[1-pick],cards[pick].w);paint_();say('Both photos are now '+(cards[pick].w/MM).toFixed(1)+' mm wide.')};
  turn.onclick=()=>{cards[pick].turn=(cards[pick].turn+90)%360;fit();choose(pick)};
  crop.onclick=async()=>{
    const s=cards[pick], r=await cropImage(s.file,'',85.6/54);
    if(r.file===s.file)return;
    s.file=r.file;s.im=await load(r.file);fit();choose(pick);
  };
  const picture=(type,q)=>{paint_(false);const data=page.toDataURL(type,q);paint_();return data};
  const pdf=el('button',{textContent:'Download PDF',className:'primary'}), jpg=el('button',{textContent:'Download photo (JPG)',className:'primary'});
  pdf.onclick=async()=>{
    const d=await PDFLib.PDFDocument.create();
    d.addPage([595,842]).drawImage(await d.embedJpg(picture('image/jpeg',.92)),{x:0,y:0,width:595,height:842});
    await give('id-card.pdf',new Blob([await d.save()]));
  };
  // toBlob, because the page's security rules block fetch() of a data: URL
  jpg.onclick=()=>{paint_(false);page.toBlob(b=>{paint_();give('id-card.jpg',b)},'image/jpeg',.92)};
  box.append(sides,sizeRow,sizeBox,page,pdf,jpg);box.hidden=false;choose(0);say('Drag a photo to move it. Then download.');
}
TOOLS.idcard=[idcard,'image/*'];
}
