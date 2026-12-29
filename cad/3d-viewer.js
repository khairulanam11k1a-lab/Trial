// 3D viewer: drag to turn, pinch or wheel to zoom, two fingers or right-drag to move.
{
let renderer, scene, camera, controls, model, home;
const box=$('vBox');
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no(new Error('net'))};document.head.append(s)});
let three;
const loadThree=()=>three||=(async()=>{
  await script('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js');
  await script('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js');
})().catch(e=>{three=null;throw e});
const paint3=()=>renderer.render(scene,camera);
function size(){
  if(!renderer||!box.clientWidth)return;
  renderer.setSize(box.clientWidth,box.clientHeight);camera.aspect=box.clientWidth/box.clientHeight;camera.updateProjectionMatrix();paint3();
}
function setup(){
  if(renderer)return;
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setClearColor(0xf3f5f7);
  box.append(renderer.domElement);
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(40,1,.1,1000);camera.up.set(0,0,1);
  scene.add(new THREE.HemisphereLight(0xffffff,0x445566,.8));
  const sun=new THREE.DirectionalLight(0xffffff,.5);sun.position.set(1,1,1);camera.add(sun);scene.add(camera);
  controls=new THREE.OrbitControls(camera,renderer.domElement);controls.addEventListener('change',paint3);
  addEventListener('resize',size);
}
async function view3d(f){
  const ext=f.name.split('.').pop().toLowerCase();
  if(!['stl','step','stp','iges','igs','obj','3mf','inp','dxf'].includes(ext))return say(`.${ext.toUpperCase()} can't be viewed. Use STL, STEP, IGES, OBJ, 3MF, DXF or INP. From CATIA or SolidWorks, save as STEP or STL first.`);
  say('Loading the model…');
  await loadThree();
  const buf=await f.arrayBuffer(), text=()=>new TextDecoder().decode(buf);
  let tris=[], lines=[];
  if(ext==='stl')tris=stl(buf).tris;
  else if(ext==='obj')tris=obj(text());
  else if(ext==='3mf')tris=await read3mf(buf);
  else if(ext==='inp')lines=inp(text()).lines;
  else if(ext==='dxf')lines=dxf(text()).lines;
  else tris=(await stepIges(f,buf)).tris;
  if(!tris.length&&!lines.length)return say('No 3D shape found in this file.');
  show('viewer');
  try{setup()}catch(e){return say('3D graphics are not available on this device.')}
  if(model){scene.remove(model);model.geometry.dispose();model.material.dispose()}
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute((tris.length?tris:lines).flat(2),3));
  geo.computeBoundingBox();
  const dim=geo.boundingBox.getSize(new THREE.Vector3()), mid=geo.boundingBox.getCenter(new THREE.Vector3());
  geo.translate(-mid.x,-mid.y,-mid.z);
  if(tris.length){geo.computeVertexNormals();model=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0x6f9fc4,side:THREE.DoubleSide}))}
  else model=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x17202a}));
  scene.add(model);
  const r=dim.length()/2||1;
  home=()=>{
    size();
    const d=r/Math.sin(20*Math.PI/180)/Math.min(1,camera.aspect)*1.05;
    camera.position.set(1,-1,.8).normalize().multiplyScalar(d);
    if(ext==='dxf')camera.position.set(0,-d*.001,d);
    camera.near=d/1000;camera.far=d*20;camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.update();paint3();
  };
  $('vWire').disabled=!tris.length;$('vWire').classList.remove('on');
  const n=x=>+x.toFixed(2);
  $('vInfo').textContent=`${f.name} · size ${n(dim.x)} × ${n(dim.y)} × ${n(dim.z)}`+(tris.length?` · ${tris.length} triangles`:'');
  home();say('Drag to turn. Pinch or scroll to zoom.');
}
$('vReset').onclick=()=>home?.();
$('vWire').onclick=()=>{model.material.wireframe=!model.material.wireframe;$('vWire').classList.toggle('on',model.material.wireframe);paint3()};
TOOLS.view3d=[view3d,''];
}
