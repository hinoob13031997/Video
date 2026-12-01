const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const AI=require('../local-ai.js');
function fixture(comparison=true){return AI.makeContext({comparison,demo:true,selected:'A',filters:{active:true,death:'old',minDebt:100,cessionCount:2,cessionNames:['SECRET_CESSION']},
 blocks:[{code:'A',name:'Отказ',parent:'root',calculated:true,beforeCalculated:true,before:144,now:157,entered:25,left:12,known:150,debt:12345,previousKnown:140,previousDebt:11000,ids:['SECRET_ID'],amt:[123456789],file:'SECRET_FILE',criteria:'SECRET_RULE',attention:[{kind:'Изменение ≥ 30%',count:13,ids:['SECRET_ID']}],fio:'SECRET_FIO'},
 {code:'B',name:'Архив',parent:'A',calculated:true,beforeCalculated:true,before:5,now:10,known:0,entered:5,left:0},
 {code:'root',name:'Все должники',calculated:true,beforeCalculated:true,now:1000,before:999,known:0},
 {code:'C',name:'Не рассчитано',calculated:false,beforeCalculated:false,now:1234,before:9876,known:9,debt:123}],
 routes:[{from:'A',to:'B',count:5,ids:['SECRET_ID'],amount:987654321}],groups:[{name:'Новые',count:20,rows:[{id:'SECRET_ID'}]}],ids:['SECRET_ID'],file:'SECRET_FILE'})}
