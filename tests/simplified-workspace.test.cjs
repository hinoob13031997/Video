const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const section=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j)};
function fieldHarness(current){
 const elements=new Map(),$=q=>{
  if(!elements.has(q))elements.set(q,{files:[],checked:false,disabled:false,hidden:false,open:false,textContent:'',_value:'',get value(){return this._value},set value(v){this._value=v;if(v==='')this.files=[]},showModal(){this.open=true},setAttribute(){}});
  return elements.get(q);
 };
 const checked=new Set(),rawDialog=$('#rawDialog'),rawRun=$('#rawRun'),rawInfo=$('#rawInfo');
 const ctx=vm.createContext({$,current,rawDialog,rawRun,rawInfo,rawActive:false,rawBaseline:null,rawCompareRequested:false,rawDraft:null,closeData(){},realData:()=>!current.empty&&!current.demo,fmt:x=>String(x),checkReady:id=>checked.has(id)&&!!$('#'+id).files[0],inspectRawFile:id=>checked.delete(id)});
 vm.runInContext(section('function rawPriorChoice(){','function inspectRawFile('),ctx);
 return {ctx,$,checked,rawDialog,rawRun,select(id,name){$('#'+id).files=[{name}];checked.add(id);ctx.refreshRaw()}};
}
test('registry hub has precisely four daily actions; settings and advanced preserve technical tools',()=>{
 const hub=html.slice(html.indexOf('<dialog id="dataDialog"'),html.indexOf('</dialog>',html.indexOf('<dialog id="dataDialog"')));
 const primary=hub.slice(hub.indexOf('class="action-grid primary-actions"'),hub.indexOf('class="quality-summary"'));
 assert.deepEqual([...primary.matchAll(/<button[^>]*id="([^"]+)"/g)].map(m=>m[1]),['rawLoadBtn','compareLoadBtn','historyBtn','reportBtn']);
 assert.match(hub,/<details id="dataAdvanced"/);for(const id of ['loadBtn','diagnoseBtn','contractHistoryBtn','idCheckBtn','downloadSnapBtn'])assert.ok(hub.indexOf('id="'+id+'"')>hub.indexOf('id="dataAdvanced"'));
 const settings=html.slice(html.indexOf('<dialog id="settingsDialog"'),html.indexOf('</dialog>',html.indexOf('<dialog id="settingsDialog"')));
 for(const id of ['rulesBtn','newBlockBtn','backupBtn','restoreBackupBtn','demoBtn'])assert.ok(settings.includes('id="'+id+'"'));
});
test('first load uses synced built-in rules without a rules file; compare still requires previous',()=>{
 const h=fieldHarness({empty:true});
 h.ctx.openRaw(true);assert.equal(h.rawRun.disabled,true);assert.equal(h.$('#rawRulesDetails').open,false);assert.match(h.$('#rawRuleStatus').textContent,/01.12.2026/);assert.equal(h.$('#rawPreviousDetails').open,true);assert.equal(h.$('#rawBaselineLabel').hidden,true);
 h.select('rawCurrent','today.xlsx');assert.equal(h.rawRun.disabled,true);
 h.select('rawPrevious','yesterday.xlsx');assert.equal(h.ctx.rawPriorChoice(),'file');assert.equal(h.rawRun.disabled,false);assert.equal(h.rawRun.textContent,'Рассчитать и сравнить');
 h.$('#rawRules').files=[{name:'bad.xlsx'}];h.ctx.refreshRaw();assert.equal(h.rawRun.disabled,true);
 h.select('rawRules','rules.xlsx');assert.equal(h.rawRun.disabled,false);assert.match(h.$('#rawRuleStatus').textContent,/файл проверен/);
 h.ctx.resetRawRegistry('rawRules');h.ctx.refreshRaw();assert.equal(h.rawRun.disabled,false);assert.match(h.$('#rawRuleStatus').textContent,/01.12.2026/);
});
test('repeat load uses applied rules and the current snapshot; explicit file overrides baseline',()=>{
 const h=fieldHarness({file:'first.xlsx',n:12,rulesName:'rules.xlsx',rulesConfig:{a:{c:[]}}});
 h.select('rawCurrent','stale.xlsx');h.select('rawPrevious','stale-old.xlsx');
 h.ctx.openRaw();assert.equal(h.$('#rawCurrent').files.length,0);assert.equal(h.$('#rawPrevious').files.length,0);
 assert.equal(h.$('#rawUseDraft').checked,true);assert.equal(h.$('#rawRulesDetails').open,false);assert.equal(h.ctx.rawPriorChoice(),'baseline');assert.equal(h.$('#rawUseBaseline').checked,true);
 h.select('rawCurrent','new.xlsx');assert.equal(h.rawRun.disabled,false);
 h.$('#rawUseDraft').checked=false;h.ctx.refreshRaw();assert.equal(h.rawRun.disabled,false);assert.match(h.$('#rawRuleStatus').textContent,/01.12.2026/);h.$('#rawUseDraft').checked=true;h.ctx.refreshRaw();
 h.select('rawPrevious','earlier.xlsx');assert.equal(h.ctx.rawPriorChoice(),'file');assert.equal(h.$('#rawUseBaseline').disabled,true);
 h.$('#rawPrevious').value='';h.ctx.refreshRaw();assert.equal(h.ctx.rawPriorChoice(),'baseline');
 h.$('#rawUseBaseline').checked=false;h.ctx.refreshRaw();assert.equal(h.ctx.rawPriorChoice(),'none');assert.equal(h.rawRun.disabled,false);assert.equal(h.rawRun.textContent,'Рассчитать воронку');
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
test('history remains opt-in: no persistence by default and demo never saved',async()=>{
 const saved=[],ctx=vm.createContext({prefs:{},saveHistorySnapshot:async s=>saved.push(s.file),setStatus(){}});
 vm.runInContext(section('async function autoSaveHistory(','function closeData()'),ctx);
 const first={file:'first',observedAt:'2026-01-01'},second={file:'second'};
 await ctx.autoSaveHistory(second,first);assert.deepEqual(saved,[]);
 ctx.prefs.autoHistory=true;await ctx.autoSaveHistory({demo:true},first);assert.deepEqual(saved,[]);
 await ctx.autoSaveHistory(second,first);assert.deepEqual(saved,['first','second']);
});
