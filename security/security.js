// security
let qpdfReady;
async function qpdf(bytes,args){
  qpdfReady||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='qpdf.js';s.onload=ok;s.onerror=()=>{qpdfReady=null;no(new Error('net'))};document.head.append(s)});
  await qpdfReady;
  const q=await Module({locateFile:()=>'qpdf.wasm',noInitialRun:true,print:()=>{},printErr:()=>{}});
  q.FS.writeFile('/in.pdf',bytes);
  try{q.callMain([...args,'/in.pdf','/out.pdf'])}catch(e){}
  try{return q.FS.readFile('/out.pdf')}catch(e){return null}
}
async function protect(f){
  await pdfLoad(f);
  ask('Protect with a password',[['a','Password','password'],['b','Password again','password']],'Protect PDF',async v=>{
    if(!v.a||v.a!==v.b)return say('The two passwords must match.');
    const out=await qpdf(new Uint8Array(await f.arrayBuffer()),['--encrypt',v.a,v.a,'256','--']);
    if(!out)return say('Could not protect this file.');
    await give(stem(f)+'-protected.pdf',new Blob([out]),'Protected. Keep the password safe: it cannot be recovered.');
  });say('');
}
function unlock(f){
  ask('Unlock: '+f.name,[['p','Current password','password']],'Unlock PDF',async v=>{
    const out=await qpdf(new Uint8Array(await f.arrayBuffer()),['--password='+v.p,'--decrypt']);
    if(!out)return say('Wrong password, or the file is damaged.');
    await give(stem(f)+'-unlocked.pdf',new Blob([out]));
  });say('You need to know the password.');
}
async function compare(f,files){
  if(files.length!==2)return say('Choose exactly two PDF files at once: old first, then new.');
  const [a,b]=await Promise.all(files.map(async x=>(await textOf(await openPdf(x))).flat()));
  if(a.length>3000||b.length>3000)return say('These files are too long to compare here.');
  const L=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
  const diff=[];let i=0,j=0;
  while(i<a.length||j<b.length){
    if(i<a.length&&j<b.length&&a[i]===b[j]){i++;j++}
    else if(j>=b.length||(i<a.length&&L[i+1][j]>=L[i][j+1]))diff.push('- '+a[i++]);
    else diff.push('+ '+b[j++]);
  }
  showText('comparison.txt',diff.length?`- only in ${files[0].name}\n+ only in ${files[1].name}\n\n`+diff.join('\n'):'The text of both files is the same.');
  say('Text compared. Pictures and layout are not compared.');
}
TOOLS.protect=[protect,'.pdf'];
TOOLS.unlock=[unlock,'.pdf'];
TOOLS.compare=[compare,'.pdf',1];
TOOLS.redact=[async f=>{if(await open(f)){document.querySelector('[data-tool=erase]').click();say('Drag over what must be removed, then Download.')}},'.pdf'];
