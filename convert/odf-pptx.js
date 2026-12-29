// odf-pptx
async function odfPptx(f){
  await need('zip','pptx');
  const z=await JSZip.loadAsync(await f.arrayBuffer()), doc=xml(await z.file('content.xml').async('string'));
  const lines=n=>[...n.getElementsByTagName('*')].filter(e=>e.nodeName==='text:p'||e.nodeName==='text:h').map(e=>e.textContent).filter(t=>t.trim());
  let groups=tags(doc,'draw:page').map(lines);
  if(!groups.length){const all=lines(doc);groups=[];for(let i=0;i<all.length;i+=8)groups.push(all.slice(i,i+8))}
  if(!groups.some(g=>g.length))return say('No text found in this file.');
  const out=new PptxGenJS();
  for(const g of groups)out.addSlide().addText(g.join('\n'),{x:.5,y:.3,w:9,h:5,fontSize:16,valign:'top',fit:'shrink'});
  await give(stem(f)+'.pptx',await out.write({outputType:'blob'}),'PowerPoint downloaded. Text only.');
}
TOOLS.odfPptx=[odfPptx,'.odp,.odt'];
