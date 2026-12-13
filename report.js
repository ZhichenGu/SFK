// The reviewed textarea is the sole source for the downloadable sheet.
(()=>{
 const dialog=document.getElementById('feedback-dialog');
 if(!dialog)return;
 const get=id=>document.getElementById('feedback-'+id);
 const view=document.createElement('button');
 view.type='button';view.id='report-view';view.textContent='预览反馈单';
 get('copy').before(view);
 const panel=document.createElement('section');
 panel.id='report-panel';panel.hidden=true;
 panel.innerHTML='<div id="report-paper"></div><div class="actions"><button type="button" id="report-edit">继续编辑</button><button type="button" class="primary" id="report-download">下载图片</button></div>';
 dialog.append(panel);
 const paper=panel.firstChild,edit=panel.querySelector('#report-edit');
 function sheet(value){
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  const css=getComputedStyle(document.documentElement);
  const color=key=>css.getPropertyValue('--'+key).trim();
  const commands=[],meta=[],sections=[];
  const rect=(x,y,w,h,ink)=>commands.push(()=>{ctx.fillStyle=color(ink);ctx.fillRect(x,y,w,h);});
  function lines(str,size,weight,ink,x,y,width,step){
   const font=weight+' '+size+'px '+css.fontFamily;
   ctx.font=font;
   const chars=Array.from(str);
   let start=0;
   while(start<chars.length){
    let end=start+1;
    while(end<chars.length&&ctx.measureText(chars.slice(start,end+1).join('')).width<=width)end++;
    if(end<chars.length){
     while(end>start+1&&(/[，。；！？、：）”》】,.!?]/u.test(chars[end])||/[（“《【]/u.test(chars[end-1])))end--;
     if(chars.length-end<=2&&end-start>6)end-=3-(chars.length-end);
     while(end>start+1&&/[，。；！？、：）”》】,.!?]/u.test(chars[end]))end--;
    }
    const text=chars.slice(start,end).join(''),top=y;
    commands.push(()=>{ctx.fillStyle=color(ink);ctx.font=font;ctx.fillText(text,x,top);});
    y+=step;start=end;
   }
   return y;
  }
  for(const raw of value.split('\n')){
   const m=raw.match(/^\s*🔸([^：:]+)[：:](.*)$/u);
   if(m){
    if(!m[2].trim())continue;
    (['学生姓名','当前项目','当前导师','最新进度百分比'].includes(m[1])?meta:sections).push([m[1],m[2].trim()]);
   }else if(raw.trim())sections.push(['',raw]);
  }
  if(!meta.length&&!sections.length)throw Error('请先填写反馈内容。');
  rect(0,0,1080,12,'blue');
  lines('课后反馈单',58,600,'ink',72,112,936,78);
  let y=176;
  for(let i=0;i<meta.length;i+=2){
   let bottom=y;
   for(let j=0;j<2&&meta[i+j];j++){
    const [label,str]=meta[i+j],x=72+j*484;
    lines(label,30,500,'muted',x,y,450,40);
    bottom=Math.max(bottom,lines(str,40,600,'ink',x,y+56,meta[i+1]?450:936,55));
   }
   y=bottom+26;
  }
  rect(72,y-16,936,2,'line');
  y+=10;
  for(const [label,str] of sections){
   if(label){
    y+=42;
    y=lines(label,36,600,'blue',72,y,936,50)+17;
   }else if(y<220)y+=48;
   y=lines(str,40,400,'ink',72,y,936,66);
  }
  if(y>15000)throw Error('内容过长，请分段复制或精简后再导出。');
  c.width=1080;c.height=y+30;
  ctx.fillStyle=color('paper');ctx.fillRect(0,0,c.width,c.height);
  for(const draw of commands)draw();
  const img=new Image();img.alt=value;img.src=c.toDataURL('image/png');
  if(img.src==='data:,')throw Error('图片生成失败，请复制文字。');
  return img;
 }
 view.onclick=()=>{
  try{paper.replaceChildren(sheet(get('text').value));}
  catch(e){get('status').textContent=e.message;return;}
  get('result').hidden=true;panel.hidden=false;get('title').textContent='反馈单预览';
  edit.focus({preventScroll:true});dialog.scrollTop=0;
 };
 function reset(){panel.hidden=true;paper.replaceChildren();}
 edit.onclick=()=>{reset();get('result').hidden=false;get('title').textContent='课程反馈草稿';get('text').focus();};
 dialog.addEventListener('close',reset);
 panel.querySelector('#report-download').onclick=()=>{
  const a=document.createElement('a');a.href=paper.firstChild.src;a.download='课后反馈单.png';a.click();
 };
})();
