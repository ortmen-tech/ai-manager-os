'use strict';
// 2027 planning. Added to schema 1 as a separate optional object to keep existing records.
const WL_YEAR=2027, WL_MONTHS=Array.from({length:12},(_,i)=>'2027-'+String(i+1).padStart(2,'0'));
const wlMonthLabel=m=>new Date(m+'-15T12:00:00').toLocaleDateString('en-GB',{month:'short',year:'numeric'});
const wlFmt=v=>Number.isFinite(v)?Number(v.toFixed(3)).toLocaleString('en-GB',{maximumFractionDigits:3}):'—';
const wlRound=v=>Math.round(v*1e6)/1e6;
const wlSum=values=>wlRound(values.reduce((a,b)=>a+Number(b||0),0));
const wlEmpty=()=>({version:1,budgets:[],plans:[],calendar:{},importInfo:null});
function wlValid(w){return !w||(w.version===1&&Array.isArray(w.budgets)&&Array.isArray(w.plans)&&w.calendar&&typeof w.calendar==='object'&&w.budgets.every(b=>b&&['id','gd','pi','project','ju','task'].every(k=>typeof b[k]==='string')&&Array.isArray(b.months)&&b.months.length===12&&b.months.every(Number.isFinite))&&w.plans.every(p=>p&&typeof p.person==='string'&&WL_MONTHS.includes(p.month)&&Array.isArray(p.rows)&&p.rows.every(r=>r&&typeof r.id==='string'&&['project','leave','training'].includes(r.type)&&typeof r.budgetId==='string'&&typeof r.jh==='number'&&Number.isFinite(r.jh)&&r.jh>=0))&&Object.entries(w.calendar).every(([m,v])=>WL_MONTHS.includes(m)&&Number.isFinite(v)&&v>=0&&v<=31))}
function wlData(){if(!db.wlwf)db.wlwf=wlEmpty();return db.wlwf}
function wlDefaultMonth(){const m=day().slice(0,7);return WL_MONTHS.includes(m)?m:WL_MONTHS[0]}
function wlWeekdays(m){const [y,k]=m.split('-').map(Number),n=new Date(y,k,0).getDate();let a=0;for(let d=1;d<=n;d++){let dow=new Date(y,k-1,d).getDay();if(dow!==0&&dow!==6)a++}return a}
function wlQuota(m){return wlData().calendar[m]??wlWeekdays(m)}
function wlBudget(id){return wlData().budgets.find(b=>b.id===id)}
function wlPlan(p,m){return wlData().plans.find(x=>x.person===p&&x.month===m)}
function wlPlanSig(p,m){return JSON.stringify(wlPlan(p,m)?.rows??null)}
const WL_OTHER='__other_unbudgeted__';
const WL_OTHER_PREFIX='unbudgeted:';
const wlIsOther=r=>r?.type==='project'&&String(r.budgetId||'').startsWith(WL_OTHER_PREFIX);
let wl={custom:{},facetOrder:[],tab:'allocation',month:null,person:'',gd:'',pi:'',ju:'',task:'',type:'project',amount:'',draft:null,edited:false,base:'',filter:'',budgetGD:'',annualOnly:false,importing:false};
function wlLoadDraft(){const prev=WL_MONTHS[WL_MONTHS.indexOf(wl.month)-1],saved=wlPlan(wl.person,wl.month);wl.base=wlPlanSig(wl.person,wl.month);wl.draft=saved?structuredClone(saved.rows):prev?(wlPlan(wl.person,prev)?.rows||[]).filter(r=>r.type==='project').map(r=>({...r,id:uid()})):[];wl.edited=false;wl.amount='';wl.type='project';wl.gd=wl.pi=wl.ju=wl.task='';wl.custom={};wl.facetOrder=[]}
function wlInit(){if(!WL_MONTHS.includes(wl.month))wl.month=wlDefaultMonth();if(!db.people.some(p=>p.id===wl.person)){wl.person=db.people[0]?.id||'';wl.draft=null}if(wl.draft===null)wlLoadDraft()}
function wlUsage(id,month,exclude=false){let sums=[];for(const p of wlData().plans){if(month&&p.month!==month)continue;if(exclude&&p.person===wl.person&&p.month===wl.month)continue;for(const r of p.rows)if(r.type==='project'&&r.budgetId===id)sums.push(r.jh)}return wlSum(sums)}
function wlDraftUsage(id){return wlSum((wl.draft||[]).filter(r=>r.type==='project'&&r.budgetId===id).map(r=>r.jh))}
function wlBalance(b,month,includeDraft=false){const monthly=b.months[WL_MONTHS.indexOf(month)]||0,annual=wlSum(b.months),used=wlUsage(b.id,month,includeDraft),yearUsed=wlUsage(b.id,null,includeDraft),draft=includeDraft?wlDraftUsage(b.id):0;return {monthly,annual,used:wlRound(used+draft),yearUsed:wlRound(yearUsed+draft),remain:wlRound(monthly-used-draft),yearRemain:wlRound(annual-yearUsed-draft)}}
function wlMonthStats(m){let w=wlData(),budget=wlSum(w.budgets.map(b=>b.months[WL_MONTHS.indexOf(m)]||0)),plans=w.plans.filter(p=>p.month===m&&db.people.some(x=>x.id===p.person)),alloc=wlSum(plans.flatMap(p=>p.rows.filter(r=>r.type==='project').map(r=>r.jh))),leave=wlSum(plans.flatMap(p=>p.rows.filter(r=>r.type==='leave').map(r=>r.jh))),training=wlSum(plans.flatMap(p=>p.rows.filter(r=>r.type==='training').map(r=>r.jh))),quota=wlRound(wlQuota(m)*db.people.length);const other=wlSum(plans.flatMap(p=>p.rows.filter(wlIsOther).map(r=>r.jh)));return {budget,alloc,other,budgeted:wlRound(alloc-other),leave,training,quota,filled:wlRound(alloc+leave+training),remaining:wlRound(budget-alloc),gap:wlRound(quota-alloc-leave-training),plans:plans.length}}
function wlTotalBalance(month,includeDraft=false){
 const w=wlData(),monthly=wlSum(w.budgets.map(b=>b.months[WL_MONTHS.indexOf(month)]||0)),annual=wlSum(w.budgets.flatMap(b=>b.months));
 const projectSum=rows=>wlSum(rows.filter(r=>r.type==='project').map(r=>r.jh));
 const plans=w.plans.filter(p=>!(includeDraft&&p.person===wl.person&&p.month===wl.month));
 const draft=includeDraft?projectSum(wl.draft||[]):0,used=wlRound(wlSum(plans.filter(p=>p.month===month).map(p=>projectSum(p.rows)))+(includeDraft&&month===wl.month?draft:0)),yearUsed=wlRound(wlSum(plans.map(p=>projectSum(p.rows)))+draft);
 return {monthly,annual,used,yearUsed,remain:wlRound(monthly-used),yearRemain:wlRound(annual-yearUsed)};
}
const wlOtherMode=()=>[wl.pi,wl.ju].includes(WL_OTHER);
const wlOtherComplete=()=>[wl.gd,wl.pi,wl.ju,wl.task].every(Boolean)&&wlOtherMode()&&wlActiveRows().some(b=>b.gd===wl.gd&&(wl.pi===WL_OTHER||b.pi===wl.pi));
function wlOtherDetails(){return {...Object.fromEntries(['gd','pi','ju','task'].map(k=>[k,wl[k]===WL_OTHER?(wl.custom[k]||'').trim()||'Other':wl[k]])),scope:wl.pi===WL_OTHER?'global':'project'}}
function wlOtherId(details){return WL_OTHER_PREFIX+JSON.stringify(['gd','pi','ju','task','scope'].map(k=>details[k]))}
function wlOtherData(r){if(r.other)return r.other;try{const a=JSON.parse(r.budgetId.slice(WL_OTHER_PREFIX.length));return {gd:a[0],pi:a[1],ju:a[2],task:a[3],scope:a[4]||'global'}}catch{return {gd:'Other',pi:'Other',ju:'Other',task:'Other',scope:'global'}}}
function wlProjectKey(gd,pi){return JSON.stringify([gd,pi].map(x=>String(x??'').normalize('NFKC').trim().toLowerCase()))}
function wlRowProject(r){if(r.type!=='project')return null;if(wlIsOther(r)){const d=wlOtherData(r);return d.scope==='project'?{gd:d.gd,pi:d.pi}:null}const b=wlBudget(r.budgetId);return b?{gd:b.gd,pi:b.pi}:null}
function wlProjectBalance(gd,pi,month,includeDraft=false){
 const w=wlData(),key=wlProjectKey(gd,pi),lines=w.budgets.filter(b=>wlProjectKey(b.gd,b.pi)===key);
 const monthly=wlSum(lines.map(b=>b.months[WL_MONTHS.indexOf(month)]||0)),annual=wlSum(lines.flatMap(b=>b.months));
 const matches=r=>{const p=wlRowProject(r);return !!p&&wlProjectKey(p.gd,p.pi)===key};
 const amounts=(rows,otherOnly=false)=>wlSum(rows.filter(r=>matches(r)&&(!otherOnly||wlIsOther(r))).map(r=>r.jh));
 const plans=w.plans.filter(p=>!(includeDraft&&p.person===wl.person&&p.month===wl.month)),draft=includeDraft?(wl.draft||[]):[];
 const used=wlRound(wlSum(plans.filter(p=>p.month===month).map(p=>amounts(p.rows)))+(includeDraft&&month===wl.month?amounts(draft):0)),yearUsed=wlRound(wlSum(plans.map(p=>amounts(p.rows)))+amounts(draft)),other=wlRound(wlSum(plans.filter(p=>p.month===month).map(p=>amounts(p.rows,true)))+(includeDraft&&month===wl.month?amounts(draft,true):0)),yearOther=wlRound(wlSum(plans.map(p=>amounts(p.rows,true)))+amounts(draft,true));
 return {monthly,annual,used,yearUsed,other,yearOther,remain:wlRound(monthly-used),yearRemain:wlRound(annual-yearUsed)};
}
function wlOtherBalance(r,month,includeDraft=false){const d=wlOtherData(r);return d.scope==='project'?wlProjectBalance(d.gd,d.pi,month,includeDraft):wlTotalBalance(month,includeDraft)}
// Independent facets: every field may be the first choice. Source rows are
// filtered by the other selected fields, never by an imposed selector order.
const WL_FIELDS=['gd','pi','ju'];
const wlActiveRows=()=>wlData().budgets.filter(b=>!b.inactive);
function wlFacetRows(field=null,state=wl,source=wlActiveRows()){
 const globalOther=state.pi===WL_OTHER,projectOther=state.ju===WL_OTHER;
 let constraints=WL_FIELDS;
 if(globalOther){constraints=field==='pi'?['gd']:[]}
 else if(projectOther&&(field==='gd'||field==='pi'||field===null)){constraints=['gd','pi']}
 return source.filter(b=>constraints.every(k=>k===field||!state[k]||state[k]===WL_OTHER||b[k]===state[k]));
}
function wlClearSelection(){for(const k of WL_FIELDS)wl[k]='';wl.task='';wl.custom={};wl.facetOrder=[]}
function wlRepairNormalSelection(preferred){
 if(wlOtherMode()||wlFacetRows().length)return;
 let rows=wlActiveRows();
 if(!rows.length)return;
 const order=[...new Set([preferred,...wl.facetOrder.slice().reverse(),...WL_FIELDS].filter(Boolean))];
 for(const k of order){if(!wl[k])continue;const filtered=rows.filter(b=>b[k]===wl[k]);if(filtered.length)rows=filtered;else{wl[k]='';delete wl.custom[k]}}
}
function wlRepairOtherSelection(){
 if(!wlOtherMode()||wl.pi===WL_OTHER)return;
 const rows=wlActiveRows().filter(b=>(!wl.gd||b.gd===wl.gd)&&(!wl.pi||b.pi===wl.pi));
 if(wl.ju&&wl.ju!==WL_OTHER&&!rows.some(b=>b.ju===wl.ju)){wl.ju='';delete wl.custom.ju}
}
function wlTaskNames(){
 if(!wl.ju||wl.ju===WL_OTHER)return [];
 let rows=wlActiveRows().filter(b=>b.ju===wl.ju&&(!wl.gd||b.gd===wl.gd)&&(wl.pi===WL_OTHER||!wl.pi||b.pi===wl.pi));
 // A truly unbudgeted project may use a known JU from a different DMM.
 if(wl.pi===WL_OTHER&&!rows.length)rows=wlActiveRows().filter(b=>b.ju===wl.ju);
 return [...new Set(rows.map(b=>b.task))].sort();
}
function wlResolveTask(){if(wl.ju===WL_OTHER){wl.task=WL_OTHER;return}const names=wlTaskNames();wl.task=names.length===1?names[0]:'';delete wl.custom.task}
function wlSetSelection(k,v){
 if(!WL_FIELDS.includes(k)||k==='gd'&&v===WL_OTHER)return;
 if(wl[k]!==v){wl[k]=v;delete wl.custom[k];}
 wl.facetOrder=wl.facetOrder.filter(x=>x!==k);if(v)wl.facetOrder.push(k);
 if(k==='pi'&&v===WL_OTHER&&!wl.ju)wl.ju=WL_OTHER;
 wlRepairNormalSelection(k);wlRepairOtherSelection();
 if(v&&v!==WL_OTHER&&!wlOtherMode()){
  const found=wlFacetRows();
  if(found.length===1)for(const x of WL_FIELDS)if(!wl[x])wl[x]=found[0][x];
 }
 wlResolveTask();
}
function wlTaskField(){
 const names=wlTaskNames();
 if(wl.ju===WL_OTHER)return '<div class="wl-other-field"><div class="field"><span>Task (JU Nom)</span><div class="wl-derived-value">Other</div></div><label class="field wl-custom-label">Custom task (optional)<input data-wl-custom="task" maxlength="150" value="'+esc(wl.custom.task||'')+'" placeholder="Enter task description"></label></div>';
 const message=!wl.ju?'Select Job Unit':names.length>1?'Multiple names · select DMM / project':wl.task||'No matching description';
 return '<div class="field"><span>Task (JU Nom) · automatic</span><div class="wl-derived-value" aria-label="Automatically resolved JU Nom">'+esc(message)+'</div>'+(names.length>1?'<span class="muted">The description is resolved from the selected budget line.</span>':'')+'</div>';
}
function wlBudgetSelector(id,label,options,value,k){
 return '<div class="wl-other-field">'+wlSelect(id,label,[...options,[WL_OTHER,'Other · unbudgeted']],value)+(value===WL_OTHER?'<label class="field wl-custom-label">Custom '+esc(label)+' (optional)<input data-wl-custom="'+k+'" maxlength="150" value="'+esc(wl.custom[k]||'')+'" placeholder="Enter your own value"></label>':'')+'</div>';
}
// Compute all annual balances once for option labels; avoid scanning every
// saved allocation separately for each option on phones.
function wlFacetWarnings(){
 const w=wlData(),byId=new Map(w.budgets.map(b=>[b.id,b])),line=new Map(),project=new Map();
 for(const b of w.budgets){const pk=wlProjectKey(b.gd,b.pi),annual=wlSum(b.months);line.set(b.id,annual);project.set(pk,wlRound((project.get(pk)||0)+annual))}
 const deduct=r=>{if(r.type!=='project')return;if(wlIsOther(r)){const d=wlOtherData(r);if(d.scope==='project'){const k=wlProjectKey(d.gd,d.pi);project.set(k,wlRound((project.get(k)||0)-r.jh))}return}const b=byId.get(r.budgetId);if(!b)return;line.set(b.id,wlRound((line.get(b.id)||0)-r.jh));const k=wlProjectKey(b.gd,b.pi);project.set(k,wlRound((project.get(k)||0)-r.jh))};
 for(const p of w.plans)if(!(p.person===wl.person&&p.month===wl.month))for(const r of p.rows)deduct(r);
 for(const r of wl.draft||[])deduct(r);
 return {line,project};
}
function wlFacetOptions(field,warnings){
 const rows=wlFacetRows(field),groups=new Map();
 for(const b of rows){if(!groups.has(b[field]))groups.set(b[field],[]);groups.get(b[field]).push(b)}
 return [...groups.entries()].map(([value,group])=>{
  if(field==='gd')return [value,value];
  const checks=field==='pi'?[...new Set(group.map(b=>wlProjectKey(b.gd,b.pi)))].map(k=>warnings.project.get(k)):group.map(b=>warnings.line.get(b.id));
  const over=checks.filter(n=>n<0).length,prefix=over?(over===checks.length?'⚠ ANNUAL OVER · ':'⚠ SOME OVER · '):'';
  const label=field==='pi'?value+' · '+[...new Set(group.map(b=>b.project))].join(' / '):value;
  return [value,prefix+label];
 }).sort((a,b)=>String(a[0]).localeCompare(String(b[0]),undefined,{numeric:true}));
}
const wlOpt=(value,label,selected)=>'<option value="'+esc(value)+'" '+(value===selected?'selected':'')+'>'+esc(label)+'</option>';
// Searchable dropdowns. Keep a hidden native select so all existing cascade,
 // budget and draft-change handlers remain exactly the same.
