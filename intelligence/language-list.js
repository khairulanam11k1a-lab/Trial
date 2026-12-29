// Translation languages with a search box. Names come from the browser; the own-script name is searchable too.
{
const codes='af ak sq am ar hy as ay az bm eu be bn bho bs bg my ca ceb ny zh-Hans zh-Hant co hr cs da dv doi nl dz en eo et ee fil fi fr fy gl lg ka de el gn gu ht ha haw he hi hmn hu is ig ilo id ga it ja jv kn kk km rw gom ko kri ku ckb ky lo la lv ln lt lb mk mai mg ms ml mt mi mr mni lus mn ne nso no or om ps fa pl pt pa qu ro ru sm sa gd sr st sn sd si sk sl so es su sw sv tg ta tt te th ti ts tr tk tw uk ur ug uz vi cy xh yi yo zu bo br fo kl sc wo'.split(' ');
const named=(loc,c)=>{try{return new Intl.DisplayNames([loc],{type:'language'}).of(c)}catch(e){return c}};
const list=codes.map(c=>({name:named('en',c),own:named(c,c)})).filter(l=>!codes.includes(l.name)).sort((a,b)=>a.name.localeCompare(b.name));
const sel=$('lang'), find=$('langFind');
let chosen='English';
const show_=()=>{
  const q=find.value.trim().toLowerCase();
  const hits=list.filter(l=>(l.name+' '+l.own).toLowerCase().includes(q));
  sel.textContent='';
  for(const l of hits)sel.add(new Option(l.own&&l.own!==l.name?`${l.name} (${l.own})`:l.name,l.name));
  // a language that is not listed can still be used as typed
  if(!hits.length&&q)sel.add(new Option(`Use "${find.value.trim()}"`,find.value.trim()));
  sel.value=chosen;
  if(q){sel.selectedIndex=0;chosen=sel.value||chosen}
  else if(sel.selectedIndex<0){sel.value=chosen='English'}
};
find.oninput=show_;sel.addEventListener('change',()=>chosen=sel.value);show_();
}
