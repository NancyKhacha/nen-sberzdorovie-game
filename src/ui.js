'use strict';
const {frames, choices, links, exampleSelf} = CONTENT;
const questions = frames.filter(f => f.kind === 'question');
const example = questions.map(q => exampleSelf.includes(q.number) ? 'self' : 'partner');
const finishIndex = frames.findIndex(f => f.kind === 'finish');
const pad = n => String(n).padStart(2, '0');
const escapeText = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function typ(s) {
  return escapeText(s).replace(/(^|[\s«(])((?:а|бы|и|в|у|к|с|о|от|со|во|из|на|по|не|но|за|до|то|об|же|ни|для|под|при|без|или|над|как|это|их|её|он|вы|мы|что|где|про|ко|да|из-за|[0-9]{1,2})) (?=\S)/giu,'$1$2\u00a0')
    .replace(/ —/g, '\u00a0—').replaceAll(' - ', ' — ').replace(/([а-яё])-([а-яё])/gi,'$1‑$2').replaceAll('только что ', 'только что ').replace(/(11|13) (недел)/g, '$1 $2').replaceAll('6 дней','6 дней');
}
const icon=(d,cls='')=>'<svg width="24" height="24" class="'+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const arrow=icon('M4 12h16m-7-7 7 7-7 7');
const back=icon('M21 12H3m7-7-7 7 7 7');
const close=icon('M5 5l14 14m0-14L5 19');
const retry=icon('M4 4v6h6M4 10a8.6 8.6 0 1 1 1.6 7');
const copyIcon=icon('M10 8h8.5a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM15.8 4.7A2.2 2.2 0 0 0 13.6 2.5H5A2 2 0 0 0 3 4.5V14a2 2 0 0 0 2 2');
const cards=icon('m6 5-2.6.5a1.8 1.8 0 0 0-1.4 2L4.1 20c.2 1.1 1 1.6 2.1 1.4l9.8-1.7M10 2.5l10 1.8c1 .2 1.6 1 1.4 2L19.6 18c-.1.9-1 1.6-2 1.4L7.8 18c-1.2-.2-1.7-1-1.6-2.2L8 4c.1-1 1-1.7 2-1.5Z');
const chevron=icon('m9 5 7 7-7 7');
const tick=icon('m5 12 4.5 4.5L19 7');
const branding='<div class="branding"><img class="nen" src="assets/nen.svg" width="89" height="40" alt="НЭН"><span aria-hidden="true">×</span><img class="sber" src="assets/sberhealth.svg" width="280" height="32" alt="СберЗдоровье"></div>';
const paras=ps=>'<div class="prose">'+ps.map(t=>'<p>'+typ(t)+'</p>').join('')+'</div>';
const go=(cmd,cls,content,aria='')=>'<button type="button" class="'+cls+'" data-go="'+cmd+'"'+(aria?' aria-label="'+aria+'"':'')+'>'+content+'</button>';
const toPartner=(f,cls)=>'<a class="button '+cls+'" href="'+links[f.link]+'" rel="noopener noreferrer" target="_blank" aria-label="'+escapeText(f.action)+' в новой вкладке">'+typ(f.action)+icon('M6 18 18 6M6 6h12v12')+'</a>';
function head(f){
  let tools='';
  if(f.kind==='start')tools='<span class="deck-label">'+cards+'20 ситуаций</span>';
  if(f.kind==='intro'||f.number)tools=go('back','quiet back',back+'<span>Назад</span>','Вернуться назад');
  if(f.kind==='finish')tools=go('restart','quiet restart',retry+'<span>Ещё раз</span>','Сыграть ещё раз');
  if(f.kind==='list')tools=go('finish','quiet back',back+'<span>К результату</span>','Вернуться к результату');
  if(f.number||f.kind==='finish'){
    const n=f.number||20;
    tools+='<span class="count" aria-label="'+n+' из 20">'+pad(n)+' / 20</span>';
  }
  return '<header>'+branding+'<div class="tools">'+tools+'</div></header>';
}
/* Рисованные акценты вокруг иллюстрации и под заголовком. */
const accents='<svg class="marks" aria-hidden="true" viewBox="0 0 600 600" fill="none" stroke="#2a2141" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">'+
 '<g class="rays"><path d="M111 153 85 143m37-14-36-30m57 11-11-32"/></g>'+
 '<g class="heart"><path d="M506 112c-4-24 6-45 21-40 15 4 14 22 3 39l-25 34c-21-19-52-30-52-50 0-24 32-27 53 17Z" fill="#ff83ad" transform="rotate(13 499 105)"/></g>'+
 '<path class="star" d="M85 400c-1 23-5 36-26 42 21 3 27 9 31 33 2-25 7-35 25-42-21 0-26-8-30-33Z" fill="#ffe280" stroke-width="4.3"/>'+
 '<path class="flick" d="m514 444 27-16m-18 37 39-2m-43 26 20 9" stroke-width="5.4"/></svg>';
const underline='<svg viewBox="0 0 308 24" preserveAspectRatio="none" class="underline" aria-hidden="true"><path d="M5 19C61 6 184-4 302 11c4 .6 6 6.2.6 6C184 9 92 14 6 24c-6 .4-7-3.5-1-5Z" fill="currentColor"/></svg>';
function illustration(f,modal=false){
 const kind=f.number?'q'+f.number:f.kind;
 const custom=([1,3,9,11,16].includes(f.number)||f.after===3)?' crop':'';
 return '<div class="art '+kind+custom+'" style="--wash:'+f.bg+'"><div class="wash"><img fetchpriority="high" src="assets/img/'+f.image+'" width="1024" height="1024" draggable="false" alt="'+escapeText(f.alt)+'"></div>'+(!modal?accents:'')+'</div>';
}
const userTasks=(answers,side)=>questions.filter(f=>answers[f.number-1]===side);
function tabs(answers,side=''){
 return '<div class="tabs'+(side?' opened':'')+'">'+['self','partner'].map((key,i)=>{
   const count=answers.filter(v=>v===key).length,name=frames[finishIndex+1+i].short;
   const content='<span>'+typ(name)+'</span><b>'+count+'</b>'+(side?'':chevron);
   return go(key,'tab '+key+(side===key?' active':''),content,name+', '+count+(side===key?', открыты':''));
 }).join('')+'</div>';
}
function tasks(f,answers,marks){
 const items=userTasks(answers,f.side);
 const list=items.length?'<ul class="tasks">'+items.map(t=>
  '<li><label><input type="checkbox" value="'+t.number+'" '+(marks.has(t.number)?'checked':'')+'><span class="box">'+tick+'</span><span class="task">'+typ(t.task)+'</span></label></li>'
 ).join('')+'</ul>':'<p class="empty">'+(f.side==='self'?'Все дела у партнёра. Можно выдохнуть!':'Все дела пока у вас. Можно сыграть ещё раз и поделить их иначе.')+'</p>';
 const cta=items.length?go('copy','button '+(f.side==='self'?'pink':'green'),copyIcon+'<span aria-live="polite">Скопировать список</span>'):'';
 return '<h1>Списки дел</h1>'+tabs(answers,f.side)+list+'<div class="list-end">'+cta+go('finish','quiet','К результату')+'</div>';
}
function main(f,answers,marks){
 switch(f.kind){
  case 'start': {
    const [a,b]=f.title.split('. ');
    return '<h1>'+typ(a)+'.<br><span class="under">'+typ(b)+underline+'</span></h1><p class="deck">'+typ(f.subtitle)+'</p>'+paras(f.body)+go('next','button pink begin',typ(f.action)+arrow);
  }
  case 'intro':return '<h1><span class="accent">20</span> дел на двоих</h1>'+paras(f.body)+go('next','button green begin',typ(f.action)+arrow);
  case 'question':return '<h1>'+typ(f.title)+'</h1>'+paras(f.body)+'<p class="ask">'+typ(f.ask)+'</p><div class="actions">'+go('answer-self','button pink',choices[0])+go('answer-partner','button green',choices[1])+'</div>';
  case 'finish':{
    const selfOnly=!answers.includes('partner');
    const title=selfOnly?'Все 20 дел остались у вас':f.title;
    const body=selfOnly?['Если решите поделить дела, покажите партнёру календарь беременности. В нём собраны развитие ребенка, изменения самочувствия мамы и план анализов и обследований по неделям.',...f.body.slice(1)]:f.body;
    return '<h1>'+typ(title)+'</h1>'+tabs(answers)+paras(body)+toPartner(f,'pink');
  }
  case 'list':return tasks(f,answers,marks);
 }
}
function pageHtml(f,answers,marks){
 const art=f.kind==='list'?frames[finishIndex]:f;
 return head(f)+'<main class="layout '+f.kind+'">'+illustration(art)+'<section class="reading">'+main(f,answers,marks)+'</section></main>';
}
function modalHtml(f){
 return '<div class="modal">'+go('next','close',close,'Закрыть и продолжить игру')+'<div class="visual" style="--wash:'+f.bg+'">'+illustration(f,true)+'</div><div class="details"><h1 id="modal-heading">'+typ(f.title).replace(': ',':<br>')+'</h1>'+paras(f.body)+'<div class="popup-actions">'+toPartner(f,'green')+go('next','quiet continue','Продолжить игру'+arrow)+'</div></div></div>';
}