const wlSearchNorm=v=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ı/g,'i').trim();
function wlSearchMatch(label,value,query){const hay=wlSearchNorm(label+' '+value);return wlSearchNorm(query).split(/\s+/).filter(Boolean).every(term=>hay.includes(term))}
function wlSearchSelect(id,label,options,value,placeholder='Choose…'){
 const opts=placeholder===null?options:[['',placeholder],...options];
 const selected=opts.find(([v])=>String(v)===String(value)),display=selected?.[1]??placeholder??'Choose…';
 return '<div class="field wl-combo" data-wl-combo="'+esc(id)+'"><span id="'+id+'-label">'+esc(label)+'</span>'+
 '<select id="'+id+'" hidden aria-hidden="true" tabindex="-1">'+opts.map(([v,t])=>wlOpt(v,t,value)).join('')+'</select>'+
 '<button type="button" id="'+id+'-trigger" class="wl-combo-trigger" data-wl-combo-trigger aria-haspopup="listbox" aria-expanded="false" aria-controls="'+id+'-list" aria-labelledby="'+id+'-label '+id+'-trigger"><span>'+esc(display)+'</span><span class="wl-combo-chevron" aria-hidden="true">⌄</span></button>'+
 '<div class="wl-combo-pop" hidden><div class="wl-combo-search-wrap"><span aria-hidden="true">⌕</span><input type="search" data-wl-combo-search placeholder="Search '+esc(label.toLowerCase())+'…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search '+esc(label)+'"></div>'+
 '<div class="wl-combo-list" role="listbox" id="'+id+'-list" aria-labelledby="'+id+'-label">'+opts.map(([v,t])=>'<button type="button" class="wl-combo-option '+(String(v)===String(value)?'selected':'')+'" role="option" aria-selected="'+(String(v)===String(value))+'" data-wl-combo-value="'+esc(v)+'">'+esc(t)+'</button>').join('')+'</div>'+
 '<div class="wl-combo-empty" role="status" hidden>No matching options</div></div></div>';
}
const wlSelect=(id,label,options,value)=>wlSearchSelect(id,label,options,value,id==='wlBudgetGD'?'All departments':'Choose…');
const wlUnique=(rows,k,label=k)=>Array.from(new Map(rows.map(b=>[b[k],b[label]])).entries()).sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
const wlMonthSelect=()=>wlSearchSelect('wlMonth','Month',WL_MONTHS.map(m=>[m,wlMonthLabel(m)]),wl.month,null);
function wlBtn(label,action,cls='btn',extra=''){return button(label,'wl-'+action,cls,extra)}
function wlTabs(){return '<div class="wl-tabs">'+[['allocation','Allocation'],['budget','Budget overview'],['calendar','Working calendar'],['legacy','Legacy records']].map(([id,t])=>wlBtn(t,'tab','wl-tab '+(wl.tab===id?'active':''),'data-tab="'+id+'"')).join('')+'</div>'}
function wlNeedsMapping(){const w=wlData();return !!w.budgets.length&&w.importInfo?.mapping!=='DMM_DPG'}
function wlwfView(){wlInit();let w=wlData();return head('Workload & Workforce','2027 resource planning · Jour-Homme (JH)')+
 '<div class="wl-banner"><div><strong>2027 Budget</strong><span class="muted">'+(w.importInfo?esc(w.importInfo.fileName)+' · '+esc(w.importInfo.sheet)+' · '+w.budgets.filter(b=>!b.inactive).length+' active lines':'No budget imported yet')+'</span>'+(wlNeedsMapping()?'<span class="pill amber">Old GD / PI mapping · re-import required</span>':'<span class="muted">Department: DMM · Project code: Code DPG</span>')+'</div><div class="button-row">'+wlBtn(w.importInfo?'Import revised Excel':'Import budget Excel','import','btn primary')+'<input type="file" id="wlFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div></div>'+wlTabs()+({allocation:wlAllocation,budget:wlOverview,calendar:wlCalendar,legacy:wlLegacy}[wl.tab])()}
