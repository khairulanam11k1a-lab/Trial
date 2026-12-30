// AI tools on your own hosting (outside Claude): OCR runs in the browser with
// Tesseract. Translate and Summarize go through your Apps Script (DRIVE_URL),
// which holds the Google API key, so no key is ever in this web page.
if(!window.claude?.use){
  try{localStorage.removeItem('docdeck-gkey')}catch(e){}
  const fail=(message,code)=>Object.assign(new Error(message),{own:true,code});
  const ERR={nokey:'AI is not set up on this site yet.',limit:'The free limit for today is used up. Try again later.',big:'This text is too long.',badkey:'AI is not working on this site. The owner must check the key.'};

  async function gemini(prompt,json){
    if(!window.DRIVE_URL)throw fail(ERR.nokey,'nokey');
    let r;
    // a plain text body avoids a CORS preflight, which Apps Script cannot answer
    try{r=await(await fetch(window.DRIVE_URL,{method:'POST',body:JSON.stringify({op:'ai',prompt,json:!!json})})).json()}
    catch(e){throw fail('Could not reach the AI. Check your internet.','net')}
    if(typeof r.text!=='string')throw fail(ERR[r.error]||'The AI is not answering right now. Try again.',r.error);
    return r;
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
}
