// forms
let filling;
async function fill(f){
  const d=await pdfLoad(f), box=$('fields');box.textContent='';
  const fields=d.getForm().getFields();
  const inputs=[];
  for(const field of fields){
    const label=document.createElement('label');label.textContent=field.getName();let el;
    if(field instanceof PDFLib.PDFTextField){el=document.createElement(field.isMultiline()?'textarea':'input');el.value=field.getText()||''}
    else if(field instanceof PDFLib.PDFCheckBox){el=document.createElement('input');el.type='checkbox';el.checked=field.isChecked()}
    else if(field.getOptions){el=document.createElement('select');for(const o of ['',...field.getOptions()])el.add(new Option(o,o));el.value=[field.getSelected?.()].flat()[0]||''}
    else continue;
    if(field.isReadOnly())continue;
    el.dataset.was=el.type==='checkbox'?el.checked:el.value;
    label.append(el);box.append(label);inputs.push([field.getName(),el]);
  }
  if(!inputs.length){$('filler').hidden=true;say('This PDF has no fill-in boxes. It opens in the editor: use Add text.');await open(f);return}
  filling={f,inputs};$('filler').hidden=false;say(`${inputs.length} fields found.`);
}
$('fillGo').onclick=async()=>{
  try{
    const d=await pdfLoad(filling.f), form=d.getForm();
    for(const [n,el] of filling.inputs){
      if(el.dataset.was===String(el.type==='checkbox'?el.checked:el.value))continue;
      const field=form.getField(n);
      if(el.type==='checkbox')el.checked?field.check():field.uncheck();
      else if(field.setText)field.setText(el.value);
      else el.value?field.select(el.value):field.clear();
    }
    await give(stem(filling.f)+'-filled.pdf',new Blob([await d.save()]));
  }catch(e){say(/encode/i.test(e.message)?'These form boxes accept English letters only. For Bangla, open the PDF in the editor and use Add text.':'Could not fill this form.')}
};
TOOLS.fill=[fill,'.pdf'];
