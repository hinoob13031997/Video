const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const RegistryAudit=require('../registry-audit.js'),AI=require('../local-ai.js');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'app.js'),'utf8');
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.handlers={};this.style={};this._text='';this.open=false;this.hidden=false;this.disabled=false;this.value=''}
 set textContent(v){this._text=String(v??'');this.children=[]}
 get textContent(){return this._text+this.children.map(c=>typeof c==='string'?c:c.textContent).join(' ')}
 append(...nodes){this.children.push(...nodes)}
 appendChild(n){this.append(n);return n}
 replaceChildren(...nodes){this._text='';this.children=nodes}
 addEventListener(type,fn){this.handlers[type]=fn}
 click(){if(!this.disabled)return this.handlers.click?.({type:'click'})}
 showModal(){if(this.open)throw Error('already open');this.open=true}
 close(){this.open=false}
 scrollIntoView(){}
 focus(){}
}
const sections=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
function harness({loaded=true,withPrevious=false}={}){
 const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
 const profile=RegistryAudit.createProfile([RegistryAudit.ID,RegistryAudit.DEBT,'Дата смерти','Рабочий статус','Неизвестный столбец'],[{col:'Рабочий статус',op:'in',val:'Иск наследство'}]);
 profile.add(['test-1',100,'31.02.2026','Иск наследство','private']);profile.add(['test-1','ошибка',null,'Новый статус','private']);profile.add(['',0,null,'Иск наследство',null]);
 const snapshot={n:3,ids:['test-1','test-1',''],idx:new Map([['test-1',0]]),duplicate:new Set(['test-1']),registryAudit:profile.finish(),sheet:'Реестр'};
 const current=loaded?snapshot:{empty:true},audit=loaded?RegistryAudit.auditSummary(current):null,analysis={};
 const context=AI.makeContext({blocks:[{code:'root',name:'Все должники',calculated:true,now:3}],comparison:false,selected:'root'});
 const requests=[],exports=[];
 const env={console,$,document:{createElement:t=>new Element(t)},fmt:n=>Number(n||0).toLocaleString('ru-RU'),RegistryAudit,current,previous:withPrevious?snapshot:null,singleMode:!withPrevious,
  registryAuditFor:s=>s===snapshot?audit:null,aiRunning:null,aiConnected:true,aiChatScope:null,aiChatHistory:[],aiChatResetReason:'',aiResult:null,computeJob:1,analysis,
  AI:{...AI,ask:async(q,c)=>{requests.push(q);return {answer:'Проверенный ответ',focus:[],context:AI.enrichContext(c,context,RegistryAudit.safeProfile(audit),null,{columns:['col2'],blocks:['root'],routes:[]})}}},
  W:{exportXlsx:async(sheets,name)=>exports.push({sheets,name})},
  aiOpen(){ $('#aiPanel').hidden=false },aiSyncConversation(){},aiContext:()=>context,aiSource:()=>({full:context,profile:RegistryAudit.safeProfile(audit),priorProfile:null,statusChanges:null}),
  aiStatus(t,state){$('#aiStatus').textContent=t;$('#aiStatus').state=state},motionReduced:()=>true,aiRenderHistory(){},aiUpdateScope(){},
  setStatus(){},aiShowBlock(){},aiShowRoute(){},AbortController
 };
 // aiRun/aiDone need to update the same VM script bindings used in aiAsk.
 vm.createContext(env);
 vm.runInContext(sections('const auditQuestion=','function aiRenderHistory()')+'\n'+
   sections('function aiRenderFacts()','async function aiConnect()')+'\n'+
   sections('async function aiAsk(','async function aiDownload()')+'\n'+
   'function aiRun(){aiRunning={c:new AbortController()};return aiRunning} function aiDone(r){if(aiRunning===r)aiRunning=null}',env);
 return {env,$,requests,exports};
}
test('loaded registry: both real click handlers open the report with metrics and column list; local export works',async()=>{
 const {$,exports}=harness();
 $('#aiAuditBtn').click();
 assert.equal($('#registryAuditDialog').open,true);
 assert.match($('#registryAuditBody').textContent,/Повторяющихся ID 1/);
 assert.match($('#registryAuditBody').textContent,/Некорректных дат \(ячейки\) 1/);
 assert.match($('#registryAuditBody').textContent,/Неизвестный столбец/);
 assert.equal($('#auditAsk').disabled,false);
 assert.equal($('#auditExport').disabled,false);
 // Re-opening is harmless and rebuilds current data.
 $('#registryAuditBtn').click();assert.equal($('#registryAuditDialog').open,true);
 await $('#auditExport').click();
 assert.equal(exports.length,1);assert.match(exports[0].name,/проверка_реестра/);
});
test('report without a registry opens a clear message instead of silently failing',()=>{
 const {$}=harness({loaded:false});
 $('#dataDialog').showModal();$('#registryAuditBtn').click();
 assert.equal($('#dataDialog').open,false);assert.equal($('#registryAuditDialog').open,true);
 assert.match($('#registryAuditBody').textContent,/нет профиля исходного Excel/);
 assert.equal($('#auditAsk').disabled,true);
});
test('click Explain with AI: report closes, initial aggregate renders, model returns, request releases',async()=>{
 const {env,$,requests}=harness();
 $('#aiAuditBtn').click();$('#auditAsk').click();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal($('#registryAuditDialog').open,false);
 assert.equal(requests.length,1);assert.match(requests[0],/Проанализируй качество/);
 assert.equal($('#aiResult').hidden,false);
 assert.match($('#aiQueryFacts').textContent,/Текущий лист · без фильтров/);
 assert.match($('#aiQueryFacts').textContent,/Сумма долга/);
 assert.equal($('#aiAnswer').textContent,'Проверенный ответ');
 assert.equal(env.aiRunning,null);
});
test('render failure before model call releases busy state and restores the original question',async()=>{
 const {env,$,requests}=harness();
 const initialText='Проверь реестр';$('#aiQuestion').value=initialText;
 $('#aiQueryFacts').replaceChildren=()=>{throw Error('render failure')};
 await vm.runInContext('aiAsk("audit")',env);
 assert.equal(requests.length,0);assert.equal(env.aiRunning,null);assert.equal($('#aiQuestion').value,initialText);
 assert.match($('#aiProgress').textContent,/render failure/);
});
test('report action buttons are above the scrollable body',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const dialog=html.slice(html.indexOf('<dialog id="registryAuditDialog"'));
 assert.ok(dialog.indexOf('id="auditAsk"')<dialog.indexOf('id="registryAuditBody"'));
 assert.ok(dialog.indexOf('id="auditExport"')<dialog.indexOf('id="registryAuditBody"'));
});
