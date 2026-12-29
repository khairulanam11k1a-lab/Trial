// compress
async function compress(f){
  const d=await openPdf(f), out=await PDFLib.PDFDocument.create();
  for(let i=1;i<=d.numPages;i++){
    say(`Compressing page ${i} of ${d.numPages}…`);
    const {c,w,h}=await render(await d.getPage(i),1.4);
    out.addPage([w,h]).drawImage(await out.embedJpg(c.toDataURL('image/jpeg',.6)),{x:0,y:0,width:w,height:h});
  }
  const data=await out.save(), mb=n=>(n/1048576).toFixed(2)+' MB';
  if(data.length>=f.size)return say(`This PDF is already small (${mb(f.size)}); compressing would make it bigger.`);
  await give(stem(f)+'-small.pdf',new Blob([data]),`${mb(f.size)} → ${mb(data.length)}. Pages are now images.`);
}
TOOLS.compress=[compress,'.pdf'];
async function squeeze(f){
  if(/\.pdf$/i.test(f.name)||f.type==='application/pdf')return compress(f);
  const url=URL.createObjectURL(f), im=new Image();
  try{im.src=url;await im.decode()}finally{URL.revokeObjectURL(url)}
  const q=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)), c=document.createElement('canvas');
  c.width=im.naturalWidth*q;c.height=im.naturalHeight*q;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.65)), mb=n=>(n/1048576).toFixed(2)+' MB';
  if(blob.size>=f.size)return say(`This image is already small (${mb(f.size)}).`);
  await give(stem(f)+'-small.jpg',blob,`${mb(f.size)} → ${mb(blob.size)}. Saved as JPG.`);
}
TOOLS.compress=[squeeze,'.pdf,image/*'];
