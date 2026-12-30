// AI tools on your own hosting (outside Claude): OCR runs in the browser with
// Tesseract, Translate and Summarize use the visitor's own Google API key.
if(!window.claude?.use){
  const NAME='docdeck-gkey', MODELS=['gemini-3.8-flash','gemini-3.5-flash-lite'];
  let memory='';
  const read=()=>{try{return localStorage.getItem(NAME)||memory}catch(e){return memory}};
  const write=v=>{memory=v;try{v?localStorage.setItem(NAME,v):localStorage.removeItem(NAME)}catch(e){}};
  const fail=(message,code)=>Object.assign(new Error(message),{own:true,code});

  async function gemini(prompt,json){
    const key=read();
    if(!key)throw fail('Add your Google API key first, in the box above.','no_key');
    let status=0;
    for(const model of MODELS){
      const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],...(json&&{generationConfig:{responseMimeType:'application/json'}})})}).catch(()=>{throw fail('Could not reach Google. Check your internet.','net')});
      status=r.status;
      if(r.ok){
        const c=(await r.json()).candidates?.[0], text=(c?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');
        if(!text)throw fail('Google sent no answer. Try again.','empty');
        return {text,truncated:c.finishReason==='MAX_TOKENS'};
      }
      if(![404,429,503].includes(status))break;
    }
    if(status===429)throw fail('Google free limit reached. Try again later.','rate_limited');
    if([400,401,403].includes(status))throw fail('Google did not accept the request. Check your API key.','bad_key');
    throw fail('Google is not answering right now. Try again.','down');
  }

  let worker=null, loading=null;
  async function readImages(images){
    loading||=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>{loading=null;no(fail('Could not load the text reader. Check your internet.','net'))};document.head.append(s)});
    await loading;
    worker||=await Tesseract.createWorker(['eng','ben','kor']);
    const out=[];
    for(const [i,img] of images.entries()){say(`Reading page ${i+1} of ${images.length}…`);out.push((await worker.recognize(img)).data.text.trim())}
    return {text:out.join('\n\n'),truncated:false};
  }

  sample=Object.assign(async(prompt,o={})=>{
    const r=o.images?await readImages(o.images):await gemini(prompt);
    o.onText?.({text:r.text});return r;
  },{
    limits:async()=>({images:{maxCount:10}}),
    json:async prompt=>JSON.parse((await gemini(prompt,true)).text.replace(/^```(?:json)?|```$/g,''))
  });

  // the box where the key is pasted, shown on the tools that need it
  const box=document.createElement('div');box.className='panel';box.hidden=true;
  box.innerHTML='<label>Google API key <input type="password" autocomplete="off" spellcheck="false"></label><div class="row"><button type="button" class="primary">Save key</button><button type="button">Remove key</button></div><p></p>';
  $('tSlots').before(box);
  const input=box.querySelector('input'), note=box.querySelector('p'), [saveKey,dropKey]=box.querySelectorAll('button');
  const state=()=>{note.textContent=(read()?'A key is saved on this device. ':'Get a free key at aistudio.google.com/apikey. ')+'The key stays in this browser. Text is sent to Google; do not use private documents.'};
  saveKey.onclick=()=>{const v=input.value.trim();if(!v)return say('Paste a key first.');write(v);input.value='';state();say('Key saved.')};
  dropKey.onclick=()=>{write('');state();say('Key removed.')};
  window.keyBox=name=>{box.hidden=!['translate','summarize'].includes(name);state()};
}
