// The toolbar at the top of Word, Excel and PowerPoint: small app tabs, then one row of plain icons.
{
const el=design.el;
const P={
  home:'M3 11l9-7 9 7M6 10v10h12V10', open:'M3 7V5h6l2 2h10v12H3V7z', save:'M5 4h12l2 2v14H5zM8 4v5h7V4M8 20v-6h8v6',
  colors:'M12 3a9 9 0 100 18c2 0 1-3 2-4s7 1 7-5-4-9-9-9zM7.5 11h.1M10 7.5h.1M15 7.5h.1', addpage:'M6 3h9l4 4v14H6zM12 11v6M9 14h6',
  ul:'M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1', ol:'M10 6h10M10 12h10M10 18h10M4 4h1v4M3.5 11h2l-2 3h2M3.5 16h2v4h-2M3.5 18h2',
  left:'M4 6h16M4 10h10M4 14h16M4 18h10', center:'M4 6h16M7 10h10M4 14h16M7 18h10', right:'M4 6h16M10 10h10M4 14h16M10 18h10', justify:'M4 6h16M4 10h16M4 14h16M4 18h16',
  indent:'M4 5h16M11 10h9M11 14h9M4 19h16M4 9l3 3-3 3', outdent:'M4 5h16M11 10h9M11 14h9M4 19h16M7 9l-3 3 3 3',
  undo:'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo:'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
  mark:'M4 20h16M7 16l1-4 8-8 4 4-8 8-5 0z', clear:'M5 19h14M7 15l7-9 5 4-6 8H9zM11 9l5 5', find:'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20',
  zoomout:'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20M7.5 10.5h6', zoomin:'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20M7.5 10.5h6M10.5 7.5v6',
  fresh:'M6 3h9l4 4v14H6zM14 3v5h5', newslide:'M3 5h18v12H3zM12 8v6M9 11h6', picture:'M3 5h18v14H3zM3 17l5-5 4 4 3-3 6 6M15.5 9h.1',
  nopicture:'M3 5h18v14H3zM4 4l16 16', trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', sum:'M17 5H6l7 7-7 7h11',
  rows:'M4 4h16v8H4zM4 8h16M12 15v6M9 18h6', cols:'M4 4h8v16H4zM8 4v16M18 9v6M15 12h6',
};
const svg=name=>{const s=document.createElement('span');s.className='ic';s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[name]}"/></svg>`;return s};
const letter=(text,cls='')=>el('span',{className:'ic tx '+cls,textContent:text});
const tool=(icon,name,fn,cls='')=>el('button',{type:'button',className:'tb '+cls,title:name,ariaLabel:name,onmousedown:e=>e.preventDefault(),onclick:fn},typeof icon==='string'?svg(icon):icon);
const sep=cls=>el('i',{className:'sep '+(cls||'')});
const menu=items=>el('div',{className:'dw-menu'},...items.map(([ic,name,fn])=>el('button',{type:'button',onmousedown:e=>e.preventDefault(),onclick:fn},ic,el('span',{textContent:name}))));

// a tapped icon says its name
const tip=el('div',{className:'app-tip',role:'tooltip',hidden:true});
let tipTimer;
document.addEventListener('click',e=>{
  const b=e.target.closest?.('.app-tools .tb');if(!b||!b.title)return;
  b.closest('section').append(tip);tip.textContent=b.title;tip.hidden=false;
  const r=b.getBoundingClientRect();
  tip.style.top=r.bottom+2+'px';tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,r.left+r.width/2-tip.offsetWidth/2))+'px';
  clearTimeout(tipTimer);tipTimer=setTimeout(()=>tip.hidden=true,1200);
},true);

// swap the old picture icons for plain line icons
const ICONS={Open:'open',Colors:'colors','Add page':'addpage',Bullets:'ul',Numbers:'ol',Left:'left',Center:'center',Undo:'undo',Redo:'redo',Smaller:'zoomout',Bigger:'zoomin',New:'fresh','New slide':'newslide',Picture:'picture','No picture':'nopicture',Delete:'trash',Sum:'sum','Add rows':'rows','Add column':'cols'};
const LETTERS={Bold:['B','k-b'],Italic:['I','k-i'],Underline:['U','k-u']};
for(const b of document.querySelectorAll('.app-tools .tb')){
  const name=b.title, input=b.querySelector('input');
  if(!ICONS[name]&&!LETTERS[name])continue;
  b.replaceChildren(ICONS[name]?svg(ICONS[name]):letter(...LETTERS[name]));
  if(input)b.append(input);
  b.setAttribute('aria-label',name);
}

