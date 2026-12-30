// Every time a photo is chosen anywhere in the app, offer to crop it first.
{
const isImage=f=>f.type.startsWith('image/')||/\.(jpe?g|png|heic|webp|gif)$/i.test(f.name);
const make=(tag,css,text)=>{const e=document.createElement(tag);e.style.cssText=css||'';if(text)e.textContent=text;return e};
// resolves with {file, all}: the cropped or original file, and whether to skip the rest
// flatten the four chosen corners (top-left, top-right, bottom-right, bottom-left) into a straight rectangle
function flatten_(im,q,ratio){
  const scale=Math.min(1,2600/Math.max(im.naturalWidth,im.naturalHeight));
  const src=document.createElement('canvas');src.width=im.naturalWidth*scale;src.height=im.naturalHeight*scale;
  const sg=src.getContext('2d');sg.drawImage(im,0,0,src.width,src.height);
  const p=q.map(([x,y])=>[x*src.width,y*src.height]), len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  let W=Math.max(len(p[0],p[1]),len(p[3],p[2])), H=Math.max(len(p[0],p[3]),len(p[1],p[2]));
  if(ratio)H=W>=H?W/ratio:W*ratio;
  const k=Math.min(1,2000/Math.max(W,H));W=Math.max(1,Math.round(W*k));H=Math.max(1,Math.round(H*k));
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=p;
  const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3, dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3, det=dx1*dy2-dx2*dy1||1;
  const a13=(dx3*dy2-dx2*dy3)/det, a23=(dx1*dy3-dx3*dy1)/det;
  const a11=x1-x0+a13*x1, a21=x3-x0+a23*x3, a12=y1-y0+a13*y1, a22=y3-y0+a23*y3;
  const sd=sg.getImageData(0,0,src.width,src.height).data, sw=src.width, sh=src.height;
  const out=document.createElement('canvas');out.width=W;out.height=H;
  const og=out.getContext('2d'), od=og.createImageData(W,H), d=od.data;
  for(let j=0,n=0;j<H;j++)for(let i=0;i<W;i++,n+=4){
    const u=(i+.5)/W, v=(j+.5)/H, z=a13*u+a23*v+1;
    const x=Math.max(0,Math.min(sw-1.001,(a11*u+a21*v+x0)/z-.5)), y=Math.max(0,Math.min(sh-1.001,(a12*u+a22*v+y0)/z-.5));
    const xi=x|0, yi=y|0, fx=x-xi, fy=y-yi, o=(yi*sw+xi)*4;
    for(let c=0;c<4;c++)d[n+c]=(sd[o+c]*(1-fx)+sd[o+4+c]*fx)*(1-fy)+(sd[o+sw*4+c]*(1-fx)+sd[o+sw*4+4+c]*fx)*fy;
  }
  og.putImageData(od,0,0);return out;
}
// resolves with {file, all}: the cropped or original file, and whether to skip the rest
window.cropImage=async function(file,note='',ratio=0){
  const url=URL.createObjectURL(file), im=new Image();
  try{im.src=url;await im.decode()}catch(e){return {file}}finally{URL.revokeObjectURL(url)}
  return new Promise(done=>{
    const W=im.naturalWidth, H=im.naturalHeight, M=16, k=Math.min(1,(innerWidth-32-2*M)/W,(innerHeight-230)/H);
    const w=Math.round(W*k), h=Math.round(H*k);
    const shade=make('div','position:fixed;inset:0;z-index:80;background:#000d;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px');
    shade.setAttribute('role','dialog');shade.setAttribute('aria-label','Crop photo');
    const title=make('b','color:#fff;text-align:center','Put the dots on the corners'+note);
    const c=make('canvas','touch-action:none;max-width:100%');c.width=w+2*M;c.height=h+2*M;
    const g=c.getContext('2d');
    // corners as fractions of the photo
    const q=[[0,0],[1,0],[1,1],[0,1]];let hold=null;
    const px=([x,y])=>[M+x*w,M+y*h], mid=i=>[(q[i][0]+q[(i+1)%4][0])/2,(q[i][1]+q[(i+1)%4][1])/2];
    const dot=(p,r)=>{g.beginPath();g.arc(...px(p),r,0,7);g.fill();g.stroke()};
    const path=()=>q.forEach((p,i)=>i?g.lineTo(...px(p)):g.moveTo(...px(p)));
    const paint_=()=>{
      g.clearRect(0,0,c.width,c.height);g.drawImage(im,M,M,w,h);
      g.fillStyle='#0009';g.beginPath();g.rect(0,0,c.width,c.height);path();g.closePath();g.fill('evenodd');
      g.strokeStyle='#2dd4bf';g.lineWidth=2;g.beginPath();path();g.closePath();g.stroke();
      g.fillStyle='#fff';q.forEach((p,i)=>{dot(p,10);dot(mid(i),7)});
    };
    const at=e=>{const r=c.getBoundingClientRect();return [((e.clientX-r.left)*c.width/r.width-M)/w,((e.clientY-r.top)*c.height/r.height-M)/h]};
    const clamp=v=>Math.max(0,Math.min(1,v));
    c.onpointerdown=e=>{
      const p=at(e), dist=a=>Math.hypot((a[0]-p[0])*w,(a[1]-p[1])*h);
      // indexes 0-3 are corners, 4-7 the middle of each side
      const spots=[...q,...q.map((_,i)=>mid(i))].map(dist), i=spots.indexOf(Math.min(...spots));
      if(spots[i]>36)return;
      hold={ids:i<4?[i]:[i-4,(i-3)%4],last:p};c.setPointerCapture(e.pointerId);
    };
    c.onpointermove=e=>{
      if(!hold)return;
      const p=at(e);
      for(const i of hold.ids)q[i]=[clamp(q[i][0]+p[0]-hold.last[0]),clamp(q[i][1]+p[1]-hold.last[1])];
      hold.last=p;paint_();
    };
    c.onpointerup=c.onpointercancel=()=>hold=null;
    const end=out=>{shade.remove();done(out)};
    const row=make('div','display:flex;flex-wrap:wrap;gap:8px;justify-content:center');
    const ok=make('button','','Crop'), whole=make('button','','Use whole photo');ok.className='primary';row.append(ok,whole);
    whole.onclick=()=>end({file});
    if(note){const all=make('button','','Skip cropping all');all.onclick=()=>end({file,all:true});row.append(all)}
    ok.onclick=()=>{
      const out=flatten_(im,q,ratio), type=file.type==='image/png'?'image/png':'image/jpeg';
      out.toBlob(b=>end({file:new File([b],type==='image/png'?file.name:file.name.replace(/\.\w+$/,'.jpg'),{type})}),type,.92);
    };
    shade.append(title,c,row);document.body.append(shade);paint_();
  });
};
const passed=new WeakSet();
addEventListener('change',async e=>{
  const input=e.target;
  // File Transfer sends the file exactly as it is
  if(input.type!=='file'||passed.has(e)||input.closest('.photo,#transfer'))return;
  const files=[...input.files];
  if(!files.some(isImage))return;
  e.stopImmediatePropagation();
  let skip=false;const out=[];
  // ID card photos come out in the real card shape, so both sides match
  const ratio=input.closest('#tSlots')&&$('tTitle').textContent.startsWith('ID Card')?85.6/54:0;
  for(const [i,f] of files.entries()){
    if(skip||!isImage(f)){out.push(f);continue}
    const r=await cropImage(f,files.length>1?` (${i+1} of ${files.length})`:'',ratio);
    out.push(r.file);skip=r.all;
  }
  try{const dt=new DataTransfer();out.forEach(f=>dt.items.add(f));input.files=dt.files}catch(err){}
  const again=new Event('change',{bubbles:true});passed.add(again);input.dispatchEvent(again);
},true);
}
