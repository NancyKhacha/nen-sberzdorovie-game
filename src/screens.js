'use strict';
const $=q=>document.querySelector(q);
const groups=[['Все',()=>true],['Старт',f=>['start','intro'].includes(f.kind)],['Ситуации',f=>f.kind==='question'],['Попапы',f=>f.kind==='popup'],['Итоги',f=>['finish','list'].includes(f.kind)]];
const gallery=$('#gallery'),viewer=$('#viewer'),large=$('#large');
let mode=location.hash==='#mobile'?'mobile':location.hash==='#desktop'?'desktop':innerWidth<710?'mobile':'desktop';
let group=0,current=0,items=frames;
const nameOf=f=>(f.number?pad(f.number)+' · ':f.after?'После '+f.after+' · ':'')+f.short;
const srcOf=f=>'assets/screens/'+mode+'/'+f.key+'.webp';
$('#brand').innerHTML=branding;
$('nav').innerHTML=groups.map(([label],i)=>'<button data-group="'+i+'">'+label+'</button>').join('');
function render(){
 items=frames.filter(groups[group][1]);
 document.querySelectorAll('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mode===mode));
 document.querySelectorAll('[data-group]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.group===group));
 gallery.className=mode;
 gallery.innerHTML=items.map((f,i)=>'<button class="card" data-index="'+i+'"><span>'+nameOf(f)+'</span><img src="'+srcOf(f)+'" loading="lazy" alt="'+escapeText(f.title)+'"></button>').join('');
 $('.foot').hidden=!(group===0||group===4);
}
function display(index){
 current=(index+items.length)%items.length;
 const f=items[current];
 viewer.className=mode;large.src=srcOf(f);large.alt=f.title;
 $('#caption').textContent=nameOf(f);$('#open').href='index.html?screen='+f.key;
 if(!viewer.open)viewer.showModal();
 $('.canvas').scrollTop=0;
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(e.target===viewer)viewer.close();
 if(!button)return;
 const d=button.dataset;
 if(d.mode){mode=d.mode;history.replaceState(null,'','#'+mode);render()}
 if(d.group!==undefined){group=+d.group;render()}
 if(d.index!==undefined)display(+d.index);
});
$('#prev').innerHTML=back;$('#next').innerHTML=arrow;$('#dismiss').innerHTML=close;
$('#prev').onclick=()=>display(current-1);
$('#next').onclick=()=>display(current+1);
$('#dismiss').onclick=()=>viewer.close();
document.addEventListener('keydown',e=>{if(viewer.open&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();display(current+(e.key==='ArrowRight'?1:-1))}});
let startTouch;
viewer.addEventListener('touchstart',ev=>startTouch=ev.changedTouches[0],{passive:true});
viewer.addEventListener('touchend',ev=>{if(!startTouch)return;const t=ev.changedTouches[0],dx=t.clientX-startTouch.clientX;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(t.clientY-startTouch.clientY))display(current+(dx<0?1:-1));startTouch=null},{passive:true});
render();
