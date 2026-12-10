const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const section=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
function fieldHarness(current){
 const elements=new Map(),$=q=>{
  if(!elements.has(q))elements.set(q,{files:[],checked:false,disabled:false,hidden:false,open:false,textContent:'',_value:'',get value(){return this._value},set value(v){this._value=v;if(v==='')this.files=[]},showModal(){this.open=true},setAttribute(){}});
  return elements.get(q);
 };
 const checked=new Set(),rawDialog=$('#rawDialog'),rawRun=$('#rawRun'),rawInfo=$('#rawInfo');
 const ctx=vm.createContext({$,current,rawDialog,rawRun,rawInfo,rawActive:false,rawCurrentSnapshot:null,rawCompareRequested:false,rawDraft:null,localRules:()=>null,realData:()=>!current.empty&&!current.demo,fmt:x=>String(x),checkReady:id=>checked.has(id)&&!!$('#'+id).files[0],inspectRawFile:id=>checked.delete(id)});
 vm.runInContext(section('function rawPriorChoice(){','function inspectRawFile('),ctx);
 return {ctx,$,checked,rawDialog,rawRun,select(id,name){$('#'+id).files=[{name}];checked.add(id);ctx.refreshRaw()}};
}
test('dashboard has direct load and compare, no settings or CRM-like dialogs; analytical actions remain',()=>{
 assert.match(html,/<button[^>]*id="rawLoadBtn"[^>]*>/);
 assert.match(html,/<button[^>]*id="compareLoadBtn"[^>]*>/);
 for(const id of ['dataDialog','settingsDialog','historyDialog','newBlockDialog','contractDialog','agingDialog','idsDialog','uploadDialog','blockColorDialog','diagnosticDialog','previewDialog','flowAdvanced','draftCountBtn'])assert.ok(!html.includes('id="'+id+'"'),id);
 for(const id of ['rawDialog','routesDialog','detailsDialog','registryAuditDialog','comparisonOverview','aiBtn','filtersBtn','structureBtn','rulesDialog'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.ok(html.includes('rules-editor.js'));
});
test('load requires only current registry and optional checked rules',()=>{
 const h=fieldHarness({empty:true});
 h.ctx.openRaw();assert.equal(h.rawRun.disabled,true);assert.equal(h.$('#rawPreviousDetails').hidden,true);assert.match(h.$('#rawRuleStatus').textContent,/09.12.2026/);
 h.select('rawCurrent','today.xlsx');assert.equal(h.rawRun.disabled,false);assert.equal(h.rawRun.textContent,'Рассчитать воронку');
 h.$('#rawRules').files=[{name:'bad.xlsx'}];h.ctx.refreshRaw();assert.equal(h.rawRun.disabled,true);
 h.select('rawRules','rules.xlsx');assert.equal(h.rawRun.disabled,false);assert.match(h.$('#rawRuleStatus').textContent,/файл проверен/);
 h.ctx.resetRawRegistry('rawRules');h.ctx.refreshRaw();assert.equal(h.rawRun.disabled,false);
});
test('compare without current requires two raw registries; no local snapshot history',()=>{
 const h=fieldHarness({empty:true});h.ctx.openRaw(true);
 assert.equal(h.$('#rawPreviousDetails').hidden,false);assert.equal(h.rawRun.disabled,true);
 h.select('rawCurrent','today.xlsx');assert.equal(h.rawRun.disabled,true);
 h.select('rawPrevious','yesterday.xlsx');assert.equal(h.rawRun.disabled,false);assert.equal(h.rawRun.textContent,'Сравнить периоды');
});
test('compare existing screen uses only prior Excel under matching rules',()=>{
 const h=fieldHarness({file:'first.xlsx',n:12,rulesName:'rules.xlsx',rulesConfig:{a:{c:[]}}});
 h.ctx.openRaw(true);assert.equal(h.ctx.rawCurrentChoice(),'screen');assert.equal(h.$('#rawUseDraft').checked,true);
 h.select('rawPrevious','earlier.xlsx');assert.equal(h.rawRun.disabled,false);
 h.$('#rawUseDraft').checked=false;h.ctx.refreshRaw();assert.equal(h.ctx.rawCurrentChoice(),'none');assert.equal(h.rawRun.disabled,true);assert.match(h.$('#rawCurrentStatus').textContent,/другим правилам/);
 h.select('rawCurrent','new.xlsx');assert.equal(h.ctx.rawCurrentChoice(),'file');assert.equal(h.rawRun.disabled,false);
});
test('new load from current screen does not accidentally use previous data',()=>{
 const h=fieldHarness({file:'first.xlsx',n:12,rulesName:'rules.xlsx',rulesConfig:{a:{c:[]}}});
 h.ctx.openRaw();assert.equal(h.ctx.rawCurrentChoice(),'none');assert.equal(h.rawRun.disabled,true);
 h.select('rawCurrent','today.xlsx');assert.equal(h.rawRun.disabled,false);assert.equal(h.ctx.rawPriorChoice(),'none');
});
test('automatic diagnostics share one running worker, ignore stale results, and surface completed status',async()=>{
 const rows=[{type:'Дубли ID',code:'root',count:2}],pending=[],summary=[];
 const ctx=vm.createContext({current:{n:2},singleMode:false,analysis:{beforeCount:{root:1},blockAdded:{},blockRemoved:{}},nodes:[],computeJob:1,attentionPromise:null,attentionAbort:null,attentionDiagnostics:[],attentionChecked:false,attentionChecking:false,attentionError:'',attentionOpen:false,AbortController,W:{cleanSnapshot:s=>s},filterOptions:()=>({}),runAnalysis:(action,payload,signal)=>new Promise(resolve=>pending.push({resolve,signal,payload})),renderDiagram(){summary.push('render')},renderAttention(){},$:()=>({}),updateQualityStatus(){summary.push('status')}});
 vm.runInContext(section('function checkAttention(){','function enhanceInspector()'),ctx);
 const first=ctx.checkAttention();assert.equal(ctx.checkAttention(),first);assert.equal(pending.length,1);assert.equal(pending[0].payload.previous,true);
 ctx.computeJob=2;ctx.attentionPromise=null;ctx.attentionChecked=false;const second=ctx.checkAttention();
 pending[0].resolve([{type:'old'}]);await first;assert.equal(ctx.attentionChecked,false);assert.equal(ctx.attentionDiagnostics.length,0);
 pending[1].resolve(rows);await second;assert.equal(ctx.attentionChecked,true);assert.equal(ctx.attentionDiagnostics,rows);assert.equal(ctx.attentionPromise,null);assert.ok(summary.includes('render'));
});
test('removed registry history and backup code cannot run from dashboard; old browser data is not deleted',()=>{
 for(const marker of ['autoSaveHistory','saveHistorySnapshot','openHistory','openAging','restoreBackupBtn','newBlockCreate'])assert.ok(!src.includes(marker),marker);
 assert.ok(!src.includes('localStorage.clear('));assert.ok(!src.includes('indexedDB.deleteDatabase('));
});
test('actual comparison handler reuses screen and applies identical effective config to previous Excel',async()=>{
 const config={A:{c:[]}},shown={file:'today.xlsx',n:10,rulesConfig:config,rulesName:'Rules A'},prevFile={name:'prior.xlsx'},calls=[],accepted=[];
 const fields=new Map(),$=q=>{if(!fields.has(q))fields.set(q,{files:[],value:'',checked:false,textContent:'',addEventListener(){}});return fields.get(q)};
 $('#rawPrevious').files=[prevFile];$('#rawUseDraft').checked=true;
 const rawRun={disabled:false,addEventListener(type,fn){this.run=fn}},rawDialog={close(){this.closed=true}};
 const ctx=vm.createContext({$,rawRun,rawDialog,rawInfo:{},rawActive:false,rawCancelled:false,rawCompareRequested:true,rawDraft:{config,name:'Rules A'},rawCurrentSnapshot:shown,rawRegistrySources:new WeakMap([[shown,{file:{name:'today.xlsx'},sheet:'Реестр'}]]),aiAfterCompare(){},rawCurrentChoice:()=> 'screen',persistActiveRules(){},refreshRaw(){},rawSheet:()=> 'Реестр',W:{cleanSnapshot:s=>({...s})},calculateRaw:async(...a)=>{calls.push(a);return{file:a[1].name,rulesConfig:a[2].config,rulesName:a[2].name}},acceptSnapshots:async(...a)=>accepted.push(a)});
 const a=src.indexOf("rawRun.addEventListener('click',async()=>{"),b=src.indexOf("$('#welcomeData').addEventListener",a);
 vm.runInContext(src.slice(a,b),ctx);
 await rawRun.run();assert.equal(calls.length,1);assert.equal(calls[0][1],prevFile);assert.equal(calls[0][2].config,config);assert.equal(accepted.length,1);assert.equal(accepted[0][0].file,'today.xlsx');assert.equal(accepted[0][1].file,'prior.xlsx');assert.equal(rawDialog.closed,true);assert.equal(accepted[0][3].current.file.name,'today.xlsx');assert.equal(accepted[0][3].previous.file,prevFile);
 // Both files are recalculated when a new current file is selected; previous uses the first result's config.
 const currentFile={name:'new.xlsx'},newConfig={B:{c:[]}};$('#rawCurrent').files=[currentFile];ctx.rawCurrentChoice=()=> 'file';calls.length=0;accepted.length=0;
 ctx.calculateRaw=async(...a)=>{calls.push(a);return {file:a[1].name,rulesConfig:newConfig,rulesName:'Rules B'}};
 await rawRun.run();assert.equal(calls.length,2);assert.equal(calls[0][1],currentFile);assert.equal(calls[1][2].config,newConfig);assert.equal(accepted[0][0].file,'new.xlsx');assert.equal(accepted[0][3].current.file,currentFile);
 // Failures never replace the displayed snapshots.
 ctx.calculateRaw=async()=>{throw Error('Missing column')};accepted.length=0;await rawRun.run();assert.equal(accepted.length,0);assert.match(ctx.rawInfo.textContent,/Missing column/);
});

test('edited rules force recalculation of both files rather than comparing stale numbers',()=>{
 const old={A:{c:[]}},edited={B:{c:[]}},h=fieldHarness({file:'first.xlsx',n:12,rulesName:'Rules A',rulesConfig:old});
 h.ctx.openRaw(true,{config:edited,name:'Локальные правила'});assert.equal(h.ctx.rawCurrentSnapshot,null);
 h.select('rawPrevious','prior.xlsx');assert.equal(h.rawRun.disabled,true);
 h.select('rawCurrent','today.xlsx');assert.equal(h.rawRun.disabled,false);assert.equal(h.ctx.rawDraft.config,edited);
 assert.equal(h.$('#rawTitle').textContent,'Пересчитать по новым правилам');
});
test('saved local rules are selected on next load, without persisting the registry',()=>{
 const h=fieldHarness({empty:true}),config={root:{c:[]},dead:{c:[]}};
 h.ctx.localRules=()=>({config,name:'Локальные правила'});h.ctx.openRaw();
 assert.equal(h.$('#rawUseDraft').checked,true);assert.equal(h.ctx.rawDraft.config,config);
 assert.equal(h.ctx.rawCurrentChoice(),'none');
});
