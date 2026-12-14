const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','engine.html'),'utf8');
const baseline=JSON.parse(src.match(/const bridgeBaseline = (.+);\n/)[1]);
const func=name=>src.match(new RegExp('function '+name+'\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}'))[0];
const arrow=(name,end)=>src.slice(src.indexOf('const '+name+' = '),src.indexOf(end,src.indexOf('const '+name+' = ')));
const nodes=[...src.slice(src.indexOf('const N = ['),src.indexOf('];',src.indexOf('const N = ['))).matchAll(/\{id:"([^"]+)"(?:,\s*p:"([^"]+)")?/g)].map(m=>({id:m[1],p:m[2]||null})).concat(baseline.__nodes);
const columns=[...new Set(Object.entries(baseline).filter(([id])=>!id.startsWith('__')).flatMap(([,c])=>c.c.flatMap(x=>[x.r?.col,x.r?.cmp].filter(Boolean))))];
function harness(rows,missing=[]){
 const cols=columns.filter(c=>!missing.includes(c)),byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
 const ctx=vm.createContext({N:nodes,byId,cfg:baseline,DATA:true,FILEDATA:()=>true,nRows:()=>rows.length,colIdx:c=>cols.indexOf(c),cols,rows,CMP_OPS:['eq','ne','lt','le','gt','ge']});
 vm.runInContext(func('normStr')+'\nconst NORM=cols.map(c=>rows.map(r=>normStr(r[c]??""))); const STR=cols.map(c=>rows.map(r=>String(r[c]??"").toLowerCase()));\n'+arrow('splitCodes','const kids =')+'\n'+arrow('isUnder','/* Родителя')+'\n'+['makeTest','computeSets','missingRuleCols','dependencyIssues'].map(func).join('\n'),ctx);
 return ctx;
}
const row=(patch={})=>({'Дата смерти':'01.01.2026','Дата Исполнительного документа':'01.02.2026','№ Исполнительного документа':'123','Номер ИП':'999','Сумма долга по ИП':'100000',...patch});
test('synced rules retain 51 blocks, use exact cancellation criteria, and have no dependency cycles',()=>{
 assert.equal(nodes.length,51);
 assert.deepEqual(baseline.A.sub,['C','U10']);assert.equal(baseline.A.from,'dead');
 assert.equal(baseline.B.c.length,0);assert.deepEqual(baseline.B.sub,['A','C']);
 assert.equal(baseline.U10.from,'dead');assert.ok(baseline.U10.sub.includes('C'));
 assert.deepEqual(baseline.U14.sub,['A1c','A2c','Ic','A1o','U18']);
 assert.deepEqual(baseline.U15.sub,['A1c','A2c','Ic','A1o','U18']);
 assert.deepEqual(baseline.U16.sub,['A1c','A2c','Ic','A1o','U18']);
 assert.equal(baseline.U18.from,'C');assert.deepEqual(baseline.U18.c.map(x=>x.r),[{col:'Номер ИП',op:'filled',val:'',cmp:''},{col:'Дата окончания ИП',op:'empty',val:'',cmp:''}]);
 assert.deepEqual(baseline.U10.c[1].r,{col:'Определение об отмене СП.Дата',op:'gt',val:'',cmp:'Дата Исполнительного документа'});
 assert.equal(baseline.U8.c[0].r.op,'lt');assert.equal(baseline.U9.c[0].r.op,'ge');
 assert.equal(harness([]).dependencyIssues().length,0);
});
test('actual engine separates active and cancelled acts, notarial endorsements, and the 100000 boundary',()=>{
 const cancelled=date=>row({'Наличие определения об отмене СП':'Да','Определение об отмене СП.Дата':date});
 const rows=[cancelled('01.03.2026'),cancelled('01.01.2026'),cancelled('01.02.2026'),cancelled(''),row({'Тип Исполнительного документа':'Исполнительная надпись нотариуса id:3','Наличие определения об отмене СП':'Да','Определение об отмене СП.Дата':'01.03.2026'}),row({'Дата Исполнительного документа':'','№ Исполнительного документа':''}),row({'Сумма долга по ИП':'99999'}),row(),row({'Сумма долга по ИП':'100001'})];
 const {res}=harness(rows).computeSets(rows.map((_,i)=>i));
 assert.deepEqual([...res.A],[1,2,3,6,7,8]);assert.deepEqual([...res.B],[0,5]);assert.deepEqual([...res.C],[4]);assert.deepEqual([...res.U10],[0]);
 assert.deepEqual([...res.U8],[6]);assert.deepEqual([...res.U9],[1,2,3,7,8]);
});
test('new cancellation date column is mandatory and missing-rule validation catches it',()=>{
 const ctx=harness([row()],['Определение об отмене СП.Дата']);
 assert.ok(Object.hasOwn(ctx.missingRuleCols(),'Определение об отмене СП.Дата'));
 assert.match(src,/if\(missingNames\.length\)throw Error\(/);
});

test('raw bridge accepts built-in rules only when explicitly requested and preserves explicit rules precedence',async()=>{
 const start=src.indexOf('window.addEventListener("message",async e=>{',src.indexOf('async function rulesBridge'));
 const end=src.indexOf('\n});',start)+4;
 const message=src.slice(start,end),sent=[],applied=[];
 class File{constructor(name){this.name=name}}
 const parent={postMessage:m=>sent.push(m)};
 const registry=new File('synthetic.xlsx'),custom=new File('rules.xlsx'),customCfg={custom:true};
 const ctx=vm.createContext({parent,window:{addEventListener:(type,fn)=>{ctx.handle=fn}},location:{origin:'http://local'},File,XLSX:{},bridgeBusy:false,bridgeRequest:null,bridgeWithReasons:false,DATA:null,RES:null,OWN:{},NORM:[],STR:[],deadMode:'',minAmt:0,selectedCessions:new Set(),bridgeBaseline:baseline,bridgeBaselineName:'Встроенные правила · 14.12.2026',statusEl:{textContent:''},cfg:baseline,N:[],applySaved(c){applied.push(c);ctx.cfg=c},reportBridge(){},loadRulesFile:async f=>{assert.equal(f,custom);ctx.cfg=customCfg;return{warns:[],missing:[]}},loadFile:async f=>{ctx.DATA={f,cols:columns}},missingRuleCols:()=>({}),colIdx:()=>0,ID_COL:'ID договора внутренний',nRows:()=>1,tick:async()=>{},buildShared:()=>({}),rulesBridge:async()=>{}});
 vm.runInContext(message,ctx);
 const call=async payload=>{sent.length=0;applied.length=0;await ctx.handle({source:parent,origin:'http://local',data:{type:'neon-calculate-raw',request:'test',registry,...payload}});return sent.at(-1)};
 let result=await call({useBuiltInRules:true});assert.equal(result.type,'neon-raw-result');assert.equal(result.snapshot.rulesName,'Встроенные правила · 14.12.2026');assert.equal(result.snapshot.rulesConfig.U9.c[0].r.op,'ge');
 result=await call({useBuiltInRules:true,rulesConfig:customCfg,rulesName:'Локальные'});assert.equal(result.snapshot.rulesName,'Локальные');assert.equal(result.snapshot.rulesConfig.custom,true);
 result=await call({useBuiltInRules:true,rules:custom});assert.equal(result.snapshot.rulesName,'rules.xlsx');
 result=await call({});assert.equal(result.type,'neon-raw-error');
 ctx.missingRuleCols=()=>({'Определение об отмене СП.Дата':['СА отменен']});result=await call({useBuiltInRules:true});assert.equal(result.type,'neon-raw-error');assert.match(result.message,/Определение об отмене СП\.Дата/);
});

test('current succession rules exclude blank, zero and nonnumeric type, and U18 isolates active enforcement proceedings from U14/U15/U16',()=>{
 const cRow=(term,ip,end)=>row({'Тип Исполнительного документа':'Исполнительная надпись нотариуса id:3','Срок займа, дата':term,'Номер ИП':ip,'Дата окончания ИП':end});
 const rows=[
  row({'Вид судебного взыскания':'2'}),row({'Вид судебного взыскания':'-2'}),row({'Вид судебного взыскания':'0'}),row({'Вид судебного взыскания':''}),
  row({'Взыскатель по ИП (ИНН)':baseline.A1.c[1].r.val.split(';')[0]}),row({'Наличие определения о замене':'Да'}),
  row({'Рабочий статус':'Наследники установлены'}),row({'Вид судебного взыскания':'неизвестно'}),
  cRow('01.01.2020','999',''),cRow('01.01.2026','999',''),cRow('','999',''),
  cRow('01.01.2020','999','01.01.2026'),cRow('01.01.2020','',''),cRow('01.01.2026','999','01.01.2026'),cRow('','999','01.01.2026')
 ];
 const {res,own}=harness(rows).computeSets(rows.map((_,i)=>i));
 assert.deepEqual([...res.A1],[0,1,4,5]);assert.deepEqual([...res.U17],[6]);
 assert.deepEqual([...res.U18],[8,9,10]);assert.deepEqual([...res.U14],[11,12]);assert.deepEqual([...res.U15],[13]);assert.deepEqual([...res.U16],[14]);
 assert.equal(own.U18,2);
 assert.ok(Object.hasOwn(harness(rows,['Вид судебного взыскания']).missingRuleCols(),'Вид судебного взыскания'));
 assert.ok(Object.hasOwn(harness(rows,['Дата окончания ИП']).missingRuleCols(),'Дата окончания ИП'));
});
