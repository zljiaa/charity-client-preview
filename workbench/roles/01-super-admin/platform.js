'use strict';
// Extends the existing organization, order, approval and platform service pages.
const platformRoles={super:{name:'系统超级管理员',routes:['overview','approvals','applications','merchants','foundations','associations','universities','content','beneficiaries','home','accounts','agreements','logs'],types:['商家','基金会','商协会','高校']},merchant:{name:'系统商家管理员',routes:['overview','approvals','applications','merchants','home','logs'],types:['商家']},foundation:{name:'系统基金会管理员',routes:['overview','approvals','applications','foundations','content','beneficiaries','logs'],types:['基金会']},association:{name:'系统商协会管理员',routes:['overview','approvals','applications','associations','logs'],types:['商协会']},university:{name:'系统高校管理员',routes:['overview','approvals','applications','universities','logs'],types:['高校']}};
const platformMenus=[['overview','工作概览','grid'],['approvals','审批中心','check'],['applications','我的申请','file'],['merchants','商家管理','shop'],['foundations','基金会管理','leaf'],['associations','商协会管理','org'],['universities','高校管理','org'],['content','项目与活动','leaf'],['beneficiaries','受助者管理','people'],['home','平台运营','image'],['accounts','账号管理','people'],['agreements','平台协议','file'],['logs','操作记录','clock']];
navs.splice(0,navs.length,...platformMenus);
const platformStorage='shanji-platform-workbench-v1';
const platform={role:'super',kind:'项目',item:'',edit:false,form:null,filter:{},period:7,preview:false};
const platformNow=()=>new Date().toLocaleString('sv-SE').slice(0,16);
const platformTitle=k=>k==='项目'?'公益项目':k;
const platformAllowed=()=>platformRoles[platform.role];
const platformCanCreate=()=>platformAllowed().routes.includes('content');
const platformCanOrg=id=>!id||platformAllowed().types.includes(org(id)?.type);
const platformReviewAllowed=r=>platformCanOrg(r.org)&&r.stage!=='商协会初审';
const platformDataset={projects,projectItems,reviews,logs,orgs,accounts,banners,agreements};
try{const saved=JSON.parse(localStorage.getItem(platformStorage)||'null');if(saved&&saved.version===1)for(const [key,arr] of Object.entries(platformDataset)){if(Array.isArray(saved[key]))arr.splice(0,arr.length,...saved[key]);}}catch(e){/* Fresh demonstration if storage is unavailable. */}
function platformSave(){try{localStorage.setItem(platformStorage,JSON.stringify({version:1,...platformDataset}));return true;}catch(e){return false;}}
function platformScopeRows(){return orders.filter(o=>platform.role==='super'||platform.role==='merchant'||platform.role==='foundation'&&products.some(p=>p.id===o.product&&projects.some(j=>j.id===p.project))||platform.role==='association'&&org(o.org)?.invite==='向善企业商会'||platform.role==='university'&&o.fund>0);}
function platformSyncUrl(replace=false){const q=new URLSearchParams();q.set('view',state.route);q.set('role',platform.role);if(state.entity)q.set('org',state.entity);if(state.tab!=='基本资料')q.set('tab',state.tab);if(state.project)q.set('project',state.project);if((state.route==='content'||state.route==='foundations'&&state.tab==='项目管理')){q.set('kind',platform.kind);q.set('foundation',platform.foundation||'F001');for(const [key,value] of Object.entries(platform.foundationRoute||{}))if(value)q.set(key,value);if(platform.edit)q.set('edit','1');}const url=location.pathname+'?'+q;if(location.search!=='?'+q)history[replace?'replaceState':'pushState']({},'',url);}
function platformReadUrl(){const q=new URLSearchParams(location.search);platform.role=platformRoles[q.get('role')]?q.get('role'):'super';state.route=platformAllowed().routes.includes(q.get('view'))?q.get('view'):'overview';state.entity=platformCanOrg(q.get('org'))?q.get('org')||'':'';state.tab=q.get('tab')||'基本资料';const selectedShop=shops.find(s=>s.org===state.entity&&s.id===q.get('shop'))||shops.find(s=>s.org===state.entity);state.shop=selectedShop?.id||'';state.shopTab=['店铺资料','资质信息','客服配置','商品管理','订单管理'].includes(q.get('shopTab'))?q.get('shopTab'):'店铺资料';state.project=q.get('project')||'';platform.kind=['项目','项目活动','公益行动'].includes(q.get('kind'))?q.get('kind'):'项目';platform.foundation=q.get('foundation')||'F001';platform.foundationRoute=Object.fromEntries(['project','activity','section','application'].map(k=>[k,q.get(k)||'']));platform.edit=q.get('edit')==='1';}
const platformOldContent=content,platformOldRender=render,platformOldRecord=record,platformOldReview=openReview,platformOldDecision=decision,platformOldProjects=foundationProjects;
content=function(){if(state.route==='beneficiaries'&&platformAllowed().routes.includes('beneficiaries'))return window.Beneficiaries.workbench('',{canReview:['super','foundation'].includes(platform.role),reviewer:'平台管理员',reviewerRole:platformAllowed().name});if(state.route==='overview')return platformOverview();if(state.route==='content')return platformContentList();if(state.route==='approvals')return platformApprovals();if(state.route==='applications')return platformApplications();if(state.route==='logs')return platformLogs();return platformOldContent();};
record=function(object,operation,orgId='',result='成功',project=''){platformOldRecord(object,operation,orgId,result,project);logs[0].who='平台管理员';logs[0].role=platformAllowed().name;platformSave();};
render=function(){if(!platformAllowed().routes.includes(state.route)){state.route='overview';state.entity='';platform.item='';platform.edit=false;}platformRefreshFoundation();platformOldRender();document.body.classList.add('platform');document.title='善集平台管理工作台';$('.brand-title').textContent='善集';$('.brand-sub').textContent='PLATFORM WORKSPACE';$('.scope').innerHTML='<div class="platform-scope-title">平台管理工作台</div><div class="tiny muted">'+esc(platformAllowed().name)+'</div>';$('.sidebar-foot').innerHTML='<span>SHANJI · 平台管理</span>'+icon('shield');$('.admin-pill').textContent=platformAllowed().name;$('.footer-note').innerHTML=icon('shield')+'善集 · 平台管理工作台<span class="spacer"></span>交互原型 · 示例数据';const n=$('.sidebar nav');n.innerHTML=[['工作事务',['overview','approvals','applications']],['组织与业务',['merchants','foundations','associations','universities','content','beneficiaries']],['平台管理',['home','accounts','agreements','logs']]].map(([label,keys])=>{const rows=platformMenus.filter(m=>keys.includes(m[0])&&platformAllowed().routes.includes(m[0]));return rows.length?'<div class="nav-label">'+label+'</div>'+rows.map(m=>action(icon(m[2])+'<span>'+m[1]+'</span>'+(m[0]==='approvals'?'<span class="count">'+reviews.filter(r=>r.status==='待审批'&&platformReviewAllowed(r)).length+'</span>':''),'nav',m[0],'nav-item'+(state.route===m[0]?' active':''))).join(''):'';}).join('');const selected=n.querySelector('.active');if(selected)selected.setAttribute('aria-current','page');const role=document.createElement('label');role.className='platform-role';role.innerHTML='<span>演示角色</span><select aria-label="演示角色">'+Object.entries(platformRoles).map(([id,r])=>'<option value="'+id+'"'+(id===platform.role?' selected':'')+'>'+r.name+'</option>').join('')+'</select>';$('.topbar').insertBefore(role,$('.account'));document.querySelectorAll('.eyebrow,.head-side').forEach(el=>el.remove());document.querySelectorAll('[data-action="org-admin"]').forEach(el=>{if(!platformCanOrg(el.dataset.id))el.remove();});platformSyncUrl();};
const platformOldShopPanel=shopPanel;
const platformOldSettlement=settlement;
settlement=function(...args){
 const back=state.orderReturn&&['分账','分账数据'].includes(state.tab)?action(icon('arrow')+'返回来源列表','return-order-source','','back'):'';
 return back+platformOldSettlement(...args);
};
shopPanel=function(owner){
 const list=shops.filter(s=>s.org===owner.id);if(!list.length)return empty('当前商家暂无已开通店铺。');
 const prior={shop:state.shop,shopTab:state.shopTab};
 try{return '<div class="platform-shop-information">'+list.map(shop=>{
  state.shop=shop.id;
  const sections=['店铺资料','资质信息','客服配置'].map(tab=>{
   state.shopTab=tab;const fragment=document.createElement('template');fragment.innerHTML=platformOldShopPanel(owner);
   const content=fragment.content.querySelector('.shop-content');
   content.querySelectorAll('.shop-title,.tabs,.section-title').forEach(el=>el.remove());
   return '<section class="platform-shop-section" data-shop-section="'+tab+'"><h3 class="section-title">'+tab+'</h3>'+content.innerHTML+'</section>';
  }).join('');
  return '<article class="platform-shop-info" data-shop-id="'+esc(shop.id)+'"><div class="shop-title">'+icon('shop')+'<h2>'+esc(shop.name)+'</h2>'+badge(shop.status)+'<span class="muted tiny">'+esc(shop.code)+'</span></div>'+sections+'</article>';
 }).join('')+'</div>';}finally{Object.assign(state,prior);}
};
function platformHeader(title,desc,buttons=''){return header(title,desc,buttons);}
function platformOverview(){const scope=orgs.filter(o=>platformCanOrg(o.id)),pending=reviews.filter(r=>r.status==='待审批'&&platformReviewAllowed(r)),rows=platformScopeRows();const total=rows.reduce((s,r)=>s+r.paid,0),fund=rows.reduce((s,r)=>s+(Number(r.fundSettled)||0),0);return platformHeader('工作概览','查看授权范围内的业务进展，处理申请与平台事务。')+'<div class="stats">'+stat('入驻组织',scope.filter(o=>o.status==='已入驻').length,'授权范围内的四类组织')+stat('待审批申请',pending.length,'按组织类型与当前环节处理',true)+stat('订单实付金额',money(total),'授权订单的商品实付合计')+stat('公益款已到账',money(fund),'按订单公益款到账记录统计')+'</div><div class="platform-overview-grid"><section class="card"><div class="card-head"><h2>优先处理</h2>'+action('查看全部','platform-nav','approvals','link')+'</div>'+table(['申请事项','所属组织','当前环节','操作'],pending.slice(0,5).map(r=>tr([action(esc(r.title),'review',r.id,'link')+'<small>'+r.type+' · '+r.version+'</small>',esc(org(r.org)?.name),badge(r.stage),action('查看申请','review',r.id,'link')])))+'</section><section class="card"><div class="card-head"><h2>快捷入口</h2></div><div class="platform-shortcuts">'+platformMenus.filter(m=>['merchants','foundations','associations','universities','accounts','home'].includes(m[0])&&platformAllowed().routes.includes(m[0])).map(m=>action(icon(m[2])+'<span>'+m[1]+'</span>','platform-nav',m[0],'platform-shortcut')).join('')+'</div>'+(platformCanCreate()?'<div class="platform-create-block"><h3>发起公益内容</h3><div class="flex wrap">'+['项目','项目活动','公益行动'].map(k=>action(icon('plus')+'新建'+platformTitle(k),'platform-new',k,'btn'+(k==='项目'?' primary':''))).join('')+'</div><p>选择主办基金会，创建内容并提交发布审批。</p></div>':'')+'</section></div><section class="card"><div class="card-head"><h2>订单实付趋势</h2><div class="platform-period">'+[7,30].map(d=>action('最近 '+d+' 天','platform-period',d,d===platform.period?'active':'')).join('')+'</div></div>'+platformTrend(rows)+'</section><section class="card"><div class="card-head"><h2>最近操作</h2>'+action('查看记录','platform-nav','logs','link')+'</div>'+logTable(logs.filter(l=>platformCanOrg(l.org)).slice(0,4))+'</section>';}
function platformTrend(rows){const n=platform.period,now=new Date(),points=Array.from({length:n},(_,i)=>{const d=new Date(now);d.setDate(d.getDate()-n+i+1);const key=d.toLocaleDateString('sv-SE');return {date:key,value:rows.filter(r=>r.date.slice(0,10)===key).reduce((s,r)=>s+r.paid,0)};});const max=Math.max(100,...points.map(p=>p.value)),x=i=>72+i*948/(n-1),y=v=>192-v/max*148;return '<div class="platform-chart"><svg viewBox="0 0 1080 248" role="img" aria-label="最近 '+n+' 天订单实付金额折线图">'+[0,.5,1].map(v=>'<path class="chart-grid" d="M72 '+y(max*v)+'H1020"/><text x="56" y="'+(y(max*v)+4)+'" text-anchor="end">'+money(max*v)+'</text>').join('')+'<path class="chart-fill" d="M72 192 '+points.map((p,i)=>'L'+x(i)+' '+y(p.value)).join(' ')+' L1020 192Z"/><polyline class="chart-line" points="'+points.map((p,i)=>x(i)+','+y(p.value)).join(' ')+'"/>'+points.map((p,i)=>'<circle cx="'+x(i)+'" cy="'+y(p.value)+'" r="3" class="chart-point"><title>'+p.date+'：'+money(p.value)+'</title></circle>'+((i===0||i===n-1||i%Math.ceil(n/6)===0)?'<text x="'+x(i)+'" y="224" text-anchor="middle">'+p.date.slice(5)+'</text>':'')).join('')+'</svg><p>按订单支付时间汇总商品实付金额，单位：元。</p></div>';}
function platformApplications(){const rows=reviews.filter(r=>r.submitter==='平台管理员'&&platformCanOrg(r.org));return platformHeader('我的申请','查看本人发起的项目、活动和行动申请及审批结果。')+'<section class="card">'+table(['申请事项','类型','所属组织','状态','提交时间','操作'],rows.map(r=>tr([esc(r.title),esc(r.type),esc(org(r.org)?.name),badge(r.status),r.date,action('查看申请','review',r.id,'link')+(r.status==='待审批'?action('撤回','platform-withdraw',r.id,'link'):'') ])))+pager(rows.length)+'</section>';}
function platformApprovals(){const f=currentFilters(),rows=reviews.filter(r=>platformReviewAllowed(r)&&(state.approvalTab==='待审批'?r.status==='待审批':r.status!=='待审批')&&basicMatch({...r,orgName:org(r.org)?.name},f.q)&&(!f.type||r.type===f.type));return platformHeader('审批中心','按组织类型、申请内容和审批环节处理业务申请。')+'<section class="card">'+tabs(['待审批','已处理'],state.approvalTab,'approval-tab')+filterForm(selectField('申请类型','type',[...new Set(reviews.filter(platformReviewAllowed).map(r=>r.type))],f.type))+table(['申请事项','所属组织','申请类型','状态 / 环节','提交时间','操作'],rows.map(r=>tr([action(esc(r.title),'review',r.id,'link')+'<small>'+r.id+' · '+r.version+'</small>',esc(org(r.org)?.name),esc(r.type),badge(r.status)+'<small>'+esc(r.stage)+'</small>',esc(r.date),action('查看并审批','review',r.id,'link')])))+pager(rows.length)+'</section>';}
function platformLogs(){const f=currentFilters(),rows=logs.filter(l=>platformCanOrg(l.org)&&basicMatch(l,f.q));return platformHeader('操作记录','查询授权业务的操作人、执行身份、对象和处理结果。')+'<section class="card">'+filterForm()+logTable(rows)+pager(rows.length)+'</section>';}
function platformGo(route){state.route=route;state.entity='';state.tab='基本资料';state.project='';state.order='';platform.item='';platform.edit=false;platform.form=null;closeOverlay();render();window.scrollTo(0,0);}
const foundationData=window.WorkbenchData,foundationStorage='shanxing-content-edits-v1';
const foundationPage=kind=>({'项目':'projects','项目活动':'activities','公益行动':'actions'})[kind]||'projects';
const foundationKind=page=>({projects:'项目',activities:'项目活动',actions:'公益行动'})[page]||'项目';
function platformFoundationOptions(){return foundationData.organizations.filter(o=>o.role==='foundation'&&o.status==='已入驻');}
function platformContentList(scope=''){
 if(!platformCanCreate())return '';
 const orgId=platformFoundationOptions().some(o=>o.id===(scope||platform.foundation))?(scope||platform.foundation):platformFoundationOptions()[0]?.id;
 platform.foundation=orgId;
 const q=new URLSearchParams({systemRole:platform.role,view:foundationPage(platform.kind),org:orgId,demoAccount:'system-platform'});
 for(const [key,value] of Object.entries(platform.foundationRoute||{}))if(value)q.set(key,value);
 if(platform.edit)q.set('edit','1');
 return '<section class="platform-foundation-host"><div class="platform-foundation-toolbar">'+tabs(['项目','项目活动','公益行动'],platform.kind,'platform-kind')+(scope?'<span class="muted">'+esc(foundationData.organizations.find(o=>o.id===orgId)?.name)+'</span>':'<label class="field">主办基金会<select id="platform-foundation-org" aria-label="主办基金会">'+platformFoundationOptions().map(o=>'<option value="'+o.id+'"'+(o.id===orgId?' selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label>')+'</div><iframe id="platform-foundation-frame" title="基金会项目、项目活动与公益行动管理" src="foundation-content.html?'+esc(q)+'"></iframe></section>';
}
foundationProjects=function(o){return platformCanCreate()?platformContentList(o.id):platformOldProjects(o);};
function platformRefreshFoundation(){
 let saved;try{saved=JSON.parse(sessionStorage.getItem(foundationStorage)||'null');}catch{}
 if(saved?.version===1)for(const key of ['projects','activities','applications'])for(const patch of saved[key]||[]){const item=foundationData[key].find(p=>p.id===patch.id);if(item)Object.assign(item,patch);else foundationData[key].unshift({...patch});}
 // Previous standalone content fixtures are superseded by the shared foundation data.
 for(let i=reviews.length-1;i>=0;i--)if(reviews[i].source==='foundation-content'||/^PL/.test(reviews[i].objectId||''))reviews.splice(i,1);
 for(const a of foundationData.applications.filter(a=>/^(项目资料|项目活动|公益行动)/.test(a.type)&&a.status!=='已替代'))reviews.push({id:a.id,type:a.type,kind:a.object.startsWith('J')?'项目':foundationData.activities.find(x=>x.id===a.object)?.kind||'项目活动',title:a.title,org:a.org,objectId:a.object,version:'v'+a.version,stage:a.stage,status:a.status,date:a.date,submitter:a.who,snapshot:a.snapshot,source:'foundation-content'});
}
function platformWriteFoundation(application,status,reason=''){
 let saved;try{saved=JSON.parse(sessionStorage.getItem(foundationStorage)||'null')||{version:1};}catch{saved={version:1};}
 const next={...application,status,stage:status==='已撤回'?'已撤回':'已处理',reason,date:platformNow(),approvalNodes:[{name:'系统基金会管理员审批',status,time:platformNow(),operator:'平台管理员',reason}]};
 const item=foundationData.projects.find(p=>p.id===application.object)||foundationData.activities.find(p=>p.id===application.object);
 const collection=application.object.startsWith('J')?'projects':'activities';
 const patch=status==='已通过'?{...item,...application.snapshot,id:application.object,org:application.org,status:'已发布',version:application.version}:!item?.version?{...item,status:status==='已撤回'?'草稿':status}:null;
 saved.applications=(saved.applications||[]).filter(a=>a.id!==next.id);saved.applications.unshift(next);
 if(patch){saved[collection]=(saved[collection]||[]).filter(p=>p.id!==patch.id);saved[collection].unshift(patch);}
 try{sessionStorage.setItem(foundationStorage,JSON.stringify(saved));}catch{return '浏览器无法保存处理结果，请减少上传素材大小后重试';}
 Object.assign(application,next);if(patch&&item)Object.assign(item,patch);platformRefreshFoundation();return '';
}
openReview=function(id){const r=reviews.find(x=>x.id===id);if(!r||!platformReviewAllowed(r)){toast('当前角色无权查看该申请');return;}platformOldReview(id);if(r.source==='foundation-content'){
 const body=$('.review-grid>div');const box=document.createElement('div');box.className='platform-review-snapshot';box.innerHTML='<h3 class="section-title">提交资料</h3>'+kv(Object.entries(r.snapshot||{}).filter(([k])=>['name','intro','location','contact','contactPhone','template','start','end','deadline','capacity','limit','target'].includes(k)).map(([k,v])=>[({name:'名称',intro:'简介',location:'执行地',contact:'联系人',contactPhone:'联系电话',template:'模板',start:'开始时间',end:'结束时间',deadline:'报名截止',capacity:'名额',limit:'报名上限',target:'筹款目标'})[k],v]));body?.append(box);
}};
decision=function(id,approved){const r=reviews.find(x=>x.id===id);if(!r||!platformReviewAllowed(r)||r.status!=='待审批'){toast('当前申请不在可处理状态');return;}if(r.source!=='foundation-content'){platformOldDecision(id,approved);return;}
 formDialog(approved?'确认审批通过':'驳回申请',field(approved?'审批意见（可选）':'驳回原因','reason','','textarea',true).replace(approved?' required':'__never__',''),data=>{
  const a=foundationData.applications.find(x=>x.id===id);if(!platformCanCreate()||a?.status!=='待审批')return '审批权限或申请状态已变化';if(!approved&&!data.reason.trim())return '请填写驳回原因';
  const issue=platformWriteFoundation(a,approved?'已通过':'已驳回',data.reason);if(issue)return issue;record(r.title,approved?'审批通过':'审批驳回',r.org,approved?'已通过':'已驳回');closeOverlay();render();toast('审批结果已保存');
 },approved?'确认通过':'确认驳回');
};
function platformBegin(kind,scope=''){
 if(!platformCanCreate()){toast('当前角色没有创建权限');return;}
 platform.kind=kind;platform.foundationRoute={};platform.edit=true;
 if(kind==='项目'&&scope)platform.foundation=scope;
 else if(scope){const id=({PJ001:'J001',PJ002:'J003',PJ003:'J002'})[scope]||scope;platform.foundationRoute.project=id;platform.foundation=foundationData.projects.find(p=>p.id===id)?.org||platform.foundation;}
 state.route='content';state.entity='';closeOverlay();render();window.scrollTo(0,0);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,id=b.dataset.id;
 let denied=a==='nav'&&!platformAllowed().routes.includes(id)||a==='entity'&&!platformCanOrg(id)||a==='org-admin'&&!platformCanOrg(id)||a==='order'&&!platformScopeRows().some(o=>o.id===id)||['account','account-role','account-toggle','agreement-edit','agreement-new'].includes(a)&&platform.role!=='super'||['banner','banner-new','platform-service','platform-service-toggle','platform-service-fallback','exception'].includes(a)&&!['super','merchant'].includes(platform.role);
 if(denied){e.preventDefault();e.stopImmediatePropagation();toast('当前角色无权执行该操作');return;}
 if(a==='profile'){e.preventDefault();e.stopImmediatePropagation();dialog('账号信息',kv([['姓名','平台管理员'],['系统角色',platformAllowed().name],['授权范围',platformAllowed().types.join('、')]]),action('关闭','close'));return;}
 if(a==='preview'){const r=reviews.find(x=>x.id===id);if(r?.source==='foundation-content'){e.preventDefault();e.stopImmediatePropagation();platformGo('content');platform.kind=r.kind;platform.foundation=r.org;platform.foundationRoute={application:r.id};render();return;}}
 if(a==='order-settlement'&&!['super','merchant'].includes(platform.role)){e.preventDefault();e.stopImmediatePropagation();const order=orders.find(x=>x.id===id);if(!order||!platformScopeRows().includes(order))return;const origin=state.orderOrigin;closeOverlay();state.orderReturn=origin;state.tab=platform.role==='association'?'商家管理':'分账数据';state.settlementFilters={q:id};render();return;}
 if(a==='order-settlement'&&['super','merchant'].includes(platform.role)){
  e.preventDefault();e.stopImmediatePropagation();const order=orders.find(x=>x.id===id);if(!order||!platformScopeRows().includes(order))return;
  const origin=state.orderOrigin;closeOverlay();state.orderReturn=origin;state.route='merchants';state.entity=order.org;state.tab='分账';state.shop=order.shop;state.settlementFilters={...(origin?.entity===order.org?state.settlementFilters:{}),q:id};render();return;
 }
 if(!['platform-nav','platform-period','platform-kind','platform-new','platform-scoped-new','platform-withdraw','platform-withdraw-confirm'].includes(a))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(a==='platform-nav'&&platformAllowed().routes.includes(id))platformGo(id);
 if(a==='platform-period'){platform.period=Number(id);render();}
 if(a==='platform-kind'){platform.kind=id;platform.foundationRoute={};platform.edit=false;render();}
 if(a==='platform-new')platformBegin(id);
 if(a==='platform-scoped-new'){const [kind,scope]=id.split('|');platformBegin(kind,scope);}
 if(a==='platform-withdraw'){dialog('撤回申请','<p>撤回后可继续修改并重新提交。</p>',action('取消','close')+action('确认撤回','platform-withdraw-confirm',id,'btn primary'));}
 if(a==='platform-withdraw-confirm'){const app=foundationData.applications.find(x=>x.id===id);if(app?.who!=='平台管理员'||app.status!=='待审批'||!platformCanCreate())return;const issue=platformWriteFoundation(app,'已撤回');if(issue){toast(issue);return;}record(app.title,'撤回申请',app.org,'已撤回');closeOverlay();render();toast('申请已撤回');}
},true);
document.addEventListener('change',e=>{
 if(e.target.matches('.platform-role select')){platform.role=e.target.value;state.filters={};state.orderFilters={};state.settlementFilters={};state.projectFilters={};platform.foundationRoute={};platformGo('overview');platformSyncUrl(true);}
 if(e.target.id==='platform-foundation-org'){platform.foundation=e.target.value;platform.foundationRoute={};platform.edit=false;render();}
});
addEventListener('message',event=>{
 const frame=document.querySelector('#platform-foundation-frame');if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||event.data?.type!=='shanji-foundation-content'||!platformCanCreate())return;
 const message=event.data;platform.kind=foundationKind(message.page);platform.foundation=message.org;platform.foundationRoute=message.route;platform.edit=message.edit;platformRefreshFoundation();document.querySelectorAll('.platform-foundation-toolbar [data-action=platform-kind]').forEach(b=>b.classList.toggle('active',b.dataset.id===platform.kind));platformSyncUrl(true);
});
addEventListener('popstate',()=>{closeOverlay();platformReadUrl();render();window.scrollTo(0,0);});
platformReadUrl();render();platformSyncUrl(true);