// order on the screen: title, app tabs, tools, colour panel, then the work
for(const id of ['word','excel','slides']){
  const sec=$(id), bar=sec.querySelector('.app-switch'), tools=sec.querySelector('.app-tools'), panel=sec.querySelector('.app-pop');
  sec.querySelector('.app-top').after(bar,tools);
  if(panel)tools.after(panel);
}

// ---- Word ----
{
  const sec=$('word'), tools=sec.querySelector('.app-tools'), paper=$('paper');
  const get=name=>tools.querySelector(`[title="${name}"]`);
  const dw=design.drawer(sec);
  // a menu: every choice has its icon and its name
  for(const n of ['Normal','Heading'])get(n)?.remove();
  let range=null;
  document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&paper.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()});
  const back=()=>{paper.focus({preventScroll:true});if(range&&paper.contains(range.startContainer)){const s=getSelection();s.removeAllRanges();s.addRange(range)}};
  const run=(cmd,arg,css)=>{back();document.execCommand('styleWithCSS',false,!!css);document.execCommand(cmd,false,arg);document.execCommand('styleWithCSS',false,false);paper.dispatchEvent(new Event('input'))};
  const chosen=()=>range&&!range.collapsed&&paper.contains(range.startContainer);

  const list=(name,options,first,fn,cls)=>{
    const s=el('select',{className:'blank-only '+cls,ariaLabel:name,title:name,onchange:()=>fn(s.value)},...options.map(([v,t])=>new Option(t,v)));
    s.value=first;return s;
  };
  // selected words change; with nothing selected the whole document does
  const font=list('Font',['Arial','Calibri','Times New Roman','Georgia','Verdana','Courier New'].map(f=>[f,f]),'Arial',f=>{
    if(chosen())run('fontName',f,true);else paper.style.fontFamily=f;
    paper.dispatchEvent(new Event('input'));
  },'f-font');
  const SIZES=[10,12,14,16,18,24,32,48];
  const sizeTo=pt=>{
    size.value=pt;const px=pt*4/3+'px';
    if(chosen()){
      run('fontSize','7');
      // the browser's <font> tag becomes a span, which keeps the size when the font changes later
      const spans=[...paper.querySelectorAll('font[size="7"]')].map(f=>{
        const span=document.createElement('span');span.style.cssText=f.style.cssText;span.style.fontSize=px;
        if(f.face)span.style.fontFamily=f.face;if(f.color)span.style.color=f.color;
        span.append(...f.childNodes);f.replaceWith(span);return span;
      });
      if(spans.length){
        range=document.createRange();range.setStartBefore(spans[0]);range.setEndAfter(spans.at(-1));
        range.setStart(spans[0],0);range.setEnd(spans.at(-1),spans.at(-1).childNodes.length);back();
      }
    }else paper.style.fontSize=px;
    paper.dispatchEvent(new Event('input'));
  };
  const size=list('Size',SIZES.map(n=>[n,n]),12,v=>sizeTo(+v),'f-size');
  const step=d=>sizeTo(SIZES[Math.max(0,Math.min(SIZES.length-1,SIZES.indexOf(+size.value)+d))]);
  const style=list('Style',[['div','Normal'],['h1','Heading 1'],['h2','Heading 2'],['h3','Heading 3']],'div',v=>run('formatBlock',v),'f-style');

  const find=el('input',{type:'search',placeholder:'Find in document',ariaLabel:'Find in document',enterKeyHint:'search'});
  const findBar=el('div',{className:'app-find',hidden:true},find);
  const next=()=>{
    const q=find.value.toLowerCase();if(!q)return;
    const nodes=[], walk=document.createTreeWalker(paper,4);let n;while(n=walk.nextNode())nodes.push(n);
    const from=range?nodes.indexOf(range.endContainer):-1;
    for(let k=0;k<=nodes.length;k++){
      const node=nodes[(Math.max(0,from)+k)%nodes.length];if(!node)break;
      const at=node.data.toLowerCase().indexOf(q,k===0&&from>=0?range.endOffset:0);
      if(at<0)continue;
      range=document.createRange();range.setStart(node,at);range.setEnd(node,at+q.length);
      back();node.parentElement.scrollIntoView({block:'center'});return;
    }
    say('Not found.');
  };
  find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();next()}};
  findBar.append(el('button',{type:'button',textContent:'Next',onclick:next}));
  tools.after(findBar);

  const open=get('Open'), add=get('Add page'), undo=get('Undo'), redo=get('Redo');
  const bold=get('Bold'), italic=get('Italic'), under=get('Underline'), ul=get('Bullets'), ol=get('Numbers');
  const zooms=[...tools.querySelectorAll('.tb')].filter(b=>['Smaller','Bigger','New'].includes(b.title));
  const b='blank-only';
  const textMenu=tool(letter('ab ▾','k-s'),'Text effects',()=>dw.open('Text effects',menu([
    [letter('ab','k-s'),'Strikethrough',()=>run('strikeThrough')],
    [letter('x₂'),'Subscript',()=>run('subscript')],
    [letter('x²'),'Superscript',()=>run('superscript')],
    [letter('AB'),'UPPERCASE',()=>recase(t=>t.toUpperCase())],
    [letter('ab'),'lowercase',()=>recase(t=>t.toLowerCase())],
  ])),b);
  const alignMenu=tool(el('span',{className:'two'},svg('left'),letter('▾')),'Align',()=>dw.open('Align',menu([
    [svg('left'),'Align left',()=>run('justifyLeft','',true)],
    [svg('center'),'Align center',()=>run('justifyCenter','',true)],
    [svg('right'),'Align right',()=>run('justifyRight','',true)],
    [svg('justify'),'Justify',()=>run('justifyFull','',true)],
  ])),b);
  // change the letters of the selected words
  const recase=fn=>{
    if(!chosen())return say('Select some words first.');
    const walk=document.createTreeWalker(paper,4), r=range;let n;
    while(n=walk.nextNode()){
      if(!r.intersectsNode(n))continue;
      const from=n===r.startContainer?r.startOffset:0, to=n===r.endContainer?r.endOffset:n.data.length;
      n.replaceData(from,to-from,fn(n.data.slice(from,to)));
    }
    back();paper.dispatchEvent(new Event('input'));
  };
  const highlight=tool('mark','Highlight',()=>dw.open('Highlight',design.colorBox('Highlight',c=>run('hiliteColor',c||'transparent',true))),b);
  tools.replaceChildren(open,undo,redo,sep(),font,size,tool(letter('A˄'),'Larger text',()=>step(1),b),tool(letter('A˅'),'Smaller text',()=>step(-1),b),sep(),
    bold,italic,under,textMenu,highlight,get('Text color'),tool('clear','Clear formatting',()=>run('removeFormat'),b),sep(),
    ul,ol,tool('outdent','Less indent',()=>run('outdent'),b),tool('indent','More indent',()=>run('indent'),b),alignMenu,sep(),
    get('Page color'),get('Background picture'),sep(),
    style,add,tool('find','Find',()=>{findBar.hidden=!findBar.hidden;if(!findBar.hidden)find.focus()},b),...zooms);
  window.wordTools={sep,tool,svg,letter,menu,run,back,dw,range:()=>range,after:highlight};
}

