// Every tool opens on its own page with its own upload boxes.
{
const TWO={merge:['First PDF','Second PDF'],compare:['Old PDF','New PDF'],idcard:['Front side','Back side']}, MANY=['imgPdf','edit'];
const EDITOR=['edit','sign','redact'];
let job=null;
const slots=$('tSlots'), run=$('tRun'), more=$('tMore');
function slot(label){
  const l=document.createElement('label');l.className='drop';
  const b=Object.assign(document.createElement('b'),{textContent:label});
  const s=Object.assign(document.createElement('span'),{textContent:MANY.includes(job)?'Tap to choose one or more files':'Tap to choose a file'});
  const i=Object.assign(document.createElement('input'),{type:'file',accept:TOOLS[job]?.[1]||'',hidden:true,multiple:MANY.includes(job)});
  i.onchange=()=>{
    const n=i.files.length;
    s.textContent=n>1?`${n} files chosen`:n?i.files[0].name:'Tap to choose a file';l.classList.toggle('filled',!!n);
    ['result','opts','splitter','filler'].forEach(x=>$(x).hidden=true);
    const all=[...slots.querySelectorAll('input')], have=all.filter(x=>x.files.length).length;
    say(TWO[job]&&have===1?'1 file added. Now add the second file.':'');
  };
  l.append(b,s,i);slots.append(l);
}
function openTool(name,title){
  if(busy)return say('Please wait for the current file to finish.');
  commit();say('');job=name;
  show('tool');['trPanel','opts','splitter','filler','result'].forEach(i=>$(i).hidden=true);
  $('tTitle').textContent=title;window.keyBox?.(name);slots.textContent='';
  const own=job==='translate'||job==='scanPdf';
  run.hidden=own;more.hidden=job!=='merge';
  $('tNeed').textContent=TWO[job]?'This tool needs 2 files.':'';
  if(job==='translate'){$('trPanel').hidden=false;return}
  if(job==='scanPdf')return scanPdf();
  (TWO[job]||['Upload your file']).forEach(slot);
  run.textContent=job==='idcard'?'Merge into one page':job==='photo'?'Open photo':EDITOR.includes(job)?'Open in editor':job==='view3d'?'View 3D model':title;
}
more.onclick=()=>slot(`PDF ${slots.children.length+1}`);
run.onclick=async()=>{
  if(busy)return say('Please wait for the current file to finish.');
  const chosen=[...slots.querySelectorAll('input')].map(i=>[...i.files]), files=chosen.flat();
  if(TWO[job]&&files.length<2)return say('This tool needs 2 files. Please add both.');
  if(!files.length)return say('Upload a file first.');
  if(files.reduce((n,f)=>n+f.size,0)>MAX)return say('Too large. The limit is 100 MB.');
  ['result','opts','splitter','filler'].forEach(i=>$(i).hidden=true);
  if(job==='sign'){if(await open(files[0]))signNow();return}
  busy=true;run.disabled=true;say('Working…');
  try{await TOOLS[job][0](files[0],files)}
  catch(err){say(err.message==='net'?'Could not load the converter. Check your internet and try again.':err.message==='long'?'This file is too long (over 60 pages).':/password|encrypt/i.test(err.name+err.message)?'This file is password-protected.':'Could not convert this file. Check that it is the right type.')}
  if($('msg').textContent==='Working…')say('');
  busy=false;run.disabled=false;
};
const title=b=>{const c=b.cloneNode(true);c.querySelector('[aria-hidden]')?.remove();return c.textContent.trim()};
const full={merge:'Merge PDF',compress:'Compress PDF',scan:'OCR PDF',view3d:'3D Viewer'};
document.querySelectorAll('[data-job]').forEach(b=>b.onclick=()=>openTool(b.dataset.job,full[b.dataset.job]||title(b)));
document.querySelector('[data-scan]').onclick=()=>openTool('scanPdf','Scan to PDF');
}
