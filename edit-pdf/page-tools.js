// page-tools
TOOLS.edit=[async(f,files)=>{for(const x of files||[f])await open(x)},'.pdf,image/*'];
async function repair(f){
  let out;
  try{
    const src=await PDFLib.PDFDocument.load(new Uint8Array(await f.arrayBuffer()),{throwOnInvalidObject:false});
    out=await PDFLib.PDFDocument.create();(await out.copyPages(src,src.getPageIndices())).forEach(p=>out.addPage(p));
    if(!out.getPageCount())throw new Error('empty');
    await save(out,f,'repaired','File rebuilt. Open it to check the pages.');
  }catch(e){
    const d=await openPdf(f);out=await PDFLib.PDFDocument.create();
    for(let i=1;i<=d.numPages;i++){const {c,w,h}=await render(await d.getPage(i),2);out.addPage([w,h]).drawImage(await out.embedJpg(c.toDataURL('image/jpeg',.9)),{x:0,y:0,width:w,height:h})}
    await save(out,f,'repaired','Recovered as page images.');
  }
}
function frameOf(page){
  const R=((page.getRotation().angle%360)+360)%360, {x,y,width:W,height:H}=page.getCropBox();
  const at=(u,v)=>R===90?[x+W-v,y+u]:R===180?[x+W-u,y+H-v]:R===270?[x+v,y+H-u]:[x+u,y+v];
  return {R,at,w:R%180?H:W,h:R%180?W:H,cx:x+W/2,cy:y+H/2};
}
async function rotate(f){
  const doc=await pdfLoad(f);
  ask('Rotate all pages',[['turn','Turn',['90° right','180°','90° left']]],'Rotate PDF',async v=>{
    const add={'90° right':90,'180°':180,'90° left':270}[v.turn];
    for(const p of doc.getPages())p.setRotation(PDFLib.degrees((p.getRotation().angle+add)%360));
    await save(await PDFLib.PDFDocument.load(await doc.save()),f,'rotated');
  });say('');
}
async function numbers(f){
  ask('Add page numbers',[['where','Position',['Bottom center','Bottom right','Top center','Top right']],['start','Start at','number',1]],'Add numbers',async v=>{
    const doc=await pdfLoad(f), font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    doc.getPages().forEach((p,i)=>{
      const F=frameOf(p), t=String((parseInt(v.start)||1)+i), tw=font.widthOfTextAtSize(t,12);
      const [x,y]=F.at(v.where.endsWith('right')?F.w-tw-30:(F.w-tw)/2, v.where.startsWith('Top')?F.h-32:22);
      p.drawText(t,{x,y,size:12,font,rotate:PDFLib.degrees(F.R)});
    });
    await save(doc,f,'numbered');
  });say('');
}
async function watermark(f){
  ask('Add watermark',[['text','Watermark text','text','CONFIDENTIAL'],['dark','Strength',['Light','Medium','Strong']]],'Add watermark',async v=>{
    if(!v.text)return say('Type the watermark text.');
    await document.fonts.ready;
    const c=document.createElement('canvas'), g=c.getContext('2d'), font='600 120px "Noto Sans Bengali",sans-serif';
    g.font=font;c.width=Math.min(4000,g.measureText(v.text).width+40);c.height=180;
    g.font=font;g.fillStyle='#888';g.textBaseline='middle';g.fillText(v.text,20,90);
    const doc=await pdfLoad(f), img=await doc.embedPng(c.toDataURL());
    for(const p of doc.getPages()){
      const F=frameOf(p), w=Math.min(F.w,F.h)*.95, h=w*c.height/c.width, deg=45+F.R, a=deg*Math.PI/180;
      p.drawImage(img,{x:F.cx-(w*Math.cos(a)-h*Math.sin(a))/2,y:F.cy-(w*Math.sin(a)+h*Math.cos(a))/2,width:w,height:h,rotate:PDFLib.degrees(deg),opacity:{Light:.2,Medium:.4,Strong:.7}[v.dark]});
    }
    await save(doc,f,'watermarked');
  });say('');
}
async function crop(f){
  ask('Crop all pages (percent to cut from each side)',[['t','Top %','number',5],['b','Bottom %','number',5],['l','Left %','number',5],['r','Right %','number',5]],'Crop PDF',async v=>{
    const [t,b,l,r]=['t','b','l','r'].map(k=>(+v[k]||0)/100);
    if([t,b,l,r].some(x=>x<0)||t+b>.9||l+r>.9)return say('Those values cut too much.');
    const doc=await pdfLoad(f);
    for(const p of doc.getPages()){
      const F=frameOf(p), [x1,y1]=F.at(F.w*l,F.h*b), [x2,y2]=F.at(F.w*(1-r),F.h*(1-t));
      p.setCropBox(Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1));
    }
    await save(doc,f,'cropped','Cropped. The cut parts are hidden, not deleted.');
  });say('');
}
TOOLS.repair=[repair,'.pdf'];
TOOLS.rotate=[rotate,'.pdf'];
TOOLS.numbers=[numbers,'.pdf'];
TOOLS.watermark=[watermark,'.pdf'];
TOOLS.crop=[crop,'.pdf'];
