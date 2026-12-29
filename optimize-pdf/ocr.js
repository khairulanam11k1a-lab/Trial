// ocr
async function scan(f){
  const caps=sample&&await sample.limits().catch(()=>null);
  if(!caps?.images)return say('OCR to Text is not available in this view. Open the page in Claude and sign in.');
  const blobs=[], jpg=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.85));
  let note='';
  if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){
    const d=await openPdf(f), n=Math.min(d.numPages,caps.images.maxCount);
    for(let i=1;i<=n;i++)blobs.push(await jpg((await render(await d.getPage(i),2)).c));
    if(n<d.numPages)note=` Only the first ${n} of ${d.numPages} pages were read.`;
  }else{
    const d=await openPdf(new Blob([await fromPhoto(f)]));
    blobs.push(await jpg((await render(await d.getPage(1),2)).c));
  }
  say('Reading the text… this can take a minute.');$('txt').dataset.name='';$('result').hidden=false;$('out').value='';
  try{
    const r=await sample('Transcribe all text in these page images exactly, in reading order, in its original language. Reply with only the text.',{images:blobs,onText:({text})=>$('out').value=text});
    $('out').value=r.text;say('Done. Check the text against the original.'+note+(r.truncated?' The answer was cut short.':''));
  }catch(e){say(e.code==='rate_limited'?'Claude usage limit reached. Try again later.':e.code==='not_granted'?'OCR to Text needs your permission to use Claude.':'Could not read the text. Try again.')}
}
TOOLS.scan=[scan,'.pdf,image/*'];
