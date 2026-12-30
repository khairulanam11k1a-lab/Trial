// Every tool shows the finished file first; it is saved only when Download is tapped.
{
const save=give;
const el=(tag,props,...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
const note=(body,t)=>body.append(el('p',{className:'pv-note',textContent:t}));
const picture=(body,blob,urls)=>{const url=URL.createObjectURL(blob);urls.push(url);body.append(el('img',{src:url,alt:'Preview'}))};
async function show_(body,name,data,urls){
  const ext=name.split('.').pop().toLowerCase();
  if(ext==='pdf'){
    const d=await openPdf(data), n=Math.min(d.numPages,20);
    for(let i=1;i<=n;i++){const {c}=await render(await d.getPage(i),1.5);c.setAttribute('aria-label','Page '+i);body.append(c)}
    if(d.numPages>n)note(body,`${d.numPages-n} more pages are in the file.`);
  }else if(['jpg','jpeg','png','webp','gif','svg'].includes(ext))picture(body,ext==='svg'?new Blob([data],{type:'image/svg+xml'}):data,urls);
  else if(['txt','md','csv','json'].includes(ext))body.append(el('pre',{textContent:(await data.text()).slice(0,20000)}));
  else if(ext==='html')body.append(el('iframe',{sandbox:'',srcdoc:await data.text(),title:'Preview'}));
  else if(ext==='docx'){
    await need('zip');await need('docx');const page=el('div',{className:'pv-doc'});body.append(page);
    await docx.renderAsync(await data.arrayBuffer(),page,null,{useBase64URL:true});
  }else if(ext==='pptx'){
    await need('zip');await need('pptxview');const page=el('div',{className:'pv-slides'});body.append(page);
    await pptxPreview.init(page,{width:960,height:540}).preview(await data.arrayBuffer());
    page.style.zoom=Math.min(1,(body.clientWidth-24)/960);
  }else if(ext==='xlsx'){
    await need('xlsx','purify');const wb=XLSX.read(await data.arrayBuffer());
    for(const s of wb.SheetNames.slice(0,5)){
      const box=el('div',{className:'pv-sheet'});box.innerHTML=DOMPurify.sanitize(XLSX.utils.sheet_to_html(wb.Sheets[s]));
      body.append(el('b',{textContent:s}),box);
    }
  }else if(['zip','epub','3mf'].includes(ext)){
    await need('zip');const z=await JSZip.loadAsync(await data.arrayBuffer());
    note(body,'Files inside:');body.append(el('pre',{textContent:Object.keys(z.files).join('\n')}));
  }else note(body,'This type of file has no preview.');
}
const preview=(name,data)=>new Promise(answer=>{
  const urls=[], body=el('div',{className:'pv-body'});
  const size=data.size>1048576?(data.size/1048576).toFixed(2)+' MB':Math.max(1,Math.round(data.size/1024))+' KB';
  const back=document.activeElement;
  const close=yes=>{wrap.remove();urls.forEach(u=>URL.revokeObjectURL(u));removeEventListener('keydown',key);back?.focus?.();answer(yes)};
  const key=e=>{if(e.key==='Escape')close(false)};
  const no=el('button',{type:'button',textContent:'Close',onclick:()=>close(false)});
  const yes=el('button',{type:'button',className:'primary pv-yes',textContent:'Download',onclick:()=>close(true)});
  const wrap=el('div',{className:'pv',role:'dialog',ariaModal:'true',ariaLabel:'Preview'},
    el('div',{className:'pv-top'},el('b',{textContent:name}),el('small',{textContent:size})),body,el('div',{className:'pv-actions'},no,yes));
  document.body.append(wrap);addEventListener('keydown',key);no.focus();
  show_(body,name,data,urls).catch(()=>note(body,'Could not show a preview. You can still download it.'));
});
give=async function(filename,data,done){
  // a received file is passed on as it is
  if(document.body.dataset.view==='transfer')return save(filename,data,done);
  say('Check the preview.');
  if(await preview(filename,data))return save(filename,data,done);
  say('Closed without downloading.');
};
}
