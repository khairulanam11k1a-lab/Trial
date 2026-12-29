// code-pdf
const code=t=>'<div class="code">'+t.replace(/\t/g,'    ').split('\n').map(l=>`<p>${esc(l)||'&nbsp;'}</p>`).join('')+'</div>';
async function pyPdf(f){
  const text=await f.text();
  if(!/\.ipynb$/i.test(f.name))return htmlPdf([`<h3>${esc(f.name)}</h3>`+code(text)],stem(f)+'.pdf');
  const join=v=>Array.isArray(v)?v.join(''):v||'';
  let html=`<h3>${esc(f.name)}</h3>`;
  for(const c of JSON.parse(text).cells){
    const src=join(c.source);
    if(c.cell_type!=='code'){
      html+=src.split('\n').map(l=>{const h=l.match(/^(#{1,4})\s+(.*)/);return h?`<h${h[1].length}>${esc(h[2])}</h${h[1].length}>`:`<p>${esc(l)}</p>`}).join('');
      continue;
    }
    html+='<p><b>In:</b></p>'+code(src);
    for(const o of c.outputs||[]){
      const png=o.data?.['image/png'], t=join(o.text||o.data?.['text/plain'])||(o.traceback||[]).join('\n').replace(/\x1b\[[0-9;]*m/g,'');
      if(png)html+=`<p><img src="data:image/png;base64,${esc(join(png).replace(/\s/g,''))}"></p>`;
      else if(t)html+='<p><b>Out:</b></p>'+code(t);
    }
  }
  await htmlPdf([html],stem(f)+'.pdf');
}
TOOLS.pyPdf=[pyPdf,'.py,.ipynb'];
