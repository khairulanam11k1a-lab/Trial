// powerpoint
let deck=[{title:'',body:'',img:''}], at_=0, deckName='slides';
function slide(){
  const s=deck[at_];
  $('sTitle').value=s.title;$('sBody').value=s.body;
  $('sImg').hidden=!s.img;if(s.img)$('sImg').src=s.img;else $('sImg').removeAttribute('src');
  $('sNum').textContent=` ${at_+1} / ${deck.length} `;
  $('sPrev').disabled=!at_;$('sNext').disabled=at_===deck.length-1;$('sDel').disabled=deck.length<2;$('sNoImg').disabled=!s.img;
}
$('sTitle').oninput=e=>deck[at_].title=e.target.value;
$('sBody').oninput=e=>deck[at_].body=e.target.value;
$('sPrev').onclick=()=>{at_--;slide()};
$('sNext').onclick=()=>{at_++;slide()};
$('sAdd').onclick=()=>{const {color,bg,pic,op,back,size,bold,italic,align,under,font,mark,spacing}=deck[at_];deck.splice(++at_,0,{title:'',body:'',img:'',color,bg,pic,op,back,size,bold,italic,align,under,font,mark,spacing});slide()};
$('sDel').onclick=()=>{deck.splice(at_,1);at_=Math.min(at_,deck.length-1);slide()};
$('sNoImg').onclick=()=>{deck[at_].img='';slide()};
$('sPic').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const d=await openPdf(new Blob([await fromPhoto(f)]));
  deck[at_].img=(await render(await d.getPage(1),2)).c.toDataURL('image/jpeg',.85);slide();
};
$('sOpen').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    await need('zip');
    const z=await JSZip.loadAsync(await f.arrayBuffer()), num=n=>+n.match(/(\d+)\.xml$/)[1], found=[];
    for(const n of Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>num(a)-num(b))){
      let title='';const body=[];
      for(const sp of tags(xml(await z.file(n).async('string')),'p:sp')){
        const text=tags(sp,'a:p').map(p=>tags(p,'a:t').map(t=>t.textContent).join('')).filter(Boolean).join('\n');
        if(!title&&/title/i.test((tags(sp,'p:ph')[0]?.getAttribute('type')||'')+' '+(tags(sp,'p:cNvPr')[0]?.getAttribute('name')||'')))title=text;else if(text)body.push(text);
      }
      let img='';const rel=z.file(n.replace('slides/','slides/_rels/')+'.rels');
      if(rel)for(const r of tags(xml(await rel.async('string')),'Relationship')){
        const m=r.getAttribute('Target').match(/media\/[^/]+\.(png|jpe?g|gif)$/i), file=m&&z.file('ppt/'+m[0]);
        if(file&&!img)img=`data:image/${m[1].toLowerCase().replace('jpg','jpeg')};base64,${await file.async('base64')}`;
      }
      found.push({title,body:body.join('\n'),img});
    }
    if(!found.length)throw new Error('none');
    deck=found;at_=0;deckName=stem(f);slide();say('Opened. Slide design and animations are not kept.');
  }catch(err){say('Could not open. Choose a .pptx file.')}
};
$('sSave').onclick=async()=>{
  await need('pptx');
  const out=new PptxGenJS();
  for(const s of deck){
    const p=out.addSlide(), color=(s.color||'#111111').slice(1);
    if(s.back)p.background={data:s.back.slice(5)};else if(s.bg)p.background={color:s.bg.slice(1)};
    const mark=c=>c?{highlight:c.slice(1)}:{};
    const spot=(b,d)=>b?{x:b.x/72,y:b.y/72,w:b.w/72,h:b.h/72}:d;
    if(s.title&&!s.noTitle)p.addText(s.title,{...spot(s.tpos,{x:.5,y:.3,w:9,h:.9}),fontSize:s.tsize||30,bold:s.tbold!==false,italic:!!s.titalic,color,align:s.talign||'left',fit:'shrink',objectName:'Title',...(s.tunder?{underline:{style:'sng'}}:{}),...(s.tfont?{fontFace:s.tfont}:{}),...mark(s.tmark)});
    if(s.body&&!s.noBody){
      const box={...spot(s.bpos,{x:.5,y:1.4,w:s.img?4.6:9,h:3.9}),fontSize:s.size||18,bold:!!s.bold,italic:!!s.italic,align:s.align||'left',color,valign:'top',fit:'shrink',...(s.under?{underline:{style:'sng'}}:{}),...(s.font?{fontFace:s.font}:{}),...mark(s.mark),...(s.spacing?{lineSpacingMultiple:s.spacing}:{})};
      // lines that start with a bullet or a number become a real list
      const lines=s.body.split('\n'), listed=lines.some(l=>/^(•|\d+\.) /.test(l));
      p.addText(listed?lines.map((l,n)=>({text:l.replace(/^(•|\d+\.) /,''),options:{bullet:l.startsWith('• ')?true:/^\d+\. /.test(l)?{type:'number'}:false,breakLine:n<lines.length-1}})):s.body,box);
    }
    if(s.img){const i=new Image();i.src=s.img;await i.decode();const text=s.body&&!s.noBody, w=text?3.9:7, k=Math.min(w/i.width,3.9/i.height);p.addImage({data:s.img,x:text?5.6:1.5,y:1.4,w:i.width*k,h:i.height*k})}
    for(const h of s.shapes||[]){
      const at={x:h.x/72,y:h.y/72,w:h.w/72,h:h.h/72}, edge=h.line?{color:h.line.slice(1),width:1.5}:{type:'none'};
      const kind={rect:'rect',round:'roundRect',ellipse:'ellipse',triangle:'triangle',diamond:'diamond',arrow:'rightArrow',star:'star5',line:'line'}[h.type];
      if(h.type==='pic'){p.addImage({data:h.src,...at});continue}
      if(h.type==='text'){
        if((h.text||'').trim()||h.fill||h.line)p.addText(h.text||'',{...at,fontSize:h.size||20,bold:!!h.bold,italic:!!h.italic,align:h.align||'left',valign:'top',color:(h.color||s.color||'#111111').slice(1),...(h.under?{underline:{style:'sng'}}:{}),...(h.font?{fontFace:h.font}:{}),...(h.mark?{highlight:h.mark.slice(1)}:{}),...(h.spacing?{lineSpacingMultiple:h.spacing}:{}),...(h.fill?{fill:{color:h.fill.slice(1)}}:{}),...(h.line?{line:{color:h.line.slice(1),width:1.5}}:{})});
        continue;
      }
      if(h.type==='line')p.addShape(kind,{...at,y:(h.y+h.h/2)/72,h:0,line:{color:(h.line||'#000000').slice(1),width:3}});
      else p.addShape(kind,{...at,line:edge,...(h.fill?{fill:{color:h.fill.slice(1)}}:{})});
    }
    }
  await give(deckName+'.pptx',await out.write({outputType:'blob'}));
};
slide();