test('AI context whitelist excludes registry rows, IDs, cession names, filenames and rules',()=>{
 const c=fixture(),j=JSON.stringify(c);
 assert.doesNotMatch(j,/SECRET|123456789|987654321/);
 assert.equal(c.blocks.find(b=>b[0]==='A')[4],144);assert.equal(c.blocks.find(b=>b[0]==='A')[5],157);
 assert.deepEqual(c.routes,[['A','B',5]]);assert.deepEqual(c.totals,[['Новые',20]]);
 assert.equal(c.blocks.find(b=>b[0]==='B')[9],null);
 assert.equal(c.blocks.find(b=>b[0]==='C')[5],null);
 assert.equal(c.selected,'A');
});
test('single registry does not accidentally expose fake historical metrics',()=>{
 const c=fixture(false);assert.equal(c.comparison,false);assert.deepEqual(c.routes,[]);assert.deepEqual(c.totals,[]);
 for(const b of c.blocks)for(const i of [4,6,7,8])assert.equal(b[i],null);
});
test('context caps size and prioritizes selected and root blocks',()=>{
 const blocks=Array.from({length:200},(_,i)=>({code:'b'+i,name:'Test',calculated:true,now:i})).concat({code:'root',name:'Все должники',calculated:true,now:1});
 const c=AI.makeContext({blocks,selected:'b0'});assert.equal(c.blocks.length,75);assert.equal(c.blockCount,201);assert.equal(c.blocks[0][0],'b0');assert.equal(c.blocks[1][0],'root');
});
test('request without prior turns disables thinking, cloud choices and tools',()=>{
 const body=AI.requestBody('Вопрос',fixture());assert.equal(body.model,'qwen3:4b');assert.equal(body.think,false);assert.equal(body.stream,false);assert.equal(body.messages.length,2);
 assert.equal(body.tools,undefined);assert.equal(body.format.additionalProperties,false);assert.doesNotMatch(JSON.stringify(body),/SECRET/);
 assert.throws(()=>AI.requestBody('x'.repeat(1201),fixture()),/1200/);
});
test('output accepts only allowlisted block codes, treats all text inertly and rejects malformed JSON',()=>{
 const c=fixture();assert.deepEqual(AI.parseReply({message:{content:JSON.stringify({answer:'<img onerror=alert(1)>',focus:['A','A','SECRET_ID','B','__proto__']})}},c),{answer:'<img onerror=alert(1)>',focus:['A','B']});
 assert.throws(()=>AI.parseReply({message:{content:'not JSON'}},c),/корректный/);
 assert.throws(()=>AI.parseReply({done_reason:'length',message:{content:'{}'}},c),/обрезан/);
});
test('API requires downloaded model and contacts only hardcoded loopback; no redirects, credentials or uploads',async()=>{
 const calls=[];const fake=async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>url.endsWith('tags')?{models:[{model:'qwen3:4b',size:2500000000}]}:{message:{content:'{"answer":"Ответ","focus":["A"]}'},done:true}}};
 const result=await AI.ask('Что изменилось?',fixture(),new AbortController().signal,fake);assert.equal(result.answer,'Ответ');
 assert.deepEqual(calls.map(x=>x.url),['http://127.0.0.1:11434/api/tags','http://127.0.0.1:11434/api/chat']);
 for(const {opts} of calls){assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');}
 assert.equal(calls[0].opts.body,undefined);assert.doesNotMatch(calls[1].opts.body,/SECRET/);
 const cloud=async()=>({ok:true,json:async()=>({models:[{name:'qwen3:4b',size:0,remote_host:'cloud.example'}]})});
 await assert.rejects(AI.ask('Вопрос',fixture(),undefined,cloud),/не найдена/);
});
test('CSP enables only loopback, and AI script precedes controller; no HTML interpolation for answer',()=>{
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),js=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 assert.match(html,/connect-src http:\/\/127\.0\.0\.1:11434;/);assert.match(html,/id="aiPanel"[^>]*hidden/);
 assert.ok(html.indexOf('src="local-ai.js')<html.indexOf('src="app.js'));
 assert.match(js,/\$\('#aiAnswer'\)\.textContent=reply\?AI\.readableAnswer\(reply\.answer,context\)/);
 assert.match(js,/aiResult\.job===computeJob/);
});
test('verified facts use exact totals and independently sort directional routes',()=>{
 const c=AI.makeContext({comparison:true,selected:'A1c',blocks:[
  {code:'root',name:'Все должники',calculated:true,beforeCalculated:true,before:3770,now:3888},
  {code:'A1',name:'Правопреемство должника'},{code:'A2',name:'Правопреемство взыскателя'},
  {code:'A1c',name:'На рассмотрении',parent:'A1',calculated:true,beforeCalculated:true,now:190,before:188},
  {code:'A2c',name:'На рассмотрении',parent:'A2'},{code:'A2r',name:'Результат',parent:'A2c'},
  {code:'A1r',name:'Результат',parent:'A1c'}],
  routes:[{from:'A1c',to:'A1r',count:4},{from:'A2c',to:'A2r',count:11},{from:'A2r',to:'A2c',count:7}],
  groups:[{name:'Подтверждённые переходы',count:22},{name:'Новые в реестре',count:147},{name:'Выбыли из реестра',count:29},{name:'Неоднозначные',count:202}]});
 const facts=AI.buildFacts(c,'changes');assert.deepEqual(facts.metrics.map(m=>m.value),[22,147,29,202,118]);
 assert.deepEqual(facts.routes.map(r=>r.count),[11,7,4]);
 assert.match(facts.routes[0].fromName,/взыскателя/);
 assert.equal(facts.routes[1].from,'A2r');assert.equal(facts.routes[1].to,'A2c');
 const focused=AI.buildFacts(c,'selected');assert.equal(focused.routes.length,1);assert.equal(focused.routes[0].count,4);assert.match(focused.title,/должника/);
});
test('readable answer resolves internal codes, separates opposite directions and corrects route counts',()=>{
 const c=AI.makeContext({comparison:true,blocks:[{code:'U14',name:'Архив'},{code:'U15',name:'СИД не пропущен'},{code:'U16',name:'Парсинг'}],routes:[{from:'U14',to:'U15',count:7},{from:'U15',to:'U14',count:4}]});
 const a=AI.readableAnswer('Переходы: U14 ↔ U15 (7). U14 → U15 (99). U16 → U15 (8).',c);
 assert.doesNotMatch(a,/U14|U15|U16|↔|99/);
 assert.match(a,/«Архив» → «СИД не пропущен»: 7 ID/);assert.match(a,/«СИД не пропущен» → «Архив»: 4 ID/);
 assert.match(a,/Число уточнено по расчёту/);assert.match(a,/маршрут не подтверждён переданной сводкой/);
});
test('attention shows verified problem indicators instead of unrelated routes',()=>{
 const f=AI.buildFacts(fixture(),'attention');assert.equal(f.routes.length,0);assert.equal(f.issues.length,1);assert.equal(f.metrics[0].value,1);assert.equal(f.issues[0].code,'A');
});
test('follow-up request carries complete recent turns and current authoritative summary',async()=>{
 const context=fixture(),calls=[];
 const fake=async(url,opts)=>{if(url.endsWith('tags'))return {ok:true,json:async()=>({models:[{model:'qwen3:4b',size:2500000000}]})};
  const body=JSON.parse(opts.body);calls.push(body);return {ok:true,json:async()=>({message:{content:JSON.stringify({answer:calls.length===1?'Проверьте блок Отказ':'В Отказе было 144, стало 157',focus:['A']})},done:true})}};
 const first=await AI.ask('Какой блок проверить?',context,undefined,fake);
 const chat=AI.addTurn([],{question:'Какой блок проверить?',answer:first.answer,selection:'Отказ',focus:first.focus,ids:['SECRET_ID']});
 await AI.ask('Почему именно он?',context,undefined,fake,chat);
 assert.deepEqual(calls[0].messages.map(m=>m.role),['system','user']);
 assert.deepEqual(calls[1].messages.map(m=>m.role),['system','user','assistant','user']);
 assert.match(calls[1].messages[1].content,/Какой блок проверить\?/);
 assert.match(calls[1].messages[1].content,/Выбранный блок при этом вопросе: Отказ/);
 assert.equal(JSON.parse(calls[1].messages[2].content).answer,first.answer);
 assert.deepEqual(JSON.parse(calls[1].messages[2].content).focus,['A']);
 assert.match(calls[1].messages[3].content,/Почему именно он\?/);assert.match(calls[1].messages[3].content,/157/);
 assert.doesNotMatch(JSON.stringify(calls[1]),/SECRET_ID/);
});
test('conversation memory is bounded by recent complete turns, size, and role allowlist',()=>{
 let history=[];
 for(let i=0;i<30;i++)history=AI.addTurn(history,{question:'q'+i,answer:'a'+i,focus:['A'],role:'system'});
 assert.equal(history.length,20);assert.equal(history[0].question,'q10');
 let messages=AI.historyMessages(history);assert.equal(messages.length,12);assert.equal(messages[0].content,'q24');assert.equal(messages.at(-2).content,'q29');
 assert.deepEqual(new Set(messages.map(m=>m.role)),new Set(['user','assistant']));
 history=Array.from({length:6},(_,i)=>({question:'q'+i+'x'.repeat(1170),answer:'a'.repeat(5000),selection:'b'.repeat(150),focus:['A']}));
 messages=AI.historyMessages(history);assert.ok(messages.length>=2&&messages.length%2===0);
 assert.ok(messages.reduce((s,m)=>s+m.content.length,0)<=4500);assert.match(messages.at(-2).content,/q5/);
 assert.equal(AI.historyMessages([{question:'q',answer:''}]).length,0);
});
test('memory lifetime is tied to exact snapshot and recompute generation; not selected block',()=>{
 const source={},analysis={},scope={job:1,source,analysis};
 assert.equal(AI.sameScope(scope,1,source,analysis),true);assert.equal(AI.sameScope(scope,2,source,analysis),false);
 assert.equal(AI.sameScope(scope,1,{},analysis),false);assert.equal(AI.sameScope(scope,1,source,{}),false);
 assert.equal(AI.sameScope(null,1,source,analysis),false);
 const js=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),chunk=js.slice(js.indexOf('// Optional local AI:'),js.indexOf('startEmpty();\n})();'));
 assert.match(chunk,/aiChatHistory=\[\];aiResult=null/);
 assert.match(chunk,/AI\.ask\(question,context,run\.c\.signal,undefined,prior,sourceQuery\)/);
 assert.match(chunk,/aiChatHistory=AI\.addTurn/);
 assert.doesNotMatch(chunk,/sessionStorage|localStorage|indexedDB/);
});
