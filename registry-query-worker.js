/* Local-only file analysis. Never returns records, IDs, or cell values except local
   category group labels (which are stripped before Ollama requests). */
'use strict';
importScripts('registry-audit.js?v=4.16.0','registry-query.js?v=4.16.0','registry-reader.js?v=4.16.0','vendor/xlsx.full.min.js');
const A=self.RegistryAudit,Q=self.FlowRegistryQuery,R=self.FlowRegistryReader;
function headers(values){
 return Array.from(values,(v,i)=>v==null||!String(v).trim()?'Колонка '+(i+1):A.cleanHead(String(v).trim()));
}
self.onmessage=async({data:m})=>{
 try{
  if(m?.type!=='query'||!(m.file instanceof File)||!Number.isSafeInteger(m.expectedRows)||m.expectedRows<1||!Array.isArray(m.expectedIds)||m.expectedIds.length!==m.expectedRows)throw Error('Файл текущего расчёта недоступен. Загрузите исходный реестр.');
  const plan=Q.validate(m.plan,m.catalog);if(!plan)throw Error('Запрос не задан.');
  let acc,stage='';
  const start=vals=>{const cols=headers(vals),detected=A.classify([cols]);if(detected.type!=='registry'||detected.duplicates.length)throw Error('Заголовки реестра не совпадают.');acc=Q.createAccumulator(plan,m.catalog,cols,{expectedRows:m.expectedRows,expectedIds:m.expectedIds,scopeBits:m.scopeBits,localNames:m.localNames})};
  const add=row=>acc.add(row);
  const progress=p=>{const s=Math.floor(p*10)*10;if(s!==stage){stage=s;self.postMessage({type:'progress',percent:s})}};
  if(/\.xls[xm]$/i.test(m.file.name)&&m.file.size>R.BIG_SIZE){
   const ctx=await R.bigOpen(m.file);const sh=ctx.sheets.find(x=>x.name===m.sheet);if(!sh)throw Error('Выбранный лист не найден.');
   await R.forEachDataRow(m.file,ctx,sh.path,start,(_i,vals)=>add(vals),progress);
  }else{
   const wb=XLSX.read(await m.file.arrayBuffer(),{type:'array',cellDates:true});
   const ws=wb.Sheets[m.sheet];if(!ws)throw Error('Выбранный лист не найден.');
   const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});let first=true;
   for(const row of rows){if(!row||!R.hasVal(row))continue;if(first){start(row);first=false}else add(row)}
  }
  if(!acc)throw Error('Лист пуст.');self.postMessage({type:'result',result:acc.finish()});
 }catch(e){self.postMessage({type:'error',message:e.message||'Не удалось выполнить локальный расчёт.'})}
};
