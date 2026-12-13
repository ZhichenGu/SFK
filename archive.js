// Browser-local archives. Each confirmed revision has its own immutable storage key.
(()=>{
 if(location.hash.startsWith('#request='))return;
 const isDemo=window.SFK_CONFIG?.demo&&!SFKCloud.configured;
 const scope=isDemo?'sfk-demo-':'sfk-profile:'+ (SFKCloud.configured?window.SFK_CONFIG.supabaseUrl:'local')+':';
 const prefix=scope+'feedback-v1:';
 let records=[],renderVersion=0;
 const by=id=>document.getElementById(id);
 const make=(tag,label,cls)=>{
  const node=document.createElement(tag);
  if(label!=null)node.textContent=label;
  if(cls)node.className=cls;
  if(tag==='button')node.type='button';
  return node;
 };
 const entries=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix))
  .map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>b.at-a.at);
 const profiles=rows=>[...new Set(rows.map(r=>r.profile))].map(id=>rows.find(r=>r.profile===id));
 const display=r=>r.name+(r.note?' · '+r.note:'');
 const date=ms=>new Date(ms).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
 const archive=make('dialog');archive.id='archive';archive.setAttribute('aria-labelledby','archive-title');
 archive.innerHTML=`<div class="dialog-bar"><h2 id="archive-title">学生档案</h2><button type="button">关闭</button></div>
 <p class="hint">反馈和跟进仅存于此浏览器，共用设备可见，清除网站数据会删除。</p>
 <div class="archive-layout"><aside><input type="search" aria-label="搜索姓名或备注" placeholder="搜索姓名或备注"><nav aria-label="学生名单"></nav></aside>
 <section aria-label="历史反馈"></section></div>`;
 document.body.append(archive);
 archive.querySelector('button').onclick=()=>archive.close();
 const search=archive.querySelector('input'),nav=archive.querySelector('nav'),panel=archive.querySelector('section');
 const launch=make('button','学生档案');launch.id='profiles-open';

 function field(text,title){
  const match=text.match(new RegExp('(?:^|\\n)🔸'+title+'[：:]([\\s\\S]*?)(?=\\n🔸|$)'));
  return match?.[1].trim();
 }
 // Both the card and its detail use the same set of lessons and homework.
 const taskKey=(name,l)=>scope+'task:'+JSON.stringify([name,l.id,l.task.trim()]);
 const dashboard=by('dashboard'),desk=dashboard.querySelector('.desk');
 const toggle=make('div',null,'mode-switch');
 toggle.setAttribute('role','group');toggle.setAttribute('aria-label','工作台视图');
 const slips=make('button','签单'),students=make('button','学生');
 toggle.append(slips,students);
 const heading=dashboard.querySelector('h2');
 heading.textContent='教学记录';
 heading.after(toggle);
 const roster=make('section',null,'roster');
 roster.hidden=true;desk.after(roster);
 const finder=make('input');finder.type='search';finder.placeholder='搜索学生姓名';finder.setAttribute('aria-label','搜索学生姓名或档案备注');
 const total=make('span',null,'hint'),tools=make('div',null,'roster-tools');
 tools.append(finder,total,launch);
 const grid=make('div',null,'student-grid');roster.append(tools,grid);
 function renderStudents(){
  if(roster.hidden)return;
  grid.replaceChildren();
  try{
   const rows=entries(),owners=new Map(),names=new Map(),groups=new Map();
   for(const r of rows){
    if(!names.has(r.name))names.set(r.name,new Set());
    names.get(r.name).add(r.profile);
    for(const l of r.lessons)if(!owners.has(l.id))owners.set(l.id,r);
   }
   for(const r of records){
    const name=r.record.studentName?.trim();if(!name)continue;
    const known=owners.get(r.id);
    const verified=known?.name===name?known:null;
    const ambiguous=names.get(name)?.size>1||!!(known&&!verified);
    const profile=verified?.profile||(!ambiguous&&names.get(name)?.size===1?[...names.get(name)][0]:'group:'+JSON.stringify([name,ambiguous?r.id:null]));
    if(!groups.has(profile))groups.set(profile,{profile,name,note:rows.find(e=>e.profile===profile)?.note||(ambiguous?'待核对':'') ,courses:[]});
    groups.get(profile).courses.push(r);
   }
   const stamp=r=>[r.record.lessonDate,r.record.checkIn].filter(Boolean).join(' ');
   const list=[...groups.values()].filter(g=>display(g).toLowerCase().includes(finder.value.trim().toLowerCase()));
   for(const g of list)g.courses.sort((a,b)=>stamp(b).localeCompare(stamp(a)));
   list.sort((a,b)=>stamp(b.courses[0]).localeCompare(stamp(a.courses[0])));
   total.textContent=list.length+' 名学生';
   if(!list.length)grid.append(make('p',finder.value?'没有匹配的学生':'填写签单上的学生姓名后即可查看。','hint'));
   for(const g of list){
    const history=rows.filter(r=>r.profile===g.profile);
    const {projects}=summaryData(history,g);
    const current=history.slice().sort((a,b)=>{
     const key=r=>[r.lessons.at(-1).lessonDate,r.lessons.at(-1).checkIn].join(' ');
     return key(b).localeCompare(key(a))||b.at-a.at;
    })[0];
    const recent=g.courses[0],project=field(current?.text||'','当前项目');
    const demo=!history.length&&projects.has('光与距离 · 示例数据');
    const raw=field(current?.text||'','最新进度百分比');
    const progress=demo?65:/^\d+(?:\.\d+)?\s*[%％]$/.test(raw)&&parseFloat(raw)<=100?parseFloat(raw):null;
    const card=make('button',null,'student-tile');
    const name=make('strong',display(g)),top=make('span',null,'student-top');
    top.append(name,make('span',g.courses.length+' 次课 ›'));
    const projectLine=make('span',null,'student-project');
    projectLine.append(make('span',demo?'光与距离 · 示例':project||'课程 · '+(recent.record.courseName||'未命名课程')));
    if(progress!=null)projectLine.append(make('span',progress+'%'));
    card.append(top,projectLine);
    if(progress!=null){
     const meter=make('progress');meter.max=100;meter.value=progress;meter.setAttribute('aria-label','项目进度');card.append(meter);
    }
    const bottom=make('span',null,'student-meta');
    if(project||demo)bottom.append(make('span',recent.record.courseName||''));
    bottom.append(make('span','最近上课 '+(stamp(recent)||'时间未填写')));
    card.append(bottom);
    card.onclick=()=>show(g.profile,g,true);
    grid.append(card);
   }
  }catch{total.textContent='';grid.textContent='无法读取本地记录，请检查浏览器存储。';}
 }
 function mode(on){
  desk.hidden=on;roster.hidden=!on;dashboard.classList.toggle('student-mode-view',on);
  slips.setAttribute('aria-pressed',!on);students.setAttribute('aria-pressed',on);
  if(on){finder.value=by("record-search").value;renderStudents();}
 }
 slips.onclick=()=>mode(false);students.onclick=()=>mode(true);mode(false);
 finder.oninput=renderStudents;
 archive.addEventListener('close',()=>{
  if(roster.hidden)return;
  const active=[...grid.children].indexOf(document.activeElement);
  renderStudents();if(active>=0)grid.children[active]?.focus({preventScroll:true});
 });
 function summaryData(history,student){
  const latest=new Map(),projects=new Map(),tasks=new Map();
  for(const r of history){
   const set=JSON.stringify(r.lessons.map(l=>l.id).sort());
   if(!latest.has(set))latest.set(set,r);
  }
  for(const r of latest.values()){
   const lesson=r.lessons.at(-1);
   const project=field(r.text,'当前项目')||lesson.courseName||'未命名项目';
   const progress=field(r.text,'最新进度百分比')?.match(/^(\d+(?:\.\d+)?)\s*[%％]$/);
   if(progress&&+progress[1]<=100){
    if(!projects.has(project))projects.set(project,[]);
    projects.get(project).push({date:lesson.lessonDate||date(r.at),value:+progress[1],at:r.at});
   }
   if(!tasks.has(lesson.id))tasks.set(lesson.id,{...lesson,task:field(r.text,'最新作业')});
  }
  const records=student.courses||[];
  const ids=new Set(history.flatMap(r=>r.lessons.map(l=>l.id)));
  if(student.lesson)ids.add(student.lesson.id);
  for(const r of student.courses||[])ids.add(r.id);
  const courses=records.filter(r=>ids.has(r.id)&&r.record.studentName.trim()===student.name)
   .sort((a,b)=>(b.record.lessonDate+b.record.checkIn).localeCompare(a.record.lessonDate+a.record.checkIn));
  for(const {id,record:r} of courses){
   if(tasks.get(id)?.task==null)tasks.set(id,{id,lessonDate:r.lessonDate,courseName:r.courseName,task:r.homework});
  }
  if(isDemo&&!projects.size&&!history.length&&courses.some(r=>['sample-0','sample-2'].includes(r.id))&&student.name==='林知夏'){
   projects.set('光与距离 · 示例数据',[{date:'12/03',value:20},{date:'12/09',value:40},{date:'12/12',value:65}]);
  }
  return {courses,tasks,projects};
 }
 function overview(history,student){
  const {courses,tasks,projects}=summaryData(history,student);
  const tabs=make('div',null,'profile-tabs');
  const area=make('div',null,'profile-area');
  panel.append(tabs,area);
  const recent=courses[0]?.record;
  if(recent){
   area.append(make('h4','最近课程'),make('p',[recent.courseName,recent.lessonDate,recent.checkIn,recent.teacherName].filter(Boolean).join(' · '),'hint'),make('div',recent.content||'尚未填写课程内容','lesson-note'));
  }
  area.append(make('h4','项目成长轨迹'));
  if(!projects.size)area.append(make('p','归档时填写项目和进度，就能在这里查看变化。','hint'));
  for(const [name,points] of projects){
   points.sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
   const box=make('div',null,'growth');
   box.append(make('strong',name));
   for(const point of points){
    const row=make('div',null,'archive-progress');
    const meter=make('progress');meter.max=100;meter.value=point.value;
    meter.setAttribute('aria-label',name+' '+point.date);
    row.append(make('span',point.date),meter,make('strong',point.value+'%'));box.append(row);
   }
   area.append(box);
  }
  const homework=make('div',null,'profile-area');
  homework.append(make('h4','作业跟进'));
  const pending=[...tasks.values()].filter(l=>l.task?.trim()).sort((a,b)=>(b.lessonDate||'').localeCompare(a.lessonDate||''));
  if(!pending.length)homework.append(make('p','关联课程中还没有作业记录。','hint'));
  const filter=make('div',null,'task-filter');
  const buttons=['全部','未完成','已完成'].map(label=>make('button',label));
  const items=[];
  function apply(index){
   const counts=[items.length,0,0];
   for(const {item,status} of items){
    const type=status.value==='已完成'?2:1;
    counts[type]++;
    item.hidden=index!==0&&type!==index;
   }
   buttons.forEach((b,i)=>{
    b.textContent=['全部','未完成','已完成'][i]+' '+counts[i];
    b.setAttribute('aria-pressed',i===index);
   });
  }
  buttons.forEach((b,i)=>{b.onclick=()=>apply(i);filter.append(b);});
  if(pending.length)homework.append(filter);
  for(const l of pending){
   const key=taskKey(student.name,l);
   let saved;
   try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}
   catch{homework.append(make('p','无法读取跟进记录，请检查本地存储。','hint'));continue;}
   const item=make('div',null,'task-item');
   const title=make('div',null,'task-title');
   const status=make('select');status.setAttribute('aria-label','作业状态 '+l.lessonDate);
   for(const value of ['待跟进','进行中','已完成','需调整'])status.add(new Option(value,value));
   status.value=saved.state||'待跟进';
   title.append(make('strong',[l.lessonDate,l.courseName].filter(Boolean).join(' · ')),status);
   const note=make('textarea');note.rows=2;note.maxLength=1500;note.placeholder='记录完成情况或下次要跟进的细节';note.setAttribute('aria-label','跟进记录');note.value=saved.note||'';
   const msg=make('span',saved.updated?'已保存 · '+date(saved.updated):'','hint');msg.role='status';
   function persist(){
    try{
     const updated=Date.now(),value=JSON.stringify({state:status.value,note:note.value,updated});
     localStorage.setItem(key,value);
     if(localStorage.getItem(key)!==value)throw Error();
     msg.textContent='已保存 · '+date(updated);
    }catch{msg.textContent='保存失败，请先复制记录并检查浏览器存储。';}
   }
   items.push({item,status});
   status.onchange=()=>{persist();apply(0);};
   note.oninput=persist;
   item.append(title,make('p',l.task,'lesson-note'),note,msg);homework.append(item);
  }
  apply(0);
  panel.append(homework);homework.hidden=true;
  const past=make('div',null,'profile-area');past.hidden=true;panel.append(past);
  const views=[['个人主页',area],['作业跟进 · '+pending.length,homework],['历史反馈 · '+history.length,past]];
  for(const [label,part] of views){
   const button=make('button',label);button.setAttribute('aria-pressed',part===area);
   button.onclick=()=>{
    for(const b of tabs.children)b.setAttribute('aria-pressed',b===button);
    homework.hidden=part!==homework;
    area.hidden=part!==area;past.hidden=part!==past;
    panel.scrollTop=0;archive.scrollTop=0;
   };
   tabs.append(button);
  }
  if(history.length&&!student.lesson&&by('feedback-dialog').open)tabs.lastChild.click();
  if(!history.length)past.append(make('p','确认归档后，反馈原文会按时间保存在这里。','hint'));
  return past;
 }

 function show(id,temporary,fromCard=false){
  archive.classList.toggle('from-card',fromCard);
  by('archive-title').textContent=fromCard?'学生主页':'学生档案';
  archive.scrollTop=0;
  search.value='';
  if(!archive.open)archive.showModal();
  async function render(selected){
   const version=++renderVersion;
   nav.replaceChildren();panel.replaceChildren();
   let rows;
   try{rows=entries();}catch{panel.textContent='无法读取本地档案，请检查浏览器存储设置。';return;}
   const list=[...(temporary?[temporary]:[]),...profiles(rows).filter(r=>r.profile!==temporary?.profile)].filter(r=>display(r).toLowerCase().includes(search.value.trim().toLowerCase()));
   const current=list.find(r=>r.profile===selected)||list[0];
   if(!current){
    panel.append(make('h3',rows.length?'没有匹配的学生':'还没有已确认的反馈'),make('p',rows.length?'换个姓名或备注试试。':'在首页勾选同一位学生的签单，生成并修改反馈后，点击「确认归档」。','hint'));return;
   }
   for(const r of list){
    const btn=make('button',display(r));
    btn.setAttribute('aria-pressed',r===current);
    btn.onclick=()=>{render(r.profile);nav.querySelector('[aria-pressed=true]').focus({preventScroll:true});};
    nav.append(btn);
   }
   const history=rows.filter(r=>r.profile===current.profile);
   const count=current.courses?current.courses.length:current.lesson?1:new Set(history.flatMap(r=>r.lessons.map(l=>l.id))).size;
   panel.append(make('h3',display(current)),make('p',count+' 次关联课程 · '+history.length+' 份已确认反馈','hint'));
   const ids=new Set(current.courses?.map(r=>r.id)??(current.lesson?[current.lesson.id]:history.flatMap(r=>r.lessons.map(l=>l.id))));
   const visible=records.filter(r=>ids.has(r.id)&&r.record.studentName.trim()===current.name);
   const loading=make('p','正在读取课程…','hint');panel.append(loading);
   let courses=[];
   try{
    if(visible.length)courses=await SFKRepo.profileLessons(visible.map(r=>r.id));
    if(version!==renderVersion||!archive.open)return;
    courses=courses.filter(r=>ids.has(r.id)&&r.record.studentName?.trim()===current.name);
    if(courses.length!==visible.length)throw Error();
    loading.remove();
   }catch{
    if(version!==renderVersion||!archive.open)return;
    loading.textContent='部分课程无法读取，请返回刷新后重试。下方仍可查看本地反馈。';
   }
   const past=overview(history,{...current,courses});
   history.forEach((r,i)=>{
    const details=make('details'),summary=make('summary');
    details.open=i===0;
    summary.append(make('strong',date(r.at)+' 归档'),make('span',[...new Set(r.lessons.map(l=>l.courseName||'课程'))].join('、')+' · '+r.lessons.length+' 次课','hint'));
    const progress=r.text.match(/^🔸最新进度百分比[：:][ \t]*(\d+(?:\.\d+)?)[%％][ \t]*$/mu);
    if(progress&&Number(progress[1])<=100){
     const project=r.text.match(/^🔸当前项目[：:](.*)$/mu)?.[1].trim()||'项目进度';
     const row=make('div',null,'archive-progress');
     const meter=make('progress');meter.max=100;meter.value=Number(progress[1]);
     meter.setAttribute('aria-label',project);
     row.append(make('span',project),meter,make('strong',progress[1]+'%'));
     summary.append(row);
    }
    const source=r.lessons.map(l=>[l.lessonDate,l.checkIn,l.teacherName].filter(Boolean).join(' ')).filter(Boolean).join(' / ');
    const content=make('div',r.text,'archive-text');
    const copy=make('button','复制反馈');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(r.text);copy.textContent='已复制';}catch{window.getSelection().selectAllChildren(content);copy.textContent='已选中，请手动复制';}};
    details.append(summary,make('p',source,'hint'),content,copy);past.append(details);
   });
   panel.scrollTop=0;
  }
  search.oninput=()=>render();render(id);
 }
 launch.onclick=()=>show();
 const form=make('div');form.id='archive-form';
 form.innerHTML=`<label>归档至<select id="archive-target"></select></label><label>档案备注<input id="archive-note" maxlength="32" placeholder="选填，如班级或方向"></label>
 <button type="button" class="primary" id="archive-save">确认归档</button><p role="status"></p>`;
 by('feedback-result').append(form);
 const target=by('archive-target'),note=by('archive-note'),save=by('archive-save'),message=form.querySelector('p'),body=by('feedback-text');
 const newId='new';
 let previousUpdate;
 let rosterUser;
 function checkUser(){
  const user=window.SFKUser?.current()?.id||'guest';
  if(rosterUser!==user){rosterUser=user;finder.value='';records=[];renderStudents();}
 }
 window.SFKArchive={checkUser,refreshRoster(rows){
  checkUser();
  if(rows.length===records.length&&rows.every((r,i)=>r.id===records[i].id&&r.revision===records[i].revision))return;
  records=rows.map(r=>({id:r.id,revision:r.revision,record:{studentName:r.student_name||'',courseName:r.course_name,lessonDate:r.lesson_date,checkIn:r.check_in}}));
  renderStudents();
 },openCard(r){
  const name=r.student_name.trim();
  try{
   const known=entries().find(e=>e.name===name&&e.lessons.some(l=>l.id===r.id));
   if(known)show(known.profile,null,true);
   else show('lesson:'+r.id,{profile:'lesson:'+r.id,name,note:'未归档',lesson:r},true);
  }catch{by('workspace-status').textContent='无法读取学生档案，请检查本地存储。';}
 },prepare({studentName:name,lessons}){
  if(previousUpdate)body.removeEventListener('input',previousUpdate);
  note.oninput=target.onchange=save.onclick=null;
  const sources=lessons.map(({id,lessonDate,checkIn,courseName,teacherName})=>({id,lessonDate,checkIn,courseName,teacherName}));
  const ids=new Set(sources.map(l=>l.id));
  const owners=rows=>new Set(rows.filter(r=>r.lessons.some(l=>ids.has(l.id))).map(r=>r.profile));
  target.replaceChildren();note.value='';save.disabled=true;message.textContent='';
  let rows;
  try{rows=entries();}catch{message.textContent='无法读取本地档案，草稿仍可复制。';return;}
  const known=owners(rows),matches=profiles(rows).filter(r=>r.name===name);
  if(known.size>1||known.size===1&&!matches.some(r=>known.has(r.profile))){
   message.textContent='签单已关联不同学生或姓名有变，请返回核对。';return;
  }
  if(matches.length&&!known.size)target.add(new Option('请选择同名档案或新建',''));
  for(const r of matches)target.add(new Option(display(r),r.profile));
  if(!known.size)target.add(new Option('新建 · '+name,newId));
  else target.value=[...known][0];
  target.disabled=target.options.length===1;
  function update(){
   note.parentElement.hidden=target.value!==newId;
   note.placeholder=matches.length?'必填，区分同名学生':'选填，如班级或方向';
   save.disabled=!body.value.trim()||!target.value;
   message.textContent='仅存于此浏览器，共用设备可见。再次归档会保留旧版。';
  }
  previousUpdate=update;body.addEventListener('input',update);
  note.oninput=target.onchange=update;update();
  save.onclick=()=>{
   const text=body.value;
   if(!text.trim()||!target.value)return;
   const names=[...text.matchAll(/^\s*(?:🔸)?学生姓名[：:](.*)$/gmu)];
   if(names.some(m=>m[1].trim()!==name)){message.textContent='正文姓名与所选学生不一致，请核对。';return;}
   try{
    const all=entries(),linked=owners(all);
    if([...linked].some(id=>id!==target.value)){message.textContent='课程归属已变化，请重新打开反馈。';return;}
    const fresh=target.value===newId,existing=all.find(r=>r.profile===target.value);
    if(fresh&&all.some(r=>r.name===name&&(!note.value.trim()||r.note===note.value.trim()))){
     message.textContent='请填写不同的备注以区分同名学生，或选择已有档案。';return;
    }
    if(!fresh&&existing?.name!==name){message.textContent='找不到所选档案，请重新打开反馈。';return;}
    const profile=fresh?crypto.randomUUID():existing.profile;
    const duplicate=all.some(r=>r.profile===profile&&r.text===text&&r.lessons.length===ids.size&&r.lessons.every(l=>ids.has(l.id)));
    if(!duplicate){
     const key=prefix+crypto.randomUUID();
     const value=JSON.stringify({profile,name,note:fresh?note.value.trim():existing.note,lessons:sources,text,at:Date.now()});
     localStorage.setItem(key,value);
     if(localStorage.getItem(key)!==value)throw Error();
    }
    if(fresh){target.replaceChildren(new Option(name+(note.value.trim()?' · '+note.value.trim():''),profile));note.parentElement.hidden=true;}
    target.disabled=true;save.disabled=true;
    message.textContent=duplicate?'此版本已归档。':'已保存到本地档案。';
    const open=make('button','查看档案');open.onclick=()=>show(profile);message.append(open);
   }catch{message.textContent='本地保存失败，请检查存储空间。草稿已保留，可先复制。';}
  };
 }};
})();