function wlSelected(){if(wlOtherMode())return null;return wlData().budgets.find(b=>!b.inactive&&b.gd===wl.gd&&b.pi===wl.pi&&b.ju===wl.ju&&b.task===wl.task)}
const wlQuarter=n=>Number.isFinite(n)&&Math.abs(n*4-Math.round(n*4))<1e-8;
const wlQuarterValue=n=>Math.round(n*4)/4;
function wlAllocMetrics(){const q=wlQuota(wl.month),done=wlSum((wl.draft||[]).map(r=>r.jh)),remaining=wlRound(q-done),pct=q?Math.min(100,done/q*100):0;return '<div class="wl-quota"><div><span class="muted">Monthly quota · '+esc(name(wl.person))+'</span><div class="wl-big">'+wlFmt(done)+' <span>/ '+wlFmt(q)+' JH</span></div></div><div class="wl-quota-status '+(remaining<0?'wl-red':remaining===0?'wl-green':'')+'">'+(remaining<0?wlFmt(-remaining)+' JH over':remaining===0?'Quota complete':wlFmt(remaining)+' JH remaining')+'</div></div><div class="bar-track"><div class="bar '+(remaining<0?'over':'')+'" style="width:'+pct+'%"></div></div>'}
function wlPreview(){
 if(wl.type!=='project')return '<div class="note">Leave and training fill the employee monthly quota but do not consume project budget.</div>';
 const other=wlOtherMode(),b=wlSelected();
 if(other&&!wlOtherComplete())return '<div class="note">Complete Department and the remaining selection fields.</div>';
 if(!other&&!b)return '<div class="note">'+wlFacetRows().length+' matching budget lines. Choose any remaining field to view the exact JH budget.</div>';
 const scope=other?(wl.pi===WL_OTHER?'global':'project'):'line';
 const total=wlTotalBalance(wl.month,true),project=scope==='global'?null:wlProjectBalance(wl.gd,wl.pi,wl.month,true),z=scope==='global'?total:scope==='project'?project:wlBalance(b,wl.month,true);
 const add=Number(wl.amount)||0,month=wlRound(z.remain-add),year=wlRound(z.yearRemain-add),totalM=wlRound(total.remain-add),totalY=wlRound(total.yearRemain-add),projectM=project?wlRound(project.remain-add):0,projectY=project?wlRound(project.yearRemain-add):0;
 const label=scope==='global'?'Overall':scope==='project'?'Project':'Line';
 const extra=(scope==='line'?'<div class="note '+(projectM<0||projectY<0?'wl-alert':'')+'">Project remaining after entry: month <b>'+wlFmt(projectM)+'</b> / year <b>'+wlFmt(projectY)+'</b> JH.</div>':'')+(scope!=='global'?'<div class="note '+(totalM<0||totalY<0?'wl-alert':'')+'">Overall remaining after entry: month <b>'+wlFmt(totalM)+'</b> / year <b>'+wlFmt(totalY)+'</b> JH.</div>':'');
 return (other?'<div class="note wl-other-note">'+(scope==='global'?'Other project · Deducts from overall budget only.':'Other JU / task · Deducts from this project total and the overall budget, not an individual JU line.')+'</div>':'')+'<div class="wl-balance-grid"><div class="wl-balance '+(month<0?'bad':'')+'"><span class="muted">'+label+' monthly budget remaining</span><div class="wl-big">'+wlFmt(month)+' JH</div><span class="muted">Budget '+wlFmt(z.monthly)+' · before entry '+wlFmt(z.remain)+'</span></div><div class="wl-balance '+(year<0?'bad':'')+'"><span class="muted">'+label+' annual budget remaining</span><div class="wl-big">'+wlFmt(year)+' JH</div><span class="muted">Budget '+wlFmt(z.annual)+' · before entry '+wlFmt(z.yearRemain)+'</span></div></div>'+extra+(month<0||year<0||totalM<0||totalY<0||projectM<0||projectY<0?'<div class="note wl-alert">Budget exceeded. You can continue after confirmation.</div>':'')
}
function wlAllocation(){
 if(wlNeedsMapping())return '<section class="card settings-block">'+cardhead('Budget mapping updated','Re-import the 2027 Excel file to switch from GD / PI to DMM / Code DPG. Existing plans will be migrated when matching source columns are present.')+wlBtn('Import budget Excel','import','btn primary')+'</section>';
 let saved=wlPlan(wl.person,wl.month),prev=WL_MONTHS[WL_MONTHS.indexOf(wl.month)-1],copied=!saved&&prev&&wlPlan(wl.person,prev)?.rows.some(r=>r.type==='project');
 if(!db.people.length)return '<section class="card">'+empty('No team members','Create nickname-only profiles in My Team.','add-person','Add member')+'</section>';
 const warnings=wlFacetWarnings(),facetCount=wlFacetRows().length;
 const selector=wlSearchSelect('wlType','Entry type',[['project','Project allocation'],['leave','Leave'],['training','Training']],wl.type,null)+(wl.type==='project'?'<div class="wl-facet-bar"><span class="muted">'+(wlOtherMode()?'Other · unbudgeted assignment':facetCount+' matching budget lines')+'</span>'+wlBtn('Clear selection','clear-selection','btn small')+'</div><div class="wl-form-grid">'+wlSelect('wlGD','Department (DMM)',wlFacetOptions('gd',warnings),wl.gd)+wlBudgetSelector('wlPI','Project Code (Code DPG)',wlFacetOptions('pi',warnings),wl.pi,'pi')+wlBudgetSelector('wlJU','Job Unit (JU Code)',wlFacetOptions('ju',warnings),wl.ju,'ju')+wlTaskField()+'</div>':'');
 const draftStatus=wl.base!==wlPlanSig(wl.person,wl.month)?'<div class="note wl-alert">This saved plan changed since you opened it. Reload the plan before saving to avoid overwriting newer data.'+wlBtn('Reload saved plan','reload','btn small')+'</div>':saved?'<span class="pill cyan">Saved plan · editable draft</span>':copied?'<span class="pill amber">Copied from previous month · not saved</span>':'<span class="pill">New monthly plan · not saved</span>';
 return '<div class="card wl-select-card"><div class="wl-form-grid">'+wlMonthSelect()+wlSearchSelect('wlPerson','Employee',db.people.map(p=>[p.id,p.nickname]),wl.person,null)+'</div><div id="wlQuotaMetrics">'+wlAllocMetrics()+'</div>'+draftStatus+'</div>'+
 '<div class="wl-planning"><section class="card settings-block">'+cardhead('Add assignment','Choose DMM, Project Code or JU Code in any order. JU Nom fills automatically.')+selector+'<label class="field">Allocation (JH)<input id="wlAmount" type="number" step="0.25" min="0.25" inputmode="decimal" enterkeyhint="done" value="'+esc(wl.amount)+'" placeholder="0"></label><div id="wlPreview">'+wlPreview()+'</div>'+wlBtn('＋ Add to plan','add','btn primary')+'</section><div class="wl-right-stack"><section class="card settings-block">'+cardhead('Monthly plan','Edit JH values, then save once for this employee and month.')+'<div id="wlDraftTable">'+wlDraftTable()+'</div><div class="button-row">'+wlBtn('Save monthly plan','save','btn primary')+wlBtn('Reload plan','reload','btn')+'</div><div class="note">Draft entries do not affect other employees until saved. Project, Other, leave and training all count towards the monthly quota.</div></section>'+wlEmployeeShareSection()+'</div></div>'
}
function wlDraftTable(){
 if(!wl.draft?.length)return '<div class="empty"><strong>No assignments</strong><span>Add a project, Other, leave or training entry.</span></div>';
 return '<div class="wl-entries">'+wl.draft.map(r=>{
 const other=wlIsOther(r),d=other?wlOtherData(r):null,b=wlBudget(r.budgetId),z=other?wlOtherBalance(r,wl.month,true):b?wlBalance(b,wl.month,true):null,bad=r.type==='project'&&(!z||z.yearRemain<0||z.remain<0);
 const title=other?d.pi+' · Other':r.type==='project'?(b?b.pi+' · '+b.project:'Missing budget line'):r.type==='leave'?'Leave':'Training';
 const detail=other?[d.gd,d.ju,d.task].join(' · '):b?[b.gd,b.ju,b.task].join(' · '):'Non-project quota';
 return '<div data-wl-entry="'+esc(r.id)+'" class="wl-entry '+(bad?'bad':'')+'"><div class="wl-entry-title"><strong>'+esc(title)+'</strong><span class="muted">'+esc(detail)+'</span>'+(other?'<span class="pill amber">'+(d.scope==='project'?'Other · project + overall':'Other · overall only')+'</span>':b?.inactive?'<span class="pill red">Removed from latest budget</span>':'')+(z?'<span data-wl-remaining="'+esc(r.id)+'" class="muted '+(bad?'wl-red':'')+'">'+(other?(d.scope==='project'?'Project remaining: ':'Overall remaining: '):'Remaining: ')+'month '+wlFmt(z.remain)+' / year '+wlFmt(z.yearRemain)+' JH</span>':'')+'</div><label class="field wl-entry-jh">JH<input type="number" min="0" step="0.25" inputmode="decimal" aria-label="Assigned JH" data-wl-row="'+esc(r.id)+'" value="'+esc(r.jh)+'">'+(!wlQuarter(r.jh)?'<span class="wl-red">Use 0.25 increments</span>':'')+'</label>'+wlBtn('×','remove','icon-btn','data-id="'+esc(r.id)+'" aria-label="Remove assignment"')+'</div>'
 }).join('')+'</div>'
}
// Employee-facing view intentionally renders assignment identity and JH only.
function wlShareRow(r){
 if(r.type==='leave'||r.type==='training')return {gd:'',pi:r.type==='leave'?'Leave':'Training',project:'',ju:'',task:'',jh:r.jh};
 if(wlIsOther(r)){const d=wlOtherData(r);return {gd:d.gd,pi:d.pi,project:'',ju:d.ju,task:d.task,jh:r.jh}}
 const b=wlBudget(r.budgetId);
 return b?{gd:b.gd,pi:b.pi,project:b.project,ju:b.ju,task:b.task,jh:r.jh}:{gd:'',pi:'Assignment details unavailable',project:'',ju:'',task:'',jh:r.jh};
}
function wlEmployeeShareContent(){
 const rows=(wl.draft||[]).filter(r=>r.jh>0).map(wlShareRow),total=wlSum(rows.map(r=>r.jh));
 return '<div class="wl-share-sheet"><div class="wl-share-heading"><div><div class="wl-share-kicker">MONTHLY JH ENTRY</div><h3>'+esc(name(wl.person))+'</h3><div class="wl-share-period">'+esc(wlMonthLabel(wl.month))+'</div></div><div class="wl-share-total"><strong>'+wlFmt(total)+'</strong><span>Total JH</span></div></div>'+
 (rows.length?'<div class="wl-share-list"><div class="wl-share-labels"><span>DMM / Project Code</span><span>JU Code / JU Nom</span><span>JH</span></div>'+rows.map(r=>'<div class="wl-share-row"><div class="wl-share-project">'+(r.gd?'<span class="wl-share-meta">DMM · '+esc(r.gd)+'</span>':'')+'<strong>'+esc(r.pi)+'</strong>'+(r.project?'<span class="wl-share-meta">'+esc(r.project)+'</span>':'')+'</div><div class="wl-share-task">'+(r.ju?'<strong>'+esc(r.ju)+'</strong>':'')+(r.task?'<span class="wl-share-meta">'+esc(r.task)+'</span>':'')+'</div><div class="wl-share-jh">'+wlFmt(r.jh)+'</div></div>').join('')+'</div>':'<div class="wl-share-empty">No assignments for this month.</div>')+'</div>';
}
function wlShareNotice(){const saved=wlPlan(wl.person,wl.month);return !saved||wl.edited||Number(wl.amount)>0||wl.base!==wlPlanSig(wl.person,wl.month)?'Preview of the current plan. Save the monthly plan before sending.':'Ready to share with the employee.'}
function wlEmployeeShareSection(){
 return '<section class="card settings-block wl-share-card">'+cardhead('Employee entry summary','Share only the assignment instructions and JH values.')+'<div id="wlShareNotice" class="muted">'+esc(wlShareNotice())+'</div><div id="wlEmployeeShare">'+wlEmployeeShareContent()+'</div>'+wlBtn('Open clean screenshot view','share-view','btn')+'</section>';
}
function wlRefreshEmployeeShare(){const el=$('#wlEmployeeShare'),notice=$('#wlShareNotice');if(el)el.innerHTML=wlEmployeeShareContent();if(notice)notice.textContent=wlShareNotice()}
function wlOpenEmployeeView(){
 if(document.getElementById('wlShareDialog'))return;
 const dialog=document.createElement('dialog');dialog.id='wlShareDialog';dialog.className='wl-share-dialog';dialog.setAttribute('aria-label','Employee monthly JH entry');
 dialog.innerHTML='<div class="wl-share-dialog-top"><button type="button" class="wl-share-close" aria-label="Close screenshot view">Close ×</button></div>'+wlEmployeeShareContent();
 document.body.append(dialog);dialog.querySelector('.wl-share-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
function wlEmployeeOverview(m){return '<section class="card wl-section">'+cardhead('Employee quota check',wlMonthLabel(m)+' · saved records')+(db.people.length?'<div class="table-wrap"><table class="wl-year-table"><thead><tr><th>Employee</th><th>Quota (JH)</th><th>Budgeted projects</th><th>Other (JH)</th><th>Leave</th><th>Training</th><th>Remaining</th><th></th></tr></thead><tbody>'+db.people.map(p=>{const plan=wlPlan(p.id,m),rows=plan?.rows||[],a=wlSum(rows.filter(r=>r.type==='project').map(r=>r.jh)),o=wlSum(rows.filter(wlIsOther).map(r=>r.jh)),l=wlSum(rows.filter(r=>r.type==='leave').map(r=>r.jh)),t=wlSum(rows.filter(r=>r.type==='training').map(r=>r.jh)),gap=wlRound(wlQuota(m)-a-l-t);return '<tr><td><strong>'+esc(p.nickname)+'</strong></td>'+[wlQuota(m),wlRound(a-o),o,l,t,gap].map((v,i)=>'<td class="'+(i===5&&gap<0?'wl-red':i===5&&gap===0?'wl-green':'')+'">'+wlFmt(v)+'</td>').join('')+'<td>'+wlBtn(plan?'Edit plan':'Plan','employee','btn small','data-person="'+esc(p.id)+'"')+'</td></tr>'}).join('')+'</tbody></table></div>':empty('No team members','Add nickname-only profiles in My Team.'))+'</section>'}
function wlProjectOverview(m){
 const w=wlData(),groups=new Map(w.budgets.map(b=>[wlProjectKey(b.gd,b.pi),{gd:b.gd,pi:b.pi,project:b.project}]));
 for(const plan of w.plans)for(const r of plan.rows)if(wlIsOther(r)){const d=wlOtherData(r),key=wlProjectKey(d.gd,d.pi);if(d.scope==='project'&&!groups.has(key))groups.set(key,{gd:d.gd,pi:d.pi,project:'Removed or unlisted project'})}
 const rows=[...groups.values()].filter(b=>(!wl.budgetGD||b.gd===wl.budgetGD)&&[b.gd,b.pi,b.project].join(' ').toLowerCase().includes(wl.filter.toLowerCase())).map(b=>({...b,z:wlProjectBalance(b.gd,b.pi,m)})).filter(b=>!wl.annualOnly||b.z.yearRemain<0).sort((a,b)=>a.z.yearRemain-b.z.yearRemain);
 return '<section class="card wl-section">'+cardhead('Project budget totals','DMM + Code DPG · Includes Other JU/task allocations; excludes Other projects.')+(rows.length?'<div class="table-wrap"><table class="wl-budget-table"><thead><tr><th>Department / Project</th><th>Month budget</th><th>Month used</th><th>Other JU/task</th><th>Month left</th><th>Year budget</th><th>Year used</th><th>Year left</th></tr></thead><tbody>'+rows.map(({gd,pi,project,z})=>'<tr class="'+(z.yearRemain<0?'wl-year-over':'')+'"><td><strong>'+esc(pi+' · '+project)+'</strong><span class="muted">'+esc(gd)+'</span></td>'+[z.monthly,z.used,z.other,z.remain,z.annual,z.yearUsed,z.yearRemain].map((v,i)=>'<td class="'+((i===3||i===6)&&v<0?'wl-red':'')+'">'+wlFmt(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty('No matching project totals','Import budget or adjust the filters.'))+'</section>'
}
function wlOtherOverview(m){
 const w=wlData(),all=w.plans.flatMap(p=>p.rows.filter(wlIsOther).map(r=>({p,r}))),month=all.filter(x=>x.p.month===m);
 if(!all.length)return '';
 const monthly=wlSum(month.map(x=>x.r.jh)),year=wlSum(all.map(x=>x.r.jh));
 return '<section class="card wl-section">'+cardhead('Other · unbudgeted assignments',wlMonthLabel(m)+': '+wlFmt(monthly)+' JH · Annual: '+wlFmt(year)+' JH. Included in overall budget consumption.')+(month.length?'<div class="table-wrap"><table><thead><tr><th>Employee</th><th>Department</th><th>Project</th><th>Job Unit</th><th>Task</th><th>Budget deduction</th><th>JH</th></tr></thead><tbody>'+month.map(({p,r})=>{const d=wlOtherData(r);return '<tr><td>'+esc(name(p.person))+'</td>'+['gd','pi','ju','task'].map(k=>'<td>'+esc(d[k]||'Other')+'</td>').join('')+'<td>'+esc(d.scope==='project'?'Project + overall':'Overall only')+'</td><td>'+wlFmt(r.jh)+'</td></tr>'}).join('')+'</tbody></table></div>':'<div class="note">No Other assignments for this month.</div>')+'</section>'
}
function wlOverview(){const w=wlData(),mo=wl.month,stats=wlMonthStats(mo),query=wl.filter.toLowerCase();
 let rows=w.budgets.filter(b=>(!wl.budgetGD||b.gd===wl.budgetGD)&&[b.gd,b.pi,b.project,b.ju,b.task].join(' ').toLowerCase().includes(query)).map(b=>({b,z:wlBalance(b,mo)})).filter(x=>!wl.annualOnly||x.z.yearRemain<0).sort((a,b)=>a.z.yearRemain-b.z.yearRemain);
 return '<div class="wl-month-toolbar">'+wlMonthSelect()+'</div><div class="wl-metric-grid">'+metric('Month workload',wlFmt(stats.budget)+' JH','Imported net budget','workload')+metric('Allocated (incl. Other)',wlFmt(stats.alloc)+' JH',wlFmt(stats.other)+' JH unbudgeted','actions')+metric('Budget remaining',wlFmt(stats.remaining)+' JH','Budget minus all project + Other JH','workload',stats.remaining<0?'overdue':'')+metric('Workforce quota',wlFmt(stats.quota)+' JH',wlFmt(stats.gap)+' JH quota gap','team',stats.gap<0?'overdue':'')+'</div><section class="card wl-section">'+cardhead('12-month WL / WF','Saved entries only · net budgets include negative adjustments')+'<div class="table-wrap"><table class="wl-year-table"><thead><tr><th>Month</th><th>WL budget (JH)</th><th>Budgeted projects</th><th>Other (JH)</th><th>Leave</th><th>Training</th><th>WF quota</th><th>Quota gap</th><th>Budget left</th></tr></thead><tbody>'+WL_MONTHS.map(m=>{let s=wlMonthStats(m);return '<tr><td><b>'+wlMonthLabel(m)+'</b></td>'+[s.budget,s.budgeted,s.other,s.leave,s.training,s.quota,s.gap,s.remaining].map((v,i)=>'<td class="'+(i>=6&&v<0?'wl-red':'')+'">'+wlFmt(v)+'</td>').join('')+'</tr>'}).join('')+'</tbody></table></div></section>'+wlEmployeeOverview(mo)+wlProjectOverview(mo)+wlOtherOverview(mo)+
 '<section class="card wl-section">'+cardhead('Budget line details','Individual JU budgets. Other JU/task consumes the project total, not these detail rows.')+'<div class="wl-filter-grid">'+wlSelect('wlBudgetGD','Filter department',wlUnique(w.budgets,'gd'),wl.budgetGD)+'<label class="field">Search<input id="wlFilter" value="'+esc(wl.filter)+'" placeholder="DPG / JU / task…"></label><label class="check"><input id="wlAnnualOnly" type="checkbox" '+(wl.annualOnly?'checked':'')+'> Annual overruns only</label></div>'+(rows.length?'<div class="table-wrap"><table class="wl-budget-table"><thead><tr><th>Department / Project</th><th>Job Unit / Task</th><th>Month budget</th><th>Month used</th><th>Month left</th><th>Year budget</th><th>Year used</th><th>Year left</th></tr></thead><tbody>'+rows.map(({b,z})=>'<tr class="'+(z.yearRemain<0?'wl-year-over':'')+'"><td><strong>'+esc(b.pi+' · '+b.project)+'</strong><span class="muted">'+esc(b.gd)+(b.inactive?' · REMOVED':'')+'</span></td><td>'+esc(b.ju)+'<span class="muted">'+esc(b.task)+'</span></td>'+[z.monthly,z.used,z.remain,z.annual,z.yearUsed,z.yearRemain].map((v,i)=>'<td class="'+((i===2||i===5)&&v<0?'wl-red':'')+'">'+wlFmt(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':empty('No matching budget lines','Import a 2027 budget or adjust the filter.'))+'</section>'
}
function wlCalendar(){return '<section class="card settings-block">'+cardhead('2027 working calendar','Monthly quota per employee. Default: Monday–Friday (public holidays and company-specific closure days are not deducted automatically).')+'<div class="wl-calendar-grid">'+WL_MONTHS.map(m=>'<label class="field">'+wlMonthLabel(m)+'<input type="number" min="0" max="31" step="0.5" data-wl-quota="'+m+'" value="'+wlQuota(m)+'"><span class="muted">Weekdays: '+wlWeekdays(m)+' JH</span></label>').join('')+'</div><div class="button-row">'+wlBtn('Save working calendar','save-calendar','btn primary')+wlBtn('Reset to weekdays','reset-calendar')+'</div><div class="note">Enter the actual working-day quotas from your company calendar. Leave and training are recorded separately in each employee plan.</div></section>'}
function wlLegacy(){return '<section class="card">'+cardhead('Original V1 workload records','Preserved for reference. Not included in the new 2027 calculations.')+(db.workload.length?'<div class="table-wrap"><table><thead><tr><th>Employee</th><th>Month</th><th>Area</th><th>Capacity (JH)</th><th>Planned (JH)</th><th></th></tr></thead><tbody>'+db.workload.map(r=>'<tr><td>'+esc(name(r.person))+'</td><td>'+esc(r.month)+'</td><td>'+esc(r.area)+'</td><td>'+wlFmt(r.capacity)+'</td><td>'+wlFmt(r.planned)+'</td><td>'+button('Edit','edit-workload','btn small','data-id="'+esc(r.id)+'"')+'</td></tr>').join('')+'</tbody></table></div>':empty('No legacy records','The new allocation system is ready.'))+'</section>'}
function wlSwitch(){return (!wl.edited&&!(Number(wl.amount)>0))||confirm('Discard unsaved changes to this employee plan?')}
function wlInvalidate(){wl.draft=null;wl.edited=false;wl.base='';wl.amount=''}
function wlRefreshDraft(){wlRefreshEmployeeShare();if($('#wlQuotaMetrics'))$('#wlQuotaMetrics').innerHTML=wlAllocMetrics();if($('#wlPreview'))$('#wlPreview').innerHTML=wlPreview();for(const el of document.querySelectorAll('[data-wl-remaining]')){const r=wl.draft.find(x=>x.id===el.dataset.wlRemaining),b=r&&wlBudget(r.budgetId),other=wlIsOther(r);if(!b&&!other)continue;const z=other?wlOtherBalance(r,wl.month,true):wlBalance(b,wl.month,true),bad=z.remain<0||z.yearRemain<0;el.textContent=(other?(wlOtherData(r).scope==='project'?'Project remaining: month ':'Overall remaining: month '):'Remaining: month ')+wlFmt(z.remain)+' / year '+wlFmt(z.yearRemain)+' JH';el.classList.toggle('wl-red',bad);el.closest('[data-wl-entry]')?.classList.toggle('bad',bad)}}
function wlSave(){
 if(!wl.person||!db.people.some(p=>p.id===wl.person))return toast('Choose an existing employee.');
 if(wl.base!==wlPlanSig(wl.person,wl.month))return toast('The saved plan changed. Reload before saving.');
 if(document.querySelectorAll&&Array.from(document.querySelectorAll('[data-wl-row]')).some(el=>el.value===''||!wlQuarter(Number(el.value))||Number(el.value)<0))return toast('JH must be a non-negative multiple of 0.25.');
 if(wl.draft.some(r=>!wlQuarter(r.jh)||r.jh<0))return toast('JH must be a non-negative multiple of 0.25.');
 if(Number(wl.amount)>0)return toast('Add the pending assignment to the plan before saving.');
 let sum=wlSum(wl.draft.map(r=>r.jh)),q=wlQuota(wl.month),alerts=[];
 if(sum!==q)alerts.push('Monthly quota: '+wlFmt(sum)+' / '+wlFmt(q)+' JH.');
 for(const id of new Set(wl.draft.filter(r=>r.type==='project'&&!wlIsOther(r)).map(r=>r.budgetId))){const b=wlBudget(id);if(!b){alerts.push('No budget line for an assignment.');continue}const z=wlBalance(b,wl.month,true);if(z.remain<0||z.yearRemain<0||b.inactive)alerts.push(b.pi+' / '+b.ju+': month left '+wlFmt(z.remain)+', year left '+wlFmt(z.yearRemain)+' JH.')}
 const affected=new Map(wl.draft.map(wlRowProject).filter(Boolean).map(p=>[wlProjectKey(p.gd,p.pi),p]));for(const p of affected.values()){const z=wlProjectBalance(p.gd,p.pi,wl.month,true);if(z.remain<0||z.yearRemain<0)alerts.push(p.pi+' project total: month left '+wlFmt(z.remain)+', year left '+wlFmt(z.yearRemain)+' JH (includes Other JU/task).')}
 const total=wlTotalBalance(wl.month,true);if(total.remain<0||total.yearRemain<0)alerts.push('Overall budget after all project + Other allocations: month left '+wlFmt(total.remain)+', year left '+wlFmt(total.yearRemain)+' JH.');
 if(alerts.length&&!confirm('Review these warnings:\n\n'+alerts.join('\n')+'\n\nSave anyway?'))return;
 const w=wlData();w.plans=w.plans.filter(p=>!(p.person===wl.person&&p.month===wl.month));w.plans.push({person:wl.person,month:wl.month,rows:structuredClone(wl.draft.filter(r=>r.jh>0)),savedAt:new Date().toISOString()});changed();wlLoadDraft();render();toast('Monthly plan saved');
}
function wlPrepareRevision(parsed,w){
 const previous=new Map(w.budgets.map(b=>[b.id,b])),next=new Map(parsed.rows.map(b=>[b.id,b])),aliases=new Map();
 for(const b of parsed.rows)if(b.legacyId){const a=aliases.get(b.legacyId)||[];a.push(b.id);aliases.set(b.legacyId,a)}
 // Only unique old GD/PI identities migrate. New DMM/DPG identities never get remapped.
 let moved=0,ambiguous=0;
 const plans=w.plans.map(p=>({...p,rows:p.rows.map(r=>{
  if(r.type!=='project'||wlIsOther(r)||r.budgetId.startsWith('dmm-dpg:'))return {...r};
  const a=aliases.get(r.budgetId)||[];
  if(a.length===1&&previous.has(r.budgetId)){moved++;return {...r,budgetId:a[0]}}
  if(a.length>1)ambiguous++;
  return {...r};
 })}));
 const refs=new Set(plans.flatMap(p=>p.rows.filter(r=>r.type==='project').map(r=>r.budgetId))),removed=[...previous.values()].filter(b=>!next.has(b.id)),retained=removed.filter(b=>refs.has(b.id)).map(b=>({...b,months:Array(12).fill(0),inactive:true}));
 const priorFor=b=>previous.get(b.id)||(b.legacyId&&aliases.get(b.legacyId)?.length===1?previous.get(b.legacyId):null);
 const newLines=parsed.rows.filter(b=>!priorFor(b)).length,updated=parsed.rows.filter(b=>priorFor(b)&&JSON.stringify(priorFor(b).months)!==JSON.stringify(b.months)).length;
 return {budgets:[...parsed.rows,...retained],plans,moved,ambiguous,retained,newLines,updated};
}
async function wlImport(file){if(wl.importing)return;wl.importing=true;try{if(!wlSwitch())return;toast('Reading budget locally…');const parsed=await BudgetImport.read(file);const w=wlData(),rev=wlPrepareRevision(parsed,w),annual=wlSum(parsed.rows.flatMap(b=>b.months));
 if(!confirm('Import '+file.name+'?\n\n'+parsed.rows.length+' budget lines · '+wlFmt(annual)+' JH annual net budget\n'+rev.newLines+' new lines · '+rev.updated+' changed amounts\n'+parsed.blanks+' blank cells set to 0 · '+parsed.negatives+' negative cells retained\n'+rev.moved+' saved assignments migrated from GD / PI to DMM / Code DPG.\n'+rev.retained.length+' unmatched/removed budget lines with existing allocations will be flagged, not deleted.'+(rev.ambiguous?'\n'+rev.ambiguous+' assignments have ambiguous old identities; retained for review.':'')+'\n\nExisting employee JH values remain unchanged.'))return;
 w.budgets=rev.budgets;w.plans=rev.plans;w.importInfo={fileName:file.name,sheet:parsed.sheet,importedAt:new Date().toISOString(),mapping:'DMM_DPG'};changed();wlLoadDraft();render();toast('2027 DMM / Code DPG budget imported. Existing plans preserved.');
 }catch(e){toast('Import failed: '+e.message)}finally{wl.importing=false}}
function wlAddAssignment(){
 let amount=Number(wl.amount);if(!Number.isFinite(amount)||amount<=0||!wlQuarter(amount))return toast('Enter JH in 0.25 increments (0.25, 0.50, 0.75, 1.00…).');
 if(wl.type==='project')wlResolveTask();
 const other=wl.type==='project'&&wlOtherMode(),budget=wl.type==='project'?wlSelected():null;
 if(wl.type==='project'&&!(other?wlOtherComplete():budget))return toast(wl.ju&&wl.ju!==WL_OTHER&&wlTaskNames().length>1?'Resolve JU Nom by selecting the exact DMM and project.':'Select the complete assignment line.');
 const details=other?wlOtherDetails():null,budgetId=other?wlOtherId(details):budget?.id||'';
 let row=wl.draft.find(r=>r.type===wl.type&&r.budgetId===budgetId);
 if(row){const next=row.jh+amount;if(!wlQuarter(next))return toast('This existing row has a non-quarter JH value. Adjust it to a multiple of 0.25 first.');row.jh=wlQuarterValue(next)}
 else wl.draft.push({id:uid(),type:wl.type,budgetId,jh:wlQuarterValue(amount),...(other?{other:details}:{})});
 wl.amount='';wl.edited=true;render();toast('Assignment added to monthly plan');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-action^="wl-"]');if(!b)return;const a=b.dataset.action.slice(3);
 switch(a){
 case'tab':if(wl.tab==='allocation'&&b.dataset.tab!=='allocation'&&!wlSwitch())return;if(wl.tab==='allocation'&&b.dataset.tab!=='allocation')wlInvalidate();wl.tab=b.dataset.tab;render();break;
 case'clear-selection':wlClearSelection();render();break;
 case'employee':wl.person=b.dataset.person;wl.tab='allocation';wlLoadDraft();render();window.scrollTo({top:0});break;
 case'import':$('#wlFile').click();break;
 case'add':wlAddAssignment();break;
 case'share-view':wlOpenEmployeeView();break;
 case'remove':wl.draft=wl.draft.filter(r=>r.id!==b.dataset.id);wl.edited=true;render();break;
 case'save':wlSave();break;
 case'reload':if(wlSwitch()){wlLoadDraft();render();toast('Plan reloaded');}break;
 case'save-calendar':{const entries=Array.from(document.querySelectorAll('[data-wl-quota]'));if(entries.some(x=>x.value===''||!Number.isFinite(Number(x.value))||Number(x.value)<0||Number(x.value)>31))return toast('Enter valid working-day quotas (0–31).');wlData().calendar=Object.fromEntries(entries.map(x=>[x.dataset.wlQuota,Number(x.value)]));changed();render();toast('Working calendar saved');break}
 case'reset-calendar':if(confirm('Reset the 2027 quotas to Monday–Friday weekdays?')){wlData().calendar={};changed();render();toast('Calendar reset')}break;
 }
});
document.addEventListener('change',e=>{const el=e.target,id=el.id,v=el.value;if(id==='wlFile'&&el.files[0]){wlImport(el.files[0]);el.value='';return}
 if(id==='wlMonth'||id==='wlPerson'){if(wl.tab==='allocation'&&!wlSwitch()){render();return}if(id==='wlMonth')wl.month=v;else wl.person=v;wlLoadDraft();render();return}
 if(id==='wlType'){wl.type=v;wl.amount='';render();return}
 const fieldMap={wlGD:'gd',wlPI:'pi',wlJU:'ju'};
 if(fieldMap[id]){wlSetSelection(fieldMap[id],v);render();return}
 if(id==='wlBudgetGD'){wl.budgetGD=v;render();return}
 if(id==='wlAnnualOnly'){wl.annualOnly=el.checked;render();return}
 if(el.dataset.wlRow){let r=wl.draft.find(x=>x.id===el.dataset.wlRow),n=Number(v);if(r&&v!==''&&wlQuarter(n)&&n>=0){r.jh=wlQuarterValue(n);wl.edited=true;wlRefreshDraft()}else toast('Use JH increments of 0.25.');}
});
document.addEventListener('input',e=>{let el=e.target;if(el.dataset.wlCustom){wl.custom[el.dataset.wlCustom]=el.value;return}if(el.id==='wlAmount'){wl.amount=el.value;$('#wlPreview').innerHTML=wlPreview();const note=$('#wlShareNotice');if(note)note.textContent=wlShareNotice()}else if(el.dataset.wlRow){const r=wl.draft.find(x=>x.id===el.dataset.wlRow),n=Number(el.value);if(r&&el.value!==''&&wlQuarter(n)&&n>=0){r.jh=wlQuarterValue(n);wl.edited=true;wlRefreshDraft()}}else if(el.id==='wlFilter'){const cursor=el.selectionStart;wl.filter=el.value;render();$('#wlFilter').focus();$('#wlFilter').setSelectionRange(cursor,cursor)}});
function wlDashboardBlock(){const m=wlDefaultMonth(),s=wlMonthStats(m),w=wlData();return cardhead('Workload overview',wlMonthLabel(m)+' · JH','Workload','workload')+(!w.importInfo?empty('No budget imported','Import the 2027 Excel budget in Workload & Workforce.'): '<div class="capacity-item"><div><span>Project + Other allocation</span><b>'+wlFmt(s.alloc)+' / '+wlFmt(s.budget)+' JH</b></div><div class="bar-track"><div class="bar '+(s.remaining<0?'over':'')+'" style="width:'+Math.max(0,Math.min(100,s.budget>0?s.alloc/s.budget*100:0))+'%"></div></div><span class="muted">Budget remaining: '+wlFmt(s.remaining)+' JH · Other: '+wlFmt(s.other)+' JH</span></div><div class="capacity-item"><div><span>Employee quota filled</span><b>'+wlFmt(s.filled)+' / '+wlFmt(s.quota)+' JH</b></div><div class="bar-track"><div class="bar '+(s.gap<0?'over':'')+'" style="width:'+Math.max(0,Math.min(100,s.quota?s.filled/s.quota*100:0))+'%"></div></div><span class="muted">'+wlFmt(s.gap)+' JH quota gap · '+s.plans+' saved employee plans</span></div>')}


// Dropdown interaction is delegated because the workspace renders dynamically.
function wlComboFilter(combo,query){
 const options=Array.from(combo.querySelectorAll('[data-wl-combo-value]'));
 let count=0;
 for(const el of options){const match=wlSearchMatch(el.textContent,el.dataset.wlComboValue,query);el.hidden=!match;if(match)count++}
 combo.querySelector('.wl-combo-empty').hidden=count!==0;
 return count;
}
function wlComboClose(combo,focus=false){
 if(!combo)return;
 const pop=combo.querySelector('.wl-combo-pop'),trigger=combo.querySelector('[data-wl-combo-trigger]');
 if(pop)pop.hidden=true;if(trigger){trigger.setAttribute('aria-expanded','false');if(focus&&trigger.isConnected)trigger.focus({preventScroll:true})}
 combo.classList.remove('wl-combo-open','wl-combo-align-right','wl-combo-up');
}
function wlComboPosition(combo){
 const pop=combo.querySelector('.wl-combo-pop');if(!pop||pop.hidden)return;
 combo.classList.remove('wl-combo-align-right','wl-combo-up');
 let rect=pop.getBoundingClientRect(),viewWidth=document.documentElement.clientWidth;
 if(rect.right>viewWidth-8)combo.classList.add('wl-combo-align-right');
 const trigger=combo.querySelector('[data-wl-combo-trigger]').getBoundingClientRect(),viewHeight=window.visualViewport?.height||window.innerHeight,offset=window.visualViewport?.offsetTop||0;
 if(trigger.bottom+Math.min(rect.height,270)>offset+viewHeight-8&&trigger.top-offset>210)combo.classList.add('wl-combo-up');
}
function wlComboOpen(combo){
 for(const other of document.querySelectorAll('.wl-combo-open'))if(other!==combo)wlComboClose(other);
 const pop=combo.querySelector('.wl-combo-pop'),trigger=combo.querySelector('[data-wl-combo-trigger]'),input=combo.querySelector('[data-wl-combo-search]');
 pop.hidden=false;combo.classList.add('wl-combo-open');trigger.setAttribute('aria-expanded','true');input.value='';wlComboFilter(combo,'');wlComboPosition(combo);
 input.focus();
}
function wlComboChoose(combo,option){
 const select=combo.querySelector('select'),value=option.dataset.wlComboValue,id=select.id,unchanged=select.value===value;
 wlComboClose(combo);if(!unchanged){select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}))}
 document.getElementById(id+'-trigger')?.focus({preventScroll:true});
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-wl-combo-trigger]'),option=e.target.closest('[data-wl-combo-value]'),combo=e.target.closest('.wl-combo');
 if(trigger&&combo){if(combo.classList.contains('wl-combo-open'))wlComboClose(combo,true);else wlComboOpen(combo);return}
 if(option&&combo&&!option.hidden){wlComboChoose(combo,option);return}
 if(!combo)for(const other of document.querySelectorAll('.wl-combo-open'))wlComboClose(other);
});
document.addEventListener('input',e=>{
 if(e.target.matches('[data-wl-combo-search]'))wlComboFilter(e.target.closest('.wl-combo'),e.target.value);
});
document.addEventListener('keydown',e=>{
 const combo=e.target.closest('.wl-combo');if(!combo)return;
 const trigger=e.target.closest('[data-wl-combo-trigger]'),search=e.target.closest('[data-wl-combo-search]'),option=e.target.closest('[data-wl-combo-value]');
 if(e.key==='Escape'&&combo.classList.contains('wl-combo-open')){e.preventDefault();wlComboClose(combo,true);return}
 if(trigger&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();wlComboOpen(combo);return}
 if(!combo.classList.contains('wl-combo-open'))return;
 const visible=Array.from(combo.querySelectorAll('[data-wl-combo-value]')).filter(el=>!el.hidden);
 if(!visible.length)return;
 if(search&&e.key==='Enter'){e.preventDefault();wlComboChoose(combo,visible[0]);return}
 if((search||option)&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();const i=visible.indexOf(option),next=e.key==='ArrowDown'?Math.min(i+1,visible.length-1):i<=0?-1:i-1;
  if(next<0)combo.querySelector('[data-wl-combo-search]').focus();else visible[next].focus();
 }
});
document.addEventListener('focusin',e=>{for(const combo of document.querySelectorAll('.wl-combo-open'))if(!combo.contains(e.target))wlComboClose(combo)});
window.addEventListener('resize',()=>{for(const combo of document.querySelectorAll('.wl-combo-open'))wlComboPosition(combo)});
window.visualViewport?.addEventListener('resize',()=>{for(const combo of document.querySelectorAll('.wl-combo-open'))wlComboPosition(combo)});

document.addEventListener('keydown',e=>{
 if(e.target.id==='wlAmount'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();wlAddAssignment();$('#wlAmount')?.focus({preventScroll:true})}
});
