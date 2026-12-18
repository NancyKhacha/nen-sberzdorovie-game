'use strict';

// Все данные берём из текущей партии. Для картинки не нужен сервер.
async function cardArtwork(){
  // При открытии index.html с диска браузер запрещает сохранять canvas
  // с file://-картинками. В этом режиме используем те же файлы как data URL.
  if(location.protocol==='file:'&&!window.localCardArt){
    await loadResultScript('assets/card-local.js');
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
    window.calendarQR||loadResultScript('assets/calendar-qr.js'),
    document.fonts.load('700 74px "Fira Sans"','дел на двоих'),
    document.fonts.load('600 40px "Onest"','Готово 10 из 20 Мои дела партнёра'),
    document.fonts.load('400 38px "Onest"','Дела 20')
  ]);
  const [nen,sber,twenty,reply,couple]=images;
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const width=1080,margin=60,right=width-margin,column=right-margin;
  const header=458,taskX=margin+62,ink='#2a2141',purple='#8052cd';
  const heading='600 35px "Onest"',body='400 32px "Onest"';
  const promoTitle='600 33px "Onest"',promoBody='400 30px "Onest"';
  function measure(font,text,available=right-taskX){
    ctx.font=font;
    return wrapTask(ctx,text,available);
  }
  let height=header;
  const sections=lists.map(list=>{
    const top=height+44;
    height=top+88;
    const groups=list.groups.map(group=>{
      const y=height;
      height+=88;
      const rows=group.items.map(item=>{
        const rowY=height;
        const titles=measure(heading,item.text);
        const notes=measure(body,item.note);
        height+=titles.length*44+notes.length*40+30;
        let promo;
        if(item.tip==='calendar'){
          const titles=measure(promoTitle,calendarTip.title,680);
          const notes=measure(promoBody,calendarTip.body,680);
          const h=Math.max(254,66+titles.length*42+notes.length*38);
          promo={top:height-4,titles,notes,h};
          height+=h+28;
        }
        return {done:item.done,y:rowY,titles,notes,promo};
      });
      return {y,title:group.title,rows};
    });
    if(!groups.length)height+=88;
    return {...list,top,groups};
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

  function promoBlock({top,titles,notes,h}){
    rect(margin,top,column,h,24,'#e2f6ec');
    const x=margin+28;
    titles.forEach((v,i)=>text(v,x,top+46+42*i,promoTitle,'#14382e'));
    notes.forEach((v,i)=>text(v,x,top+54+42*titles.length+38*i,promoBody,'#14382e'));
    const qr=window.calendarQR,unit=5,size=(qr.length+8)*unit;
    const mx=right-size-24,my=Math.round(top+(h-size)/2);
    ctx.fillStyle='#fff';
    ctx.fillRect(mx,my,size,size);
    ctx.fillStyle=ink;
    qr.forEach((line,i)=>{
      for(let j=0;j<line.length;j++)if(line[j]==='1')ctx.fillRect(mx+(4+j)*unit,my+(4+i)*unit,unit,unit);
    });
  }
  for(const {items,groups,top,title,side} of sections){
    const self=side==='self';
    const name='600 42px "Onest"';
    ctx.font=name;
    rect(margin,top,ctx.measureText(title).width+54,76,20,self?'#ffdcec':'#c7f5e1');
    text(title,margin+27,top+38,name,self?'#75234b':'#154e39');
    ctx.textAlign='right';
    if(items.length)text('Готово '+items.filter(r=>r.done).length+' из '+items.length,right,top+39,'600 32px "Onest"','#534b63');
    ctx.textAlign='left';
    if(!items.length)text('Нет дел в этом списке',margin,top+144,body,'#534b63');
    for(const group of groups){
      ctx.drawImage(reply,margin,group.y+6,column,26);
      text(group.title,margin,group.y+49,'700 42px "Fira Sans"');
      for(const {titles,notes,done,y,promo} of group.rows){
        rect(margin+2,y+5,35,35,10,done?purple:'#fff',purple);
        if(done){
          ctx.strokeStyle='white';
          ctx.lineWidth=4;
          ctx.lineCap=ctx.lineJoin='round';
          ctx.beginPath();
          ctx.moveTo(margin+10,y+22);
          ctx.lineTo(margin+17,y+29);
          ctx.lineTo(margin+29,y+16);
          ctx.stroke();
        }
        titles.forEach((v,i)=>text(v,taskX,y+22+44*i,heading,done?'#675d74':ink));
        notes.forEach((v,i)=>text(v,taskX,y+24+44*titles.length+40*i,body,'#544e60'));
        if(promo)promoBlock(promo);
      }
    }
  }
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(blob);
    else reject(new Error('PNG export failed'));
  },'image/png'));
}

async function downloadResult(button,side,answers,marks,format){
  const status=button.closest('.reading').querySelector('.save-status');
  const lists=resultLists(side,answers,marks);
  button.disabled=true;
  button.setAttribute('aria-busy','true');
  status.textContent='';
  try{
    const blob=format==='pdf'?await renderPDF(lists):await renderResult(lists);
    const link=document.createElement('a');
    link.download='nen-'+(side==='self'?'moi-dela':side==='partner'?'dela-partnera':'20-del-na-dvoih')+'.'+format;
    link.href=URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }catch(error){
    status.textContent='Не удалось сохранить файл. Попробуйте ещё раз.';
    console.error(error);
  }finally{
    button.disabled=false;
    button.removeAttribute('aria-busy');
  }
}
