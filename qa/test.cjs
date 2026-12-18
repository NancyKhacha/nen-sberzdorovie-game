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
   const title=root.querySelector('.intro-title strong')||root.querySelector('h1');
   const titleStyle=getComputedStyle(title);
   if(!titleStyle.fontFamily.includes('Fira Sans')||document.fonts.status!=='loaded'||!document.fonts.check(titleStyle.fontWeight+' 30px "Fira Sans"',title.textContent)||!document.fonts.check('400 18px Onest','мама'))bad.push('fonts');
   const brand=box(container.querySelector('.branding'));
   if(brand.right>box(container.querySelector('.tools')).left+.5)bad.push('logo overlap');
   if(innerWidth>=900&&Math.abs((brand.left+brand.right)/2-document.documentElement.clientWidth/2)>.5)bad.push('logo alignment');
   if(container.querySelector('.start')&&!container.querySelector('.start .reading > h1:first-child'))bad.push('extra start caption');
   const art=root.querySelector('.art'),picture=art.querySelector('img');
   const panel=root.querySelector(popup.open?'.details':'.reading');
   const a=box(art),image=box(picture),reading=box(panel);
   if(getComputedStyle(panel).backgroundColor!=='rgb(255, 255, 255)')bad.push('panel colour');
   if(!popup.open&&getComputedStyle(panel).borderTopLeftRadius!=='10px')bad.push('panel radius');
   for(const el of root.querySelectorAll('.button,.tab,.close')){
     if(getComputedStyle(el).borderTopLeftRadius!=='10px')bad.push('button radius');
   }
   const divided=root.querySelector('.ask,.task-group,.empty');
   if(divided&&getComputedStyle(divided,'::before').borderImageSource==='none')bad.push('missing divider');
   const digits=root.querySelector('.intro-title');
   if(digits&&(box(digits).right>box(root.querySelector('.art')).right||getComputedStyle(title).backgroundImage==='none'))bad.push('intro graphic');
   if(innerWidth<900){
     if(Math.abs(reading.left)>.5||Math.abs(reading.right-document.documentElement.clientWidth)>.5)bad.push('panel width');
     const text=panel.querySelector('.prose')||panel.querySelector('h1');
     if(innerWidth<=600&&box(text).width<reading.width-33)bad.push('text column too narrow');
     if(a.width&&Math.abs(a.bottom-reading.top)>1)bad.push('gap before text');
   }
   if(a.width){
     if(a.left<-.5||a.right>innerWidth+.5)bad.push('art outside layout');
     if(a.right>reading.left+.5&&a.bottom>reading.top+.5)bad.push('illustration overlaps text');
     if(image.width<Math.min(a.width,a.height,880)*.80||image.height<1)bad.push('small illustration');
     if(getComputedStyle(art).borderRadius!=='0px'||getComputedStyle(picture).borderRadius!=='0px')bad.push('rounded crop');
     if(popup.open&&(image.bottom>a.bottom+1||image.top<a.top-1))bad.push('cropped popup');
   }
   for(const el of root.querySelectorAll('p,h1,.button,.tab,.quiet,.count,.task,.actions,.tools,.branding,.tabs')){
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
async function checkPNG(p,name){
 const [download]=await Promise.all([
   p.waitForEvent('download',{timeout:8000}),
   p.locator('[data-go="download"]').click()
 ]);
 assert.equal(download.suggestedFilename(),'nen-'+name+'.png');
 assert.equal(await download.failure(),null);
 const bytes=fs.readFileSync(await download.path());
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(bytes.readUInt32BE(16),1080);
 const height=bytes.readUInt32BE(20);
 assert(height>600&&height<6500);
 assert(bytes.length>20000);
 return height;
}
async function checkPDF(p,name){
 const [download]=await Promise.all([
   p.waitForEvent('download',{timeout:15000}),
   p.locator('[data-go="pdf"]').click()
 ]);
 assert.equal(download.suggestedFilename(),'nen-'+name+'.pdf');
 assert.equal(await download.failure(),null);
 const bytes=fs.readFileSync(await download.path());
 assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
 const report=await p.evaluate(async data=>{
   const lists=resultLists(frames[step].side,answers,marks);
   const plan=planPages(lists,window.checklistPDF);
   const pdf=await PDFLib.PDFDocument.load(data);
   return {
     ok:plan.every(page=>page.rows>0&&page.free>=-3*page.rows),
     expected:lists.flatMap(l=>l.items.map(t=>t.number)),
     numbers:plan.flatMap(page=>page.groups.flatMap(g=>g.items.map(t=>t.number))),
     pages:pdf.getPageCount(),parts:plan.length,
     links:pdf.getPages().flatMap(page=>page.node.Annots()?.asArray().map(ref=>
       pdf.context.lookup(ref).get(PDFLib.PDFName.of('A')).get(PDFLib.PDFName.of('URI')).decodeText())||[])
   };
 },bytes.toString('base64'));
 assert(report.ok);assert.equal(report.pages,report.parts);
 assert.deepEqual(report.numbers,report.expected);
 assert.deepEqual(report.links,report.expected.includes(17)?[config.links.calendar]:[]);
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
  if(!count){assert(await p.locator('.empty').isVisible());assert.equal(await p.locator('.formats').count(),0);continue}
  await p.locator('li label').last().click();assert.equal(await p.locator('input:checked').count(),1);
  await go('copy');
  const list=await p.evaluate(()=>window.copied.at(-1).split('\n'));
  const items=config.frames.filter(q=>q.number&&assignment(q.number)===(side==='self'));
  const checked=list.filter(line=>/^[✓☐] /.test(line));
  assert.equal(checked.length,count);assert(checked.at(-1).startsWith('✓ '));
  const titles=Object.entries(config.groups).filter(([key])=>items.some(t=>t.group===key)).map(([,s])=>s);
  assert.deepEqual((await p.locator('.task-group h2').allTextContents()).map(s=>s.replace(/\u00a0/g,' ')),titles);
  for(const title of titles)assert(list.includes(title));
  for(const t of items)assert(list.includes('   '+t.note));
  assert.equal(await p.locator('.note').count(),count);
  const hasTip=items.some(t=>t.number===17);
  assert.equal(await p.locator('.calendar-promo').count(),Number(hasTip));
  assert.equal(list.join('\n').includes(config.links.calendar),hasTip);
  if(hasTip)assert.equal(await p.locator('li:has([value="17"]) .calendar-promo a').getAttribute('href'),config.links.calendar);
  const filename=side==='self'?'moi-dela':'dela-partnera';
  await checkPNG(p,filename);
  await checkPDF(p,filename);
  assert.equal(await p.locator('input:checked').count(),1);
 }
 await click('.list-end .quiet');assert.equal(await key(),'21-finish');
 const snapshot=await p.evaluate(()=>resultLists(undefined,answers,marks));
 assert.deepEqual(snapshot.map(l=>l.items.length),[nSelf,20-nSelf]);
 assert.deepEqual(snapshot.map(l=>l.items.filter(v=>v.done).length),[Number(nSelf>0),Number(nSelf<20)]);
 assert.equal(new Set(snapshot.flatMap(l=>l.items.map(q=>q.text))).size,20);
 for(const key of Object.keys(config.groups))assert.equal(snapshot.flatMap(l=>l.groups.filter(g=>g.key===key).flatMap(g=>g.items)).length,10);
 assert(snapshot.some(l=>l.groups.some(g=>g.key==='situational'&&g.items.some(t=>t.number===10))));
 await checkPDF(p,'20-del-na-dvoih');
 assert((await checkPNG(p,'20-del-na-dvoih'))>2000);
 await go('self');await p.keyboard.press('Escape');assert.equal(await key(),'21-finish');
 await go('restart');assert.equal(await key(),'00-start');assert.deepEqual(await p.evaluate(()=>[answers.length,marks.size]),[0,0]);
 console.log('Flow',w,h,nSelf,20-nSelf,'Max question actions edge vs viewport:',maxBottom);
 await p.close();
}
async function layout(b,w,h){
 const p=await open(b,w,h);
 for(let i=0;i<config.frames.length;i++){
  await p.evaluate(i=>show(i),i);
  const edge=await check(p,i,w);
  if(edge!==null&&w<900)assert(edge<=0,'Кнопки ответов ниже первого экрана на '+w+' × '+h+' ('+config.frames[i].key+')');
 }
 await p.close();console.log('Layouts',w,h);
}
async function test(){
 const b=await chromium.launch({headless:true,...fs.existsSync(chrome)?{executablePath:chrome}:{}});
 try{
  await Promise.all([play(b,390,844,n=>config.exampleSelf.includes(n)),play(b,1440,900,n=>n%2===0)]);
  await Promise.all([play(b,320,640,()=>true),play(b,1280,720,()=>false)]);
  for(const rows of [[[360,800],[375,812],[430,932],[768,1024]],[[900,750],[1024,768],[1920,1080]]])await Promise.all(rows.map(([w,h])=>layout(b,w,h)));
  if(errors.length){console.error(errors.slice(0,16));throw Error(errors.length+' layout errors')}
  console.log('Passed all 28 layouts at 11 viewport sizes.');
 }finally{await b.close()}
}
test().catch(err=>{console.error(err);process.exit(1)});