// ---- PowerPoint ----
{
  const sec=$('slides'), tools=sec.querySelector('.app-tools'), card=$('card'), dw=design.drawer(sec);
  const base=slide;slide=function(){slideStyle(deck[at_],$('sTitle'),$('sBody'));base()};
  // the box that was tapped last: the heading, the text or the picture
  let box='body';
  const KEY={title:{size:'tsize',bold:'tbold',italic:'titalic',align:'talign',under:'tunder',font:'tfont',mark:'tmark',start:30},body:{size:'size',bold:'bold',italic:'italic',align:'align',under:'under',font:'font',mark:'mark',start:18}};
  const keys=()=>KEY[box]||KEY.body;
  // a text box added by hand takes the choice itself
  const own=()=>window.pickedText?.();
  const set=(key,value)=>{const h=own();if(h){h[key]=value;slide();return}deck[at_][keys()[key]]=value;slide();place()};
  const bigger=d=>set('size',Math.max(10,Math.min(48,(own()?own().size||20:deck[at_][keys().size]||keys().start)+d)));
  const flip=key=>{if(own())return set(key,!own()[key]);const s=deck[at_], k=keys()[key], on=k==='tbold'?s[k]!==false:!!s[k];set(key,!on)};
  const alignMenu=()=>dw.open('Align',menu([
    [svg('left'),'Align left',()=>set('align','')],[svg('center'),'Align center',()=>set('align','center')],[svg('right'),'Align right',()=>set('align','right')]]));

  const remove=()=>{
    const s=deck[at_];
    if(box==='picture'){s.img='';}else if(box==='title'){s.noTitle=true;s.title=''}else{s.noBody=true;s.body=''}
    hide();slide();
  };
  const add=which=>{
    const s=deck[at_];
    if(which==='title')s.noTitle=false;else s.noBody=false;
    box=which;slide();dw.close();$(which==='title'?'sTitle':'sBody').focus();
  };
  const addChoices=()=>{
    const s=deck[at_], list=[];
    if(s.noTitle)list.push([letter('H'),'Heading box',()=>add('title')]);
    if(s.noBody)list.push([letter('T'),'Text box',()=>add('body')]);
    list.push([svg('picture'),'Picture',()=>{dw.close();$('sPic').click()}]);
    return menu(list);
  };

  // the small bar that sits beside the tapped box
  const bar=el('div',{className:'box-bar',role:'toolbar',ariaLabel:'Box tools',hidden:true});
  sec.append(bar);
  const target=()=>({title:$('sTitle'),body:$('sBody'),picture:$('sImg')})[box];
  const place=()=>{
    const t=target();
    if(bar.hidden||!t||t.hidden){bar.hidden=true;return}
    const r=card.getBoundingClientRect(), h=bar.offsetHeight, w=bar.offsetWidth, stage=card.parentNode.getBoundingClientRect();
    // outside the slide, so it covers no box: above it if there is room, else under it
    const top=r.top-h-6>=stage.top?r.top-h-6:Math.min(r.bottom+6,innerHeight-h-4);
    bar.style.top=top+'px';
    bar.style.left=Math.max(4,Math.min(innerWidth-w-4,r.left+r.width/2-w/2))+'px';
  };
  const hide=()=>bar.hidden=true;
  const show=which=>{
    box=which;
    const text=which!=='picture';
    bar.replaceChildren(
      tool('trash',which==='picture'?'Delete picture':which==='title'?'Delete heading box':'Delete text box',remove,'danger'),
      ...(text?[tool(letter('A˄'),'Larger text',()=>bigger(2)),tool(letter('A˅'),'Smaller text',()=>bigger(-2)),
        tool(letter('B','k-b'),'Bold',()=>flip('bold')),tool(letter('I','k-i'),'Italic',()=>flip('italic')),
        tool('left','Align',()=>{dw.at(bar.getBoundingClientRect());alignMenu()})]:[]));
    bar.hidden=false;place();
  };
  $('sTitle').addEventListener('focus',()=>show('title'));
  $('sBody').addEventListener('focus',()=>show('body'));
  $('sImg').addEventListener('click',()=>show('picture'));
  document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target)&&!card.contains(e.target)&&!e.target.closest('#slides .app-tools,#slides .app-pop'))hide()},true);
  addEventListener('resize',place);addEventListener('scroll',place,true);
  new ResizeObserver(place).observe(card.parentNode);
  const redraw=slide;slide=function(){redraw();place()};
  // another slide: the bar goes away
  document.addEventListener('click',e=>{if(e.target.closest?.('.app-thumbs,#slides .app-switch'))hide()},true);

  window.pptBox={set,flip,keys,hide,pick:w=>box=w};
  const b='blank-only';
  const addButton=tool(letter('＋T'),'Add box',()=>dw.open('Add to this slide',addChoices()),b);
  const more=[sep(b),
    tool(letter('A˄'),'Larger text',()=>bigger(2),b),tool(letter('A˅'),'Smaller text',()=>bigger(-2),b),
    tool(letter('B','k-b'),'Bold',()=>flip('bold'),b),tool(letter('I','k-i'),'Italic',()=>flip('italic'),b),sep(b),
    tool(el('span',{className:'two'},svg('left'),letter('▾')),'Align',alignMenu,b)];
  tools.querySelector('[title="Text color"]').before(addButton,...more);
  slide();
}
}
