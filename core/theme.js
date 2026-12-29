// Light / dark switch. Follows the device until the button is used.
{
const dark=matchMedia('(prefers-color-scheme:dark)');
let saved=null;try{saved=localStorage.getItem('theme')}catch(e){}
const apply=()=>{
  const t=saved||(dark.matches?'dark':'light');
  if(document.documentElement.dataset.theme!==t)document.documentElement.dataset.theme=t;
  const b=document.getElementById('theme');
  if(b){b.textContent=t==='dark'?'☀':'🌙';b.setAttribute('aria-pressed',t==='dark')}
};
apply();
dark.addEventListener('change',apply);
addEventListener('DOMContentLoaded',()=>{
  apply();
  document.getElementById('theme').onclick=()=>{
    saved=document.documentElement.dataset.theme==='dark'?'light':'dark';
    try{localStorage.setItem('theme',saved)}catch(e){}
    apply();
  };
});
}
