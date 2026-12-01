const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const A=require('../registry-audit.js'),AI=require('../local-ai.js'),XLSX=require('../vendor/xlsx.full.min.js');
const root=path.join(__dirname,'..'),cols=[A.ID,A.DEBT,'Дата смерти','Рабочий статус','PERSONAL_HEADER'];
function profile(rows){const p=A.createProfile(cols,[{col:'Рабочий статус',op:'in',val:'Иск наследство; Наследство'}]);rows.forEach(p.add);return p.finish()}
test('full registry audit counts missing cells, decimal commas, bad dates, duplicates, unknown statuses and never sends raw values',()=>{
 const rows=[['SECRET_ID','1 234,56','29.02.2024','Иск наследство','SECRET_FIO'],['SECRET_ID','ошибка','31.02.2026','SECRET_STATUS','SECRET_FIO'],['',-12,'','',null]];
 const p=profile(rows),s={n:3,ids:rows.map(r=>r[0]),idx:new Map([['SECRET_ID',0]]),duplicate:new Set(['SECRET_ID']),registryAudit:p};
 const a=A.auditSummary(s);
 assert.deepEqual([a.rows,a.columnCount,a.missingId,a.duplicateIds,a.duplicateExtraRows,a.invalidMoney,a.invalidDates,a.outsideStatusRules],[3,5,1,1,1,1,1,1]);
 assert.equal(a.columns[1].sum,1222.56);assert.equal(a.columns[1].negative,1);assert.equal(a.columns[4].empty,1);
 assert.equal(a.columns[3].localValues.find(x=>x.name==='SECRET_STATUS').count,1);
 const safe=A.safeProfile(a);assert.doesNotMatch(JSON.stringify(safe),/SECRET|PERSONAL_HEADER/);assert.equal(safe.columns[4].name,'Столбец 5 (без раскрытия названия)');
 assert.deepEqual(safe.columns[3].knownCategories,[['Иск наследство',1]]);assert.equal(safe.columns[3].other,1);
});
test('compare exact working status categories across snapshots without sending names',()=>{
 const make=rs=>({columns:profile(rs).columns});
 const a=make([['1',1,null,'Новый статус'],['2',2,null,'Новый статус'],['3',3,null,'Наследство']]),b=make([['1',1,null,'наследство']]);
 const d=A.compareStatuses(a,b);assert.equal(d.count,1);assert.equal(d.rows,2);assert.equal(d.added[0].name,'Новый статус');
 a.columns[3].localValuesComplete=false;assert.equal(A.compareStatuses(a,b),null);
});
test('classification distinguishes registry, rules, calculated snapshot and rejects duplicate canonical headings',()=>{
 assert.equal(A.classify([[A.ID,A.DEBT]]).type,'registry');
 assert.equal(A.classify([['Инструкция'],['Код блока','Колонка','Условие']]).type,'rules');
 assert.equal(A.classify([[A.ID,'Блок']]).type,'snapshot');
 assert.equal(A.classify([['ФИО','ID']]).type,'unknown');
 assert.equal(A.classify([[A.ID,'x [ID договора внутренний]']]).duplicates.length,1);
});
function wbFile(sheets,shared=true){const wb=XLSX.utils.book_new();for(const [name,rows] of sheets)XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),name);return new File([XLSX.write(wb,{type:'buffer',bookType:'xlsx',bookSST:shared,compression:true})],'test.xlsx')}
async function workerResult(file,role){
 const env={File,Blob,TextDecoder,TextDecoderStream,TransformStream,DecompressionStream,performance,setTimeout,console,RegistryAudit:A,importScripts:()=>{},self:{}};
 const result=new Promise((resolve,reject)=>{env.self.postMessage=resolve;setTimeout(()=>reject(Error('worker timeout')),10000).unref()});
 vm.runInNewContext(fs.readFileSync(path.join(root,'import-audit-worker.js'),'utf8'),env);
 await env.self.onmessage({data:{file,role}});return result;
}
test('real XLSX shared and non-shared strings: scan headers across sheets, not records',async()=>{
 for(const shared of [true,false]){
  const f=wbFile([['Титул',[['Служебный лист']]],['Реестр',[cols,['SECRET_RECORD',123,'1.1.2025','SECRET_STATUS','SECRET_FIO']]],['Второй',[cols]]],shared);
  const r=await workerResult(f,'registry');assert.equal(r.error,undefined,r.error);assert.deepEqual(Array.from(r.sheets,s=>s.type),['unknown','registry','registry']);assert.doesNotMatch(JSON.stringify(r),/SECRET|PERSONAL_HEADER/);
 }
 const rules=await workerResult(wbFile([['Как читать правила',[['Инструкция']]],['Правила',[['Заголовок'],['Код блока','Колонка','Условие'],['A','Дата смерти','заполнено']]]]),'rules');
 assert.equal(rules.error,undefined,rules.error);assert.equal(rules.rulesSheet,'Правила');assert.equal(rules.sheets[1].type,'rules');
});
test('profile scales to 607117 rows without storing cell values or rows',()=>{
 const p=A.createProfile(cols),row=['ID',100,'01.01.2026','Наследство','secret'];
 for(let i=0;i<607117;i++)p.add(row);
 const d=p.finish();assert.equal(d.rows,607117);assert.equal(d.columns[1].sum,60711700);assert.ok(JSON.stringify(d).length<5000);
});
test('restricted retrieval reaches blocks and routes outside the initial selection; results have exact full totals',()=>{
 const blocks=Array.from({length:100},(_,i)=>({code:'b'+i,name:'Блок '+i,calculated:true,beforeCalculated:true,now:100-i,before:100-i}));
 const routes=Array.from({length:99},(_,i)=>({from:'b'+i,to:'b'+(i+1),count:100-i}));
 const base=AI.makeContext({blocks,routes,comparison:true,selected:'b0'}),full=AI.makeContext({blocks,routes,comparison:true,selected:'b0',limits:{blocks:Infinity,routes:Infinity}});
 assert.ok(!base.blocks.some(b=>b[0]==='b99'));
 const details=AI.enrichContext(base,full,null,null,{blocks:['b99','__proto__'],routes:['b99','b98'],columns:['SECRET']});
 assert.ok(details.blocks.some(b=>b[0]==='b99'));assert.deepEqual(details.routeTotals.find(x=>x.code==='b99'),{code:'b99',incoming:2,outgoing:0,routeCount:1,shown:1});
 assert.ok(details.routes.some(r=>r[0]==='b98'&&r[1]==='b99'&&r[2]===2));assert.doesNotMatch(JSON.stringify(details),/SECRET|__proto__/);
});
test('planner only selects allowlisted aggregate fields; mocked local API two-phase request excludes raw cells',async()=>{
 const p=profile([['SECRET_ID',123,null,'SECRET_STATUS','SECRET_PERSON']]);
 const a=A.safeProfile(A.auditSummary({n:1,ids:['SECRET_ID'],idx:new Map([['SECRET_ID',0]]),duplicate:new Set(),registryAudit:p}));
 const c=AI.makeContext({blocks:[{code:'root',name:'Все должники',calculated:true,now:1}]});
 const calls=[],fake=async(url,opts)=>{if(url.endsWith('/tags'))return{ok:true,json:async()=>({models:[{model:'qwen3:4b',size:2}]})};const body=JSON.parse(opts.body);calls.push(body);return{ok:true,json:async()=>({done:true,message:{content:JSON.stringify(calls.length===1?{blocks:['root','evil'],routes:['evil'],columns:['col5','SECRET_PERSON']}:{answer:'Проверено',focus:['root','evil']})}})}};
 const r=await AI.ask('Что в col5?',c,undefined,fake,[],{full:c,profile:a});
 assert.equal(r.context.registryDetails[0].current.code,'col5');assert.equal(r.context.registryDetails.length,1);assert.deepEqual(r.focus,['root']);assert.equal(calls.length,2);
 assert.doesNotMatch(JSON.stringify(calls),/SECRET|PERSONAL_HEADER|evil/);
 assert.equal(calls[0].tools,undefined);assert.equal(calls[1].tools,undefined);
});
test('existing streaming engine reads selected workbook sheet and feeds audit for every nonempty row',async()=>{
 const source=fs.readFileSync(path.join(root,'engine.html'),'utf8');
 const codec=source.slice(source.indexOf('const utf8 = new TextDecoder'),source.indexOf('function neededColNames()'));
 const env={File,Blob,TextDecoder,TextDecoderStream,TransformStream,DecompressionStream,performance,setTimeout,console};
 vm.runInNewContext(codec+'\nthis.read={bigOpen,forEachDataRow};',env);
 const file=wbFile([['Титул',[['метаданные']]],['Реестр',[cols,['a',20,'01.01.2026','Наследство','x'],['b','ошибка',null,'Иск наследство',null],['',null,'31.02.2026','Новое',null]]]]);
 const ctx=await env.read.bigOpen(file),sheet=ctx.sheets.find(s=>s.name==='Реестр');let p;
 await env.read.forEachDataRow(file,ctx,sheet.path,headers=>{p=A.createProfile(Array.from(headers))},(i,row)=>p.add(row));
 const result=p.finish();assert.equal(result.rows,3);assert.equal(result.columns[1].sum,20);assert.equal(result.columns[1].invalid,1);assert.equal(result.columns[2].invalid,1);assert.equal(result.columns[4].empty,2);
});
test('planner failure falls back to local exact field selection',async()=>{
 const p={rows:3,columnCount:1,columns:[{code:'col1',name:'Сумма долга',kind:'money',empty:0,numeric:3,invalid:0,sum:10}]},c=AI.makeContext({blocks:[{code:'root',name:'Все должники',calculated:true,now:3}]});let calls=0;
 const fake=async(url,opts)=>url.endsWith('/tags')?{ok:true,json:async()=>({models:[{model:'qwen3:4b',size:2}]})}:{ok:true,json:async()=>({message:{content:++calls===1?'invalid JSON':'{"answer":"Ответ","focus":[]}'}})};
 const r=await AI.ask('Что в col1?',c,undefined,fake,[],{full:c,profile:p});assert.equal(r.context.registryDetails[0].current.sum,10);assert.equal(calls,2);
});
