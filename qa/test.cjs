/* Запуск из корня проекта. BASE задаёт адрес локальной или опубликованной игры. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const config=JSON.parse(fs.readFileSync('src/content.js','utf8').trim().slice('const CONTENT = '.length,-1));
const base=process.env.BASE||'http://127.0.0.1:4189/';
const chrome=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const errors=[];
async function ready(page){
 await page.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.images].map(img=>img.decode()));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
}
async function check(p,key,w){
 await ready(p);
 const stats=await p.evaluate(()=>{
   const root=popup.open?popup:container;
   const box=el=>el.getBoundingClientRect();
   const bad=[];
   if(document.documentElement.scrollWidth>innerWidth+1)bad.push('horizontal overflow');
   const titleStyle=getComputedStyle(root.querySelector('h1'));
   if(!titleStyle.fontFamily.includes('Fira Sans')||document.fonts.status!=='loaded'||!document.fonts.check(titleStyle.fontWeight+' 30px "Fira Sans"','Как')||!document.fonts.check('400 18px Onest','мама'))bad.push('fonts');
   if(!popup.open&&box(document.querySelector('.branding')).right>box(document.querySelector('.tools')).left+.5)bad.push('logo overlap');
   for(const el of root.querySelectorAll('p,h1,.button,.tab,.quiet,.count,.task,.deck-label,.actions,.tools,.branding,.tabs')){
     if(!el.clientWidth)continue;
     const r=box(el),cs=getComputedStyle(el);
     if(el.scrollWidth>el.clientWidth+1||r.left<-.5||r.right>innerWidth+.5)bad.push('width '+el.className+' '+(el.scrollWidth-el.clientWidth));
     if(el.matches('p')&&parseFloat(cs.fontSize)<(innerWidth>=900?20:18))bad.push('body text small');
     if(el.classList.contains('button')&&(r.height<44||parseFloat(cs.fontSize)<16))bad.push('button small');
   }
   for(const el of document.images)if(!el.naturalWidth||(!box(el).width&&!(innerWidth<900&&el.closest('.list .art'))))bad.push('image '+el.alt);
   const actions=root.querySelector('.actions');
   return [bad,actions?Math.round(box(actions).bottom-innerHeight):null];
 });
 if(stats[0].length)errors.push([key,w,stats[0]]);
 return stats[1];
}
async function open(b,w,h){
 const p=await b.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
 p.on('pageerror',err=>errors.push(String(err)));
 p.on('response',resp=>{if(resp.status()>=400)errors.push([resp.url(),resp.status()])});
 const res=await p.goto(base);assert(res.ok());
 await p.locator('.layout').waitFor({timeout:9500});
 return p
}
async function play(b,w,h,assignment){
 const p=await open(b,w,h);
 const click=sel=>p.locator(sel).first().click({timeout:4000});
 const go=cmd=>click('[data-go="'+cmd+'"]');
 const key=()=>p.evaluate(()=>frames[step].key);
 let nSelf=0,n=0,maxBottom=-Infinity;
 for(const f of config.frames.slice(0,26)){
  assert.equal(await key(),f.key);
  let edge=await check(p,f.key,w);if(edge!==null)maxBottom=Math.max(maxBottom,edge);
  if(['start','intro'].includes(f.kind))await go('next');
  if(f.number){
    assert.equal(await p.textContent('.count'),String(f.number).padStart(2,'0')+' / 20');
    if([1,4,12,18].includes(f.number)){
     await go('back');
     if(n){assert.equal(await key(),config.frames.find(x=>x.number===n).key);await go('answer-'+(assignment(n)?'self':'partner'));assert.equal(await p.locator('dialog').isVisible(),true);await click('.close')}
     else await go('next');
     assert.equal(await key(),f.key);
    }
    n++;const self=assignment(n);if(self)nSelf++;
    await go(self?'answer-self':'answer-partner')
  }
  if(f.kind==='popup'){
    assert.equal(n,f.after);assert.equal(await p.getAttribute('dialog a','href'),config.links[f.link]);
    if(f.after===3)await click('.close');else if(f.after===11)await click('.continue');else await p.keyboard.press('Escape');
  }
 }
 assert.equal(n,20);
 assert.equal(await p.textContent('.count'),'20 / 20');
 assert.equal(await p.getAttribute('.finish a','href'),config.links.home);
 assert.equal(+await p.textContent('.self b'),nSelf);
 assert.equal(+await p.textContent('.partner b'),20-nSelf);
 if(w===390)assert(maxBottom<=0,'Кнопки ответов ниже первого экрана на 390 × 844');
 await p.evaluate(()=>{window.copied=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied.push(t)},configurable:true})});
 for(const [side,count] of [['self',nSelf],['partner',20-nSelf]]){
  await go(side);await check(p,side,w);assert.equal(await p.locator('li').count(),count);
  if(!count){assert(await p.locator('.empty').isVisible());continue}
  await p.locator('li label').last().click();assert.equal(await p.locator('input:checked').count(),1);
  await go('copy');
  const list=await p.evaluate(()=>window.copied.at(-1).split('\n'));
  assert.equal(list.length,count+1);assert(list.at(-1).startsWith('✓ '));
 }
 await click('.list-end .quiet');assert.equal(await key(),'21-finish');
 await go('self');await p.keyboard.press('Escape');assert.equal(await key(),'21-finish');
 await go('restart');assert.equal(await key(),'00-start');assert.deepEqual(await p.evaluate(()=>[answers.length,marks.size]),[0,0]);
 console.log('Flow',w,h,nSelf,20-nSelf,'Max question actions edge vs viewport:',maxBottom);
 await p.close();
}
async function layout(b,w,h){
 const p=await open(b,w,h);
 for(let i=0;i<config.frames.length;i++){
  await p.evaluate(i=>show(i),i);await check(p,i,w);
 }
 await p.close();console.log('Layouts',w,h);
}
async function test(){
 const b=await chromium.launch({headless:true,...fs.existsSync(chrome)?{executablePath:chrome}:{}});
 try{
  await Promise.all([play(b,390,844,n=>config.exampleSelf.includes(n)),play(b,1440,900,n=>n%2===0)]);
  await Promise.all([play(b,320,640,()=>true),play(b,1280,720,()=>false)]);
  for(const rows of [[[375,812],[430,932],[768,1024]],[[900,750],[1024,768],[1920,1080]]])await Promise.all(rows.map(([w,h])=>layout(b,w,h)));
  if(errors.length){console.error(errors.slice(0,16));throw Error(errors.length+' layout errors')}
  console.log('Passed all 28 layouts at 10 viewport sizes.');
 }finally{await b.close()}
}
test().catch(err=>{console.error(err);process.exit(1)});
