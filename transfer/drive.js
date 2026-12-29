// File transfer through the owner's Google Drive. Needs DRIVE_URL (see config.js) and own hosting.
if(window.DRIVE_URL){
const MAX=20*1024*1024;
const note=t=>{$('tfMsg').textContent=t};
const ERR={big:'This file is bigger than 20 MB.',full:'Too many files right now. Try again in a few minutes.',slow:'Too many wrong codes. Wait one minute.',none:'No file has this code. It may have expired.'};
const call=async body=>{
  // a plain text body avoids a CORS preflight, which Apps Script cannot answer
  const r=await(await fetch(window.DRIVE_URL,{method:'POST',body:JSON.stringify(body)})).json();
  if(r.error)throw Object.assign(new Error(r.error),{shown:ERR[r.error]});
  return r;
};
const fail=e=>note(e.shown||'Transfer failed. Check your internet and try again.');
let code='', until=0;
const del=document.createElement('button');del.textContent='Delete now';$('tfSent').append(del);
del.onclick=async()=>{try{await call({op:'delete',code});until=0;$('tfSent').hidden=true;note('Deleted.')}catch(e){fail(e)}};

$('tfSend').onchange=()=>{
  const f=$('tfSend').files[0];$('tfSend').value='';if(!f)return;
  $('tfSent').hidden=true;
  if(f.size>MAX)return note(ERR.big);
  note('Uploading…');
  const reader=new FileReader();
  reader.onload=async()=>{
    try{
      const r=await call({op:'send',name:f.name,type:f.type,data:reader.result.split(',')[1]||''});
      code=r.code;until=Date.now()+r.life;
      $('tfCode').textContent=code;$('tfSent').hidden=false;
      note('Ready. Type this code on the other device within 3 minutes.');
    }catch(e){fail(e)}
  };
  reader.readAsDataURL(f);
};
$('tfGet').onclick=async()=>{
  const c=$('tfIn').value.replace(/\D/g,'');
  $('tfFound').hidden=true;
  if(c.length!==6)return note('Type the 6-digit code.');
  note('Looking…');
  try{
    const r=await call({op:'get',code:c});
    const blob=new Blob([Uint8Array.from(atob(r.data),ch=>ch.charCodeAt(0))],{type:r.type});
    $('tfName').textContent=`${r.name} · ${(blob.size/1048576).toFixed(2)} MB`;
    $('tfDown').onclick=()=>give(r.name,blob);
    $('tfFound').hidden=false;note('File found. Tap Download.');
  }catch(e){fail(e)}
};
setInterval(()=>{
  if(!until)return;
  const n=Math.max(0,Math.ceil((until-Date.now())/1000));
  $('tfTime').textContent=`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;
  if(!n){until=0;$('tfSent').hidden=true;note('Time is up. The file is deleted.')}
},1000);
}
else{
// no transfer address set, so say so instead of failing
$('tfSend').disabled=$('tfIn').disabled=$('tfGet').disabled=true;
$('tfSend').parentElement.style.opacity=.5;
}
