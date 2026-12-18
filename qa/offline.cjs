/* Сборка для открытия с диска. Для публикации на сайте достаточно index.html. */
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const frames=JSON.parse(read('src/content.js').trim().slice('const CONTENT = '.length,-1)).frames;
const data=(name,mime)=>'data:'+mime+';base64,'+fs.readFileSync(name).toString('base64');
const embedded=Object.fromEntries(frames.filter(f=>f.image).map(f=>[f.image,data('assets/img/'+f.image,'image/webp')]));
const fonts=read('assets/fonts.css').replace(/url\('\.\/(.*?)'\)/g,(_,name)=>'url("'+data('assets/'+name,'font/woff2')+'")');
const brandAssets=['nen','sberhealth','twenty','reply'].map(key=>data('assets/'+key+'.svg','image/svg+xml'));
const [nen,sber,twenty,reply]=brandAssets;
const finish=frames.find(f=>f.kind==='finish').image;
const local='window.localCardArt='+JSON.stringify([...brandAssets,embedded[finish]])+';\n';
fs.writeFileSync('assets/card-local.js',local);
const brand=read('src/ui.js').replaceAll('assets/nen.svg',nen).replaceAll('assets/sberhealth.svg',sber).replace("assets/img/'+f.image+'","'+pictures[f.image]+'");
const game=read('src/game.js').replace("'assets/img/'+following.image","pictures[following.image]");
const css=read('style.css').replaceAll('assets/twenty.svg',twenty).replaceAll('assets/reply.svg',reply);
const js=['"use strict";','const pictures='+JSON.stringify(embedded)+';',local,read('assets/calendar-qr.js'),read('assets/vendor/pdf-lib.min.js'),read('assets/pdf-parts.js'),read('src/content.js'),brand,read('src/pdf.js'),read('src/result.js'),game].join('\n');
const src=read('index.html').replace(/  <meta property="og:image.*?\n/g,'').replace(/  <link rel="(?:preload|stylesheet)".*?\n/g,'').replace(/  <script defer.*?\n/g,'').replace('assets/nen.svg',nen).replace('</head>',()=>'<style>\n'+fonts+css+'</style>\n</head>').replace('</body>',()=>'<script>\n'+js+'\n</script>\n</body>');
fs.mkdirSync('exports',{recursive:true});
fs.writeFileSync('exports/nen-sberzdorovie.html',src);
