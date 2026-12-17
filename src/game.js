'use strict';
const container=document.getElementById('game'), popup=document.getElementById('popup');
const fromQuery=new URLSearchParams(location.search).get('screen');
const first=Math.max(0,frames.findIndex(f=>f.key===fromQuery));
let step=first;
const answers=first?example.slice():[],marks=new Set();
let lastAction=0;
function show(next,focus=true){
 if(popup.open)popup.close();
 popup.replaceChildren();
 step=Math.max(0,Math.min(next,frames.length-1));
 const f=frames[step],modal=f.kind==='popup';
 const page=modal?frames[step-1]:f;
 container.dataset.key=page.key;
 container.innerHTML=pageHtml(page,answers,marks);
 document.title=f.kind==='start'?f.title+' — Игра НЭН и СберЗдоровья':f.short+' — '+frames[0].title;
 window.scrollTo({top:0,behavior:'instant'});
 const h=container.querySelector('h1');
 h.tabIndex=-1;
 if(modal){
   popup.innerHTML=modalHtml(f);popup.dataset.key=f.key;popup.showModal();
   popup.scrollTop=0;popup.querySelector('.close').focus({preventScroll:true});
 }else if(focus)h.focus({preventScroll:true});
 const following=frames[step+1];
 if(following?.image){const im=new Image(); im.src='assets/img/'+following.image}
}
function previous(){
 let n=step-1;
 if(frames[n]?.kind==='popup')n--;
 show(n);
}
async function copyList(button) {
  const f=frames[step];
  const text=[f.title,...userTasks(answers,f.side).map(q=>(marks.has(q.number)?'✓ ':'☐ ')+q.task)].join('\n');
  let done=false;
  try {await navigator.clipboard.writeText(text); done=true} catch {
    const field=document.createElement('textarea');field.value=text;
    field.setAttribute('readonly',''); field.style.cssText='position:fixed;left:0;top:0;opacity:.001;font-size:16px';
    document.body.append(field); field.focus();field.select();field.setSelectionRange(0,text.length);
    try {done=document.execCommand('copy')} catch {}
    field.remove();button.focus({preventScroll:true});
  }
  if(!done){window.prompt('Скопируйте список',text);return}
  const msg=button.querySelector('span');msg.textContent='Список скопирован';
  setTimeout(()=>msg.textContent='Скопировать список',1900);
}
container.addEventListener('change',ev=>{
  if(ev.target.type!=='checkbox')return;
  const n=Number(ev.target.value);if(ev.target.checked)marks.add(n);else marks.delete(n);
});
document.addEventListener('click',ev=>{
 const button=ev.target.closest('[data-go]');
 if(!button)return;
 const cmd=button.dataset.go;
 if(ev.detail>1 && Date.now()-lastAction<340)return;
 lastAction=Date.now();
 switch(cmd){
   case 'answer-self':case 'answer-partner':
     answers[frames[step].number-1]=cmd.slice(7);show(step+1);break;
   case 'next':show(step+1);break;
   case 'back':previous();break;
   case 'finish':show(finishIndex);break;
   case 'self':case 'partner':
     if(frames[step].side!==cmd)show(frames.findIndex(f=>f.side===cmd));break;
   case 'restart':answers.length=0;marks.clear();show(0);break;
   case 'copy':copyList(button);break;
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&frames[step].kind==='list')show(finishIndex);
});
popup.addEventListener('cancel',e=>{e.preventDefault();show(step+1)});
show(first,false);

// Высоту текста измеряем после подгрузки шрифтов и при изменении ширины.
// На коротком экране уменьшается только запас места под рисунок.
function fitArt(){
 const text=container.querySelector('.reading');
 const layout=container.querySelector('.layout');
 if(!text||!layout)return;
 const s=getComputedStyle(layout);
 const fixed=container.querySelector('header').getBoundingClientRect().height+text.getBoundingClientRect().height+
   parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+parseFloat(s.rowGap);
 layout.style.setProperty('--occupied',Math.ceil(fixed+1)+'px');
}
const measure=new ResizeObserver(fitArt);
function watch(){
 measure.disconnect();
 measure.observe(container.querySelector('.reading'));
 measure.observe(container.querySelector('header'));
 fitArt();
}
new MutationObserver(watch).observe(container,{childList:true});
watch();
document.fonts.ready.then(fitArt);
addEventListener('resize',fitArt);
document.addEventListener('pointerdown',()=>document.body.dataset.input='pointer');
document.addEventListener('keydown',()=>document.body.dataset.input='keys');
