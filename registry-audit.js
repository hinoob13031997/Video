/* Import and registry analytics: aggregate locally. Only bounded working-status labels stay local, never sent to Ollama. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RegistryAudit=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const text=v=>String(v??'').trim();
const cleanHead=v=>{const s=text(v),m=s.match(/^[^\[\]]*\[(.*)\]$/);return m&&m[1].trim()?m[1].trim():s};
const key=s=>cleanHead(s).toLowerCase().replace(/ё/g,'е').replace(/[\s.]+/g,' ').trim();
const ID='ID договора внутренний',DEBT='Сумма долга + ГП Остаток';
const moneyNames=[DEBT,'Сумма долга по ИП','Сумма долга по Цессии','Сумма долга','Остаток долга','Сумма платежа','Сумма оплаты','Государственная пошлина'];
const dates=['Дата смерти','Дата договора','Срок займа, дата','Дата рабочего статуса','Дата последнего платежа','Дата возбуждения ИП','Дата окончания ИП','Дата Исполнительного документа','Дата вступления в законную силу','Дата Заявления в суд правопреемство','Дата Определения суда правопреемство','Дата Заявления в суд Наследство','Дата Определения суда Наследство','Определение о замене.Дата','Определение об отказе в замене.Дата','Определение об отмене СП.Дата'];
const categories=['Рабочий статус','Предыдущий рабочий статус','Группа статуса','Тип должника','Тип Исполнительного документа','Вид судебного взыскания','Наличие КД','Наличие определения о замене','Наличие определения о замене взыскателя','Наличие определения о замене должника','Наличие определения об отказе в замене','Есть имущество по обогащению','Нет имущества по обогащению','Наличие определения об отмене СП'];
const knownNames=[ID,'ID договора внешний','ID заемщика','Номер договора','Наименование цессии в КСК','Наименование цедента','Оператор взаимодействия','Номер ИП','№ Исполнительного документа',...moneyNames,...dates,...categories];
const known=new Map(knownNames.map(n=>[key(n),n])),moneySet=new Set(moneyNames.map(key)),dateSet=new Set(dates.map(key)),categorySet=new Set(categories.map(key));
const statusLabels=['Да','Нет','1','0','ФЛ','ЮЛ','Физическое лицо','Юридическое лицо','Наследство','Контроль Наследство','Отправка Наследство ГАС','Наследство повторно','Иск наследство','Иск наследство контроль','Иск наследство повторно','Обещание','Отложенное обещание','Отказ','Банкротство','Умер','Не отвечает','Информация о долге','Исполнительная надпись нотариуса id:3','Электронная Исполнительная надпись нотариуса id:4','Оплата по графику'];
const statuses=new Map(statusLabels.map(v=>[text(v).toLowerCase(),v]));
const missing=v=>v==null||(typeof v==='string'&&!v.trim());
function classify(rows){
 const head=rows.find(r=>Array.isArray(r)&&r.some(v=>!missing(v)))||[];
 const cols=head.map(cleanHead),ks=cols.map(key),id=ks.includes(key(ID));
 const rule=rows.find(r=>Array.isArray(r)&&['Код блока','Колонка','Условие'].every(x=>r.some(v=>key(v).startsWith(key(x)))));
 const snapshot=!rule&&ks.some(k=>k==='блок'||k==='код блока');
 const duplicates=ks.filter((k,i)=>k&&ks.indexOf(k)!==i);
 return {type:rule?'rules':snapshot?'snapshot':id?'registry':'unknown',columns:rule?rule.map(cleanHead):cols,duplicates:[...new Set(duplicates)],id,hasDebt:ks.includes(key(DEBT))};
}
function number(v){if(typeof v==='number')return Number.isFinite(v)?v:null;if(typeof v!=='string')return null;const t=v.trim().replace(/\s/g,'').replace(',','.');return /^-?\d+(?:\.\d+)?$/.test(t)&&Number.isFinite(+t)?+t:null}
function isDate(v){if(v instanceof Date)return Number.isFinite(v.getTime());if(typeof v!=='string')return false;let m=v.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s.*)?$/),y,mo,d;if(m){[,d,mo,y]=m}else{m=v.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);if(!m)return false;[,y,mo,d]=m}const dt=new Date(Date.UTC(+y,+mo-1,+d));return dt.getUTCFullYear()===+y&&dt.getUTCMonth()===+mo-1&&dt.getUTCDate()===+d}
function createProfile(cols,requirements=[]){
 const req=new Map();
 for(const r of requirements){if(!r?.col||!['eq','in'].includes(r.op)||!categorySet.has(key(r.col)))continue;const k=key(r.col);if(!req.has(k))req.set(k,new Set());for(const x of String(r.val||'').split(r.op==='in'?';':'\0'))if(text(x))req.get(k).add(text(x).toLowerCase())}
 let n=0;
 const columns=Array.from(cols,(name,i)=>{const k=key(name);return{code:'col'+(i+1),name:text(name).slice(0,200),safeName:known.get(k)||'',kind:moneySet.has(k)?'money':dateSet.has(k)?'date':categorySet.has(k)?'category':'other',empty:0,numeric:0,date:0,boolean:0,text:0,invalid:0,negative:0,sum:0,min:null,max:null,statusCounts:new Map(),localValues:k===key('Рабочий статус')?new Map():null,localValuesComplete:true,other:0,uncovered:0,recognizedRules:req.has(k)&&req.get(k).size>0,ruleValues:req.get(k)}});
 function add(row){
  n++;
  for(let i=0;i<columns.length;i++){
   const c=columns[i],v=row[i];if(missing(v)){c.empty++;continue}
   if(v instanceof Date){c.date++}else if(typeof v==='number'){c.numeric++}else if(typeof v==='boolean'){c.boolean++}else{c.text++}
   if(c.kind==='money'){const z=number(v);if(z===null){c.invalid++;continue}c.sum+=z;c.min=c.min===null?z:Math.min(c.min,z);c.max=c.max===null?z:Math.max(c.max,z);if(z<0)c.negative++}
   if(c.kind==='date'&&!isDate(v))c.invalid++;
   if(c.kind==='category'){
    const k=text(v).toLowerCase(),label=statuses.get(k);
    if(label)c.statusCounts.set(label,(c.statusCounts.get(label)||0)+1);else c.other++;
    if(c.recognizedRules&&!c.ruleValues.has(k))c.uncovered++;
    if(c.localValues){if(c.localValues.has(k))c.localValues.get(k).count++;else if(k.length<=200&&c.localValues.size<500)c.localValues.set(k,{name:text(v),count:1,outsideRules:c.recognizedRules&&!c.ruleValues.has(k)});else c.localValuesComplete=false;}
   }
  }
 }
 function finish(){return {v:1,rows:n,columns:columns.map(({statusCounts,ruleValues,localValues,...c})=>({...c,localValues:localValues?[...localValues.values()].sort((a,b)=>b.count-a.count):null,knownCategories:[...statusCounts].sort((a,b)=>b[1]-a[1]),sum:c.kind==='money'&&n-c.empty-c.invalid>0?Math.round(c.sum*100)/100:null}))}}
 return {add,finish};
}
function idQuality(ids,uniqueCount,duplicateCount){
 const nonempty=ids.reduce((n,v)=>n+(text(v)?1:0),0);
 return{missingId:ids.length-nonempty,duplicateIds:duplicateCount,duplicateExtraRows:Math.max(0,nonempty-uniqueCount)};
}
function auditSummary(s){if(!s?.registryAudit||s.registryAudit.rows!==s.n||!Array.isArray(s.registryAudit.columns))return null;
 const p=s.registryAudit,columns=p.columns.filter(c=>c&&typeof c.code==='string');
 const quality=idQuality(s.ids,s.idx?.size??0,s.duplicate?.size??0);
 return{rows:s.n,columnCount:columns.length,...quality,invalidMoney:columns.filter(c=>c.kind==='money').reduce((n,c)=>n+(c.invalid||0),0),invalidDates:columns.filter(c=>c.kind==='date').reduce((n,c)=>n+(c.invalid||0),0),outsideStatusRules:columns.filter(c=>c.safeName==='Рабочий статус'&&c.recognizedRules).reduce((n,c)=>n+(c.uncovered||0),0),statusRuleCheck:columns.some(c=>c.safeName==='Рабочий статус'&&c.recognizedRules),ruleWarnings:Number.isSafeInteger(p.ruleWarnings)?p.ruleWarnings:0,columns};
}
// For Ollama: derive labels from a fixed whitelist, never arbitrary header/cell values.
const n=v=>Number.isSafeInteger(v)&&v>=0?v:0;
const finite=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
function safeColumn(c){
 const name=known.get(key(c.name))||'',kind=moneySet.has(key(name))?'money':dateSet.has(key(name))?'date':categorySet.has(key(name))?'category':'other';
 if(!/^col[1-9]\d{0,4}$/.test(c.code))return null;
 return{code:c.code,name:name||'Столбец '+c.code.slice(3)+' (без раскрытия названия)',kind,empty:n(c.empty),numeric:n(c.numeric),date:n(c.date),text:n(c.text),boolean:n(c.boolean),invalid:['money','date'].includes(kind)?n(c.invalid):null,negative:kind==='money'?n(c.negative):null,sum:kind==='money'?finite(c.sum):null,min:kind==='money'?finite(c.min):null,max:kind==='money'?finite(c.max):null,knownCategories:kind==='category'&&Array.isArray(c.knownCategories)?c.knownCategories.filter(x=>Array.isArray(x)&&statuses.has(text(x[0]).toLowerCase())).map(x=>[statuses.get(text(x[0]).toLowerCase()),n(x[1])]):[],other:kind==='category'?n(c.other):null,uncovered:kind==='category'&&c.recognizedRules===true?n(c.uncovered):null}
}
function compareStatuses(a,b){
 const c=a?.columns.find(x=>x.safeName==='Рабочий статус'),p=b?.columns.find(x=>x.safeName==='Рабочий статус');
 if(!c||!p||!Array.isArray(c.localValues)||!Array.isArray(p.localValues)||!c.localValuesComplete||!p.localValuesComplete)return null;
 const valid=x=>x&&typeof x.name==='string'&&Number.isSafeInteger(x.count)&&x.count>=0;
 if(!c.localValues.every(valid)||!p.localValues.every(valid))return null;
 const old=new Set(p.localValues.map(x=>text(x.name).toLowerCase()));
 const added=c.localValues.filter(x=>!old.has(text(x.name).toLowerCase()));
 return {count:added.length,rows:added.reduce((n,x)=>n+x.count,0),added};
}
function safeProfile(a){if(!a)return null;return{rows:n(a.rows),columnCount:n(a.columnCount),missingId:n(a.missingId),duplicateIds:n(a.duplicateIds),duplicateExtraRows:n(a.duplicateExtraRows),invalidMoney:n(a.invalidMoney),invalidDates:n(a.invalidDates),outsideStatusRules:n(a.outsideStatusRules),statusRuleCheck:a.statusRuleCheck===true,ruleWarnings:n(a.ruleWarnings),columns:a.columns.map(safeColumn).filter(Boolean)}}
return{ID,DEBT,key,cleanHead,classify,createProfile,idQuality,auditSummary,safeProfile,compareStatuses,number,isDate};
});
