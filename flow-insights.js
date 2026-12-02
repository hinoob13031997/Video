/* Deterministic comparison insights. Never guesses causes or duration between snapshots. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FlowInsights=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const minRows=20,minDelta=20,minPercent=30;
function summarize(context,{returnCount=0,comparableCodes=null}={}){
 const totals=new Map(context.totals||[]),blocks=context.blocks||[],comparable=comparableCodes?new Set(comparableCodes):null;
 const isComparable=b=>context.comparison&&b[3]===true&&Number.isFinite(b[4])&&Number.isFinite(b[5])&&(!comparable||comparable.has(b[0]));
 const operational=blocks.filter(b=>!['root','dead','A','B','C'].includes(b[0])&&b[3]&&Number.isFinite(b[5]));
 const changes=[],flat=[],priorities=[];
 const abs=x=>Math.abs(x);
 for(const b of operational){
  const [code,name,,calculated,before,now,entered,left,,debt,known,attention]=b;
  const current=now,matched=isComparable(b);
  if(matched){
   const delta=now-before,pct=before?Math.round(delta/before*1000)/10:null;
   if(abs(delta)>=minDelta&&(before===0?now>=minRows:abs(pct)>=minPercent))changes.push({code,name,before,now,delta,pct});
   if(now>=minRows&&now===before&&entered===0&&left===0)flat.push({code,name,now,note:'Между двумя снимками нет изменений состава по сопоставленным ID; длительность застоя неизвестна.'});
  }
  // Rank actionable queues, data quality and exceptions, not parent block totals.
  const isWork=/на подач|на рассмотрени|долго в суде|парсинг|анализ|обжалуем|нет кд|нет имущества|отказ|без рассмотрения|обогащен/i.test(name);
  if(!isWork&&!(attention||[]).length)continue;
  if(current<=0)continue;
  const reasons=[];
  if(isWork)reasons.push('Текущий объём для проверки');
  const a=changes.find(x=>x.code===code);if(a)reasons.push(a.delta>0?'Резкий рост':'Резкое сокращение');
  if(flat.some(x=>x.code===code))reasons.push('Нет изменений состава по сопоставимым ID');
  if((attention||[]).length)reasons.push('Есть диагностические замечания');
  priorities.push({code,name,now:current,debt:Number.isFinite(debt)&&known>=5?debt:null,reasons,score:(a?3:0)+(attention?.length?2:0)+(flat.some(x=>x.code===code)?1:0)});
 }
 const order=(a,b)=>abs(b.delta)-abs(a.delta)||a.code.localeCompare(b.code);
 changes.sort(order);flat.sort((a,b)=>b.now-a.now);priorities.sort((a,b)=>b.score-a.score||b.now-a.now);
 const root=blocks.find(b=>b[0]==='root'),dead=blocks.find(b=>b[0]==='dead');
 return {comparison:!!context.comparison,metrics:{rootNow:root?.[5]??null,rootBefore:isComparable(root||[])?root[4]:null,deadNow:dead?.[5]??null,deadBefore:isComparable(dead||[])?dead[4]:null,moves:context.comparison?totals.get('Подтверждённые переходы')??0:null,returns:context.comparison?returnCount:null,newIds:context.comparison?totals.get('Новые в реестре')??0:null,goneIds:context.comparison?totals.get('Выбыли из реестра')??0:null,ambiguous:context.comparison?totals.get('Неоднозначные')??0:null},
 thresholds:{minDelta,minPercent,minRows},changeCount:changes.length,changes:changes.slice(0,8),noChangeCount:flat.length,noChange:flat.slice(0,6),priorityCount:priorities.length,priorities:priorities.slice(0,6).map(({score,...r})=>r),
 caveat:'Блоки могут пересекаться. Приоритеты — признаки для проверки, а не юридическое решение. Из двух снимков нельзя установить длительность застоя или причину изменений.'};
}
return {summarize};
});
