// Search box on the Tools page.
$('toolFind').oninput=()=>{
  const q=$('toolFind').value.trim().toLowerCase();
  let any=false;
  document.querySelectorAll('#convert .group').forEach(g=>{
    const head=g.querySelector('h2').textContent.toLowerCase().includes(q);
    let shown=0;
    g.querySelectorAll('.tiles button').forEach(b=>{b.hidden=!(head||b.textContent.toLowerCase().includes(q));if(!b.hidden)shown++});
    g.hidden=!shown;any||=shown>0;
  });
  $('toolNone').hidden=any;
};
