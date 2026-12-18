'use strict';

// Все данные берём из текущей партии. Для картинки не нужен сервер.
function resultLists(side,answers,marks){
  return frames.filter(f=>f.kind==='list'&&(!side||side===f.side)).map(f=>({
    title:f.title,side:f.side,
    items:userTasks(answers,f.side).map(q=>({text:q.task,done:marks.has(q.number)}))
  }));
}

async function cardArtwork(){
  // При открытии index.html с диска браузер запрещает сохранять canvas
  // с file://-картинками. В этом режиме используем те же файлы как data URL.
  if(location.protocol==='file:'&&!window.localCardArt){
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='assets/card-local.js';
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
  }
  const sources=window.localCardArt||[
    'assets/nen.svg','assets/sberhealth.svg','assets/twenty.svg','assets/reply.svg',
    'assets/img/'+frames[finishIndex].image
  ];
  return Promise.all(sources.map(async src=>{
    const img=new Image();
    img.src=src;
    await img.decode();
    return img;
  }));
}

function wrapTask(context,text,available){
  const words=typ(text).split(' ');
  const lines=[];
  let row='';
  for(const word of words){
    const longer=row?row+' '+word:word;
    if(row&&context.measureText(longer).width>available){
      lines.push(row);
      row=word;
    }else row=longer;
  }
  lines.push(row);
  return lines;
}

async function renderResult(lists){
  const [images]=await Promise.all([
    cardArtwork(),
    document.fonts.load('700 74px "Fira Sans"','дел на двоих'),
    document.fonts.load('600 40px "Onest"','Готово 10 из 20 Мои дела партнёра'),
    document.fonts.load('400 38px "Onest"','Дела 20')
  ]);
  const [nen,sber,twenty,reply,couple]=images;
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const width=1080,margin=60,right=width-margin,column=right-margin;
  const header=458,taskX=margin+65,line=51,body='400 38px "Onest"';
  const ink='#2a2141',purple='#8052cd';
  ctx.font=body;
  // Сначала считаем переносы и высоту, затем рисуем без обрезки и прокрутки.
  let height=header;
  const sections=lists.map(list=>{
    const top=height+44;
    height=top+128;
    const rows=list.items.map(item=>{
      const y=height;
      const lines=wrapTask(ctx,item.text,right-taskX);
      height+=line*lines.length+24;
      return {...item,y,lines};
    });
    if(!rows.length)height+=line+24;
    return {...list,top,rows};
  });
  canvas.width=width;
  canvas.height=height+36;
  ctx.imageSmoothingQuality='high';
  ctx.textBaseline='middle';
  function rect(x,y,w,h,r,fill,border){
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    ctx.fillStyle=fill;
    ctx.fill();
    if(border){
      ctx.strokeStyle=border;
      ctx.lineWidth=4;
      ctx.stroke();
    }
  }
  function text(str,x,y,font,color=ink){
    ctx.fillStyle=color;
    ctx.font=font;
    ctx.fillText(str,x,y);
  }
  const imageHeight=(im,w)=>w*im.naturalHeight/im.naturalWidth;
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,width,canvas.height);
  ctx.fillStyle=frames[finishIndex].bg;
  ctx.fillRect(0,0,width,header);
  ctx.drawImage(couple,width-header-18,0,header,header);
  ctx.drawImage(nen,margin,56,94,imageHeight(nen,94));
  text('×',175,77,'400 34px "Onest"');
  ctx.drawImage(sber,220,62,288,imageHeight(sber,288));
  ctx.drawImage(twenty,margin-4,145,206,imageHeight(twenty,206));
  text('дел на двоих',margin,363,'700 74px "Fira Sans"');

  for(const section of sections){
    const {rows,top,title,side}=section;
    const self=side==='self';
    const heading='600 42px "Onest"';
    ctx.font=heading;
    rect(margin,top,ctx.measureText(title).width+54,76,20,self?'#ffdcec':'#c7f5e1');
    text(title,margin+27,top+38,heading,self?'#75234b':'#154e39');
    ctx.textAlign='right';
    if(rows.length)text('Готово '+rows.filter(r=>r.done).length+' из '+rows.length,right,top+39,'600 32px "Onest"','#534b63');
    ctx.textAlign='left';
    ctx.drawImage(reply,margin,top+95,column,26);
    if(!rows.length)text('Нет дел в этом списке',margin,top+157,body,'#534b63');
    for(const {lines,done,y} of rows){
      rect(margin+2,y+7,38,38,10,done?purple:'#fff',purple);
      if(done){
        ctx.strokeStyle='white';
        ctx.lineWidth=4;
        ctx.lineCap=ctx.lineJoin='round';
        ctx.beginPath();
        ctx.moveTo(margin+11,y+26);
        ctx.lineTo(margin+19,y+34);
        ctx.lineTo(margin+32,y+18);
        ctx.stroke();
      }
      lines.forEach((value,i)=>text(value,taskX,y+27+i*line,body,done?'#675d74':ink));
    }
  }
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(blob);
    else reject(new Error('PNG export failed'));
  },'image/png'));
}

async function downloadResult(button,side,answers,marks){
  const status=button.closest('.reading').querySelector('.save-status');
  const lists=resultLists(side,answers,marks);
  button.disabled=true;
  button.setAttribute('aria-busy','true');
  status.textContent='';
  try{
    const blob=await renderResult(lists);
    const link=document.createElement('a');
    link.download='nen-'+(side==='self'?'moi-dela':side==='partner'?'dela-partnera':'20-del-na-dvoih')+'.png';
    link.href=URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }catch(error){
    status.textContent='Не удалось сохранить картинку. Попробуйте ещё раз.';
    console.error(error);
  }finally{
    button.disabled=false;
    button.removeAttribute('aria-busy');
  }
}