// which boxes a slide has, and their text size, weight and alignment: for the editor, the slide list and the PDF
function slideStyle(s,title,body){
  title.hidden=!!s.noTitle;body.hidden=!!s.noBody;
  const look=(node,align,size,bold,italic,under,font,mark,spacing)=>Object.assign(node.style,{textAlign:align||'',fontSize:size?size+'px':'',fontWeight:bold,fontStyle:italic?'italic':'',textDecoration:under?'underline':'',fontFamily:font||'',backgroundColor:mark||'',lineHeight:spacing?String(1.4*spacing):''});
  const place=(node,at)=>Object.assign(node.style,at?{left:at.x+'px',top:at.y+'px',width:at.w+'px',height:at.h+'px'}:{left:'',top:'',width:'',height:''});
  place(title,s.tpos);place(body,s.bpos);
  look(title,s.talign,s.tsize,s.tbold===false?'400':'',s.titalic,s.tunder,s.tfont,s.tmark,0);
  look(body,s.align,s.size,s.bold?'700':'',s.italic,s.under,s.font,s.mark,s.spacing);
}
// a drawn shape, as a small picture that stretches to its box
const SHAPES={rect:['Rectangle','<rect x="2" y="2" width="96" height="96"/>'],round:['Rounded rectangle','<rect x="2" y="2" width="96" height="96" rx="18"/>'],
  ellipse:['Oval','<ellipse cx="50" cy="50" rx="48" ry="48"/>'],triangle:['Triangle','<path d="M50 3L97 97H3z"/>'],diamond:['Diamond','<path d="M50 3L97 50 50 97 3 50z"/>'],
  arrow:['Arrow','<path d="M3 32h56V8l38 42-38 42V68H3z"/>'],star:['Star','<path d="M50 3l12 33 35 1-28 22 10 35-29-20-29 20 10-35L3 37l35-1z"/>'],line:['Line','<path d="M2 50h96" fill="none"/>']};
const shapeSrc=h=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none" width="${Math.round(h.w)}" height="${Math.round(h.h)}"><g fill="${h.fill||'none'}" stroke="${h.line||'none'}" stroke-width="${h.type==='line'?4:2}" vector-effect="non-scaling-stroke">${SHAPES[h.type][1]}</g></svg>`);
const shapeNode=h=>{
  const box=Object.assign(document.createElement('div'),{className:'shape'});
  Object.assign(box.style,{left:h.x+'px',top:h.y+'px',width:h.w+'px',height:h.h+'px'});
  if(h.type==='text'){
    const words=Object.assign(document.createElement('div'),{className:'tx',textContent:h.text||''});
    Object.assign(words.style,{fontSize:(h.size||20)+'px',fontWeight:h.bold?'700':'400',fontStyle:h.italic?'italic':'',textDecoration:h.under?'underline':'',textAlign:h.align||'left',fontFamily:h.font||'',color:h.color||'',lineHeight:String(1.3*(h.spacing||1))});
    if(h.mark)words.style.backgroundColor=h.mark;
    box.classList.add('tbox');box.style.background=h.fill||'';box.style.border=h.line?'2px solid '+h.line:'';box.append(words);return box;
  }
  box.append(Object.assign(document.createElement('img'),{src:h.type==='pic'?h.src:shapeSrc(h),alt:h.type==='pic'?'Slide picture':SHAPES[h.type][0],draggable:false}));return box;
};
