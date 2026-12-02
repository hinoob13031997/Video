const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../registry-audit.js'),Q=require('../registry-query.js'),AI=require('../local-ai.js'),Insights=require('../flow-insights.js');
const headers=[A.ID,A.DEBT,'Дата смерти','Наименование цессии в КСК','Рабочий статус','SECRET_UNKNOWN_HEADER','ФИО должника'];
const rows=[
 ['SECRET_ID_1',700000,'01.01.2025','SECRET_PORTFOLIO_A','Отказ','x','SECRET_PERSON_1'],
 ['SECRET_ID_2',600000,'15.02.2025','SECRET_PORTFOLIO_B','Отказ',null,'SECRET_PERSON_2'],
 ['SECRET_ID_2',500000,'2025-02-16','SECRET_PORTFOLIO_B','Отказ','y','SECRET_PERSON_3'],
 ['SECRET_ID_4',400000,'2026-01-01','SECRET_PORTFOLIO_A','Обещание','z','SECRET_PERSON_4'],
 ['',800000,'2025-03-15','SECRET_PORTFOLIO_A','Отказ',null,'SECRET_PERSON_5'],
 ['SECRET_ID_6',null,null,'SECRET_PORTFOLIO_A','Отказ',null,'SECRET_PERSON_6']
];
const profileBuilder=A.createProfile(headers);rows.forEach(r=>profileBuilder.add(r));const profile=A.safeProfile({rows:rows.length,columnCount:headers.length,columns:profileBuilder.finish().columns});
const context=AI.makeContext({comparison:true,selected:'dead',blocks:[{code:'root',name:'Все должники',calculated:true,beforeCalculated:true,before:6,now:6},{code:'dead',name:'Умершие',parent:'root',calculated:true,beforeCalculated:true,now:5,before:5},{code:'B',name:'Судебного акта нет',parent:'dead',calculated:true,beforeCalculated:true,now:3,before:3}]});
const cat=Q.catalog(profile,context.blocks,true),localNames=Object.fromEntries(headers.map((h,i)=>['col'+(i+1),h]));
const plan=(p={})=>({enabled:true,period:'current',includeBlocks:[],excludeBlocks:[],filters:[],groupBy:'',groupMode:'',sumColumn:'',...p});
function run(raw,rs=rows,hs=headers){
 const p=Q.validate(raw,cat),acc=Q.createAccumulator(p,cat,hs,{expectedRows:rs.length,expectedIds:rs.map(r=>r[hs.indexOf(A.ID)]),scopeBits:{dead:Uint8Array.of(31),B:Uint8Array.of(21)},localNames});rs.forEach(acc.add);return {p,result:acc.finish()};
}
test('arbitrary aggregate crosses amount, date, block, and non-block field; distinguishes rows, IDs and missing ID',()=>{
 const {result}=run(plan({includeBlocks:['dead'],excludeBlocks:['B'],filters:[{column:'col2',op:'gte',value:'500000'},{column:'col3',op:'lt',value:'2026-01-01'},{column:'col5',op:'eq',value:'Отказ'}],sumColumn:'col2'}));
 assert.deepEqual({n:result.matched,ids:result.uniqueIds,missing:result.missingId,sum:result.sum},{n:1,ids:1,missing:0,sum:600000});
 const r=run(plan({filters:[{column:'col2',op:'gte',value:'500000'}],sumColumn:'col2'})).result;
 assert.equal(r.matched,4);assert.equal(r.uniqueIds,2);assert.equal(r.missingId,1);assert.equal(r.sum,2600000);
});
test('catalog excludes raw headers, denies identifier equality and grouping, and only permits missingness for unknowns',()=>{
 assert.doesNotMatch(JSON.stringify(cat),/SECRET_|ФИО/);
 for(const p of [plan({groupBy:'col1',groupMode:'category'}),plan({filters:[{column:'col7',op:'eq',value:'SECRET_PERSON_1'}]}),plan({sumColumn:'col1'}),plan({filters:[{column:'col6',op:'gt',value:'5'}]}),plan({includeBlocks:['unknown']}),plan({period:'else'}),{...plan(),sql:'DROP TABLE'}])assert.throws(()=>Q.validate(p,cat),/безопасный запрос/);
 assert.equal(run(plan({filters:[{column:'col6',op:'empty',value:''}]})).result.matched,3);
});
test('group totals and known sums are accurate; local labels remain local, aliases and small-sample sums are safe',()=>{
 const raw=plan({groupBy:'col4',groupMode:'category',sumColumn:'col2'}),{p,result}=run(raw);
 assert.equal(result.groupCount,2);assert.equal(result.sum,3000000);assert.deepEqual(result.groups.map(g=>[g.rows,g.sum]),[[4,1900000],[2,1100000]]);
 const local=Q.localResults([{period:'current',result}],p),model=Q.safeResults([{period:'current',result}],p);
 assert.match(JSON.stringify(local),/SECRET_PORTFOLIO_A/);assert.doesNotMatch(JSON.stringify(model),/SECRET|1900000|1100000/);
 assert.equal(model[0].groups[0].group,local[0].groups[0].alias);assert.equal(model[0].sum,3000000);
 assert.equal(model[0].groups[0].sum,null);assert.equal(model[0].groups[1].sum,null);
});
test('comparison maps columns by header, not physical position; rejects changed row order and missing columns',()=>{
 const hs=headers.slice().reverse(),rs=rows.map(r=>r.slice().reverse()),p=plan({period:'both',groupBy:'col3',groupMode:'year',sumColumn:'col2'});
 const r=run(p,rs,hs).result;assert.equal(r.sum,3000000);assert.deepEqual(r.groups.map(g=>[g.label,g.rows]),[['2025',4],['2026',1],['Не заполнено',1]]);
 const validated=Q.validate(p,cat),acc=Q.createAccumulator(validated,cat,headers,{expectedRows:rows.length,expectedIds:rows.map(r=>r[0]),localNames});
 assert.throws(()=>acc.add(rows[1]),/Порядок строк/);
 assert.throws(()=>run(p,rows.map(r=>r.slice(0,2)),headers.slice(0,2)),/отсутствует/);
 assert.throws(()=>Q.validate(plan({period:'both'}),Q.catalog(profile,context.blocks,false)),/безопасный/);
});
test('numeric and date buckets, invalid values, and empty match are not fabricated',()=>{
 const r=run(plan({groupBy:'col2',groupMode:'debtBand',sumColumn:'col2'})).result;
 assert.equal(r.groupCount,3);assert.ok(r.groups.some(g=>g.label==='500 тыс.–1 млн'&&g.rows===4));
 assert.equal(run(plan({filters:[{column:'col2',op:'gt',value:'999999999'}],sumColumn:'col2'})).result.sum,null);
 assert.throws(()=>Q.validate(plan({filters:[{column:'col3',op:'gte',value:'2025-02-30'}]}),cat),/безопасный/);
});
test('planner and final model use only safe aggregates; actual file/labels and sensitive category values excluded from model context',async()=>{
 const raw=plan({groupBy:'col4',groupMode:'category',sumColumn:'col2',filters:[{column:'col4',op:'ne',value:'SECRET_CATEGORY_FILTER'}]}),{p,result}=run(raw);
 const calls=[],modelResult={plan:Q.safePlan(p),results:Q.safeResults([{period:'current',result}],p)},local={plan:p,results:Q.localResults([{period:'current',result}],p),names:localNames};
 let seen=false,callback=false;
 const fake=async(url,opts)=>{if(url.endsWith('/tags'))return{ok:true,json:async()=>({models:[{name:AI.MODEL,size:123}]})};const body=JSON.parse(opts.body);calls.push(body);return {ok:true,json:async()=>({message:{content:JSON.stringify(calls.length===1?{blocks:[],routes:[],columns:[],query:raw}:{answer:'Готово',focus:[]})}})}};
 const answer=await AI.ask('Сумма долга по цессиям',context,undefined,fake,[],{full:context,profile,queryAccess:{schema:Q.schema,catalog:cat,required:true,execute:async plan=>{seen=true;assert.deepEqual(plan,raw);return{model:modelResult,local}},onResult:(c,l)=>{callback=true;assert.deepEqual(c.registryQuery,modelResult);assert.equal(l,local)}}});
 assert.ok(seen&&callback);assert.equal(calls.length,2);assert.doesNotMatch(JSON.stringify(calls),/SECRET_|ФИО должника/);assert.equal(answer.registryQueryLocal,local);assert.deepEqual(answer.context.registryQuery,modelResult);
});
test('failed required query reports restriction without making up figures; still generates explanatory reply',async()=>{
 const calls=[],fake=async(url,opts)=>{if(url.endsWith('tags'))return{ok:true,json:async()=>({models:[{name:AI.MODEL,size:1}]})};const b=JSON.parse(opts.body);calls.push(b);return{ok:true,json:async()=>({message:{content:JSON.stringify(calls.length===1?{blocks:[],routes:[],columns:[],query:plan({groupBy:'col1',groupMode:'category'})}:{answer:'Запрос недоступен',focus:[]})}})}};
 const a=await AI.ask('Сделай разбивку',context,undefined,fake,[],{full:context,profile,queryAccess:{schema:Q.schema,catalog:cat,required:true,execute:async raw=>{Q.validate(raw,cat)}}});
 assert.ok(a.queryError);assert.equal(a.context.registryQuery,undefined);assert.match(calls[1].messages.at(-1).content,/registryQueryError/);
});
test('anomaly thresholds separate non-comparable blocks, root/dead totals, and two-snapshot stagnation',()=>{
 const c=AI.makeContext({comparison:true,blocks:[
  {code:'root',name:'Все должники',calculated:true,beforeCalculated:true,before:1000,now:1300},
  {code:'dead',name:'Умершие',calculated:true,beforeCalculated:true,before:100,now:150},
  {code:'x',name:'На подачу',calculated:true,beforeCalculated:true,before:100,now:140,entered:40,left:0,known:100,debt:1000000},
  {code:'y',name:'На рассмотрении',calculated:true,beforeCalculated:true,before:200,now:200,entered:0,left:0,known:200,debt:100000},
  {code:'z',name:'Отказ',calculated:true,beforeCalculated:true,before:10,now:100,entered:90,left:0},
  {code:'n',name:'Долго в суде',calculated:true,beforeCalculated:true,before:0,now:35,entered:35,left:0}],
  groups:[{name:'Подтверждённые переходы',count:87},{name:'Новые в реестре',count:5},{name:'Выбыли из реестра',count:1}]});
 const result=Insights.summarize(c,{returnCount:4,comparableCodes:['root','dead','x','y','n']});
 assert.deepEqual(result.changes.map(x=>x.code),['x','n']);assert.equal(result.metrics.returns,4);assert.equal(result.metrics.moves,87);assert.deepEqual(result.noChange.map(x=>x.code),['y']);assert.match(result.noChange[0].note,/длительность застоя неизвестна/);
 assert.ok(result.priorities.some(p=>p.code==='x'));assert.ok(!result.priorities.some(p=>p.code==='root'));
 assert.equal(Insights.summarize({...c,comparison:false}).changes.length,0);
});
test('worker has no network or persistence operations; UI keeps raw references in memory and exports evidence locally',()=>{
 const worker=fs.readFileSync(path.join(__dirname,'../registry-query-worker.js'),'utf8'),reader=fs.readFileSync(path.join(__dirname,'../registry-reader.js'),'utf8'),app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.doesNotMatch(worker+reader,/\bfetch\s*\(|XMLHttpRequest|WebSocket|indexedDB|localStorage/);
 assert.match(app,/rawRegistrySources=new WeakMap/);assert.match(app,/registryQuery:q\.model|model:\{plan:Q\.safePlan/);
 assert.match(html,/connect-src http:\/\/127\.0\.0\.1:11434;/);
 assert.match(app,/aiAfterCompare\(\)/);assert.match(app,/rawQueryFacts\(aiResult\.registryQueryLocal,Infinity\)/);
});
test('actual query worker reads an XLSX file, validates row alignment, and returns only aggregate records',async()=>{
 const XLSX=require('../vendor/xlsx.full.min.js'),vm=require('node:vm');
 function workerContext(){
  const posted=[],env=vm.createContext({File,Blob,Date,Uint8Array,ArrayBuffer,DataView,TextDecoder,TextDecoderStream,DecompressionStream,TransformStream,performance,setTimeout,clearTimeout,console});
  env.self=env;env.postMessage=m=>posted.push(JSON.parse(JSON.stringify(m)));env.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync(path.join(__dirname,'..',n.split('?')[0]),'utf8'),env,{filename:n}));
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../registry-query-worker.js'),'utf8'),env);return {env,posted};
 }
 const {env,posted}=workerContext(),wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([headers,...rows]),'Реестр');
 const f=new File([XLSX.write(wb,{type:'buffer',bookType:'xlsx'})],'private.xlsx');
 await env.onmessage({data:{type:'query',file:f,sheet:'Реестр',catalog:cat,localNames,plan:plan({groupBy:'col4',groupMode:'category',sumColumn:'col2'}),expectedRows:rows.length,expectedIds:rows.map(r=>r[0]),scopeBits:{}}});
 assert.equal(posted.at(-1).type,'result',JSON.stringify(posted.at(-1)));
 assert.equal(posted.at(-1).result.sum,3000000);assert.equal(posted.at(-1).result.matched,6);
 assert.doesNotMatch(JSON.stringify(posted),/SECRET_ID|SECRET_PERSON|SECRET_CONTENT|SECRET_UNKNOWN_HEADER/);
 // Force streaming path on the same small workbook and verify identical aggregates.
 const baseline=posted.at(-1).result;env.FlowRegistryReader.BIG_SIZE=1;
 await env.onmessage({data:{type:'query',file:f,sheet:'Реестр',catalog:cat,localNames,plan:plan({groupBy:'col4',groupMode:'category',sumColumn:'col2'}),expectedRows:rows.length,expectedIds:rows.map(r=>r[0]),scopeBits:{}}});
 assert.equal(posted.at(-1).type,'result',JSON.stringify(posted.at(-1)));assert.deepEqual(posted.at(-1).result,baseline);
 await env.onmessage({data:{type:'query',file:f,sheet:'Реестр',catalog:cat,localNames,plan:plan({filters:[{column:'col2',op:'gt',value:'500000'}]}),expectedRows:rows.length,expectedIds:rows.map((r,i)=>i===2?'another-id':r[0]),scopeBits:{}}});
 assert.equal(posted.at(-1).type,'error');assert.match(posted.at(-1).message,/Порядок строк/);
});
