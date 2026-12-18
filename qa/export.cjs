/* Снимки для просмотра дизайна. Playwright + Sharp. */
const {chromium}=require('playwright');
const fs=require('node:fs'),sharp=require('sharp');
const chrome=process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base=process.env.BASE||'http://127.0.0.1:4189/';
async function settle(p){
 await p.evaluate(async()=>{
  await document.fonts.ready;
  await Promise.all([...document.images].map(img=>img.decode()));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
}
async function cover(browser){
 const p=await browser.newPage({viewport:{width:1200,height:630},reducedMotion:'reduce'});
 await p.goto(base);
 await p.addStyleTag({content:`
   .start .button,.start .prose{display:none}
   :root{--head:80px;--side:56px}
   .layout{grid-template-columns:1fr 610px;padding-bottom:30px}
   .layout .reading{margin-block:0 35px;padding:42px}
   .start h1{font-size:64px}
   .start .deck{font-size:28px;line-height:1.3;margin-top:28px}
 `});
 await settle(p);
 await p.screenshot({path:'assets/cover.png'});
 await p.close();
}
async function render(browser,mode,width,height,dpr,thumb){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:'reduce'});
 await p.goto(base);
 const screens=await p.evaluate(()=>frames.map(f=>f.key));
 for(const dir of ['exports','assets/screens'])fs.mkdirSync(dir+'/'+mode,{recursive:true});
 for(const [i,key] of screens.entries()){
  await p.setViewportSize({width,height});
  await p.evaluate(i=>{answers.splice(0,answers.length,...example);show(i,false)},i);await settle(p);
  const popup=await p.locator('dialog').isVisible();
  if(popup){
   for(let j=0;j<4;j++){
    const [a,b]=await p.locator('dialog').evaluate(el=>[el.scrollHeight,el.clientHeight]);
    if(a<=b+1)break;
    await p.setViewportSize({width,height:p.viewportSize().height+a-b+16});await settle(p);
   }
  }
  const image=await p.screenshot({path:'exports/'+mode+'/'+key+'.png',fullPage:!popup,animations:'disabled'});
  await sharp(image).resize({width:thumb}).webp({quality:86,smartSubsample:true}).toFile('assets/screens/'+mode+'/'+key+'.webp');
 }
 await p.close();console.log(mode,screens.length);
}
(async()=>{
 const browser=await chromium.launch({headless:true,...fs.existsSync(chrome)?{executablePath:chrome}:{}});
 try{await Promise.all([cover(browser),render(browser,'mobile',390,844,2,585),render(browser,'desktop',1440,900,1,1280)])}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
