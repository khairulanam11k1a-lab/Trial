// After a reload, go back to the page you were on. Chosen files are not kept.
{
const KEY='docdeck-page', SIMPLE=['home','convert','word','excel','slides','transfer'];
const read=()=>{try{return JSON.parse(sessionStorage.getItem(KEY))||{}}catch(e){return {}}};
const write=v=>{try{sessionStorage.setItem(KEY,JSON.stringify(v))}catch(e){}};
const saved=read();
let job=saved.job||'';
addEventListener('click',e=>{const b=e.target.closest?.('[data-job],[data-scan]');if(b)job=b.dataset.job||'scan-to-pdf'},true);
new MutationObserver(()=>{const v=document.body.dataset.view;write(SIMPLE.includes(v)?{v}:{job})}).observe(document.body,{attributes:true,attributeFilter:['data-view']});
const find=s=>document.querySelector(s);
if(saved.job)(saved.job==='scan-to-pdf'?find('[data-scan]'):find(`[data-job="${CSS.escape(saved.job)}"]`))?.click();
else if(saved.v&&saved.v!=='home'&&SIMPLE.includes(saved.v))find(`[data-go="${saved.v}"]`)?.click();
}
