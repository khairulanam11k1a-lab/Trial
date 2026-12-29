// sign
const pad=$('pad'), pg=pad.getContext('2d');
let strokes=[], pen=null;
const at=e=>{const r=pad.getBoundingClientRect();return [(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height]};
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pen=[at(e)];strokes.push(pen)};
pad.onpointermove=e=>{if(!pen)return;const a=pen[pen.length-1], b=at(e);pen.push(b);pg.lineWidth=3;pg.lineCap='round';pg.beginPath();pg.moveTo(...a);pg.lineTo(...b);pg.stroke()};
pad.onpointerup=pad.onpointercancel=()=>pen=null;
const clearPad=()=>{strokes=[];pg.clearRect(0,0,pad.width,pad.height)};
async function signNow(){if(!base)await render_(cur);if(!base)return;commit();clearPad();$('signing').hidden=false;$('signing').scrollIntoView({block:'center'})}
$('sign').onclick=signNow;
$('clear').onclick=clearPad;
$('cancel').onclick=()=>$('signing').hidden=true;
$('place').onclick=()=>{
  const all=strokes.flat();if(all.length<2)return say('Draw your signature first.');
  const xs=all.map(p=>p[0]), ys=all.map(p=>p[1]), x0=Math.min(...xs), y0=Math.min(...ys), k=Math.min(1,base.width*.35/Math.max(1,Math.max(...xs)-x0));
  const rot=pages[cur].rot, side=rot%180, sw=side?base.height:base.width, sh=side?base.width:base.height;
  const w=(Math.max(...xs)-x0)*k, h=(Math.max(...ys)-y0)*k;
  // centre of the screen, converted to the page's own frame
  const sx=(sw-w)/2, sy=(sh-h)/2, W=base.width, H=base.height;
  const [x,y]=rot===90?[sy,H-sx]:rot===180?[W-sx,H-sy]:rot===270?[W-sy,sx]:[sx,sy];
  keep();pages[cur].items.push({type:'sign',x,y,r:rot,w,h,color:'#0b2a8a',strokes:strokes.map(s=>s.map(([a,b])=>[(a-x0)*k,(b-y0)*k]))});
  $('signing').hidden=true;document.querySelector('[data-tool=move]').click();draw();goTo(cur);say('Signature added. Drag it into place, then Download.');
};
TOOLS.sign=[null,'.pdf,image/*'];
