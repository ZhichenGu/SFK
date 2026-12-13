/* Teacher dashboard. Repository boundary supports a local preview when the cloud
 * is unconfigured. Cloud records are never copied into the local demo store.
 */
'use strict';
(()=>{
 const cloud=SFKCloud.configured,KEY=window.SFK_CONFIG?.demo?'sfk-demo-v12':'sfk-records-v1',main=document.querySelector('main.layout');
 let active=null,records=[],selection=new Set(),baseline='',busy=false,refreshing=false,teacherNames='';
 const DEFAULTS_KEY='sfk-defaults-v1';
 function readDefaults(){try{const d=JSON.parse(localStorage.getItem(DEFAULTS_KEY)||'null');return d&&typeof d==='object'?d:{};}catch{return{};}}
 function writeDefaults(d){try{localStorage.setItem(DEFAULTS_KEY,JSON.stringify(d));}catch{}}
 function rememberDefaults(courseName,mentor,teacherName){const d=readDefaults();if(courseName)d.courseName=courseName;if(mentor)d.mentor=mentor;if(teacherName)d.teacherName=teacherName;writeDefaults(d);}
 let autosaveTimer=null,autosaving=false,savePromise=null,navigation=0,editingSignature=false;
 const teacherId=()=>window.SFKUser?.current()?.id||null;
 const style=document.createElement('style');style.textContent='.workspace{max-width:1428px;margin:30px auto;padding:0 24px}.workspace-bar,.bulk-bar,.save-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}.workspace-tools{display:grid;grid-template-columns:minmax(160px,1.3fr) minmax(140px,1fr) repeat(2,minmax(140px,.8fr)) repeat(2,minmax(150px,1fr));gap:12px;margin:20px 0}.record-card{background:white;border:1px solid var(--line);border-radius:12px;padding:20px;display:flex;align-items:center;gap:16px;margin-bottom:12px}.record-info{flex:1;min-width:0}.record-info strong{font-size:18px}.record-info p{margin:8px 0 0;color:#69748a;font-size:14px}.record-state{font-size:14px;padding:7px 10px;border-radius:8px;background:#fff2d8;color:#795214;white-space:nowrap}.record-state.signed{background:#e7f5ed;color:#236444}.workspace input[type=checkbox]{width:22px;min-height:22px;accent-color:var(--blue)}.danger{color:#a52626}.save-bar{justify-content:flex-start}.workspace-message{color:#69748a;font-size:14px;line-height:1.7}@media(max-width:850px){.workspace-tools{grid-template-columns:1fr 1fr}.workspace-tools>.filter-field:nth-child(-n+2){grid-column:1/-1}}@media(max-width:600px){.workspace{padding:0 14px;margin-top:20px}.record-card{padding:16px;flex-wrap:wrap}.record-info{flex-basis:60%}.workspace-bar{align-items:flex-start}.record-card button{flex:1}.workspace-tools{gap:10px}}';document.head.append(style);
 const dashboard=document.createElement('main');dashboard.className='workspace';dashboard.id='dashboard';dashboard.innerHTML=`<div class="workspace-bar"><div><h2>学生签单管理</h2><p class="workspace-message" id="storage-description"></p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="primary" id="new-record">新建签单</button><button type="button" id="batch-new">批量新建</button><button type="button" id="ocr-new">课表识别新建</button></div></div>
 <div class="desk"><div class="desk-main">
 <div class="lookup"><div id="status-switch" role="group" aria-label="按签名状态筛选"><button data-state="all">全部签单 <span></span></button><button data-state="pending">待签名 <span></span></button><button data-state="signed">已签名 <span></span></button></div>
 <div class="lookup-actions"><input id="record-search" type="search" aria-label="检索学生姓名" placeholder="搜索学生姓名"><button id="more-filters" type="button" aria-expanded="false" aria-controls="desk-options">筛选</button><div class="desk-view" role="group" aria-label="签单视图"><button data-view="cards" aria-label="卡片" title="卡片" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z"/></svg>卡片</button><button data-view="list" aria-label="列表" title="列表" aria-pressed="true"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 4h16M2 10h16M2 16h16"/></svg>列表</button></div></div></div>
 <div id="desk-options" hidden>
 <div class="desk-filters"> <label class="filter-field" for="teacher-filter"><span>导师</span><select id="teacher-filter" aria-label="导师"><option value="">全部导师</option></select></label> <label class="filter-field" for="date-from"><span>上课日期 · 从</span><input id="date-from" type="date" aria-label="上课日期起始"></label> <label class="filter-field" for="date-to"><span>上课日期 · 至</span><input id="date-to" type="date" aria-label="上课日期截止"></label><label class="filter-field" for="record-order"><span>排列方式</span><select id="record-order" aria-label="排列方式"><option value="date-desc">上课时间 · 最近优先</option><option value="date-asc">上课时间 · 最早优先</option><option value="name">学生姓名 · 拼音排序</option></select></label></div>
 <div class="option-actions">
 <button type="button" id="refresh-list">刷新签名状态</button><button id="clear-filters">清除筛选</button></div></div>
 <div class="bulk-bar"><div class="bulk-selection"><label class="choice"><input id="select-all" type="checkbox">全选</label><span id="selection-count" class="hint"></span></div>
 <div class="bulk-actions" hidden><button type="button" id="batch-download" disabled>下载 ZIP</button><button type="button" id="generate-feedback" disabled>生成反馈</button></div></div>
 <p id="workspace-status" class="workspace-message" role="status"></p><div id="record-list" class="list"></div></div></div>
 <section class="workspace-guide" aria-labelledby="workspace-guide-title">
  <div class="workspace-guide-heading"><h2 id="workspace-guide-title">签单快速上手</h2><p>一名学生用「新建签单」，多名学生一起填用「批量新建」。</p></div>
  <div class="workspace-guide-grid">
   <article class="workspace-guide-card"><div class="workspace-guide-label">一名学生</div><h3>新建签单</h3>
    <div class="workspace-guide-flow" aria-hidden="true"><span>填写课程</span><b>→</b><span>发签名链接</span><b>→</b><span>学生签名</span></div>
    <ol><li><strong>填写课程信息</strong><p>点「新建签单」，填写学生姓名、上课内容与作业，核对时间和导师签名。</p></li><li><strong>生成并发送链接</strong><p>点「生成学生签名链接」，复制链接发给这名学生；未签名是正常的待签状态。</p></li><li><strong>查看签名与下载</strong><p>学生提交后，首页状态会更新为「已签名」。打开签单可预览、下载图片或打印。</p></li></ol>
    <button type="button" id="guide-new-record">开始新建签单 <span aria-hidden="true">→</span></button>
   </article>
   <article class="workspace-guide-card"><div class="workspace-guide-label">多名学生</div><h3>批量新建</h3>
    <div class="workspace-guide-flow" aria-hidden="true"><span>设置默认值</span><b>→</b><span>逐行填写</span><b>→</b><span>分别发链接</span></div>
    <ol><li><strong>设置本批默认信息</strong><p>点「批量新建」，设置课程类型、日期、时间和导师姓名；每一行代表一名学生。</p></li><li><strong>填写每名学生的内容</strong><p>填写姓名、上课内容与作业。某一行时间或课程不同时，点该行「更多」单独修改。</p></li><li><strong>生成并分发链接</strong><p>点「批量保存并生成链接」，将各自的链接发给对应学生。部分失败时保留草稿，可继续重试。</p></li></ol>
    <button type="button" id="guide-batch-new">开始批量新建 <span aria-hidden="true">→</span></button>
   </article>
  </div>
 </section>`;dashboard.hidden=true;main.before(dashboard);
 const guidePage=document.createElement('main');guidePage.id='quickstart-view';guidePage.className='workspace guide-page';guidePage.hidden=true;
 const guideSection=dashboard.querySelector('.workspace-guide'),guideBar=document.createElement('div');guideBar.className='workspace-bar';
 const guideBack=document.createElement('button');guideBack.id='guide-back';guideBack.type='button';guideBack.textContent='← 返回管理';
 guideBar.append(guideSection.querySelector('h2'),guideBack);guidePage.append(guideBar,guideSection);dashboard.after(guidePage);
 style.textContent+=`
 .filter-field{display:flex;flex-direction:column;gap:7px;min-width:0;margin:0;font-weight:400}.filter-field>span{font-size:12px;color:#69748a}.filter-field input,.filter-field select{min-width:0}
 .bulk-selection,.bulk-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.bulk-selection .hint{margin:0}.bulk-bar .choice{font-size:14px}
 .record-info strong,.record-info p{overflow-wrap:anywhere}.record-info p{line-height:1.6}.record-card>input[type=checkbox]{flex-shrink:0}
 .guide-page .workspace-guide{margin:0 0 36px}.guide-page .workspace-bar h2{margin:0}
 .workspace-guide{margin:32px 0 36px}.workspace-guide-heading h2{margin:0 0 8px}.workspace-guide-heading p{margin:0 0 20px;color:#69748a;font-size:14px;line-height:1.7}
 .workspace-guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.workspace-guide-card{display:flex;flex-direction:column;min-width:0;padding:24px;background:white;border:1px solid var(--line);border-radius:14px}
 .workspace-guide-label{font-size:12px;color:#69748a}.workspace-guide-card h3{font-size:19px;margin:6px 0 16px}.workspace-guide-flow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:13px;background:#f5f7ff;border-radius:10px;font-size:12px;color:#3d4f9e}.workspace-guide-flow b{font-weight:400;color:#8d99be}
 .workspace-guide-card ol{margin:20px 0;padding-left:21px;flex:1}.workspace-guide-card li{padding-left:4px;margin-bottom:14px;font-size:14px}.workspace-guide-card li:last-child{margin-bottom:0}.workspace-guide-card li::marker{color:var(--blue);font-weight:600}.workspace-guide-card strong{font-size:14px}.workspace-guide-card p{font-size:13px;line-height:1.75;color:#69748a;margin:5px 0 0}.workspace-guide-card button{align-self:flex-start;font-size:14px}
 @media(min-width:851px) and (max-width:1100px){.workspace-tools{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(max-width:600px){.bulk-bar{gap:12px}.bulk-selection{width:100%;justify-content:space-between}.bulk-actions{width:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.bulk-actions button{min-width:0;font-size:13px;padding:10px 8px}.record-card{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:12px;align-items:center}.record-card>.record-info{grid-column:2;grid-row:1}.record-card>.record-state{grid-column:3;grid-row:1;font-size:12px}.record-card>button{min-width:0;font-size:14px;padding:10px 12px}.record-card>button:not(.danger){grid-column:2}.record-card>.danger{grid-column:3}.workspace-guide-grid{grid-template-columns:1fr;gap:16px}.workspace-guide-card{padding:20px 18px}.workspace-guide{margin-top:28px}}
 `;
 const savebar=document.createElement('div');savebar.className='save-bar';savebar.innerHTML='<button type="button" id="back-workspace">← 返回管理</button><button type="button" id="save-record">保存记录</button><span class="hint" id="save-status" role="status"></span>';form.prepend(savebar);
 function localList(){const rows=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(rows))throw Error('本地记录格式不正确');return rows;}
 const repository=cloud?SFKCloud:{
  async list(teacherId){return localList().filter(r=>!teacherId||r.teacherId===teacherId).map(r=>({id:r.id,student_name:r.record.studentName||'',teacher_name:(r.record.signatures&&r.record.signatures.mentor&&r.record.signatures.mentor.text)||'',lesson_date:r.record.lessonDate,check_in:r.record.checkIn,course_name:r.record.courseName,signed_at:signaturePresent(r.record.signatures.student)?r.updatedAt:null,revision:r.revision||1}));},
  async profileLessons(ids){return localList().filter(r=>ids.includes(r.id));},
  async get(id){const r=localList().find(r=>r.id===id);if(!r)throw Error('没有找到签单');return {...r,revision:r.revision||1,published:false};},
  async save(id,revision,record,teacherId){const rows=localList(),index=rows.findIndex(r=>r.id===id);if(index>=0&&(rows[index].revision||1)!==revision)throw Error('记录已变化，请返回管理页重新打开。');const r={id,revision:revision+1,record,teacherId,updatedAt:new Date().toISOString()};if(index<0)rows.push(r);else rows[index]=r;localStorage.setItem(KEY,JSON.stringify(rows));return r;},
  async remove(id){localStorage.setItem(KEY,JSON.stringify(localList().filter(r=>r.id!==id)));}
 };
 window.SFKRepo=repository;window.SFKBatchDefaults={read:readDefaults,write:writeDefaults,remember:rememberDefaults};
 const snapshot=()=>JSON.stringify(state);
 let stateFilter='all';
 const views=dashboard.querySelectorAll('[data-view]');
 const layoutKey='sfk-desk-layout-v018';
 function setView(btn){
  $('record-list').className=btn.dataset.view;
  for(const other of views)other.setAttribute('aria-pressed',other===btn);
 }
 for(const btn of views)btn.onclick=()=>{
  setView(btn);
  try{localStorage.setItem(layoutKey,btn.dataset.view);}catch{}
 };
 try{if(localStorage.getItem(layoutKey)==='cards')setView(views[0]);}catch{}
 $('clear-filters').onclick=()=>{
  for(const id of ['record-search','teacher-filter','date-from','date-to'])$(id).value='';
  stateFilter='all';selection.clear();drawList();
 };
 const more=$('more-filters');
 more.onclick=()=>{
  const open=more.getAttribute('aria-expanded')!=='true';
  more.setAttribute('aria-expanded',open);
  $('desk-options').hidden=!open;more.textContent=open?'收起':'筛选';if(!open)drawList();
 };
 const switches=dashboard.querySelectorAll('[data-state]');
 for(const btn of switches)btn.onclick=()=>{if(stateFilter===btn.dataset.state)return;stateFilter=btn.dataset.state;selection.clear();drawList();};
 function filtered(ignoreStatus=false){const q=$('record-search').value.trim().toLocaleLowerCase(),t=$('teacher-filter').value,f=ignoreStatus?'all':stateFilter,a=$('date-from').value,b=$('date-to').value,o=$('record-order').value;return records.filter(r=>(r.student_name||'').toLocaleLowerCase().includes(q)&&(!t||(r.teacher_name||'')===t)&&(f==='all'||(f==='signed')===!!r.signed_at)&&(!a||r.lesson_date>=a)&&(!b||r.lesson_date<=b)).sort((a,b)=>o==='name'?(a.student_name||'').localeCompare(b.student_name||'','zh-CN'):((a.lesson_date+' '+a.check_in).localeCompare(b.lesson_date+' '+b.check_in))*(o==='date-desc'?-1:1));}
 function count(){const rows=filtered();dashboard.querySelector('.bulk-actions').hidden=!selection.size;$('selection-count').textContent=selection.size?'已选 '+selection.size+' 份':'勾选后可生成反馈或下载';$('batch-download').disabled=!selection.size||busy;$('generate-feedback').disabled=!selection.size||busy;$('select-all').checked=rows.length>0&&rows.every(r=>selection.has(r.id));$('select-all').indeterminate=rows.some(r=>selection.has(r.id))&&!$('select-all').checked;}
 function drawList(){
  if(more.getAttribute('aria-expanded')==='false'){
   const n=['teacher-filter','date-from','date-to'].filter(id=>$(id).value).length;
   more.textContent=n?'筛选 · '+n:'筛选';
  }
  const matches=filtered(true),signed=matches.filter(r=>r.signed_at).length;
  const counts={all:matches.length,pending:matches.length-signed,signed};
  for(const btn of switches){btn.setAttribute('aria-pressed',btn.dataset.state===stateFilter);btn.querySelector('span').textContent=counts[btn.dataset.state];}
  $('clear-filters').disabled=stateFilter==='all'&&!['record-search','teacher-filter','date-from','date-to'].some(id=>$(id).value);
  const list=$('record-list');list.replaceChildren();const rows=filtered();if(!rows.length){const p=document.createElement('p');p.className='section';p.textContent='没有符合条件的签单，可新建签单或调整筛选条件。';list.append(p);}for(const r of rows){const card=document.createElement('article');card.className='record-card';const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=selection.has(r.id);checkbox.setAttribute('aria-label','选择 '+(r.student_name||'未命名学生')+' '+r.lesson_date);checkbox.onchange=()=>{checkbox.checked?selection.add(r.id):selection.delete(r.id);count();};const info=document.createElement('div');info.className='record-info';const name=document.createElement('strong');name.textContent=r.student_name||'未填写学生姓名';const desc=document.createElement('p');for(const value of [r.course_name,[r.lesson_date,r.check_in].filter(Boolean).join(' · ')]){const part=document.createElement('span');part.textContent=value||'—';desc.append(part);}if(window.SFKArchive&&r.student_name?.trim()){
 const profile=document.createElement('button');profile.type='button';profile.className='profile-link';
 profile.setAttribute('aria-label','查看学生主页 '+r.student_name);profile.append(name);info.append(profile);
 card.classList.add('with-profile');
 card.onclick=e=>{if(!e.target.closest('button,input'))profile.click();};
 profile.onclick=()=>SFKArchive.openCard(r);
 }else info.append(name);
 info.append(desc);const mentor=document.createElement('span');mentor.className='row-mentor';mentor.textContent=r.teacher_name?'导师 · '+r.teacher_name:'';info.append(mentor);const status=document.createElement('span');status.className='record-state'+(r.signed_at?' signed':'');status.textContent=r.signed_at?'已签名':'待签名';const open=document.createElement('button');open.type='button';open.textContent=r.signed_at?'查看签单':'继续填写';open.onclick=()=>openRecord(r.id);const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='删除';remove.onclick=async()=>{if(!confirm('删除 '+(r.student_name||'未命名学生')+' · '+r.lesson_date+' 的签单？\n记录和签名将永久删除，已有签名链接失效。'))return;remove.disabled=true;try{await repository.remove(r.id);selection.delete(r.id);await refresh();$('workspace-status').textContent='签单已删除。';}catch(e){$('workspace-status').textContent=e.message;remove.disabled=false;}};card.append(checkbox,info,status,open,remove);list.append(card);}count();}
 async function refresh(force=false){
  if(refreshing||(!force&&(busy||savePromise)))return;
  refreshing=true;const user=teacherId(),route=navigation;
  try{
   const latest=await repository.list(user);
   if(user!==teacherId()||route!==navigation)return;
   records=latest;window.SFKArchive?.refreshRoster?.(records);const tsel=$('teacher-filter'),cur=tsel.value,names=[...new Set(records.map(r=>(r.teacher_name||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')),key=names.join('\u0001');
   if(key!==teacherNames){teacherNames=key;tsel.replaceChildren(new Option('全部导师',''),...names.map(n=>new Option(n,n)));}tsel.value=names.includes(cur)?cur:'';
   selection=new Set([...selection].filter(id=>records.some(r=>r.id===id)));drawList();
   const target=active,meta=target&&records.find(r=>r.id===target.id);
   if(target&&!main.hidden&&!savePromise&&meta&&meta.revision!==target.revision){
    if(snapshot()!==baseline)saveStatus('云端已有更新；请重新打开记录核对，当前内容尚未保存。');
    else{const before=snapshot(),current=await repository.get(target.id);
     if(active===target&&route===navigation&&!main.hidden&&!savePromise&&snapshot()===before){SFKEditor.load(current.record);active=current;baseline=snapshot();saveStatus('学生签名 / 云端记录已更新');}
    }
   }
  }catch(e){$('workspace-status').textContent='刷新失败：'+e.message;}finally{refreshing=false;}
 }
 function setTeacherState(){$('new-record').disabled=false;const u=window.SFKUser&&SFKUser.current();const who=u?('当前：'+u.name+' · 只看自己的签单'):'访客模式 · 可查看全部签单';$('storage-description').textContent=(cloud?'云端保存':'本地预览')+' · '+who;}
 async function showDashboard(){if(!await beforeNavigate())return;navigation++;clearTimeout(autosaveTimer);active=null;guidePage.hidden=true;main.hidden=true;dashboard.hidden=false;if(window.SFKBatch&&SFKBatch.view)SFKBatch.view.hidden=true;if(window.SFKUser&&SFKUser.view)SFKUser.view.hidden=true;if(window.SFKOCR&&SFKOCR.view)SFKOCR.view.hidden=true;history.replaceState(null,'',location.pathname+location.search);document.querySelector('h1').textContent='教学工作台';setTeacherState();window.SFKArchive?.checkUser();await refresh(true);window.scrollTo(0,0);}
 async function openRecord(id){if(busy||!await beforeNavigate())return;const route=++navigation;try{guidePage.hidden=true;if(window.SFKBatch&&SFKBatch.view)SFKBatch.view.hidden=true;if(window.SFKOCR&&SFKOCR.view)SFKOCR.view.hidden=true;const opened=id?await repository.get(id):(function(){const rec={...initialRecord(),studentName:''};const d=readDefaults();const u=window.SFKUser&&SFKUser.current();if(d.courseName)rec.courseName=d.courseName;if(u){rec.teacherName=u.name;rec.signatures.mentor={mode:'text',text:u.name,image:null,strokes:[],loading:false,revision:0};}else{if(d.mentor)rec.signatures.mentor=d.mentor;if(d.teacherName)rec.teacherName=d.teacherName;}return {id:crypto.randomUUID(),revision:0,record:rec};})();if(route!==navigation)return;active=opened;SFKEditor.load(active.record);baseline=snapshot();dashboard.hidden=true;main.hidden=false;$('share-result').hidden=true;$('share-status').textContent='';$('save-status').textContent=active.revision?'已载入保存的记录':'新签单';document.querySelector('h1').textContent='学生上课签单';history.replaceState(null,'','#edit='+active.id);window.scrollTo(0,0);}catch(e){$('workspace-status').textContent=e.message;}}
 function acceptSaved(target,result,before){
  if(active!==target)return;
  Object.assign(target,result);delete target.pendingSave;
  rememberDefaults(result.record.courseName,teacherId()?null:(signaturePresent(result.record.signatures.mentor)?result.record.signatures.mentor:null),teacherId()?null:result.record.teacherName);
  if(before===snapshot()){SFKEditor.load(result.record);baseline=snapshot();saveStatus(cloud?'已保存 · 云端':'已保存 · 本机');}
  else{baseline=before;saveStatus('此前内容已保存，当前修改未保存');}
 }
 async function reconcileSave(target){
  const pending=target.pendingSave;if(!pending)return;
  let latest;
  try{latest=await repository.get(target.id);}catch(e){
   if(pending.revision===0&&/^(没有找到这份签单。|没有找到签单)$/.test(e.message)){delete target.pendingSave;return;}
   throw Error('无法确认上次保存结果：'+e.message);
  }
  if(latest.revision===pending.revision){delete target.pendingSave;return;}
  const normalized=r=>JSON.stringify(SFKCloud.cleanRecord(r));
  let expected=pending.record;
  // The save RPC clears the student's old signature when a signed lesson changes.
  if(target.signed_at){expected=JSON.parse(JSON.stringify(expected));expected.signatures.student=blankSignature();}
  if(latest.revision===pending.revision+1&&(normalized(latest.record)===normalized(pending.record)||normalized(latest.record)===normalized(expected))){
   acceptSaved(target,latest,pending.before);return;
  }
  throw Error('记录已被更新，请核对云端内容，不能覆盖重试。');
 }
 function save(){
  if(savePromise)return savePromise;
  if(!active)return Promise.reject(Error('请先打开签单。'));
  if(active.revision&&!active.pendingSave&&snapshot()===baseline)return Promise.resolve(active);
  const target=active,user=teacherId();saveStatus('保存中…');
  savePromise=(async()=>{
   try{
    await reconcileSave(target);
    if(target.revision&&snapshot()===baseline)return target;
    const before=snapshot(),input=JSON.parse(before),record=await SFKCloud.compactRecord(input);
    record.teacherName=(input.teacherName||'').trim()||(record.signatures.mentor.text||'').trim();
    target.pendingSave={revision:target.revision,record,before};
    const result=await repository.save(target.id,target.revision,record,user);
    result.published=!!target.published;acceptSaved(target,result,before);return target;
   }catch(e){if(active===target)saveStatus('保存失败：'+e.message);throw e;}
  })().finally(()=>{savePromise=null;});
  return savePromise;
 }
 async function beforeNavigate(){
  if(busy||window.SFKBatch?.isBusy?.()||window.SFKOCR?.isBusy?.()){saveStatus('操作进行中，请完成后再切换。');return false;}
  clearTimeout(autosaveTimer);
  try{
   if(savePromise)await savePromise;
   if(active&&!main.hidden&&snapshot()!==baseline)await save();
   if(active&&!main.hidden&&snapshot()!==baseline)throw Error('保存期间又有修改，请稍后再切换。');
   navigation++; // Invalidate any record-open or polling response started before this navigation.
   return true;
  }catch(e){saveStatus('暂未切换：'+e.message);return false;}
 }
 window.SFKGuide={view:guidePage,async show(){
  if(!await beforeNavigate())return;
  main.hidden=true;dashboard.hidden=true;
  for(const section of [window.SFKBatch?.view,window.SFKOCR?.view,window.SFKUser?.view])if(section)section.hidden=true;
  guidePage.hidden=false;history.replaceState(null,'',new URL('#guide',location.href).href);document.querySelector('h1').textContent='教学工作台';window.scrollTo(0,0);
 }};
 window.SFKBeforeNavigate=beforeNavigate;
 async function action(fn){if(busy)return;busy=true;$('save-record').disabled=true;$('generate-share').disabled=true;try{if(savePromise)await savePromise;await fn();}catch(e){$('share-status').textContent=e.message;}finally{busy=false;$('save-record').disabled=false;$('generate-share').disabled=false;count();}}
 $('save-record').onclick=()=>action(save);
 $('back-workspace').onclick=()=>showDashboard();
 $('new-record').onclick=()=>openRecord(null);
 $('guide-back').onclick=()=>$('home-link').click();
 $('guide-new-record').onclick=()=>$('new-record').click();
 $('guide-batch-new').onclick=()=>$('batch-new').click();
 $('generate-share').onclick=()=>action(async()=>{if(!cloud)throw Error('当前是本地预览，请先配置 Supabase 后生成学生签名链接。');render();const {errors,missing}=validateExport();if(errors.length)throw Error(errors.join('；'));if(!state.studentName.trim())throw Error('请填写学生姓名，方便签名后查找记录。');const result=await save();const share=await SFKCloud.publish(result.id);if(active?.id!==result.id)return;active.published=true;const base=new URL(SFK_CONFIG.siteUrl);if(base.protocol!=='https:')throw Error('请在 config.js 配置学生可访问的 HTTPS 网站地址。');base.hash='request='+share.token;base.search='';$('share-url').value=base.href;$('open-share').href=base.href;$('share-result').hidden=false;$('share-status').textContent='签名链接已生成，可复制发给学生。'+(missing.filter(s=>s!=='学生签名').length?'未填字段已保留为空。':'');});
 form.addEventListener('input',()=>{$('share-result').hidden=true;});form.addEventListener('change',()=>{$('share-result').hidden=true;});
 for(const id of ['record-search','teacher-filter','date-from','date-to','record-order'])$(id).addEventListener('input',()=>{selection.clear();drawList();});
 $('select-all').onchange=()=>{for(const r of filtered())$('select-all').checked?selection.add(r.id):selection.delete(r.id);drawList();};
 $('refresh-list').onclick=refresh;
 $('generate-feedback').onclick=async()=>{
  if(busy||!selection.size)return;
  const selected=[...selection];
  if(new Set(records.filter(r=>selection.has(r.id)).map(r=>(r.student_name||'').trim())).size>1){$('workspace-status').textContent='请只勾选同一位学生的签单，可先搜索学生姓名再选择课程。';return;}
  if(selected.length>20){$('workspace-status').textContent='每次最多选择20份课程签单，请减少勾选数量。';return;}busy=true;count();
  $('workspace-status').textContent='正在读取所选课程内容…';
  try{
   const rows=[];
   for(const id of selected)rows.push(await repository.get(id));
   SFKFeedback.open(rows);
   $('workspace-status').textContent='';
  }catch(e){$('workspace-status').textContent='反馈生成失败：'+e.message;}
  finally{busy=false;count();}
 };
 $('batch-download').onclick=async()=>{if(busy)return;busy=true;count();$('new-record').disabled=true;const selected=[...selection],files=[],failures=[];try{for(let i=0;i<selected.length;i++){const id=selected[i];$('workspace-status').textContent='正在生成 '+(i+1)+' / '+selected.length+' 份图片…';try{const r=await repository.get(id);const blob=await SFKExports.png(r.record);const label=(r.record.studentName||'未命名学生')+'_'+r.record.lessonDate+'_'+id.slice(0,8)+'.png';files.push({name:label.replace(/[\\/:*?"<>|]/g,'_'),data:new Uint8Array(await blob.arrayBuffer())});}catch(e){const meta=records.find(r=>r.id===id);failures.push((meta?.student_name||id)+'：'+e.message);}}if(files.length){SFKExports.download(SFKExports.zip(files),'学生签单_'+dateLocal(new Date())+'.zip');$('workspace-status').textContent='已打包 '+files.length+' 份 PNG。'+(failures.length?' 未导出：'+failures.join('；'):'');}else $('workspace-status').textContent='未生成图片：'+failures.join('；');}catch(e){$('workspace-status').textContent='下载失败：'+e.message;}finally{busy=false;$('new-record').disabled=false;count();}};
 window.addEventListener('storage',e=>{if(!cloud&&e.key===KEY)refresh();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 if(location.hash.startsWith('#request=')){dashboard.hidden=true;savebar.hidden=true;SFKEditor.studentRoute(location.hash.slice(9));}
 else{window.SFKHasUnsavedChanges=()=>!!active&&snapshot()!==baseline;window.SFKShowDashboard=showDashboard;setInterval(()=>{if(!document.hidden&&window.SFKUser&&SFKUser.isActive())refresh();},15000);}
 $('batch-new').onclick=async()=>{if(await beforeNavigate()){guidePage.hidden=true;window.SFKBatch?.show();}};
 $('ocr-new').onclick=async()=>{if(await beforeNavigate()){guidePage.hidden=true;window.SFKOCR?.show();}};
 form.addEventListener('signature-edit-start',()=>{editingSignature=true;clearTimeout(autosaveTimer);});
 form.addEventListener('signature-change',()=>{editingSignature=false;scheduleAutosave();});
 form.addEventListener('input',scheduleAutosave);form.addEventListener('change',scheduleAutosave);
 function saveStatus(t){$('save-status').textContent=t;}
 function scheduleAutosave(){if(!active||main.hidden||active.signed_at||active.published)return;if(snapshot()!==baseline)saveStatus('未保存');clearTimeout(autosaveTimer);autosaveTimer=setTimeout(runAutosave,2000);}
 async function runAutosave(){if(busy||autosaving||editingSignature||!active||main.hidden||active.signed_at||active.published)return;if(snapshot()===baseline)return;autosaving=true;let saved=false;try{await save();saved=true;}catch(e){}finally{autosaving=false;if(saved&&active&&!main.hidden&&snapshot()!==baseline)scheduleAutosave();}}
 })();
