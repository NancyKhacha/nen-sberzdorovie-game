'use strict';

// Шаблон ReportLab состоит из заголовков, отдельных дел и подписей.
// Подключаем его и pdf-lib только по запросу, без передачи ответов на сервер.
const resultScripts=new Map();
async function loadResultScript(src){
  if(!resultScripts.has(src)){
    const loaded=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=src;
      script.onload=resolve;
      script.onerror=()=>{resultScripts.delete(src);reject(new Error('Ошибка загрузки '+src))};
      document.head.append(script);
    });
    resultScripts.set(src,loaded);
  }
  return resultScripts.get(src);
}

function planPages(lists,model){
  const {h,parts}=model;
  const room=h-parts.self.h-parts.footer.h-26;
  const groupHeight=g=>parts[g.key].h+g.items.reduce((n,t)=>
    n+parts[t.number].h+(t.tip?parts[t.tip].h:0),0);
  const pages=[];
  for(const list of lists){
    if(!list.items.length)continue;
    let page;
    for(const g of list.groups){
      const size=groupHeight(g);
      // В каждой группе не более 10 дел. Сохраняем вопрос, пояснение
      // и календарь на одной странице, даже при распределении 20 к 0.
      if(size>room)throw Error('Раздел не помещается на странице');
      // При длинном списке можно убрать до трёх пунктов межстрочного
      // отступа, чтобы не выносить одно дело на следующую страницу.
      if(!page||page.free+3*(page.rows+g.items.length)<size){
        page={list,groups:[],free:room,rows:0};
        pages.push(page);
      }
      page.groups.push(g);
      page.rows+=g.items.length;
      page.free-=size;
    }
  }
  return pages;
}

async function renderPDF(lists){
  await Promise.all([
    window.PDFLib||loadResultScript('assets/vendor/pdf-lib.min.js'),
    window.checklistPDF||loadResultScript('assets/pdf-parts.js')
  ]);
  const {PDFDocument,PDFName,PDFString,StandardFonts,rgb}=window.PDFLib;
  const model=window.checklistPDF,{w,h,parts}=model;
  const plan=planPages(lists,model);
  const pdf=await PDFDocument.create();
  pdf.setTitle(lists.length===1?lists[0].title:'20 дел на двоих');
  pdf.setAuthor('НЭН × СберЗдоровье');
  pdf.setLanguage('ru-RU');
  const font=await pdf.embedFont(StandardFonts.Helvetica);
  const source=await PDFDocument.load(model.pdf);
  const used=new Set(['footer']);
  for(const {list,groups} of plan){
    used.add(list.side);
    for(const group of groups){
      used.add(group.key);
      for(const task of group.items){
        used.add(task.number);
        used.add(task.done?'checked':'unchecked');
        if(task.tip)used.add(task.tip);
      }
    }
  }
  const stamps=await pdf.embedPages([...used].map(key=>source.getPage(parts[key].page)));
  const pieces=new Map([...used].map((k,i)=>[k,stamps[i]]));
  plan.forEach(({list,groups,free,rows},idx)=>{
    const sheet=pdf.addPage([w,h]);
    const gap=Math.min(10,free/rows);
    let cursor=h;
    const add=key=>{
      cursor-=parts[key].h;
      sheet.drawPage(pieces.get(key),{x:0,y:cursor});
    };
    add(list.side);
    const counter=list.items.filter(t=>t.done).length+' / '+list.items.length;
    sheet.drawText(counter,{x:79,y:cursor+18,size:11,font,color:rgb(.17,.13,.26)});
    cursor-=16;
    for(const group of groups){
      add(group.key);
      for(const task of group.items){
        sheet.drawPage(pieces.get(task.done?'checked':'unchecked'),{x:32,y:cursor-18});
        add(task.number);
        if(task.tip==='calendar'){
          add(task.tip);
          const link=pdf.context.obj({
            Type:'Annot',Subtype:'Link',Rect:[34,cursor+10,w-34,cursor+parts.calendar.h-1],
            Border:[0,0,0],A:{Type:'Action',S:'URI',URI:PDFString.of(links.calendar)}
          });
          sheet.node.set(PDFName.of('Annots'),pdf.context.obj([pdf.context.register(link)]));
        }
        cursor-=gap;
      }
    }
    sheet.drawPage(pieces.get('footer'),{x:0,y:0});
    const number=(idx+1)+' / '+plan.length;
    sheet.drawText(number,{x:w-34-font.widthOfTextAtSize(number,10),y:18,size:10,font,color:rgb(.33,.31,.38)});
  });
  return new Blob([await pdf.save()],{type:'application/pdf'});
}
