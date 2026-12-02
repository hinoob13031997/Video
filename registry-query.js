/* Read-only, in-memory analytical query protocol. Never accepts executable code.
   File cells are processed in a local Worker; only explicitly constructed aggregates
   are sent to the language model. Unknown and identifying fields permit missingness only. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./registry-audit.js'):root.RegistryAudit);if(typeof module==='object'&&module.exports)module.exports=api;else root.FlowRegistryQuery=api})(typeof globalThis!=='undefined'?globalThis:this,function(Audit){
'use strict';
const MAX_FILTERS=8,MAX_BLOCKS=8,MAX_GROUPS=1500,DISPLAY_GROUPS=16,MODEL_GROUPS=10;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),text=v=>String(v??'').trim(),norm=v=>text(v).toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ');
const missing=v=>v==null||typeof v==='string'&&!v.trim(),idValue=v=>text(v).replace(/^(-?\d+)\.0+$/,'$1');
const round=v=>Math.round(v*100)/100;
const groupingNames=new Set(['Наименование цессии в КСК','Наименование цедента'].map(Audit.key));
function catalog(profile,blocks,comparison=false){
 const columns=(profile?.columns||[]).filter(c=>/^col[1-9]\d{0,4}$/.test(c.code)).map(c=>{
  const name=String(c.name),kind=c.kind==='money'?'money':c.kind==='date'?'date':c.kind==='category'||groupingNames.has(Audit.key(name))?'category':'presence';
  return {code:c.code,name,kind,operations:kind==='money'?['filled','empty','eq','ne','gt','gte','lt','lte']:kind==='date'?['filled','empty','eq','ne','gt','gte','lt','lte']:kind==='category'?['filled','empty','eq','ne']:['filled','empty'],group:kind==='date'?['month','year']:kind==='money'?['debtBand']:kind==='category'?['category']:[]};
 });
 return {columns,blocks:blocks.filter(b=>b[3]===true).map(b=>({code:b[0],name:b[1]})),comparison:!!comparison};
}
const schema={type:'object',properties:{enabled:{type:'boolean'},period:{type:'string',enum:['current','previous','both']},includeBlocks:{type:'array',items:{type:'string'},maxItems:MAX_BLOCKS},excludeBlocks:{type:'array',items:{type:'string'},maxItems:MAX_BLOCKS},filters:{type:'array',maxItems:MAX_FILTERS,items:{type:'object',properties:{column:{type:'string'},op:{type:'string',enum:['filled','empty','eq','ne','gt','gte','lt','lte']},value:{type:'string'}},required:['column','op','value'],additionalProperties:false}},groupBy:{type:'string'},groupMode:{type:'string',enum:['','category','month','year','debtBand']},sumColumn:{type:'string'}},required:['enabled','period','includeBlocks','excludeBlocks','filters','groupBy','groupMode','sumColumn'],additionalProperties:false};
function parseDate(v){
 if(v instanceof Date)return Number.isFinite(v.getTime())?Date.UTC(v.getFullYear(),v.getMonth(),v.getDate()):null;
 if(typeof v!=='string'||!Audit.isDate(v))return null;
 const s=v.trim();let m=s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);if(m)return Date.UTC(+m[3],+m[2]-1,+m[1]);
 m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);return m?Date.UTC(+m[1],+m[2]-1,+m[3]):null;
}
function invalid(){throw Error('Не удалось однозначно построить безопасный запрос к реестру. Уточните столбец, условие или период.')}
function validate(plan,cat){
 if(!plan||plan.enabled!==true)return null;
 if(Object.keys(plan).some(k=>!own(schema.properties,k)))invalid();
 const cols=new Map(cat.columns.map(c=>[c.code,c])),blocks=new Set(cat.blocks.map(b=>b.code));
 const period=plan.period;if(!['current','previous','both'].includes(period)||period!=='current'&&!cat.comparison)invalid();
 const list=v=>{if(!Array.isArray(v)||v.length>MAX_BLOCKS||v.some(x=>typeof x!=='string'||!blocks.has(x)))invalid();return [...new Set(v)]};
 const includeBlocks=list(plan.includeBlocks),excludeBlocks=list(plan.excludeBlocks);if(includeBlocks.some(x=>excludeBlocks.includes(x)))invalid();
 if(!Array.isArray(plan.filters)||plan.filters.length>MAX_FILTERS)invalid();
 const filters=plan.filters.map(f=>{
  if(!f||typeof f!=='object'||Object.keys(f).some(k=>!['column','op','value'].includes(k)))invalid();
  const col=cols.get(f.column);if(!col||!col.operations.includes(f.op)||typeof f.value!=='string'||f.value.length>150||/[\x00-\x1f\x7f]/.test(f.value))invalid();
  let value=null;if(!['filled','empty'].includes(f.op)){
   value=col.kind==='money'?Audit.number(f.value):col.kind==='date'?parseDate(f.value):norm(f.value);
   if(value===null||value==='')invalid();
  }
  return{column:f.column,op:f.op,value:f.value,kind:col.kind};
 });
 const groupBy=plan.groupBy,groupMode=plan.groupMode,sumColumn=plan.sumColumn;
 if(typeof groupBy!=='string'||typeof sumColumn!=='string'||(!groupBy&&groupMode!=='')||(groupBy&&!cols.get(groupBy)?.group.includes(groupMode))||(sumColumn&&cols.get(sumColumn)?.kind!=='money'))invalid();
 return{enabled:true,period,includeBlocks,excludeBlocks,filters,groupBy,groupMode,sumColumn};
}
function prepare(plan,cat,actualHeaders,localNames){
 // Matching by whitelisted canonical name, never column number across different layouts.
 const byCode=new Map(cat.columns.map(c=>[c.code,c]));
 const lookup=code=>{const col=byCode.get(code);if(!col)invalid();const i=actualHeaders.findIndex(n=>Audit.key(n)===Audit.key(localNames?.[code]||col.name));if(i<0)throw Error('Запрошенный столбец отсутствует в выбранном периоде.');return i};
 const idIndex=actualHeaders.findIndex(n=>Audit.key(n)===Audit.key(Audit.ID));if(idIndex<0)throw Error('В листе нет обязательного ID договора.');
 const filters=plan.filters.map(f=>({...f,index:lookup(f.column),target:f.kind==='money'?Audit.number(f.value):f.kind==='date'?parseDate(f.value):norm(f.value)}));
 return {filters,idIndex,groupIndex:plan.groupBy?lookup(plan.groupBy):-1,sumIndex:plan.sumColumn?lookup(plan.sumColumn):-1};
}
function passes(v,f){
 if(f.op==='filled')return !missing(v);if(f.op==='empty')return missing(v);if(missing(v))return false;
 const x=f.kind==='money'?Audit.number(v):f.kind==='date'?parseDate(v):norm(v);if(x===null)return false;
 const y=f.target;return f.op==='eq'?x===y:f.op==='ne'?x!==y:f.op==='gt'?x>y:f.op==='gte'?x>=y:f.op==='lt'?x<y:x<=y;
}
function bucket(v,mode){
 if(missing(v))return 'Не заполнено';
 if(mode==='category'){const s=text(v);if(s.length>300)throw Error('Слишком длинное значение для группировки. Выберите другой разрез.');return s}
 if(mode==='debtBand'){const n=Audit.number(v);if(n===null)return 'Некорректная сумма';return n<0?'Отрицательная':n<100000?'До 100 тыс.':n<500000?'100–500 тыс.':n<1000000?'500 тыс.–1 млн':n<2000000?'1–2 млн':n<5000000?'2–5 млн':'От 5 млн'}
 const t=parseDate(v);if(t===null)return 'Некорректная дата';const d=new Date(t);return mode==='year'?String(d.getUTCFullYear()):d.toISOString().slice(0,7);
}
function createAccumulator(plan,cat,actualHeaders,{expectedRows,scopeBits={},expectedIds,localNames}={}){
 const q=prepare(plan,cat,actualHeaders,localNames),ids=new Set(),groups=new Map();let scanned=0,matched=0,sum=0,known=0,missingId=0;
 for(const code of [...plan.includeBlocks,...plan.excludeBlocks])if(!(scopeBits[code] instanceof Uint8Array)||scopeBits[code].length!==Math.ceil(expectedRows/8))throw Error('Состав запрошенного блока недоступен в выбранном периоде.');
 const bit=(code,i)=>!!(scopeBits[code][i>>3]&(1<<(i&7)));
 function add(row){
  const i=scanned++,id=idValue(row[q.idIndex]);
  if(expectedIds&&id!==idValue(expectedIds[i]))throw Error('Порядок строк исходного листа отличается от рассчитанного реестра. Перезагрузите файл.');
  if(plan.includeBlocks.some(code=>!bit(code,i))||plan.excludeBlocks.some(code=>bit(code,i))||q.filters.some(f=>!passes(row[f.index],f)))return;
  matched++;if(id)ids.add(id);else missingId++;
  const amount=q.sumIndex<0?null:Audit.number(row[q.sumIndex]);if(amount!==null){sum+=amount;known++}
  if(q.groupIndex>=0){
   const raw=bucket(row[q.groupIndex],plan.groupMode),k=plan.groupMode==='category'?norm(raw):raw;let g=groups.get(k);
   if(!g){if(groups.size>=MAX_GROUPS)throw Error('Слишком много уникальных групп. Выберите более крупный аналитический разрез.');g={label:raw,rows:0,known:0,sum:0};groups.set(k,g)}
   g.rows++;if(amount!==null){g.known++;g.sum+=amount}
  }
 }
 function finish(){
  if(scanned!==expectedRows)throw Error('Количество строк исходного листа изменилось. Перезагрузите реестр.');
  const sorted=[...groups.values()].sort((a,b)=>b.rows-a.rows||a.label.localeCompare(b.label,'ru'));
  return {scanned,matched,uniqueIds:ids.size,missingId,known,sum:known?round(sum):null,groupCount:sorted.length,groups:sorted.map(g=>({label:g.label,rows:g.rows,known:g.known,sum:g.known?round(g.sum):null}))};
 }
 return {add,finish};
}
// Local-only labels are never copied into the prompt. Anonymous category aliases
// are stable across both periods. Suppress sums for fewer than five known rows.
function safeResults(results,plan){
 const aliases=new Map();let next=1;
 const alias=label=>{const k=norm(label);if(!aliases.has(k))aliases.set(k,'Группа '+next++);return aliases.get(k)};
 const sum=(v,k)=>k>=5&&Number.isFinite(v)?v:null;
 return results.map(({period,result:r})=>({period,scanned:r.scanned,matched:r.matched,uniqueIds:r.uniqueIds,missingId:r.missingId,known:r.known,sum:sum(r.sum,r.known),groupCount:r.groupCount,groups:r.groups.slice(0,MODEL_GROUPS).map(g=>({group:plan.groupMode==='category'?alias(g.label):g.label,rows:g.rows,known:g.known,sum:sum(g.sum,g.known)}))}));
}
function safePlan(p){return {period:p.period,includeBlocks:p.includeBlocks,excludeBlocks:p.excludeBlocks,filters:p.filters.map(f=>({column:f.column,op:f.op,...(f.kind==='date'||f.kind==='money'?{value:f.value}:{})})),groupBy:p.groupBy,groupMode:p.groupMode,sumColumn:p.sumColumn,scope:'Весь выбранный лист, без экранных фильтров; условия И; строки и уникальные ID учитываются отдельно'}}
// Local copy for UI/Excel; never included in model context.
function localResults(results,plan){
 const aliases=new Map();let next=1;
 // Assign aliases in the same order as safeResults, for every shown or omitted group.
 for(const {result:r} of results)for(const g of r.groups.slice(0,MODEL_GROUPS))if(!aliases.has(norm(g.label)))aliases.set(norm(g.label),'Группа '+next++);
 return results.map(({period,result:r})=>({period,scanned:r.scanned,matched:r.matched,uniqueIds:r.uniqueIds,missingId:r.missingId,known:r.known,sum:r.sum,groupCount:r.groupCount,groups:r.groups.map(g=>({...g,alias:plan.groupMode==='category'?aliases.get(norm(g.label))||'—':g.label}))}));
}
return {schema,catalog,validate,createAccumulator,safeResults,safePlan,localResults,parseDate,DISPLAY_GROUPS};
});
