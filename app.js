(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], fmt=n=>Number(n||0).toLocaleString('ru-RU'), esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const W=window.FlowWorkspace,prefs=W.loadPrefs(),cessionSelected=new Set();let maskCache=new Map(),currentStats={},previousStats={},collapsed=false,distributionCache=new Map();
let viewEdit=false,layoutDrag=null,placementIds=new Set(),placementDraft={},draftNodes=new Map(),lockedPositions={};
const PLACEMENT_KEY='neon-structure-v4151-placements';
try{const p=JSON.parse(localStorage.getItem(PLACEMENT_KEY)||'{}');if(p&&typeof p==='object'&&!Array.isArray(p))lockedPositions=p}catch{}
const colors={root:'#b59a6b',cyan:'#71998a',mag:'#938b80',vio:'#898477',lime:'#789a76',amber:'#c19a62',red:'#b9786d'};
const cardPalette={blue:['Сланец','#788b91'],cyan:['Нефрит','#5d8f80'],green:['Хвоя','#63876d'],yellow:['Латунь','#a88754'],orange:['Медь','#a66e54'],red:['Терракота','#a76861'],purple:['Графит','#777b83'],pink:['Пыльная роза','#997879'],gray:['Олово','#85877e']};
function cardColorKey(n,overrides={},config={}){
 const valid=x=>typeof x==='string'&&Object.prototype.hasOwnProperty.call(cardPalette,x);
 const manual=Object.prototype.hasOwnProperty.call(overrides||{},n.id)?overrides[n.id]:null;if(valid(manual))return manual;
 const prescribed=config?.[n.id]?.color;if(valid(prescribed))return prescribed;
 if(['root','dead','A','B','C'].includes(n.id))return 'blue';
 const t=String(n.t||'').toLowerCase().replace(/ё/g,'е');
 if(/долго в суде/.test(t))return 'pink';
 if(/анализ|парсинг|на подачу|обжал|обогащен|са отмен/.test(t))return 'yellow';
 if(/удовлетворено/.test(t))return 'green';
 if(/архив|отказ|нет имущества|нет кд|сид пропущен|менее|без рассмотрения/.test(t))return 'red';
 if(/на рассмотрении|результат/.test(t))return 'gray';
 if(/правопреемств|иск к|сид не пропущен/.test(t))return 'cyan';
 return ({root:'blue',cyan:'cyan',mag:'purple',vio:'purple',lime:'green',amber:'yellow',red:'red',group:'blue',stage:'cyan',result:'gray',final:'yellow'})[n.k]||'gray';
}
function spotlightPeers(id,links,routes){
 const peers=new Set([id]);for(const e of links){if(e.from===id)peers.add(e.to);if(e.to===id)peers.add(e.from)}
 for(const r of routes){if(r.from===id)peers.add(r.to);if(r.to===id)peers.add(r.from)}return peers;
}
const rows=[["root",null,"Все должники",920,25,210,"root","Вся база договоров"],["dead","root","Умершие",920,143,210,"root","Есть дата смерти"],["A","dead","Судебный акт вынесен",640,285,210,"mag","Дата или номер исполнительного документа заполнены"],["B","dead","Судебного акта нет",1370,285,205,"vio","Умершие за вычетом судебных актов и надписей нотариуса"],["C","dead","Исполнительная надпись нотариуса",2010,285,210,"lime","Тип исполнительного документа: нотариальная надпись"],["A1","A","Правопреемство на стороне должника",625,405,210,"cyan","Замена взыскателя, ИНН взыскателя или ненулевой числовой вид судебного взыскания"],["A1s","A1","На подачу",625,555,180,"amber","Подготовка заявления"],["A1c","A1s","На рассмотрении в суде",625,665,190,"cyan","Рабочий статус: наследство / контроль"],["A1r","A1c","Результат",625,775,185,"vio","Итог рассмотрения заявления"],["A1n","A1r","Отказ",510,875,157,"red","Есть определение об отказе"],["A1o","A1r","Удовлетворено",730,875,165,"lime","Есть определение о замене должника"],["A1na","A1n","Архив",490,1010,135,"red","Закрыто после отказа"],["A1nb","A1n","Обжалуем",655,1010,145,"amber","Обжалование отказа",true],["A2","A","Правопреемство на стороне взыскателя",270,405,215,"cyan","Замена взыскателя не установлена"],["A2s","A2","На подачу",270,555,183,"amber","Имущество по обогащению"],["A2c","A2s","На рассмотрении в суде",270,665,190,"cyan","Рабочий статус: замена взыскателя"],["A2r","A2c","Результат",270,775,185,"vio","Итог рассмотрения заявления"],["A2n","A2r","Отказ",145,875,150,"red","Определение об отказе"],["A2o","A2r","Удовлетворено",340,875,170,"lime","Определение о замене взыскателя"],["A2na","A2n","Архив",122,1010,130,"red","В архив"],["A2nb","A2n","Обжалуем",285,1010,145,"amber","Обжалование отказа",true],["Bm","B","СИД пропущен (архив)",1100,405,174,"red","Срок займа более 3 лет назад"],["Ba","B","СИД не пропущен",1390,405,178,"cyan","Срок займа менее 3 лет назад"],["Bc","B","Парсинг данных",1620,405,174,"amber","Проверка пропусков данных"],["I","Ba","Иск к наследникам / наследственной массе",1400,545,205,"cyan","Проверка КД, имущества, суммы по АПП"],["Is","I","На подачу",1400,660,183,"amber","Подготовка искового заявления"],["Ic","Is","На рассмотрении в суде",1400,760,190,"cyan","Рабочий статус: иск к наследству"],["Ir","Ic","Результат",1400,855,170,"vio","Итог рассмотрения иска"],["Iw","Ir","Без рассмотрения",1170,1000,170,"red","По инициативе взыскателя / имущества нет",true],["In","Ir","Отказ",1400,1000,145,"red","Отказ в удовлетворении"],["Io","Ir","Удовлетворено",1610,1000,170,"lime","Положительное решение суда"],["Ina","In","Архив",1330,1100,130,"red","Отказ — архив"],["Inb","In","Обжалуем",1485,1100,135,"amber","Обжалование решения",true],["U14","C","СИД пропущен (архив)",1840,405,175,"red","Срок займа больше 3 лет назад"],["U15","C","СИД не пропущен",2060,405,175,"cyan","Срок займа меньше 3 лет назад"],["U16","C","Парсинг данных",2275,405,175,"amber","Срок займа отсутствует"],["U10","A","СА отменён",930,405,155,"red","Судебный акт отменён"],["U4","A","Парсинг данных",66,405,160,"amber","Не хватает сведений"],["U3","A2","Нет имущества",50,545,150,"red","Не обнаружено имущество"],["U7","A2","Парсинг данных",50,660,160,"amber","Дополнительная проверка"],["U8","A2","Долг по ИП менее 100 т.р.",52,775,170,"amber","Сумма по ИП до 100 000 ₽"],["U9","A2","На обогащение",52,1010,165,"amber","Направление на обогащение"],["U6","A1","Парсинг данных",865,545,165,"amber","Неполные данные по ветке"],["U1","A1n","Анализ для подачи иска к наследникам",880,1010,185,"amber","Оценка перспектив иска"],["U2","A1c","Долго в суде",860,775,170,"mag","Длительное рассмотрение"],["U5","A2n","Анализ отказа в замене взыскателя",70,1100,192,"amber","Причина отказа / следующие действия"],["U11","I","Нет КД",1660,755,145,"red","Кредитный договор отсутствует"],["U12","I","Сумма по АПП менее 100 т.р.",1680,655,184,"red","Сумма по АПП ниже порога"],["U13","I","Нет имущества",1660,860,148,"red","Не обнаружено имущество"],["U17","A1o","Наследники установлены",730,1120,185,"lime","Рабочий статус: Наследники установлены"],["U18","C","Замена должника через ФССП",2060,545,183,"lime","Критерии пока не заданы",true]];
const nodes=rows.map(([id,p,t,x,y,w,k,rule,q])=>({id,p,t,x,y,w,k,rule,q:!!q}));
const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
const nodeIds=nodes.map(n=>n.id);const nodeMap=new Map(nodes.map(n=>[n.id,n]));const baselineNodes=nodes.map(n=>({...n}));
const branchOf=id=>{let n=byId[id],i=0;while(n&&n.p&&i++<30){if(['A','B','C'].includes(n.id))return n.id;n=byId[n.p]}return ['A','B','C'].includes(id)?id:'all'};
const linkSet=id=>{const r=new Set([id]);let p=byId[id];for(let i=0;p?.p&&i<20;i++){r.add(p.p);p=byId[p.p]}for(const n of nodes)if(n.p===id)r.add(n.id);return r};
function bytesToBase64(u){let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)}
function base64ToBytes(str){const s=atob(str);const out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out}
const cleanID=v=>{let t=String(v??'').trim();return /^-?\d+\.0+$/.test(t)?t.replace(/\.0+$/,''):t};
function validSnap(s){return !!(s&&Array.isArray(s.ids)&&s.map&&s.sets&&Number.isInteger(s.n)&&s.n>=0&&s.ids.length===s.n)}
function prepareSnapshot(s){if(!validSnap(s))throw Error('Неверный формат: ожидается снимок с полями ids, map и sets');const idx=new Map(),duplicate=new Set();s.ids.forEach((raw,i)=>{const id=cleanID(raw);if(!id)return;if(idx.has(id)){duplicate.add(id)}else idx.set(id,i)});
 const bitsets={};const decoded={};for(const id of nodeIds){const key=s.map[id];if(key==null)continue;if(typeof s.sets[key]!=='string')throw Error('Отсутствуют данные блока '+id);if(!decoded[key])decoded[key]=base64ToBytes(s.sets[key]);if(decoded[key].length!==Math.ceil(s.n/8))throw Error('Повреждён состав блока '+id);bitsets[id]=decoded[key]}
 return{...s,idx,duplicate,bitsets};}
function membership(s,i){if(!s||i==null||i<0)return[];const out=[];for(const code of nodeIds){const bits=s.bitsets[code];if(bits&&(bits[i>>3]&(1<<(i&7))))out.push(code)}return out;}
function filterOptions(){const d=new Date();return{sum:Number($('#minAmt').value)||0,death:$('#deathFilter').value||'all',limit:Date.UTC(d.getFullYear(),d.getMonth()-5,d.getDate())/86400000,cessions:cessionSelected}}
function masksFor(s){if(!maskCache.has(s)){const o=filterOptions();maskCache.set(s,{normal:W.filterMask(s,o,false),root:W.filterMask(s,o,true)})}return maskCache.get(s)}
function visible(s,i){return !!(s&&i!=null&&i>=0&&masksFor(s).normal[i])}
let spotlightOn=false,branchFocus='',branchClick='';
let draggingView=null,skipPanClick=false,hoveredNode=null,liveLinks=true,motionSpeed=1,structureMotionKey='',routeStarted=0,focusOnly=false,activeRouteKey=null,mapPaths=[],comparisonCounts=new Map();let singleMode=false,rawWarnings="",previous=null,current=null,analysis=null,display='vertical',branch='all',selected='A1',scale=1,playing=false,flowIndex=0,filteredFlows=[],viewPositions={},renderVersion=0;
const canvas=$('#canvas'),board=$('#board'),wrap=$('#canvasWrap'),svg=$('#edges'),layer=$('#nodeLayer'),badges=$('#badgeLayer');
// Compare complete membership sets. A changed parent/base/exclusion makes dependent rules uncertain.
function uncertainRules(before,after){
 const bad=new Set(),deps=new Map();
 for(const code of nodeIds){
  const x=before.sig?.[code],y=after.sig?.[code];
  if(!x||!y||x!==y||!before.bitsets[code]||!after.bitsets[code]||!!before.own?.[code]!==!!after.own?.[code])bad.add(code);
  const d=new Set();
  for(const s of [before,after]){
   const m=s.nodesMeta?.find(n=>n.id===code);
   if(m){for(const id of [...(m.bases||m.parents||[]),...(Array.isArray(m.subtract)?m.subtract:[])])if(id&&id!==code)d.add(id)}
   try{const sig=JSON.parse(s.sig?.[code]||'null');if(Array.isArray(sig)&&sig.length===5){const parents=String(sig[0]||'').split(';'),from=String(sig[1]||'').split(';');for(const id of [...(from.some(Boolean)?from:parents),...(Array.isArray(sig[2])?sig[2]:[])])if(id&&id!==code)d.add(id)}else if(s.demo&&Array.isArray(sig)&&sig[0])d.add(sig[0]);else if(!m&&!s.demo&&code!=='root')bad.add(code)}catch{if(!s.demo)bad.add(code)}
  }deps.set(code,d)
 }
 let more=true;while(more){more=false;for(const [id,d] of deps)if(!bad.has(id)&&[...d].some(x=>bad.has(x)||!nodeMap.has(x))){bad.add(id);more=true}}
 return bad;
}
function analyze(before,after){
 const blockAdded={},blockRemoved={},blockAddedIds={},blockRemovedIds={};
 for(const code of nodeIds){blockAdded[code]=0;blockRemoved[code]=0;blockAddedIds[code]=[];blockRemovedIds[code]=[]}
 const skipped=new Set([...before.duplicate,...after.duplicate]),bad=uncertainRules(before,after);
 const flows=new Map(),ambiguousRows=[],ruleRows=[],addedRows=[],goneRows=[],filterRows=[],entryRows=[],exitRows=[],duplicateRows=[];
 let unchanged=0,missing=0;
 const relevant=(s,i)=>membership(s,i).filter(code=>code==='root'||s.own?.[code]||s.demo);
 const delta=(a,b)=>{const set=new Set(b);return a.filter(x=>!set.has(x))};
 const row=(id,a,b,kind)=>({id,from:a.join(', ')||'—',to:b.join(', ')||'—',kind});
 const all=new Set([...before.idx.keys(),...after.idx.keys()]);
 const bm=masksFor(before),am=masksFor(after);
 for(const id of all){
  const ai=before.idx.get(id),bi=after.idx.get(id),ap=ai!==undefined,bp=bi!==undefined;
  const va=ap&&!!bm.normal[ai],vb=bp&&!!am.normal[bi];
  const ra=ap&&!!bm.root[ai],rb=bp&&!!am.root[bi];
  if(skipped.has(id)){duplicateRows.push(row(id,ap?relevant(before,ai):[],bp?relevant(after,bi):[],'Дублирующийся ID — исключён из сопоставления (показаны блоки первой строки; вне фильтра)'));continue}
  if(!va&&!vb&&!ra&&!rb)continue;
  const a=ap?relevant(before,ai):[],b=bp?relevant(after,bi):[];
  const af=a.filter(x=>x==='root'?ra:va),bf=b.filter(x=>x==='root'?rb:vb);
  for(const code of delta(af,bf)){blockRemoved[code]++;blockRemovedIds[code].push(id)}
  for(const code of delta(bf,af)){blockAdded[code]++;blockAddedIds[code].push(id)}
  if(!ap&&bp){if(vb||rb)addedRows.push(row(id,[],bf,'Новый ID в реестре'));continue}
  if(ap&&!bp){if(va||ra)goneRows.push(row(id,af,[],'ID выбыл из реестра'));continue}
  if(va!==vb||ra!==rb){filterRows.push(row(id,a,b,'Изменилось попадание в фильтр'));continue}
  if(!va&&!vb)continue;
  const exited=delta(a,b),entered=delta(b,a);
  if(!exited.length&&!entered.length){unchanged++;continue}
  if([...exited,...entered].some(x=>bad.has(x))){ruleRows.push(row(id,exited,entered,'Изменены правила / зависимость или нет подписи'));continue}
  // Root and death are real membership changes but not ordinary process stages.
  const eligible=x=>!['root','dead'].includes(x);
  if(exited.length===1&&entered.length===1&&eligible(exited[0])&&eligible(entered[0])){
   const from=exited[0],to=entered[0],key=from+'|'+to;let f=flows.get(key);
   if(!f){f={key,from,to,count:0,ids:[],beforeDebt:0,afterDebt:0,beforeKnown:0,afterKnown:0,source:'membership'};flows.set(key,f)}
   f.count++;f.ids.push(id);const av=before.amt?.[ai],bv=after.amt?.[bi];if(av!=null&&Number.isFinite(Number(av))){f.beforeDebt+=Number(av);f.beforeKnown++}if(bv!=null&&Number.isFinite(Number(bv))){f.afterDebt+=Number(bv);f.afterKnown++}
  }else if(!exited.length){entryRows.push(row(id,[],entered,'Добавился в блоки без установленного источника'))}
  else if(!entered.length){exitRows.push(row(id,exited,[],'Выбыл из блоков без установленного получателя'))}
  else{ambiguousRows.push(row(id,exited,entered,'Несколько изменений состава — маршрут неоднозначен'))}
 }
 for(const s of [before,after])for(const id of s.ids)if(!cleanID(id))missing++;
 const order=[...flows.values()].sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key));
 return{beforeCount:Object.fromEntries(nodeIds.map(id=>[id,previousStats[id]?.count||0])),afterCount:Object.fromEntries(nodeIds.map(id=>[id,currentStats[id]?.count||0])),blockAdded,blockRemoved,blockAddedIds,blockRemovedIds,flows:order,newTotal:addedRows.length,goneTotal:goneRows.length,unchanged,ambiguous:ambiguousRows.length,ruleAffected:ruleRows.length,cleanMoves:order.reduce((s,f)=>s+f.count,0),missing,filterChanged:filterRows.length,skipped:duplicateRows.length,entryRows,exitRows,filterRows,duplicateRows,addedRows,goneRows,ambiguousRows,ruleRows,source:before.file+' → '+after.file};
}
function comparisonGroups(){return [
 ['Новые в реестре',analysis.addedRows,'new'],['Выбыли из реестра',analysis.goneRows,'gone'],['Вход без источника',analysis.entryRows,'entry'],['Выход без получателя',analysis.exitRows,'exit'],['Неоднозначные',analysis.ambiguousRows,'other'],['Правила / нет подписи',analysis.ruleRows,'rules'],['Изменение фильтра',analysis.filterRows,'filter'],['Дубли ID',analysis.duplicateRows,'dup']
]}
function groupRowsForNode(rows,id){return (rows||[]).filter(r=>[r.from,r.to].some(v=>String(v).split(', ').includes(id)))}
function indexCategoryCounts(){comparisonCounts=new Map();if(singleMode)return;for(const [,rows,kind] of comparisonGroups()){const m=new Map();for(const r of rows||[])for(const id of new Set([...String(r.from).split(', '),...String(r.to).split(', ')])){if(nodeMap.has(id))m.set(id,(m.get(id)||0)+1)}comparisonCounts.set(kind,m)}}
function allChangeRows(){const rows=[];for(const f of analysis.flows)for(const id of f.ids)rows.push({id,from:f.from,to:f.to,kind:'Однозначная смена блока'});for(const [,group] of comparisonGroups())for(const row of group||[])rows.push(row);return rows}

function setSchema(...snaps){
 const custom=snaps.filter(Boolean).some(s=>Array.isArray(s.nodesMeta));
 const known=new Map(baselineNodes.map(n=>[n.id,{...n}]));
 const result=new Map();
 if(!custom)baselineNodes.forEach(n=>result.set(n.id,{...n}));
 for(const s of snaps.filter(Boolean)){
  const map=new Map((s.nodesMeta||[]).map(m=>[m.id,m]));
  for(const id of Object.keys(s.map||{})){
   const m=map.get(id),old=known.get(id)||result.get(id);
   const kind=m?.k, color=old?.k||({root:'root',group:'vio',stage:'cyan',result:'lime',final:'amber'}[kind]||'cyan');
   const fallback={id,p:id==='root'?null:'dead',t:s.labels?.[id]||id,x:2400+(result.size%4)*230,y:500+Math.floor(result.size/4)*110,w:180,k:color,rule:'',q:false};
   result.set(id,{...(old||fallback),...(m?{p:m.p,t:m.t,rule:m.rule,q:m.q,parents:m.parents,bases:m.bases,extra:m.extra,returns:m.returns,criteria:m.criteria,logic:m.logic,subtract:m.subtract,from:m.from,x:Number.isFinite(m.x)?m.x:old?.x||fallback.x,y:Number.isFinite(m.y)?m.y:old?.y||fallback.y}:{}),k:color,t:s.labels?.[id]||m?.t||old?.t||id});
  }
 }
 if(!result.has("root"))result.set("root",{...known.get("root")});
 nodes.splice(0,nodes.length,...result.values());
 for(const key of Object.keys(byId))delete byId[key];
 nodeMap.clear();nodeIds.splice(0,nodeIds.length);
 for(const n of nodes){byId[n.id]=n;nodeMap.set(n.id,n);nodeIds.push(n.id)}
 if(!byId[selected])selected=byId.dead?"dead":"root";
 const nav=document.querySelector('[data-branch="all"] b');if(nav)nav.textContent=nodes.length;
}
function emptySingleAnalysis(s){
 const beforeCount={},afterCount={},blockAdded={},blockRemoved={},blockAddedIds={},blockRemovedIds={};
 for(const id of nodeIds){beforeCount[id]=afterCount[id]=currentStats[id]?.count||0;blockAdded[id]=blockRemoved[id]=0;blockAddedIds[id]=[];blockRemovedIds[id]=[]}
 return {beforeCount,afterCount,blockAdded,blockRemoved,blockAddedIds,blockRemovedIds,flows:[],newTotal:0,goneTotal:0,unchanged:0,ambiguous:0,ruleAffected:0,cleanMoves:0,missing:0,filterChanged:0,skipped:s.duplicate.size,addedRows:[],goneRows:[],ambiguousRows:[],ruleRows:[],source:s.file};
}
function syncCompareControls(){
 for(const el of $$('[data-mode="compare"],[data-action="compare"],[data-action="flows"],[data-action="ambiguous"],#playBtn,#summaryDownload,#summaryDownloadModal,#exportBtn,#routesBtn'))el.disabled=singleMode;
 const both=[current,previous].filter(Boolean);
 $('#minAmt').disabled=both.some(s=>!Array.isArray(s.amt));
 $('#deathFilter').disabled=both.some(s=>!Array.isArray(s.dd));
 if($('#minAmt').disabled)$('#minAmt').value='';
 if($('#deathFilter').disabled)$('#deathFilter').value='all';paintCessions();
}
const rawRegistrySources=new WeakMap();
async function acceptSnapshots(cur,prev,source,rawSources=null){
 cancelPlacement(false);spotlightOn=false;branchFocus='';branchClick='';
 const saved={current,previous,singleMode,analysis,currentStats,previousStats,display,branch,selected,source:$('#sourceLabel').textContent,rawWarnings};try{
 if(!validSnap(cur)||prev&&!validSnap(prev))throw Error('Не получен корректный рассчитанный снимок.');
 attentionOpen=false;singleMode=!prev;playing=!motionReduced();focusOnly=false;activeRouteKey=null;collapsed=false;$('#collapseBtn').classList.remove('on');$('#collapseBtn').setAttribute('aria-pressed','false');
 setSchema(prev,cur);
 current=prepareSnapshot(cur);previous=prev?prepareSnapshot(prev):current;if(rawSources?.current)rawRegistrySources.set(current,rawSources.current);if(prev&&rawSources?.previous)rawRegistrySources.set(previous,rawSources.previous);$('#welcome').hidden=true;$('#minimapBox').hidden=!prefs.minimap;
 rawWarnings=[cur.warning,prev?.warning].filter(Boolean).join(" · ");
 $('#sourceLabel').textContent=source;
 display=singleMode?'vertical':'compare';branch='all';$('#branchMobile').value='all';if(prefs.restore&&prefs.view){const v=prefs.view;$('#minAmt').value=v.minAmt||'';$('#deathFilter').value=['all','old','recent'].includes(v.death)?v.death:'all';cessionSelected.clear();for(const c of v.cessions||[])cessionSelected.add(c);if(['all','A','B','C'].includes(v.branch)){branch=v.branch;$('#branchMobile').value=branch}}setModeButtons();setBranchButtons();syncCompareControls();await recompute(true);if(prefs.restore&&prefs.view&&display===prefs.view.display){const v=prefs.view;setScale(Number(v.scale)||1);board.scrollLeft=Number(v.left)||0;board.scrollTop=Number(v.top)||0}
 }catch(err){current=saved.current;previous=saved.previous;singleMode=saved.singleMode;analysis=saved.analysis;currentStats=saved.currentStats;previousStats=saved.previousStats;display=saved.display;branch=saved.branch;selected=saved.selected;rawWarnings=saved.rawWarnings;$('#sourceLabel').textContent=saved.source;maskCache.clear();distributionCache.clear();setSchema(previous,current);$('#welcome').hidden=!current?.empty;syncCompareControls();setModeButtons();indexCategoryCounts();if(analysis){syncFlows();renderDiagram(true);updateDataSummary()}throw err}
}

const D=window.FlowDiagram,CARD_W=D.CARD_W,CARD_H=D.CARD_H,ROW_STEP=D.ROW_STEP+20,LANES=[{x:180,title:'Замена взыскателя',items:['A2','A2s','A2c','A2r','A2n','A2o','A2na','A2nb','U5','U3','U7','U8','U9','U4']},{x:570,title:'Замена должника',items:['A1','A1s','A1c','A1r','A1n','A1o','A1na','A1nb','U1','U2','U6','U10','U17']},{x:960,title:'Без судебного акта',items:['Bm','Ba','Bc','I','Is','Ic','Ir','Iw','In','Io','Ina','Inb','U11','U12','U13']},{x:1350,title:'Нотариальная надпись',items:['U14','U15','U16','U18']}];
function verticalPositions(){
 const pos={root:{x:765,y:26},dead:{x:765,y:234},A:{x:375,y:446},B:{x:960,y:446},C:{x:1350,y:446}};
 for(const lane of LANES)lane.items.filter(id=>byId[id]).forEach((id,j)=>pos[id]={x:lane.x,y:670+j*ROW_STEP});
 for(const n of nodes){if(pos[n.id])continue;const p=pos[n.p],x=p?.x||({A:570,B:960,C:1350}[branchOf(n.id)]||765);const y=Math.max(670,...Object.values(pos).filter(v=>v.x===x).map(v=>v.y+ROW_STEP));pos[n.id]={x,y}}
 return pos;
}
function originalPositions(){return D.fullPositions(nodes)}
const MIN_ZOOM=.05,MAX_ZOOM=2.5,BOARD_MARGIN=D.MARGIN;let worldSize={w:1,h:1},canvasOffset={x:0,y:0},diagramRouter=null;
function calcSize(p){let maxX=0,maxY=0;for(const v of Object.values(p)){maxX=Math.max(maxX,v.x+CARD_W/2);maxY=Math.max(maxY,v.y+CARD_H)}return{w:Math.ceil(maxX+BOARD_MARGIN),h:Math.ceil(maxY+BOARD_MARGIN)}}
function normalizePositions(p){const values=Object.values(p);if(!values.length)return p;const dx=Math.max(0,BOARD_MARGIN-Math.min(...values.map(v=>v.x-CARD_W/2))),dy=Math.max(0,BOARD_MARGIN-Math.min(...values.map(v=>v.y)));if(dx||dy)for(const v of values){v.x+=dx;v.y+=dy}return p}
function connectionPath(from,to,kind='parent',reversePair=false){
 if(layoutDrag){
  const a=viewPositions[from],b=viewPositions[to];if(!a||!b)return '';
  const sx=a.x,sy=a.y+CARD_H,ex=b.x,ey=b.y-4,m=(sy+ey)/2;
  return 'M'+sx+' '+sy+' C'+sx+' '+m+','+ex+' '+m+','+ex+' '+ey;
 }
 return diagramRouter?.path(from,to,{kind,reversePair})||'';
}
function addDirectionMarkers(){
 const defs=document.createElementNS(svgNS,'defs');defs.setAttribute('class','direction-defs');
 for(const [id,color] of [['arrowBase','#a1afc1'],['arrowIn','#a7d6ff'],['arrowOut','#f5cb88'],['arrowReturn','#c6a575']]){
  const m=document.createElementNS(svgNS,'marker');
  for(const [k,v] of Object.entries({id,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'13',markerHeight:'13',orient:'auto',markerUnits:'userSpaceOnUse'}))m.setAttribute(k,v);
  const p=document.createElementNS(svgNS,'path');p.setAttribute('d','M0 0 L10 5 L0 10 Z');p.setAttribute('fill',color);m.appendChild(p);defs.appendChild(m);
 }
 svg.appendChild(defs);
}
function structuralLinks(){
 const result=[],seen=new Set();
 for(const n of nodes){
  const groups=[[n.parents||[n.p],'parent'],[n.extra||[],'extra'],[n.returns||(!n.parents&&n.id==='A1'?['A2o']:[]),'return']];
  for(const [sources,kind] of groups)for(const from of new Set(sources)){
   if(!from||from===n.id||!byId[from])continue;const key=from+'>'+n.id+'|'+kind;
   if(seen.has(key))continue;seen.add(key);result.push({from,to:n.id,kind});
  }
 }
 return result;
}
function addBranchZones(){
 if(display!=='graph'&&display!=='compare')return;
 const zones=[
  {id:'A',label:'01  /  СУДЕБНЫЙ АКТ',tone:'zone-a'},
  {id:'B',label:'02  /  БЕЗ СУДЕБНОГО АКТА',tone:'zone-b'},
  {id:'C',label:'03  /  НОТАРИАЛЬНАЯ НАДПИСЬ',tone:'zone-c'}
 ];
 for(const zone of zones){
  if(collapsed&&branch!=='all'&&branch!==zone.id)continue;
  const members=nodes.filter(n=>branchOf(n.id)===zone.id).map(n=>viewPositions[n.id]).filter(Boolean);
  if(!members.length)continue;
  const left=Math.min(...members.map(p=>p.x-CARD_W/2))-30,right=Math.max(...members.map(p=>p.x+CARD_W/2))+30;
  const top=Math.min(...members.map(p=>p.y))-66,bottom=Math.max(...members.map(p=>p.y+CARD_H))+34;
  const rect=document.createElementNS(svgNS,'rect');rect.setAttribute('class','branch-zone '+zone.tone);
  rect.setAttribute('x',String(left));rect.setAttribute('y',String(top));rect.setAttribute('width',String(right-left));rect.setAttribute('height',String(bottom-top));rect.setAttribute('rx','22');rect.setAttribute('aria-hidden','true');svg.appendChild(rect);
  const title=document.createElementNS(svgNS,'text');title.setAttribute('class','branch-zone-title '+zone.tone);title.setAttribute('x',String(left+22));title.setAttribute('y',String(top+37));title.setAttribute('aria-hidden','true');title.textContent=zone.label;svg.appendChild(title);
  const rule=document.createElementNS(svgNS,'line');rule.setAttribute('class','branch-zone-rule '+zone.tone);rule.setAttribute('x1',String(left+22));rule.setAttribute('x2',String(right-22));rule.setAttribute('y1',String(top+51));rule.setAttribute('y2',String(top+51));rule.setAttribute('aria-hidden','true');svg.appendChild(rule);
 }
}
function addStructuralEdges(){
 diagramRouter=D.createRouter(viewPositions);addDirectionMarkers();addBranchZones();
 const frag=document.createDocumentFragment();
 for(const edge of structuralLinks()){
  const d=connectionPath(edge.from,edge.to,edge.kind);if(!d)continue;
  const spine=edge.kind==='parent'&&(['root','dead','A','B','C'].includes(edge.from)||['A1s','A1c','A1r','A2s','A2c','A2r','I','Is','Ic','Ir'].includes(edge.to));
  const p=pathEl(d,'base-edge'+(edge.kind==='extra'?' extra-edge':edge.kind==='return'?' return-edge':'')+(spine?' spine-edge':''));
  p.dataset.a=edge.from;p.dataset.b=edge.to;p.dataset.kind=edge.kind;p.setAttribute('marker-end','url(#'+(edge.kind==='return'?'arrowReturn':'arrowBase')+')');frag.appendChild(p);
 }
 svg.appendChild(frag);
}
const svgNS='http://www.w3.org/2000/svg';function pathEl(d,clazz,ec){const p=document.createElementNS(svgNS,'path');p.setAttribute('d',d);p.setAttribute('class',clazz);if(ec)p.style.setProperty('--ec',ec);return p}
function collectDraftNodes(config,activeIds){
 const result=new Map();if(!Array.isArray(config?.__nodes))return result;
 for(const meta of config.__nodes){
  const id=String(meta?.id||'');if(!/^[A-Za-zА-Яа-яЁё0-9_-]{1,40}$/.test(id)||['__proto__','constructor','prototype'].includes(id)||id.startsWith('__')||activeIds.has(id)||!Object.prototype.hasOwnProperty.call(config,id))continue;
  const rule=config[id]||{},cleanList=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x!==id))]:[];
  const parents=[...new Set([...(meta.p&&meta.p!==id?[meta.p]:[]),...cleanList(rule.ps)])];
  result.set(id,{id,t:String(rule.uname||rule.name||meta.t||id),parents,links:cleanList(rule.links),returns:cleanList(rule.rets),configured:!!(rule.c?.some(x=>x.r)||rule.sub?.length)});
 }
 return result;
}
function draftPosition(id,positions,parents,saved){
 if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.y)&&saved.x>=CARD_W/2+BOARD_MARGIN&&saved.y>=BOARD_MARGIN&&!overlapsCard(id,saved,positions))return {...saved};
 const parent=parents.map(x=>positions[x]).find(Boolean)||positions.dead||positions.root||{x:CARD_W/2+BOARD_MARGIN,y:BOARD_MARGIN};
 const step=CARD_W+32,yStep=CARD_H+38,startY=parent.y+yStep;
 for(let row=0;row<30;row++)for(let i=0;i<17;i++){
  const offset=i===0?0:Math.ceil(i/2)*(i%2?1:-1);
  const p={x:parent.x+step*offset,y:startY+row*yStep};if(p.x>=CARD_W/2+BOARD_MARGIN&&!overlapsCard(id,p,positions))return p;
 }
 return{x:Math.max(CARD_W/2+BOARD_MARGIN,parent.x),y:Math.max(startY,...Object.values(positions).map(p=>p.y+yStep))};
}
function refreshDraftPositions(){
 draftNodes=collectDraftNodes(rulesEditor.draftConfig(),new Set(nodeIds));
 if(display!=='graph')return;
 for(const d of draftNodes.values())viewPositions[d.id]=draftPosition(d.id,viewPositions,d.parents,viewEdit&&placementDraft[d.id]||lockedPositions[d.id]);
}
function drawDraftEdges(){
 svg.querySelectorAll('.draft-edge').forEach(e=>e.remove());if(display!=='graph')return;
 for(const d of draftNodes.values())for(const id of new Set([...d.parents,...d.links,...d.returns])){
  const path=connectionPath(id,d.id,d.returns.includes(id)?'return':'parent');if(!path)continue;const e=pathEl(path,'draft-edge');e.setAttribute('marker-end','url(#arrowOut)');svg.appendChild(e);
 }
}
function drawDraftCards(){
 if(display!=='graph')return;
 for(const d of draftNodes.values()){
  const p=viewPositions[d.id];if(!p)continue;
  const b=document.createElement('button');b.type='button';b.className='node draft-node';b.dataset.id=d.id;b.dataset.titleSize=d.t.length>40?'long':d.t.length>26?'medium':'short';b.style.left=p.x+'px';b.style.top=p.y+'px';
  if(canMoveCard(d.id))b.classList.add('placement-card');
  b.dataset.nodeRole='draft';b.dataset.cardColor='gray';b.innerHTML='<div class="node-head"><span class="code">'+esc(d.id)+'</span><span class="node-kind">ЧЕРНОВИК</span></div><div class="node-name">'+esc(d.t)+'</div><div class="node-bottom"><span class="mini">'+(canMoveCard(d.id)?'ПЕРЕТАЩИТЕ БЛОК':d.configured?'ПРАВИЛА СОХРАНЕНЫ':'НАСТРОИТЬ ПРАВИЛА')+'</span><span class="count">—</span></div>';
  b.title=d.t+' · Черновик, не входит в расчёт. Нажмите для редактирования правил; ПКМ — переместить.';
  b.addEventListener('click',()=>{if(!viewEdit)rulesEditor.open(d.id)});
  b.addEventListener('contextmenu',e=>{e.preventDefault();openDraftMenu(e,d.id)});
  if(canMoveCard(d.id))b.addEventListener('pointerdown',e=>startCardMove(e,d.id));layer.appendChild(b)
 }
}
function openDraftMenu(ev,id){if(viewEdit)return;menu?.remove();menu=document.createElement('div');menu.className='block-menu';
 for(const [label,action] of [['Настроить правила и связи',()=>rulesEditor.open(id)],['Переместить черновик',()=>beginPlacement([id])]]){
  const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{menu?.remove();menu=null;action()});menu.appendChild(b)
 }
 document.body.appendChild(menu);menu.style.left=Math.max(4,Math.min(ev.clientX,innerWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(ev.clientY,innerHeight-menu.offsetHeight-4))+'px';
}
function renderDiagram(reset=false){if(!analysis)return;structureMotionKey='';
 hoveredNode=null;viewPositions=normalizePositions(display==='graph'?originalPositions():verticalPositions());const laneOffset={x:(viewPositions.root?.x||765)-765,y:(viewPositions.root?.y||26)-26};
 if(display==='graph')for(const [id,p] of Object.entries(lockedPositions))if(viewPositions[id]&&!baselineNodes.some(n=>n.id===id)&&Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&!overlapsCard(id,p,viewPositions))viewPositions[id]={...p};
 refreshDraftPositions();const sz=calcSize(viewPositions);worldSize=sz;canvas.style.width=sz.w+'px';canvas.style.height=sz.h+'px';svg.setAttribute('width',sz.w);svg.setAttribute('height',sz.h);svg.setAttribute('viewBox',`0 0 ${sz.w} ${sz.h}`);svg.replaceChildren();layer.replaceChildren();badges.replaceChildren();
 rebuildAttention();const frag=document.createDocumentFragment();addStructuralEdges();
 for(const n of nodes){const p=viewPositions[n.id];if(!p)continue;const b=document.createElement('button');b.type='button';b.className='node';b.style.left=p.x+'px';b.style.top=p.y+'px';b.dataset.cardColor=cardColorKey({...n,t:current?.labels?.[n.id]||n.t},prefs.cardColors,current?.rulesConfig);b.dataset.id=n.id;b.dataset.nodeRole=['root','dead'].includes(n.id)?'entry':['A','B','C'].includes(n.id)?'hub':'stage';b.dataset.branch=branchOf(n.id);
 const a=analysis.afterCount[n.id],before=analysis.beforeCount[n.id],delta=a-before;const title=current?.labels?.[n.id]||n.t;b.dataset.titleSize=title.length>40?'long':title.length>26?'medium':'short';const noRule=n.id!=="root"&&!current?.own?.[n.id]&&!current?.demo;
 const stat=currentStats[n.id]||{},issue=attentionMap.get(n.id);const shown=mapView==='debt'?(stat.known?compactMoney(stat.sum)+(stat.known<stat.count?'*':''):'—'):noRule?'—':fmt(a);const roleLabel=n.id==='root'?'ОБЩИЙ ПОТОК':n.id==='dead'?'БАЗОВЫЙ ФИЛЬТР':['A','B','C'].includes(n.id)?'НАПРАВЛЕНИЕ':'ЭТАП';
 b.innerHTML=`<div class="node-head"><span class="code">${esc(n.id)}</span><span class="node-kind">${roleLabel}</span></div><div class="node-name">${esc(title)}</div><div class="node-bottom"><span class="mini">${mapView==='debt'?'ДОЛГ, ₽':display==='compare'?'БЫЛО '+fmt(before):'ДОГОВОРОВ'}</span><span class="count">${shown}</span></div>${display==='compare'&&(analysis.blockAdded[n.id]||analysis.blockRemoved[n.id])?`<span class="delta change-pair" title="Пришли / ушли из блока — уникальные ID, без дублей; не обязательно переход между этапами"><span class="plus">${analysis.blockAdded[n.id]?'<i aria-hidden="true">↓</i>':''}+${fmt(analysis.blockAdded[n.id])}</span><span class="minus">${analysis.blockRemoved[n.id]?'<i aria-hidden="true">↑</i>':''}−${fmt(analysis.blockRemoved[n.id])}</span></span>`:''}`;
 if(issue&&mapView==='attention'){const mark=document.createElement('span');mark.className='node-attention';mark.textContent=issue[0].label;mark.title=issue.map(x=>x.label).join(' · ');b.appendChild(mark)}b.title=title+(currentStats[n.id]?.known?' · Долг '+fmt(Math.round(currentStats[n.id].sum))+' ₽':'')+(noRule?' · нет собственного условия расчёта':singleMode?' · строк '+fmt(a):' · было '+fmt(before)+' · стало '+fmt(a));b.addEventListener('click',()=>{if(!viewEdit)chooseNode(n.id,true,true)});b.addEventListener('dblclick',ev=>{ev.preventDefault();if(!viewEdit)focusBlock(n.id)});b.addEventListener('contextmenu',ev=>{ev.preventDefault();if(!viewEdit)openBlockMenu(ev,n.id)});b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!draggingView&&!spotlightOn){hoveredNode=n.id;highlight()}});b.addEventListener('pointerleave',()=>{if(hoveredNode===n.id){hoveredNode=null;highlight()}});frag.appendChild(b)}layer.appendChild(frag);drawDraftCards();drawDraftEdges();
 if(display==='vertical'||display==='compare'){for(const {x,title:text} of LANES){const e=document.createElement('div');e.className='lane-head';e.style.left=(x+laneOffset.x)+'px';e.style.top=(620+laneOffset.y)+'px';e.textContent=text;layer.appendChild(e)}}
 $('#boardTitle').textContent=display==='graph'?'Полная схема':display==='compare'?'Сравнение реестров':'Вертикальный обзор';
 $('#boardSub').textContent=nodes.length+' блоков'+(display==='graph'&&draftNodes.size?' · '+draftNodes.size+' черновиков':'')+' · '+(current?.empty?'ожидание загрузки':current?.demo?'условные данные':singleMode?'локальный расчёт · строки реестра':'строки блоков · переходы по ID');$('#comparisonLabel').textContent=singleMode?(current?.file||'—')+' · '+(current.rulesName||'без предыдущего снимка'):(previous?.file||'—')+' → '+(current?.file||'—');
 setScale(scale);showFlow();highlight();drawMinimap();if(reset){if(display==='graph'){if(branch==='all')fitAll();else fitBranch(branch,false)}else if(display==='compare'){fitZoom()}else{const target=window.innerWidth<850?1:Math.min(1,Math.max(.85,(board.clientWidth-24)/sz.w));setScale(target);const p=viewPositions[branch==='all'?'root':branch]||viewPositions.root;board.scrollLeft=Math.max(0,(p?.x||765)*scale-board.clientWidth*.5);board.scrollTop=branch==='all'?0:Math.max(0,(p?.y||0)*scale-32);}}}
function setScale(v){
 scale=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,Number(v)||1));canvas.style.transform='scale('+scale+')';canvas.classList.toggle('zoom-compact',scale<.5);canvas.classList.toggle('zoom-detail',scale>=1.15);
 // The scroll surface is sized in scaled world coordinates, not the transformed element's layout box.
 const width=Math.max(board.clientWidth,Math.ceil(worldSize.w*scale)),height=Math.max(board.clientHeight,Math.ceil(worldSize.h*scale));
 canvasOffset={x:Math.max(0,(width-worldSize.w*scale)/2),y:display==='graph'?Math.max(0,(height-worldSize.h*scale)/2):0};
 canvas.style.left=canvasOffset.x+'px';canvas.style.top=canvasOffset.y+'px';
 wrap.style.width=width+'px';wrap.style.height=height+'px';
 $('#zoomVal').textContent=Math.round(scale*100)+'%';updateMinimapViewport();
}
function zoomAt(v,x=board.clientWidth/2,y=board.clientHeight/2){
 const prev=scale,wx=(board.scrollLeft+x-canvasOffset.x)/prev,wy=(board.scrollTop+y-canvasOffset.y)/prev;
 setScale(v);board.scrollLeft=wx*scale+canvasOffset.x-x;board.scrollTop=wy*scale+canvasOffset.y-y;updateMinimapViewport();saveViewSoon();
}
function fitZoom(){const v=(board.clientWidth-20)/Math.max(1,worldSize.w);setScale(Math.min(1,v));board.scrollLeft=0;board.scrollTop=0;}
function fitAll(){const w=Math.max(1,board.clientWidth-20),h=Math.max(1,board.clientHeight-20);setScale(Math.min(1,w/worldSize.w,h/worldSize.h));board.scrollLeft=0;board.scrollTop=0;updateMinimapViewport();saveViewSoon();}
function fitBranch(value,smooth=true){
 const ps=nodes.filter(n=>branchOf(n.id)===value).map(n=>viewPositions[n.id]).filter(Boolean);
 if(!ps.length){fitAll();return}
 const left=Math.min(...ps.map(p=>p.x))-CARD_W/2-44,right=Math.max(...ps.map(p=>p.x))+CARD_W/2+44,top=Math.min(...ps.map(p=>p.y))-40,bottom=Math.max(...ps.map(p=>p.y))+CARD_H+40;
 const z=Math.min(1.12,(board.clientWidth-24)/Math.max(1,right-left),(board.clientHeight-24)/Math.max(1,bottom-top));
 setScale(z);
 board.scrollTo({left:Math.max(0,(left+right)*scale/2+canvasOffset.x-board.clientWidth/2),top:Math.max(0,(top+bottom)*scale/2+canvasOffset.y-board.clientHeight/2),behavior:smooth?'smooth':'auto'});updateMinimapViewport();saveViewSoon();
}
function pauseForManualNavigation(){/* The map has no automatic camera; manual navigation never pauses motion. */}
function chooseNode(id,go,clicked=false){
 if(!byId[id])return;attentionOpen=false;selected=id;hoveredNode=null;
 if(clicked){spotlightOn=false;branchFocus=branchClick===id?'':window.FlowContext.branchFor(id,branchFocus,nodes,structuralLinks());branchClick=branchFocus?id:'';}else{branchFocus='';branchClick='';}
 if(display==='compare'){
  activeRouteKey=null;showFlow()
 }
 highlight();renderInspector();if(go&&!spotlightOn)$('#inspector').classList.add('open');
}
function highlight(){
 if(!analysis)return;
 aiUpdateScope();
 const focused=spotlightOn||!!branchFocus,target=focused?selected: hoveredNode||selected,s=$('#search').value.trim().toLowerCase(),incoming=new Set(),outgoing=new Set();
 const links=structuralLinks();for(const e of links){if(e.to===target)incoming.add(e.from);if(e.from===target)outgoing.add(e.to)}if(prefs.chain&&!spotlightOn){let changed=true;while(changed){changed=false;for(const e of links.filter(x=>x.kind==='parent')){if(incoming.has(e.to)&&!incoming.has(e.from)&&e.from!==target){incoming.add(e.from);changed=true}if(outgoing.has(e.from)&&!outgoing.has(e.to)&&e.to!==target){outgoing.add(e.to);changed=true}}}}
 const routes=display==='compare'?displayedRoutes():[],f=routes.find(r=>r.key===activeRouteKey);const sourceIds=new Set(routes.map(r=>r.from)),targetIds=new Set(routes.map(r=>r.to)),branchMask=branchFocus?window.FlowContext.branchMask(branchFocus,nodes,links):null,peers=branchMask?branchMask.visible:spotlightOn?spotlightPeers(target,links,routes):null;
 document.body.classList.toggle('spotlight-active',focused);$('#spotlightBtn').classList.toggle('on',focused);$('#spotlightBtn').setAttribute('aria-pressed',String(focused));$('#spotlightBtn').textContent=focused?'Снять фокус':'Фокус';$('#spotlightBtn').title=focused?'Фокус: '+(byId[branchFocus||target]?.t||target)+' · Esc — снять':'Выделить выбранный блок и его связи';$('#spotlightBtn').disabled=!!(!byId[selected]);
 for(const e of $$('.node')){
  const id=e.dataset.id;e.classList.toggle('spot-main',focused&&id===target);e.classList.toggle('spot-neighbor',focused&&id!==target&&peers.has(id));e.classList.toggle('spot-muted',focused&&!peers.has(id));const n=byId[id],txt=(id+' '+(current?.labels?.[id]||n?.t||id)).toLowerCase();
  const okBranch=branch==='all'||branchOf(id)===branch||['root','dead'].includes(id);
  const actual=sourceIds.has(id)||targetIds.has(id);
  const unchanged=display==='compare'&&changedOnly&&!actual&&!analysis.blockAdded[id]&&!analysis.blockRemoved[id]&&analysis.beforeCount[id]===analysis.afterCount[id]&&id!==target;e.classList.toggle('collapsed',!(focused&&peers.has(id))&&(unchanged||collapsed&&branch!=='all'&&!okBranch&&!actual));e.classList.toggle('dim',!actual&&id!==target&&!incoming.has(id)&&!outgoing.has(id)&&(!okBranch||(s&&!txt.includes(s))));
  e.classList.toggle('attention-flag',mapView==='attention'&&attentionMap.has(id));e.classList.toggle('connection-in',incoming.has(id));e.classList.toggle('connection-out',outgoing.has(id));e.classList.toggle('connection-focus',id===target);
  e.classList.toggle('route-source',f?.from===id);e.classList.toggle('route-target',f?.to===id);e.classList.toggle('selected',id===selected);e.classList.toggle('flight',actual);e.classList.toggle('flow-origin',sourceIds.has(id));e.classList.toggle('flow-destination',targetIds.has(id));
 }
 for(const e of $$('.base-edge')){
  const into=e.dataset.b===target||prefs.chain&&incoming.has(e.dataset.a)&&incoming.has(e.dataset.b),out=e.dataset.a===target||prefs.chain&&outgoing.has(e.dataset.a)&&outgoing.has(e.dataset.b);
  const nearSpot=branchMask?branchMask.edge(e.dataset.a,e.dataset.b):spotlightOn&&(e.dataset.a===target||e.dataset.b===target);e.classList.toggle('spot-muted',focused&&!nearSpot);e.classList.toggle('spot-link',nearSpot);e.classList.toggle('collapsed',!nearSpot&&((display==='compare'&&changedOnly&&[e.dataset.a,e.dataset.b].some(id=>!sourceIds.has(id)&&!targetIds.has(id)&&!analysis.blockAdded[id]&&!analysis.blockRemoved[id]&&analysis.beforeCount[id]===analysis.afterCount[id]&&id!==target))||collapsed&&branch!=='all'&&[e.dataset.a,e.dataset.b].some(id=>!['root','dead'].includes(id)&&branchOf(id)!==branch)));e.classList.toggle('near',into||out);e.classList.toggle('edge-in',into);e.classList.toggle('edge-out',out);
  e.setAttribute('marker-end','url(#'+(into?'arrowIn':out?'arrowOut':e.dataset.kind==='return'?'arrowReturn':'arrowBase')+')');
 }
 for(const e of $$('.flow-route,.map-badge')){const related=branchMask?branchMask.edge(e.dataset.from,e.dataset.to):e.dataset.from===target||e.dataset.to===target;e.classList.toggle('spot-muted',focused&&!related);e.classList.toggle('spot-link',focused&&related)}
 syncStructuralMotion(target);
}
function setSpotlight(on,id=selected){
 if(on&&!byId[id])return;
 branchFocus='';branchClick='';spotlightOn=!!on;hoveredNode=null;if(on){selected=id;attentionOpen=false;$('#inspector').classList.remove('open')}
 if(display==='compare')showFlow();else{highlight();renderInspector()}
 if(on){const p=viewPositions[id];if(p){const cx=p.x*scale,cy=(p.y+CARD_H/2)*scale;if(cx<board.scrollLeft+30||cx>board.scrollLeft+board.clientWidth-30||cy<board.scrollTop+30||cy>board.scrollTop+board.clientHeight-30)board.scrollTo({left:Math.max(0,cx-board.clientWidth/2),top:Math.max(0,cy-board.clientHeight/2),behavior:motionReduced()?'auto':'smooth'})}}
}
function motionReduced(){return window.matchMedia('(prefers-reduced-motion: reduce)').matches}
function removeStructureMotion(){svg.querySelectorAll('.structure-motion').forEach(e=>e.remove());structureMotionKey=''}
function motionPacket(group,d,color,duration,offset,radius){
 const dot=document.createElementNS(svgNS,'circle');
 dot.setAttribute('r',String(radius));dot.setAttribute('fill',color);dot.setAttribute('class','signal-packet');
 const anim=document.createElementNS(svgNS,'animateMotion');
 anim.setAttribute('dur',duration+'s');anim.setAttribute('path',d);anim.setAttribute('repeatCount','indefinite');anim.setAttribute('begin','indefinite');dot.appendChild(anim);group.appendChild(dot);
 return ()=>{if(typeof anim.beginElementAt==='function')anim.beginElementAt(-offset);else anim.setAttribute('begin','0s')};
}
function syncStructuralMotion(target){
 const compare=display==='compare',premium=prefs.performance==='motion';
 const allowed=liveLinks&&!motionReduced()&&!draggingView&&!current?.empty&&!compare;
 $('#motionHint').textContent=compare?'Зелёные линии — только подтверждённые переходы по ID':'Световые импульсы показывают направление связей, не фактические переходы';
 if(!allowed){removeStructureMotion();return}
 const edges=$('.base-edge').filter(e=>!e.classList.contains('collapsed')&&!e.classList.contains('spot-muted'));
 const near=edges.filter(e=>e.classList.contains('near'));
 const other=edges.filter(e=>!e.classList.contains('near')&&(branch==='all'||[e.dataset.a,e.dataset.b].every(id=>['root','dead'].includes(id)||branchOf(id)===branch)));
 // Keep confirmed transitions visually dominant in comparison mode; animate only nearby structural links.
 const limit=compare?(premium?16:8):(premium?64:24);
 const chosen=(spotlightOn?near:compare?near:[...near,...other]).slice(0,limit);
 const signature=chosen.map(e=>[e.dataset.a,e.dataset.b,e.dataset.kind,e.classList.contains('edge-in')?'in':e.classList.contains('edge-out')?'out':'base'].join(':')).join(',');
 const key=[display,target,spotlightOn,motionSpeed,premium,branch,signature].join('|');
 if(structureMotionKey===key)return;
 removeStructureMotion();structureMotionKey=key;
 if(!chosen.length)return;
 const g=document.createElementNS(svgNS,'g');g.setAttribute('class','structure-motion');
 chosen.forEach((e,i)=>{
  const d=e.getAttribute('d');if(!d)return;
  const close=e.classList.contains('near'),color=e.classList.contains('edge-in')?'var(--edge-in)':e.classList.contains('edge-out')?'var(--edge-out)':e.classList.contains('return-edge')?'var(--edge-return)':'var(--edge-spine)';
  const trail=pathEl(d,'signal-trail'+(close?' signal-near':' signal-neutral'),color);
  trail.setAttribute('pathLength','100');trail.style.setProperty('--speed',((close?3.0:4.6)/motionSpeed)+'s');trail.style.setProperty('--delay',(-i*.37)+'s');g.appendChild(trail);
 });
 const actual=svg.querySelector('.map-route');if(actual)svg.insertBefore(g,actual);else svg.appendChild(g);
}

function bindCanvasNavigation(){
 board.addEventListener('wheel',e=>{
  e.preventDefault();pauseForManualNavigation();const r=board.getBoundingClientRect();
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?board.clientHeight:1);
  zoomAt(scale*Math.exp(-delta*.0016),e.clientX-r.left-board.clientLeft,e.clientY-r.top-board.clientTop);
 },{passive:false});
 board.addEventListener('pointerdown',e=>{
  if(layoutDrag||e.pointerType==='touch'||(e.button!==0&&e.button!==1))return;
  const r=board.getBoundingClientRect();
  if(e.clientX>=r.left+board.clientLeft+board.clientWidth||e.clientY>=r.top+board.clientTop+board.clientHeight)return;
  skipPanClick=false;draggingView={id:e.pointerId,x:e.clientX,y:e.clientY,left:board.scrollLeft,top:board.scrollTop,moved:false};
  if(e.button===1)e.preventDefault();
 });
 window.addEventListener('pointermove',e=>{
  const p=draggingView;if(!p||p.id!==e.pointerId)return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  if(!p.moved&&Math.hypot(dx,dy)<5)return;
  if(!p.moved){p.moved=true;skipPanClick=true;hoveredNode=null;board.classList.add('panning');try{board.setPointerCapture(e.pointerId)}catch{}pauseForManualNavigation();highlight()}
  board.scrollLeft=p.left-dx;board.scrollTop=p.top-dy;if(e.cancelable)e.preventDefault();
 },{passive:false});
 const end=e=>{
  if(!draggingView||(e.pointerId!==undefined&&e.pointerId!==draggingView.id))return;
  const p=draggingView;draggingView=null;board.classList.remove('panning');try{if(board.hasPointerCapture(p.id))board.releasePointerCapture(p.id)}catch{}
  if(p.moved)skipPanClick=true;highlight();
 };
 window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',end);
 board.addEventListener('click',e=>{if(skipPanClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();skipPanClick=false}},{capture:true});
 board.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
}

function routeValue(f){return flowMetric==='debt'?Math.abs(f.afterDebt||0):f.count}function routeLabel(f){return flowMetric==='debt'?(f.afterKnown?fmt(Math.round(f.afterDebt))+' ₽'+(f.afterKnown<f.count?'*':''):'— ₽'):fmt(f.count)}function displayedRoutes(){const list=(filteredFlows||[]).filter(f=>!focusOnly||f.from===selected||f.to===selected).sort((a,b)=>routeValue(b)-routeValue(a)||b.count-a.count);return flowLimit?list.slice(0,flowLimit):list}
function routePath(f,reversePair){
 return connectionPath(f.from,f.to,isReturnRoute(f)?'return':'transition',reversePair);
}
function badgeLocation(track,f,placed){
 const a=viewPositions[f.from],b=viewPositions[f.to],fallback={x:(a.x+b.x)/2,y:(a.y+b.y+CARD_H)/2};
 if(typeof track.getTotalLength!=='function')return fallback;
 const len=track.getTotalLength(),cards=Object.values(viewPositions),width=26+routeLabel(f).length*8;
 const inside=(x,y)=>cards.some(p=>Math.abs(x-p.x)<CARD_W/2+width/2+5&&y>p.y-15&&y<p.y+CARD_H+15)||placed.some(p=>Math.abs(x-p.x)<(p.w+width)/2+8&&Math.abs(y-p.y)<27);
 for(const fraction of [.5,.35,.65,.22,.78,.12,.88]){const p=track.getPointAtLength(len*fraction);if(!inside(p.x,p.y)){placed.push({x:p.x,y:p.y,w:width});return p}}
 return null;
}
function renderCategories(){
 const box=$('#changeCategories');box.replaceChildren();
 const note=document.createElement('span');note.className='categories-caption';note.textContent='Категории · все направления';box.appendChild(note);
 for(const [name,rows,kind] of comparisonGroups()){
  const n=rows?.length||0;if(!n)continue;const b=document.createElement('button');b.className='category-chip '+kind;b.innerHTML='<span>'+esc(name)+'</span> <b>'+fmt(n)+'</b>';b.addEventListener('click',()=>{$('#routesDialog').close();openRows(name,'Отдельная категория. Линия между блоками не строится без однозначного соответствия.',rows)});box.appendChild(b);
 }
 if(box.children.length===1&&!analysis.missing){note.textContent='Дополнительных изменений нет.';return}
 if(analysis.missing){const e=document.createElement('span');e.className='category-chip';e.textContent='Строк без ID: '+fmt(analysis.missing);e.title='Без идентификатора сравнить договор невозможно (оба файла)';box.appendChild(e)}
}
function showFlow(){
 svg.querySelectorAll('.movement-edge,.movement-glow,.movement-track,.marker,.click-edge,.route-defs,.cinematic-route,.map-route').forEach(x=>x.remove());badges.replaceChildren();mapPaths=[];
 const active=display==='compare'&&!singleMode;$('#motionPanel').hidden=!active;renderComparisonOverview(active);document.body.classList.toggle('compare-playing',active&&playing&&!motionReduced());
 $('#playBtn').textContent=playing?'Ⅱ Пауза':'▷ Движение';$('#playBtn').classList.toggle('on',playing);$('#playBtn').setAttribute('aria-pressed',String(playing));
 if(!active){highlight();renderInspector();return}
 const routes=displayedRoutes();
 const included=routes.reduce((sum,r)=>sum+r.count,0);
 $('#flowCount').textContent=routes.length?fmt(included)+' переходов · '+fmt(routes.length)+' маршрутов':'Нет подтверждённых переходов';
 $('#flowCount').title='Показанные маршруты; полная разбивка — в сводке. Сравнение двух снимков, не события в реальном времени.';
 const defs=document.createElementNS(svgNS,'defs');defs.setAttribute('class','route-defs');
 for(const [id,c] of [['routeArrow','#95e5c9'],['routeArrowSelected','#e5fff5'],['routeArrowReturn','#e3b980']]){
  const arrow=document.createElementNS(svgNS,'marker');for(const [k,v] of Object.entries({id,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'14',markerHeight:'14',markerUnits:'userSpaceOnUse',orient:'auto'}))arrow.setAttribute(k,v);
  const p=document.createElementNS(svgNS,'path');p.setAttribute('d','M0 0 L10 5 L0 10 Z');p.setAttribute('fill',c);arrow.appendChild(p);defs.appendChild(arrow)
 }svg.appendChild(defs);
 const keys=new Set(routes.map(f=>f.key)),max=Math.max(1,...routes.map(routeValue)),placed=[];
 const ordered=[...routes].sort((a,b)=>Number(a.key===activeRouteKey)-Number(b.key===activeRouteKey)||a.count-b.count);
 const animate=playing&&!motionReduced();const animatedKeys=new Set(routes.slice(0,prefs.performance==='motion'?100:24).map(f=>f.key));const group=document.createElementNS(svgNS,'g');group.setAttribute('class','map-route');svg.appendChild(group);
 for(const route of ordered){
  const d=routePath(route,keys.has(route.to+'|'+route.from));if(!d)continue;const chosen=route.key===activeRouteKey,width=3.1+4.8*Math.sqrt(routeValue(route)/max);
  const g=document.createElementNS(svgNS,'g');g.setAttribute('class','flow-route'+(isReturnRoute(route)?' return-route':'')+(chosen?' focused':''));
  g.dataset.key=route.key;g.dataset.from=route.from;g.dataset.to=route.to;
  const track=pathEl(d,'map-track');track.style.setProperty('--route-width',width+'px');track.setAttribute('marker-end','url(#'+(chosen?'routeArrowSelected':isReturnRoute(route)?'routeArrowReturn':'routeArrow')+')');g.appendChild(track);
  if(animate&&(animatedKeys.has(route.key)||chosen||spotlightOn&&(route.from===selected||route.to===selected))){const pulse=pathEl(d,'map-pulse');pulse.setAttribute('pathLength','100');pulse.style.setProperty('--route-width',Math.max(2.7,width-.6)+'px');pulse.style.setProperty('--speed',(3.1/motionSpeed)+'s');pulse.style.setProperty('--delay',(-((route.from.length*7+route.to.length*11)%13)/5)+'s');g.appendChild(pulse)}
  const hit=pathEl(d,'click-edge');hit.setAttribute('tabindex','0');hit.setAttribute('role','button');hit.setAttribute('aria-label',route.from+' → '+route.to+': '+route.count+' ID');const t=document.createElementNS(svgNS,'title');t.textContent=(byId[route.from]?.t||route.from)+' → '+(byId[route.to]?.t||route.to)+' · '+fmt(route.count);hit.appendChild(t);
  const select=()=>{activeRouteKey=route.key;flowIndex=filteredFlows.indexOf(route);if(!focusOnly)selected=route.to;showFlow();openFlowDetails(route)};
  hit.addEventListener('click',select);hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}});g.appendChild(hit);group.appendChild(g);
  const pt=badgeLocation(track,route,placed);
  if(pt){const badge=document.createElement('button');badge.className='flowbadge map-badge'+(isReturnRoute(route)?' return-route':'')+(chosen?' focused':'');badge.dataset.key=route.key;badge.dataset.from=route.from;badge.dataset.to=route.to;badge.style.left=pt.x+'px';badge.style.top=pt.y+'px';badge.textContent=(isReturnRoute(route)?'↩ ':'→ ')+routeLabel(route);badge.title=t.textContent;badge.addEventListener('click',select);badges.appendChild(badge)}
  mapPaths.push(g)
 }
 highlight();renderInspector();
}
function focusRoute(f){
 const a=viewPositions[f?.from],b=viewPositions[f?.to];if(!a||!b)return;
 const left=Math.min(a.x,b.x)-CARD_W/2-24,right=Math.max(a.x,b.x)+CARD_W/2+24,top=Math.min(a.y,b.y)-24,bottom=Math.max(a.y,b.y)+CARD_H+24;
 const desired=Math.min(1.2,(board.clientWidth-20)/Math.max(1,right-left),(board.clientHeight-20)/Math.max(1,bottom-top));
 setScale(Math.max(.25,Math.min(scale,desired)));
 board.scrollTo({left:Math.max(0,(left+right)*scale/2-board.clientWidth/2),top:Math.max(0,(top+bottom)*scale/2-board.clientHeight/2),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function blockLabel(id){return current?.labels?.[id]||byId[id]?.t||id}
function renderRouteList(){
 const list=$('#routesList'),q=$('#routeSearch').value.trim().toLowerCase();list.replaceChildren();
 for(const f of analysis.flows){
  if(q&&!(f.from+' '+f.to+' '+blockLabel(f.from)+' '+blockLabel(f.to)+(isReturnRoute(f)?' возврат обратное направление':'')).toLowerCase().includes(q))continue;
  const b=document.createElement('button');b.className='flowrow route-option'+(f.key===activeRouteKey?' active':'');b.type='button';b.innerHTML='<span><span class="flowlist-title">'+esc(blockLabel(f.from))+' → '+esc(blockLabel(f.to))+'</span><span class="flowlist-sub">'+esc(f.from)+' → '+esc(f.to)+(isReturnRoute(f)?' · возвратная связь':'')+'</span></span><b>'+fmt(f.count)+' ID</b>';
  b.addEventListener('click',()=>{$('#routesDialog').close();if(branch!=='all')chooseBranch('all');selectFlow(filteredFlows.findIndex(x=>x.key===f.key),true)});list.appendChild(b)
 }
 if(!list.children.length)list.textContent='Нет подходящих маршрутов.';
}
function isReturnRoute(f){const from=byId[f.from],to=byId[f.to];return !!(to?.returns?.includes(f.from)||(from?.parents||[from?.p]).includes(f.to))}
function returnCount(){return analysis.flows.reduce((n,f)=>n+(isReturnRoute(f)?f.count:0),0)}
function summaryMetrics(){
 return [['Перешли между блоками',analysis.cleanMoves,'move'],['Новые в реестре',analysis.newTotal,'new'],['Выбыли из реестра',analysis.goneTotal,'gone'],['Другие изменения',comparisonGroups().filter(x=>!['new','gone'].includes(x[2])).reduce((s,x)=>s+(x[1]?.length||0),0),'other']];
}
function renderComparisonOverview(active){
 const box=$('#comparisonOverview');box.hidden=!active;box.replaceChildren();if(!active)return;
 for(const [label,count,kind] of summaryMetrics()){
  const b=document.createElement('button');b.type='button';b.className='overview-stat '+kind;
  b.innerHTML='<small>'+esc(label)+'</small><b>'+fmt(count)+'</b>'+(kind==='move'?'<span>↩ '+fmt(returnCount())+' по возвратным связям</span>':'<span>уникальных ID</span>');
  b.addEventListener('click',()=>{if(kind==='new'||kind==='gone'){const group=comparisonGroups().find(x=>x[2]===kind);openRows(group[0],'Изменение состава исходного реестра, а не только отдельного блока.',group[1]||[])}else{openRoutes();if(kind==='other')$('#changeCategories').closest('details').open=true}});
  box.appendChild(b)
 }
}
function summaryBlockRows(){
 return nodeIds.filter(id=>analysis.blockAdded[id]||analysis.blockRemoved[id]||analysis.beforeCount[id]!==analysis.afterCount[id]).map(id=>[id,blockLabel(id),analysis.beforeCount[id]||0,analysis.afterCount[id]||0,analysis.blockAdded[id]||0,analysis.blockRemoved[id]||0]);
}
function openRoutes(){
 if(!analysis||singleMode)return;
 $('#routesSummary').textContent=(analysis.source||'Сравнение реестров')+' · все направления, с учётом фильтров реестра (дубли — вне фильтра). Переходы определены по двум снимкам, не по времени события. ↩ Обратное направление отмечается по связи на схеме; это часть подтверждённых переходов, а не отдельные ID.';
 const box=$('#summaryCards');box.replaceChildren();
 for(const [label,count,kind] of summaryMetrics()){
  const b=document.createElement('button');b.type='button';b.className='summary-stat '+kind;b.innerHTML='<small>'+esc(label)+'</small><strong>'+fmt(count)+'</strong><span>ID</span>';
  b.addEventListener('click',()=>{if(kind==='move')$('#routeSearch').focus();else if(kind==='other')$('#changeCategories').closest('details').open=true;else{const group=comparisonGroups().find(x=>x[2]===kind);$('#routesDialog').close();openRows(group[0],'Изменение состава реестра по двум снимкам.',group[1]||[])}});box.appendChild(b)
 }
 const body=$('#summaryBlocks');body.replaceChildren();
 for(const [id,label,before,after,arrived,left] of summaryBlockRows()){
  const tr=document.createElement('tr');
  [label+' · '+id,fmt(before),fmt(after),'+'+fmt(arrived),'−'+fmt(left)].forEach((v,i)=>{const td=document.createElement('td');td.textContent=v;if(i===3)td.className='summary-plus';if(i===4)td.className='summary-minus';tr.appendChild(td)});body.appendChild(tr)
 }
 if(!body.children.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='Изменений состава блоков нет.';tr.appendChild(td);body.appendChild(tr)}
 renderCategories();$('#routeSearch').value='';renderRouteList();$('#routesDialog').showModal()
}
async function downloadChangeSummary(){
 if(!analysis||singleMode)return;
 const metrics=[['Показатель','Количество / значение'],['Сравнение',analysis.source],['Область','Все направления, фильтры реестра; дубли — вне фильтра'],['Подтверждённые переходы',analysis.cleanMoves],['Из них по возвратным связям',returnCount()],...comparisonGroups().map(([name,rows])=>[name,rows?.length||0]),['Без ID (строк в обоих реестрах)',analysis.missing||0],['Без смены блока (ID)',analysis.unchanged||0],['Примечание','Переходы определены по двум снимкам, не по журналу событий. Блоки могут пересекаться.']];
 const routes=[['ID блока до','Из блока','ID блока после','В блок','ID договоров','Долг до, ₽','Известны суммы до','Долг после, ₽','Известны суммы после','Возвратное направление'],...analysis.flows.map(f=>[f.from,blockLabel(f.from),f.to,blockLabel(f.to),f.count,f.beforeKnown?f.beforeDebt:'',f.beforeKnown,f.afterKnown?f.afterDebt:'',f.afterKnown,isReturnRoute(f)?'Да':''])];
 const blocks=[['ID блока','Блок','Было (строк)','Стало (строк)','Пришли (ID)','Ушли (ID)'],...summaryBlockRows()];
 const buttons=[$('#summaryDownload'),$('#summaryDownloadModal')];buttons.forEach(b=>b.disabled=true);
 try{await W.exportXlsx([{name:'Сводка',rows:metrics},{name:'Переходы',rows:routes},{name:'Блоки',rows:blocks}],'Сводка_изменений.xlsx')}catch(e){setStatus('Ошибка Excel: '+e.message)}finally{buttons.forEach(b=>b.disabled=singleMode)}
}
function flowsForBranch(){return analysis?.flows.filter(f=>branch==='all'||branchOf(f.from)===branch||branchOf(f.to)===branch)||[]}
function syncFlows(){filteredFlows=flowsForBranch();flowIndex=Math.max(0,Math.min(filteredFlows.length-1,flowIndex));showFlow()}
function selectFlow(i,focus=true){if(!filteredFlows.length){flowIndex=0;activeRouteKey=null;showFlow();return}flowIndex=((i%filteredFlows.length)+filteredFlows.length)%filteredFlows.length;const f=filteredFlows[flowIndex];activeRouteKey=f.key;focusOnly=false;if(display==='compare')selected=f.to;showFlow();if(focus&&display==='compare')focusRoute(f)}
function renderInspector(){if(!analysis||!byId[selected])return;if(attentionOpen){renderAttention();return}renderInspectorLegacy();enhanceInspector()}
function renderInspectorLegacy(){if(!analysis)return;const n=byId[selected],from=analysis.beforeCount[selected],to=analysis.afterCount[selected],delta=to-from;if(singleMode){const noRule=selected!=='root'&&!current.own?.[selected];$('#inspectorBody').innerHTML=`<div class="selected-block" style="--sel:${colors[n.k]}"><small># ${esc(n.id)}</small><h2>${esc(current.labels?.[n.id]||n.t)}</h2><p>${esc(n.rule||'Нет собственного критерия')}</p></div><div class="sect"><h3>Текущий реестр</h3><h2>${noRule?'—':fmt(to)}</h2><p>${noRule?'Блок не имеет собственного условия или исключения.':'Строк по действующим правилам'}</p></div><div class="sect"><h3>Сравнение</h3><p>Загрузите предыдущий реестр, чтобы увидеть переходы.</p>${rawWarnings?'<p>'+esc(rawWarnings)+'</p>':''}</div>`;attachBlockTools(n);return;}const incoming=analysis.flows.filter(f=>f.to===selected),outgoing=analysis.flows.filter(f=>f.from===selected);let h=`<div class="selected-block" style="--sel:${colors[n.k]}"><small>Блок ${esc(n.id)}</small><h2>${esc(current?.labels?.[n.id]||n.t)}</h2><p>${esc(n.rule||'Условия отображаются как ориентир из исходной схемы. Авторитетный расчёт — только в исходном снимке.')}</p></div><div class="inspector-metrics"><div><b>${fmt(from)}</b><small>Было</small></div><div><b>${fmt(to)}</b><small>Стало</small></div><div><b style="color:${delta>=0?'var(--green)':'var(--red)'}">${delta>0?'+':''}${fmt(delta)}</b><small>Изменение</small></div></div>`;
 h+=`<div class="sect"><h3>Изменения состава блока</h3><div class="info">Добавились: <b style="color:var(--green)">${fmt(analysis.blockAdded[selected])}</b><br/>Выбыли: <b style="color:var(--red)">${fmt(analysis.blockRemoved[selected])}</b><br/>Разница показывает изменение численности, а не обязательно переход на следующий этап.</div><button class="btn" data-blockdetails>Посмотреть ID</button></div>`;
h+=`<div class="sect"><h3>Другие изменения блока</h3>`;for(const [name,rows,kind] of comparisonGroups()){const n=comparisonCounts.get(kind)?.get(selected)||0;if(n)h+='<button class="flowrow" data-category="'+kind+'"><span>'+esc(name)+'</span><b>'+fmt(n)+'</b></button>'}h+=`</div><div class="sect"><h3>Как рассчитано</h3><p>В исходном коде «Брать из блока», исключения и правила И/ИЛИ влияют на расчёт. Эти значения получены из уже рассчитанных наборов. При множественном изменении блоков переход не выдумывается.</p></div>`;
 $('#inspectorBody').innerHTML=h;attachBlockTools(n);$('#inspectorBody').querySelectorAll('[data-category]').forEach(b=>b.addEventListener('click',()=>{const item=comparisonGroups().find(x=>x[2]===b.dataset.category);if(item)openRows(item[0]+' · '+n.t,'Отдельные изменения состава, без предположения о маршруте.',groupRowsForNode(item[1],n.id))}));$('#inspectorBody').querySelector('[data-blockdetails]')?.addEventListener('click',()=>openBlockDetails(selected));$('#inspectorBody').querySelectorAll('[data-flowkey]').forEach(el=>el.addEventListener('click',()=>{const f=analysis.flows.find(x=>x.key===el.dataset.flowkey);if(!f)return;display='compare';setModeButtons();renderDiagram();let ix=filteredFlows.findIndex(x=>x.key===f.key);if(ix<0){branch='all';setBranchButtons();syncFlows();ix=filteredFlows.findIndex(x=>x.key===f.key)}selectFlow(ix);$('#inspector').classList.remove('open')}));}
function setModeButtons(){$$('[data-mode]').forEach(b=>{b.classList.toggle('on',b.dataset.mode===display);b.setAttribute('aria-pressed',String(b.dataset.mode===display))});$$('[data-workspace]').forEach(b=>b.classList.toggle('active',b.dataset.workspace===(display==='compare'?'changes':'funnel')));document.body.dataset.mode=display;}
function setBranchButtons(){$$('[data-branch]').forEach(b=>b.classList.toggle('active',b.dataset.branch===branch));}
function setMode(m){if(viewEdit&&m!=='graph')cancelPlacement(false);attentionOpen=false;if(singleMode&&m==='compare'){setStatus('Для сравнения требуется предыдущий реестр');return}display=m;$('#welcome').hidden=!current?.empty||m==='graph';setModeButtons();renderDiagram(true);if(m==='compare'){activeRouteKey=null;focusOnly=false;showFlow();fitZoom()}saveViewSoon()}
function setStatus(s){$('#status').textContent=s}
function openRows(title,note,rows,getAll){$('#detailsTitle').textContent=title;$('#detailsNote').textContent=note+(singleMode?'':' Конечные блоки — последние достигнутые этапы по каждой ветке в двух снимках; это не журнал событий.');detailAll=rows;detailPage=0;$('#detailSearch').value='';$('#detailSort').value='original';refreshDetailRows();if(!$('#detailsDialog').open)$('#detailsDialog').showModal();}
function openFlowDetails(f){openRows(`Переход ${f.from} → ${f.to} · ${fmt(f.count)} ID`,'Однозначная смена принадлежности по двум снимкам. Промежуточные этапы и время движения неизвестны. Сумма по этим ID: было '+(f.beforeKnown?fmt(Math.round(f.beforeDebt))+' ₽ ('+fmt(f.beforeKnown)+' ID)':'—')+'; стало '+(f.afterKnown?fmt(Math.round(f.afterDebt))+' ₽ ('+fmt(f.afterKnown)+' ID)':'—')+'.',f.ids.map(id=>({id,from:f.from,to:f.to,kind:'Однозначная смена блока'})),()=>f.ids.map(id=>({id,from:f.from,to:f.to,kind:'Однозначная смена блока'})));}
function openBlockDetails(code){const add=analysis.blockAddedIds[code].map(id=>({id,from:'—',to:code,kind:'Добавился в блок'})),rem=analysis.blockRemovedIds[code].map(id=>({id,from:code,to:'—',kind:'Выбыл из блока'}));openRows(`Изменения блока ${code}`,'Все сопоставленные изменения состава доступны в списке; дубли исключены.',add.concat(rem));}
function csvSafe(v){const raw=String(v??''),s=/^[=+@-]/.test(raw)&&!/^[-+]?\d+(\.\d+)?$/.test(raw)?"'"+raw:raw;return/[;"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function downloadRows(rows,name){const head=['ID договора','Блок до','Блок после','Категория','Сумма долга + ГП','Дата смерти','Цессия','Конечные блоки до','Конечные блоки после'];const lines=[head,...rows.map(r=>[r.id,r.from,r.to,r.kind,r.amount??'',r.death??'',r.cession??'',terminalText(previous,r.id,true),terminalText(current,r.id,false)])].map(row=>row.map(csvSafe).join(';')).join('\r\n');const b=new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function exportAll(){downloadRows(allChangeRows(),'NEON_FLOW_изменения.csv')}
async function recompute(reset=false){if(!previous||!current)return;const start=performance.now(),job=++computeJob;aiUpdateScope();maskCache.clear();distributionCache.clear();attentionAbort?.abort();attentionAbort=null;attentionDiagnostics=[];attentionPromise=null;attentionChecked=false;attentionChecking=false;attentionError='';if(current.n+(singleMode?0:previous.n)>=100000&&typeof Worker!=='undefined'){document.body.classList.add('computing');aiUpdateScope();setStatus('Сравнение и статистика · локальный фоновый поток…');try{const r=await runAnalysis('compare',{current:W.cleanSnapshot(current),previous:singleMode?null:W.cleanSnapshot(previous),ids:nodeIds.slice(),opts:filterOptions()});if(job!==computeJob)return;currentStats=r.currentStats;previousStats=r.previousStats;analysis=r.analysis}catch(e){if(job!==computeJob)return;setStatus('Ошибка фонового расчёта: '+e.message);throw e}finally{if(job===computeJob){document.body.classList.remove('computing');aiUpdateScope()}}}else{currentStats=W.allStats(current,masksFor(current),nodeIds);previousStats=previous===current?currentStats:W.allStats(previous,masksFor(previous),nodeIds);analysis=singleMode?emptySingleAnalysis(current):analyze(previous,current);}indexCategoryCounts();if(reset)flowIndex=0;syncFlows();renderDiagram(reset);if(reset&&display==='compare')fitZoom();renderInspector();updateDataSummary();if(!current.empty)void checkAttention();if(current.empty){setStatus('Загрузите реестр для начала работы.');return}if(singleMode){setStatus('Текущий реестр рассчитан локально · '+fmt(current.n)+' строк · '+(rawWarnings?'Предупреждения: '+rawWarnings:'для сравнения загрузите предыдущий реестр'));return;}setStatus(`${current.demo?'Демо':'Реальные наборы'} · ${fmt(analysis.cleanMoves)} однозначных изменений · ${fmt(analysis.ambiguous)} неоднозначных · ${fmt(analysis.ruleAffected)} затронуты правилами · дублей ID исключено ${fmt(analysis.skipped)} · обработано за ${((performance.now()-start)/1000).toFixed(1)} с`)}
$$('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
function chooseBranch(value){branchFocus='';branchClick='';spotlightOn=false;branch=value;saveViewSoon();$('#branchMobile').value=value;setBranchButtons();flowIndex=0;syncFlows();highlight();if(display==='compare'){activeRouteKey=null;showFlow();fitZoom();return}if(display==='graph'){if(value==='all')fitAll();else fitBranch(value);return}const p=viewPositions[value==='all'?'root':value];if(p)board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,(p.y-22)*scale),behavior:'smooth'});}
$$('[data-branch]').forEach(b=>b.addEventListener('click',()=>chooseBranch(b.dataset.branch)));$('#branchMobile').addEventListener('change',e=>chooseBranch(e.target.value));
$$('[data-action=compare]').forEach(b=>b.addEventListener('click',()=>setMode('compare')));
$('#zoomIn').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(scale*1.15)});$('#zoomOut').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(scale/1.15)});$('#zoomFit').addEventListener('click',()=>{pauseForManualNavigation();fitZoom()});$('#zoomAll').addEventListener('click',()=>{pauseForManualNavigation();fitAll()});$('#zoomReset').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(1)});bindCanvasNavigation();$('#search').addEventListener('input',highlight);$('#search').addEventListener('keydown',e=>{if(e.key==='Enter'){const q=e.target.value.trim().toLowerCase();if(!q)return;if(current?.idx?.has(cleanID(e.target.value))||(!singleMode&&previous?.idx?.has(cleanID(e.target.value)))){openContract(cleanID(e.target.value));return}const n=nodes.find(n=>(n.id+' '+n.t).toLowerCase().includes(q));if(n){pauseForManualNavigation();const p=viewPositions[n.id];if(p)board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,p.y*scale-board.clientHeight/2),behavior:'smooth'});chooseNode(n.id,true)}else setStatus('Блок или точный ID не найден.')}});
// Filters are committed together in the filter dialog.
$('#playBtn').addEventListener('click',()=>{playing=!playing;showFlow()});$('#routesBtn').addEventListener('click',openRoutes);$('#inspectToggle').addEventListener('click',()=>$('#inspector').classList.toggle('open'));
$('#routeSearch').addEventListener('input',renderRouteList);
$('#summaryDownload').addEventListener('click',downloadChangeSummary);$('#summaryDownloadModal').addEventListener('click',downloadChangeSummary);$('#exportBtn').addEventListener('click',exportAll);$('#detailsCsv').addEventListener('click',()=>downloadRows(detailFiltered.map(enrichRow),'NEON_FLOW_детали.csv'));$('#closeInspector').addEventListener('click',()=>$('#inspector').classList.remove('open'));
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>$('#'+b.dataset.close).close()));
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(branchFocus||spotlightOn){branchFocus='';branchClick='';spotlightOn=false;highlight();renderInspector()}$('#inspector').classList.remove('open');}if(e.target.closest('input,select,textarea,dialog,button'))return;const steps={ArrowLeft:[-160,0],ArrowRight:[160,0],ArrowUp:[0,-160],ArrowDown:[0,160]};if(steps[e.key]){e.preventDefault();pauseForManualNavigation();board.scrollLeft+=steps[e.key][0];board.scrollTop+=steps[e.key][1]}});
// No timed route changes or camera jumps. Animation is continuous on the map.
window.addEventListener('resize',()=>{if(board.clientWidth&&board.clientHeight)setScale(scale)});if(typeof ResizeObserver!=='undefined'){const boardResize=new ResizeObserver(()=>{if(board.clientWidth&&board.clientHeight)setScale(scale)});boardResize.observe(board)}

let rawActive=false,rawAbort=null,rawCancelled=false,rawDraft=null,rawCurrentSnapshot=null,rawCompareRequested=false;
// Only the rule configuration is persisted; no registry, IDs or calculated snapshots.
const LOCAL_RULES_KEY='neon-structure-v4151-active';
function localRules(){
 try{const r=JSON.parse(localStorage.getItem(LOCAL_RULES_KEY)||'null');return r?.config?.root&&r?.config?.dead?{config:r.config,name:r.name||'Локальные правила'}:null}catch{return null}
}
function persistActiveRules(config,name){
 try{if(config&&name&&!/^Встроенные правила/.test(name))localStorage.setItem(LOCAL_RULES_KEY,JSON.stringify({config,name}));else localStorage.removeItem(LOCAL_RULES_KEY)}catch{}
}
function ruleContext(){
 const saved=localRules(),config=realData()?current.rulesConfig:saved?.config||null,name=realData()?current.rulesName:saved?.name||'Встроенные правила · 09.12.2026';
 // Drafts are tied to the exact custom configuration or the known built-in revision.
 return {key:config&&!/^Встроенные правила/.test(name)?JSON.stringify(config):'baseline-2026-12-01',config,columns:current?.rulesColumns||[],name,legacy:false};
}

const rawDialog=$('#rawDialog'),rawRun=$('#rawRun'),rawInfo=$('#rawInfo');
const rawChecks=new Map(),rawCheckWorkers=new Map();
const rawIds=['rawRules','rawCurrent','rawPrevious'];
function checkReady(id){const file=$('#'+id).files[0],r=rawChecks.get(id);return !!file&&r?.file===file&&r.ok&&(!r.multiple||!!$('#'+id+'Sheet').value)}
function rawPriorChoice(){return rawCompareRequested&&$('#rawPrevious').files[0]?'file':'none'}
function rawCurrentChoice(){
 if($('#rawCurrent').files[0])return 'file';
 return rawCompareRequested&&rawCurrentSnapshot&&rawDraft&&$('#rawUseDraft').checked?'screen':'none';
}
function refreshRaw(){
 const use=!!(rawDraft&&$('#rawUseDraft').checked),hasRulesFile=!!$('#rawRules').files[0],source=rawCurrentChoice(),hasPrevious=rawPriorChoice()==='file';
 $('#rawDraftLabel').hidden=!rawDraft;$('#rawUseDraft').disabled=rawActive;$('#rawRules').disabled=rawActive||use;
 $('#rawRuleStatus').textContent=use?'· '+rawDraft.name:hasRulesFile?(checkReady('rawRules')?'· файл проверен':'· проверьте Excel'):'· встроенные от 09.12.2026';
 $('#rawClearRules').hidden=!hasRulesFile||use;$('#rawClearRules').disabled=rawActive;
 $('#rawCurrentStatus').textContent=source==='screen'?'Используется текущий реестр на экране: '+rawCurrentSnapshot.file+' · '+fmt(rawCurrentSnapshot.n)+' строк. Можно выбрать другой текущий Excel.':rawCompareRequested&&rawCurrentSnapshot&&!use&&source==='none'?'Для сравнения по другим правилам выберите текущий Excel заново.':'';
 $('#rawPreviousDetails').hidden=!rawCompareRequested;
 $('#rawPreviousStatus').textContent=hasPrevious?'· файл выбран':'· выберите предыдущий Excel';
 $('#rawClearPrevious').hidden=!hasPrevious;$('#rawClearPrevious').disabled=rawActive;
 for(const id of ['rawCurrent','rawPrevious','rawCurrentDate','rawPreviousDate','rawCurrentSheet','rawPreviousSheet'])$('#'+id).disabled=rawActive;
 rawRun.disabled=rawActive||(!use&&hasRulesFile&&!checkReady('rawRules'))||source==='none'||(source==='file'&&!checkReady('rawCurrent'))||(rawCompareRequested&&(!hasPrevious||!checkReady('rawPrevious')));
 rawRun.textContent=rawCompareRequested?'Сравнить периоды':'Рассчитать воронку';
 $('#rawCancel').hidden=!rawActive;$('#rawClose').disabled=rawActive;
}
function resetRawRegistry(id){$('#'+id).value='';inspectRawFile(id)}
function openRaw(compare=false,edited=null){
 if(rawActive)return;
 rawCompareRequested=compare;rawCurrentSnapshot=!edited&&compare&&realData()?current:null;
 rawDraft=edited||(realData()&&current.rulesConfig?{config:current.rulesConfig,name:current.rulesName||'Действующие правила'}:localRules());
 $('#rawUseDraft').checked=!!rawDraft;
 resetRawRegistry('rawCurrent');resetRawRegistry('rawPrevious');resetRawRegistry('rawRules');
 $('#rawCurrentDate').value=rawCurrentSnapshot?.observedAt?String(rawCurrentSnapshot.observedAt).slice(0,10):'';
 $('#rawPreviousDate').value='';
 $('#rawTitle').textContent=edited?'Пересчитать по новым правилам':compare?'Сравнить периоды':'Загрузить реестр';
 $('#rawRulesDetails').open=!rawDraft;
 $('#rawPreviousDetails').open=compare;
 $('#rawOptions').open=false;
 rawInfo.textContent=compare?(rawCurrentSnapshot&&rawDraft?'Выберите предыдущий Excel. Оба периода должны быть рассчитаны по одним правилам.':'Выберите текущий и предыдущий реестры.'):'Выберите актуальный Excel. Таблица правил необязательна.';
 if(edited)rawInfo.textContent=compare?'Изменены правила: заново выберите оба исходных реестра. Старые показатели не заменятся до успешного расчёта.':'Правки сохранены. Выберите исходный реестр для расчёта по новым правилам.';
 if(!rawDialog.open)rawDialog.showModal();refreshRaw();
}
function inspectRawFile(id){
 const file=$('#'+id).files[0],target=$('#'+id+'Check'),role=id==='rawRules'?'rules':'registry',select=role==='registry'?$('#'+id+'Sheet'):null;
 rawCheckWorkers.get(id)?.terminate();rawCheckWorkers.delete(id);rawChecks.delete(id);
 if(select){select.replaceChildren();$('#'+id+'SheetLabel').hidden=true}
 if(!file){target.textContent='';target.dataset.state='';refreshRaw();return}
 rawChecks.set(id,{file,ok:false});target.textContent='Распознаю структуру Excel…';target.dataset.state='';refreshRaw();
 const worker=new Worker('import-audit-worker.js?v=4.13');rawCheckWorkers.set(id,worker);
 const finish=(data)=>{
  worker.terminate();if(rawCheckWorkers.get(id)!==worker)return;rawCheckWorkers.delete(id);
  const types={rules:'таблица правил',registry:'исходный реестр',snapshot:'рассчитанный снимок',unknown:'неизвестный формат'};
  const matches=(data.sheets||[]).filter(s=>s.type===role&&(role!=='rules'||s.name===data.rulesSheet));
  const ok=matches.length>0&&(role==='rules'||matches.some(s=>!s.duplicates));
  if(!ok){const detected=[...new Set((data.sheets||[]).map(s=>types[s.type]))].join(', ');
   target.textContent=data.error||(!matches.length?'Не подходит: '+(detected||'не найдены заголовки')+'. '+(role==='registry'?'Нужен исходный реестр с «ID договора внутренний».':'Нужен лист «Правила» с кодом блока, колонкой и условием.'):'Повторяющиеся заголовки. Исправьте дубли столбцов в Excel.');
   target.dataset.state='error';rawChecks.set(id,{file,ok:false});
  }else{
   const candidates=role==='registry'?matches.filter(s=>!s.duplicates):matches;
   const multiple=role==='registry'&&candidates.length>1;
   if(select){if(multiple)select.add(new Option('Выберите лист…',''));for(const s of candidates)select.add(new Option(s.name+' · '+s.columns+' столб.',''+s.name));$('#'+id+'SheetLabel').hidden=!multiple;if(!multiple)select.value=candidates[0].name}
   target.textContent=multiple?'Распознано '+candidates.length+' листа реестра. Выберите нужный.':'✓ '+types[role]+' · лист «'+candidates[0].name+'» · '+candidates[0].columns+' столб.'+(role==='registry'&&!candidates[0].hasDebt?' · нет основного столбца долга':'');
   target.dataset.state='ok';rawChecks.set(id,{file,ok:true,multiple,sheet:candidates[0].name});
  }refreshRaw();
 };
 worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish({error:'Не удалось проверить структуру файла. Обновите страницу.'});worker.postMessage({file,role});
}
function rawSheet(id){return $('#'+id+'Sheet').value||rawChecks.get(id)?.sheet||''}
function calculateRaw(rules,registry,draft=null,sheet=""){
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe');frame.title='Изолированный локальный вычислитель';frame.setAttribute('aria-hidden','true');frame.tabIndex=-1;
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:1200px;height:800px;visibility:hidden;pointer-events:none;';
  const request='raw-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  let ended=false,timeout;
  function cleanup(){if(ended)return false;ended=true;clearTimeout(timeout);window.removeEventListener('message',receive);frame.remove();rawAbort=null;return true}
  function fail(message){if(cleanup())reject(Error(message))}
  function receive(e){
   if(e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.request!==request)return;
   const m=e.data;
   if(m.type==='neon-raw-progress')rawInfo.textContent=registry.name+' · '+m.message;
   else if(m.type==='neon-raw-error')fail(m.message);
   else if(m.type==='neon-raw-result'){if(cleanup())resolve(m.snapshot)}
  }
  rawAbort=()=>fail('Расчёт отменён.');
  window.addEventListener('message',receive);
  frame.onload=()=>{if(!ended)frame.contentWindow.postMessage({type:'neon-calculate-raw',request,rules,registry,sheet,rulesConfig:draft?.config||null,rulesName:draft?.name||'',useBuiltInRules:!draft&&!rules,reasons:true},location.origin)};
  frame.onerror=()=>fail('Не удалось загрузить локальный движок.');
  timeout=setTimeout(()=>fail('Превышено время расчёта. Проверьте файл и ресурсы браузера.'),20*60*1000);
  frame.src='engine.html?v=4.17.0-audit';document.body.appendChild(frame);
 });
}
$('#rawLoadBtn').addEventListener('click',()=>{cancelPlacement();openRaw()});$('#compareLoadBtn').addEventListener('click',()=>{cancelPlacement();openRaw(true)});
$('#rawClearRules').addEventListener('click',()=>resetRawRegistry('rawRules'));
$('#rawClearPrevious').addEventListener('click',()=>{resetRawRegistry('rawPrevious');$('#rawPreviousDate').value='';refreshRaw()});
for(const id of rawIds)$('#'+id).addEventListener('change',()=>inspectRawFile(id));
for(const id of ['rawUseDraft','rawCurrentSheet','rawPreviousSheet'])$('#'+id).addEventListener('change',refreshRaw);
$('#rawClose').addEventListener('click',()=>{if(!rawActive)rawDialog.close()});
rawDialog.addEventListener('cancel',e=>{if(rawActive)e.preventDefault()});
$('#rawCancel').addEventListener('click',()=>{rawCancelled=true;rawAbort?.()});
rawRun.addEventListener('click',async()=>{
 if(rawActive||rawRun.disabled)return;
 const rules=$('#rawRules').files[0],cur=$('#rawCurrent').files[0],prev=rawCompareRequested?$('#rawPrevious').files[0]:null,draft=rawDraft&&$('#rawUseDraft').checked?rawDraft:null,source=rawCurrentChoice();
 if(source==='none')return;
 rawActive=true;rawCancelled=false;refreshRaw();
 try{
  const date=$('#rawCurrentDate').value,priorDate=$('#rawPreviousDate').value;
  if(date&&priorDate&&priorDate>=date&&rawCompareRequested)throw Error('Дата предыдущего реестра должна быть раньше текущего.');
  let b;
  if(source==='screen'){b=W.cleanSnapshot(rawCurrentSnapshot)}
  else{rawInfo.textContent='Рассчитываю текущий реестр…';b=await calculateRaw(rules,cur,draft,rawSheet('rawCurrent'))}
  if(date)b.observedAt=date+'T12:00:00Z';if(rawCancelled)throw Error('Расчёт отменён.');
  let a=null;
  if(prev){
   rawInfo.textContent='Рассчитываю предыдущий реестр по тем же правилам…';
   // Use the effective configuration of the current calculation (not a potentially partial Excel).
   a=await calculateRaw(null,prev,{config:b.rulesConfig,name:b.rulesName},rawSheet('rawPrevious'));
   if(priorDate)a.observedAt=priorDate+'T12:00:00Z';
  }
  if(rawCancelled)throw Error('Расчёт отменён.');
  await acceptSnapshots(b,a,'Excel · '+(b.rulesName||'Встроенные правила'),{current:source==='file'?{file:cur,sheet:b.sheet||rawSheet('rawCurrent')}:rawRegistrySources.get(rawCurrentSnapshot),previous:prev?{file:prev,sheet:a.sheet||rawSheet('rawPrevious')}:null});
  persistActiveRules(b.rulesConfig,b.rulesName);
  rawDialog.close();
  if(prev)aiAfterCompare();
 }catch(e){rawInfo.textContent='Ошибка: '+e.message+' · Предыдущие данные сохранены.'}
 finally{rawActive=false;refreshRaw()}
});
$('#welcomeData').addEventListener('click',()=>openRaw());

// Local block inspection and filters.
function realData(){return !!current&&!current.demo&&!current.empty}
function updateDataSummary(){
 for(const id of ['filtersBtn','inspectToggle'])$('#'+id).disabled=!!current.empty;
 $('#collapseBtn').disabled=branch==='all';
 updateQualityStatus();
 $('#filterInfo').textContent='Количество строк во всех блоках, включая дубли. Сравнение маршрутов — по уникальным ID.';
 const count=Number($('#minAmt').value)>0?1:0;$('#filtersBtn').textContent='Фильтры'+(count+($('#deathFilter').value!=='all'?1:0)+cessionSelected.size?' · '+(count+($('#deathFilter').value!=='all'?1:0)+cessionSelected.size):'');
}
function paintCessions(){
 const box=$('#cessionOptions'),q=W.norm($('#cessionSearch').value),labels=new Map();
 if(current&&previous&&[current,previous].every(s=>Array.isArray(s.cessions))){for(const snap of new Set([current,previous]))for(const name of snap.cessions){const k=W.norm(name);if(!labels.has(k))labels.set(k,name||'Не указано')}}
 for(const key of cessionSelected)if(!labels.has(key))cessionSelected.delete(key);
 box.replaceChildren();if(!labels.size){box.textContent='В этом наборе цессии недоступны.';return}
 for(const [k,label] of [...labels].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'ru'))){if(q&&!W.norm(label).includes(q))continue;const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=cessionSelected.has(k);input.addEventListener('change',()=>{if(input.checked)cessionSelected.add(k);else cessionSelected.delete(k)});row.appendChild(input);row.appendChild(document.createTextNode(label));box.appendChild(row)}
}
function blockRowsFor(code,s=current){
 if(code!=='root'&&!s.own?.[code]&&!s.demo)return [];const out=[],mask=code==='root'?masksFor(s).root:masksFor(s).normal;
 for(let i=0;i<s.n;i++)if(mask[i]&&W.has(s,code,i))out.push({id:s.ids[i],from:'—',to:code,kind:'В блоке',amount:s.amt?.[i]??'',death:s.dd?.[i]==null?'':new Date(s.dd[i]*86400000).toISOString().slice(0,10),cession:s.cessions?.[i]??''});
 return out;
}
function rowExport(rows,name){W.exportXlsx([{name:'Договоры',rows:[['ID договора','Блок','Сумма долга + ГП','Дата смерти','Цессия','Категория'],...rows.map(r=>[r.id,r.to,r.amount??'',r.death??'',r.cession??'',r.kind])]}],name).catch(e=>setStatus('Ошибка Excel: '+e.message))}
function subsetRows(indexes,code,kind){return indexes.map(i=>({id:current.ids[i],from:code,to:'—',kind,amount:current.amt?.[i]??'',death:current.dd?.[i]==null?'':new Date(current.dd[i]*86400000).toISOString().slice(0,10),cession:current.cessions?.[i]??''}))}
function attachBlockTools(n){
 const root=$('#inspectorBody'),section=document.createElement('div');section.className='sect block-tools';const stats=currentStats[n.id]||{count:0,sum:0,known:0};
 const p=byId[n.p],ps=p?currentStats[p.id]:null,share=ps?.count&&!stats.noRule?stats.count/ps.count*100:null,prev=previousStats[n.id],debtDelta=!singleMode&&stats.known&&prev?.known?stats.sum-prev.sum:null;
 section.innerHTML='<h3>Состав блока</h3><div class="info">Сумма долга + ГП: <b>'+ (stats.known?fmt(Math.round(stats.sum))+' ₽':'—')+'</b><br>Договоров с суммой: '+fmt(stats.known)+' из '+fmt(stats.count)+(debtDelta!==null?'<br>Изменение суммы: '+(debtDelta>0?'+':'')+fmt(Math.round(debtDelta))+' ₽':'')+(share!==null?'<br>Отношение к числу строк родителя: '+share.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'')+'</div><button class="btn" data-members>Список договоров</button><button class="btn" data-export-block>Выгрузить Excel по блоку</button><button class="btn" data-distribution>Куда уходят должники</button><button class="btn" data-edit-rules>Настроить блок</button>';
 root.appendChild(section);
 section.querySelector('[data-members]').addEventListener('click',()=>openRows(n.t+' · договоры','Состав текущего блока. Поиск и экспорт работают по всей выборке.',blockRowsFor(n.id)));
 section.querySelector('[data-export-block]').addEventListener('click',()=>rowExport(blockRowsFor(n.id),'Блок_'+n.id+'.xlsx'));
 section.querySelector('[data-distribution]').addEventListener('click',()=>showDistribution(n));
 section.querySelector('[data-edit-rules]').addEventListener('click',()=>rulesEditor.open(n.id));
}
function showDistribution(n){
 let section=$('#distributionBox');if(section)section.remove();
 section=document.createElement('div');section.id='distributionBox';section.className='sect';$('#inspectorBody').appendChild(section);
 const kids=nodes.filter(k=>(current.own?.[k.id]||current.demo)&&(k.parents||[k.p]).includes(n.id)&&(k.bases||k.parents||[k.p]).includes(n.id));
 if(!kids.length){section.textContent='Нет дочерних блоков, рассчитываемых из выбранного.';return}
 const m=masksFor(current);let d=distributionCache.get(n.id);if(!d){d=W.distribution(current,n.id,kids,m.normal,m.root,base64ToBytes);distributionCache.set(n.id,d)}
 const h=document.createElement('h3');h.textContent='Куда уходят должники · '+fmt(d.total);section.appendChild(h);const note=document.createElement('p');note.textContent='Распределение по правилам на дату текущего снимка; блоки могут пересекаться. Нажмите направление для списка ID.';section.appendChild(note);
 const make=(title,count,rows,kind,to)=>{const b=document.createElement('button');b.className='distribution-row';b.innerHTML='<span>'+esc(title)+'</span><b>'+fmt(count)+'</b><i style="--fraction:'+Math.min(100,d.total?100*count/d.total:0)+'%"></i>';b.addEventListener('click',()=>{const records=subsetRows(rows,n.id,kind);if(to)for(const r of records)r.to=to;openRows(title,'Пересечение множеств текущего реестра. Это не изменение между датами.',records)});section.appendChild(b)};
 for(const k of d.children)make(k.name,k.count,k.rows,'Попал в дочерний блок',k.id);
 make('Не попали никуда',d.lost.length,d.lost,'Не прошёл ни в один блок');make('В нескольких блоках',d.multi.length,d.multi,'Пересечение');if(d.hidden.length)make('Скрыты фильтром даты',d.hidden.length,d.hidden,'Скрыт фильтром');
 if(d.lost.length){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Причины непопадания';details.appendChild(summary);for(const [reason,rows] of d.groups){const b=document.createElement('button');b.className='flowrow';b.innerHTML='<span>'+esc(reason)+'</span><b>'+fmt(rows.length)+'</b>';b.addEventListener('click',()=>openRows(reason,'Причина рассчитана исходным движком, если сохранена в снимке.',subsetRows(rows,n.id,reason)));details.appendChild(b)}section.appendChild(details)}
 section.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function drawMinimap(){
 const el=$('#minimap');if(!el)return;el.replaceChildren();if(!Object.keys(viewPositions).length)return;
 const sz=worldSize,ns='http://www.w3.org/2000/svg';el.setAttribute('viewBox','0 0 '+sz.w+' '+sz.h);
 for(const [id,p] of Object.entries(viewPositions)){const r=document.createElementNS(ns,'rect');r.setAttribute('x',p.x-CARD_W/2);r.setAttribute('y',p.y);r.setAttribute('width',CARD_W);r.setAttribute('height',CARD_H);r.setAttribute('rx','16');r.setAttribute('class','mini-node');el.appendChild(r)}
 const v=document.createElementNS(ns,'rect');v.id='minimapView';v.setAttribute('class','mini-view');el.appendChild(v);updateMinimapViewport();
}
function updateMinimapViewport(){const v=$('#minimapView');if(!v)return;v.setAttribute('x',String(Math.max(0,(board.scrollLeft-canvasOffset.x)/scale)));v.setAttribute('y',String(Math.max(0,(board.scrollTop-canvasOffset.y)/scale)));v.setAttribute('width',String(Math.min(worldSize.w,board.clientWidth/scale)));v.setAttribute('height',String(Math.min(worldSize.h,board.clientHeight/scale)))}
function canMoveCard(id){return viewEdit&&display==='graph'&&placementIds.has(id)&&draftNodes.has(id)}
function startCardMove(e,id){
 if(!canMoveCard(id)||e.button!==0)return;e.stopPropagation();e.preventDefault();const p=viewPositions[id];if(!p)return;layoutDrag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,px:p.x,py:p.y};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
}
window.addEventListener('pointermove',e=>{if(!layoutDrag||layoutDrag.pointer!==e.pointerId||!canMoveCard(layoutDrag.id))return;const m=layoutDrag,p={x:Math.max(CARD_W/2+BOARD_MARGIN,m.px+(e.clientX-m.x)/scale),y:Math.max(BOARD_MARGIN,m.py+(e.clientY-m.y)/scale)};viewPositions[m.id]=p;const next=calcSize(viewPositions);if(next.w>worldSize.w||next.h>worldSize.h){worldSize={w:Math.max(next.w,worldSize.w),h:Math.max(next.h,worldSize.h)};canvas.style.width=worldSize.w+'px';canvas.style.height=worldSize.h+'px';svg.setAttribute('width',worldSize.w);svg.setAttribute('height',worldSize.h);svg.setAttribute('viewBox','0 0 '+worldSize.w+' '+worldSize.h);setScale(scale)}const el=$$('.node').find(n=>n.dataset.id===m.id);if(el){el.style.left=p.x+'px';el.style.top=p.y+'px'}drawDraftEdges();highlight()});
function overlapsCard(id,p,positions){return Object.entries(positions).some(([other,q])=>other!==id&&Math.abs(q.x-p.x)<CARD_W+8&&Math.abs(q.y-p.y)<CARD_H+8)}
function finishCardMove(e){if(!layoutDrag||layoutDrag.pointer!==e.pointerId)return;const m=layoutDrag,id=m.id;layoutDrag=null;if(!canMoveCard(id))return;const p=viewPositions[id];if(e.type==='pointercancel'||overlapsCard(id,p,viewPositions)){placementDraft[id]={x:m.px,y:m.py};setStatus('Перемещение отменено: оставьте свободное место между карточками.')}else placementDraft[id]={x:p.x,y:p.y};renderDiagram(false)}
window.addEventListener('pointerup',finishCardMove);window.addEventListener('pointercancel',finishCardMove);
function updatePlacementUI(){document.body.classList.toggle('layout-edit',viewEdit);$('#placementControls').hidden=!viewEdit;$('#placementCount').textContent=placementIds.size+' новых блоков · перетащите выделенные карточки; остальные закреплены'}
function cancelPlacement(redraw=true){if(!viewEdit)return;viewEdit=false;placementIds.clear();placementDraft={};layoutDrag=null;updatePlacementUI();if(redraw){renderDiagram(false);setStatus('Размещение отменено. Все блоки закреплены.')}}
function beginPlacement(ids){
 const previews=collectDraftNodes(rulesEditor.draftConfig(),new Set(nodeIds));
 const fresh=ids.filter(id=>previews.has(id));if(!fresh.length)return;
 cancelPlacement(false);spotlightOn=false;branchFocus='';branchClick='';
 if(branch!=='all'){branch='all';$('#branchMobile').value='all';setBranchButtons();syncFlows()}
 mapView='count';$('#mapView').value='count';document.body.dataset.mapview='count';setMode('graph');placementIds=new Set(fresh);placementDraft={};viewEdit=true;if(byId[fresh[0]])selected=fresh[0];updatePlacementUI();$('#inspector').classList.remove('open');renderDiagram(false);
 const p=viewPositions[fresh[0]];if(p){setScale(Math.max(.65,Math.min(1,scale)));board.scrollLeft=Math.max(0,p.x*scale-board.clientWidth/2);board.scrollTop=Math.max(0,(p.y+CARD_H/2)*scale-board.clientHeight/2)}
 setStatus('Разместите новый блок и нажмите «Закрепить новые блоки». Числа реестра не изменены.')
}
function confirmPlacement(){if(!viewEdit||layoutDrag)return;const next={...lockedPositions};for(const id of placementIds){const p=viewPositions[id];if(!p||overlapsCard(id,p,viewPositions)){setStatus('Новый блок перекрывает соседний. Переместите его в свободное место.');return}next[id]={x:p.x,y:p.y}}try{localStorage.setItem(PLACEMENT_KEY,JSON.stringify(next))}catch{setStatus('Не удалось сохранить расположение. Освободите место в хранилище браузера.');return}lockedPositions=next;cancelPlacement(false);renderDiagram(false);setStatus('Черновик закреплён. Нажмите на него, чтобы настроить правила и связи.')}

$('#placementSave').addEventListener('click',confirmPlacement);$('#placementCancel').addEventListener('click',()=>cancelPlacement());
let viewTimer=null;function saveViewSoon(){if(!prefs.restore||!current||current.empty)return;clearTimeout(viewTimer);viewTimer=setTimeout(()=>{prefs.view={scale,left:board.scrollLeft,top:board.scrollTop,branch,display,minAmt:$('#minAmt').value,death:$('#deathFilter').value,cessions:[...cessionSelected]};W.savePrefs()},180)}
function syncThemeButton(){
 const button=$('#themeToggle');if(!button)return;
 const light=prefs.theme==='light';
 const icon=light
  ? '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.2 15.1A8.3 8.3 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z"/></svg>'
  : '<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.7"/><path d="M12 2.2v2.1M12 19.7v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.2 12h2.1M19.7 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"/></svg>';
 button.innerHTML=icon+'<span>'+(light?'Тёмная тема':'Светлая тема')+'</span>';
 button.title=light?'Переключить на тёмную тему':'Переключить на светлую тему';
 button.setAttribute('aria-label',light?'Переключить на тёмную тему':'Переключить на светлую тему');
 button.setAttribute('aria-pressed',String(light));
}
function applyPrefs(){
 const theme=prefs.theme==='light'?'light':'dark';prefs.theme=theme;
 document.body.dataset.theme=theme;
 const themeColor=$('meta[name="theme-color"]');if(themeColor)themeColor.content=theme==='light'?'#e8e9e3':'#151613';
 syncThemeButton();
 document.body.classList.toggle('show-codes',prefs.codes);$('#minimapBox').hidden=!prefs.minimap;liveLinks=true;W.savePrefs()
}
$('#themeToggle').addEventListener('click',()=>{prefs.theme=prefs.theme==='dark'?'light':'dark';applyPrefs()});
$$('[data-workspace=funnel]').forEach(b=>b.addEventListener('click',()=>setMode('vertical')));
$('#filtersBtn').addEventListener('click',()=>{paintCessions();$('#filtersDialog').showModal()});$('#cessionSearch').addEventListener('input',paintCessions);$('#filtersApply').addEventListener('click',()=>{$('#filtersDialog').close();recompute().catch(e=>setStatus('Фильтры не рассчитаны: '+e.message));saveViewSoon()});$('#filtersReset').addEventListener('click',()=>{$('#minAmt').value='';$('#deathFilter').value='all';cessionSelected.clear();paintCessions();recompute().catch(e=>setStatus('Фильтры не рассчитаны: '+e.message));saveViewSoon()});
$('#collapseBtn').addEventListener('click',()=>{collapsed=!collapsed;$('#collapseBtn').setAttribute('aria-pressed',String(collapsed));$('#collapseBtn').classList.toggle('on',collapsed);highlight()});
$('#branchMobile').addEventListener('change',()=>{$('#collapseBtn').disabled=branch==='all';if(branch==='all'){collapsed=false;$('#collapseBtn').classList.remove('on');$('#collapseBtn').setAttribute('aria-pressed','false');highlight()}});
$('#fullBtn').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('fullscreen-fallback')}});
$('#minimap').addEventListener('click',e=>{pauseForManualNavigation();const svg=$('#minimap'),r=svg.getBoundingClientRect(),sz=worldSize,ratio=Math.min(r.width/sz.w,r.height/sz.h);if(!ratio)return;const x=(e.clientX-r.left-(r.width-sz.w*ratio)/2)/ratio,y=(e.clientY-r.top-(r.height-sz.h*ratio)/2)/ratio;board.scrollLeft=x*scale-board.clientWidth/2;board.scrollTop=y*scale-board.clientHeight/2});
board.addEventListener('scroll',()=>{updateMinimapViewport();saveViewSoon()});
const rulesEditor=window.FlowRules.create({
 context:ruleContext,
 onDraft:()=>{if(display==='graph'&&analysis)renderDiagram(false)},
 isDraft:id=>!nodeMap.has(id),
 place:id=>beginPlacement([id]),
 apply:config=>{cancelPlacement(false);openRaw(realData()&&!singleMode,{config,name:'Локальные правила · '+new Date().toLocaleString('ru-RU')})}
});
$('#structureBtn').addEventListener('click',()=>{cancelPlacement();rulesEditor.open(selected)});

function startEmpty(){
 setSchema();const map={},sets={},own={},labels={},sig={};for(const n of nodes){map[n.id]=n.id;sets[n.id]='';own[n.id]=1;labels[n.id]=n.t;sig[n.id]='empty'}
 const s={v:1,n:0,ids:[],map,sets,own,labels,sig,file:'Реестр не загружен',amt:[],dd:[],empty:true};
 singleMode=true;current=prepareSnapshot(s);previous=current;applyPrefs();syncCompareControls();setModeButtons();recompute(true);$('#welcome').hidden=false;
}

let computeJob=0,flowMetric='count',flowLimit=0,changedOnly=false;
function runAnalysis(action,payload,signal){return new Promise((resolve,reject)=>{
 let worker;try{worker=new Worker('analysis-worker.js?v=4.9')}catch(e){reject(e);return}
 let finished=false;const timer=setTimeout(()=>finish(Error('Превышено время анализа')),20*60*1000),abort=()=>finish(Error('Анализ отменён'));
 function finish(error,result){if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();error?reject(error):resolve(result)}
 if(signal?.aborted){abort();return}signal?.addEventListener('abort',abort,{once:true});
 worker.onmessage=e=>e.data.ok?finish(null,e.data.result):finish(Error(e.data.error));worker.onerror=e=>finish(Error(e.message||'Ошибка фонового анализа'));
 try{worker.postMessage({action,...payload})}catch(e){finish(e)}
})}
function tableRows(target,rows,fields){target.replaceChildren();for(const r of rows){const tr=document.createElement('tr');for(const key of fields){const td=document.createElement('td');td.textContent=typeof key==='function'?key(r):r[key]??'—';tr.appendChild(td)}target.appendChild(tr)}}
function exportTable(name,headers,rows){return W.exportXlsx([{name:'Отчёт',rows:[headers,...rows]}],name)}

function openContract(id){
 const key=cleanID(id),rows=[];
 for(const [label,s] of [['Текущий',current],...(!singleMode?[['Предыдущий',previous]]:[])]){
  if(!s||s.empty)continue;const i=s.idx.get(key);
  if(i==null){rows.push({id:key,from:'—',to:'—',kind:label+' · ID отсутствует'});continue}
  if(s.duplicate.has(key)){rows.push({id:key,from:'—',to:'—',kind:label+' · неоднозначный ID (дубли)'});continue}
  for(const code of membership(s,i).filter(code=>code==='root'||s.own?.[code]))rows.push({id:key,from:label,to:code,kind:label+' · в блоке',amount:s.amt?.[i]??''})
 }
 if($('#detailsDialog').open)$('#detailsDialog').close();
 openRows('Договор '+key,'Принадлежность блокам в загруженных периодах; не история карточки CRM.',rows);
}
let mapView='count',attentionOpen=false,attentionMap=new Map(),detailAll=[],detailFiltered=[],detailPage=0,detailTimer=null,detailSize=100,menu=null;
function compactMoney(n){const v=Math.abs(n),unit=v>=1e9?[1e9,' млрд']:v>=1e6?[1e6,' млн']:v>=1e3?[1e3,' тыс.']:[1,''];return (n/unit[0]).toLocaleString('ru-RU',{maximumFractionDigits:unit[0]===1?0:1})+unit[1]}
let attentionDiagnostics=[],attentionPromise=null,attentionAbort=null,attentionChecking=false,attentionChecked=false,attentionError='';
function rebuildAttention(){
 attentionMap=new Map();if(!current||current.empty||!analysis)return;
 const add=(id,label,count,kind)=>{if(!attentionMap.has(id))attentionMap.set(id,[]);attentionMap.get(id).push({label,count,kind})};
 for(const n of nodes){const id=n.id,s=currentStats[id]||{},old=analysis.beforeCount[id]||0,now=analysis.afterCount[id]||0;
 if(s.noRule)continue;
 if(!singleMode&&id!=='root'&&old>=20&&Math.abs(now-old)/old>=.30)add(id,'Изменение ≥ 30%',now-old,'delta');
 if(!singleMode)for(const [key,label] of [['other','Неоднозначный маршрут'],['rules','Изменены правила'],['filter','Изменён фильтр']]){const count=comparisonCounts.get(key)?.get(id)||0;if(count)add(id,label,count,key)}
 if(s.count>s.known&&Array.isArray(current.amt))add(id,'Неизвестная сумма',s.count-s.known,'amount');
 }
 for(const d of attentionDiagnostics){if(!byId[d.code]||!d.count)continue;if(d.type==='Не попали в дочерние')add(d.code,'Не прошли дальше',d.count,'lost');if(d.type==='Пересечение дочерних')add(d.code,'Пересечение дочерних',d.count,'overlap')}
 ;
}
function focusBlock(id){if(!byId[id])return;const p=viewPositions[id];if(!p)return;if(branch!=='all'&&branchOf(id)!==branch&&!['root','dead'].includes(id)){branch='all';$('#branchMobile').value='all';setBranchButtons();syncFlows()}setScale(Math.min(1.2,Math.max(.8,scale)));board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth*.5),top:Math.max(0,(p.y+CARD_H/2)*scale-board.clientHeight*.45),behavior:'smooth'});chooseNode(id,true)}
function renderAttention(){
 const root=$('#inspectorBody');root.replaceChildren();$('#inspectorLabel').textContent='Зоны внимания';
 const info=document.createElement('div');info.className='info';info.textContent=attentionMap.size?attentionMap.size+' блоков с признаками для проверки. Это не автоматически ошибки. Застой проверяется по истории. Распределение проверяется автоматически в фоне.':'По текущим быстрым проверкам замечаний нет. Это не заменяет полную диагностику.';root.appendChild(info);const check=document.createElement('button');check.className='btn';check.textContent=attentionChecking?'Проверяю дочерние блоки…':attentionChecked?'Дочерние блоки проверены':'Проверить распределение по блокам';check.disabled=attentionChecking||attentionChecked;check.addEventListener('click',checkAttention);root.appendChild(check);if(attentionError){const p=document.createElement('p');p.className='attention-note';p.textContent=attentionError;root.appendChild(p)}
 for(const [id,issues] of attentionMap){const n=byId[id],b=document.createElement('button');b.className='attention-item';const title=document.createElement('strong');title.textContent=n?.t||id;b.appendChild(title);for(const r of issues){const p=document.createElement('small');p.textContent=r.label+(r.count==null?'':' · '+(r.kind==='delta'&&r.count>0?'+':'')+fmt(r.count));b.appendChild(p)}b.addEventListener('click',()=>{attentionOpen=false;focusBlock(id)});root.appendChild(b)}

}
function updateQualityStatus(){
 const chip=$('#qualityBtn');
 let state='idle',msg='Автоматическая проверка после загрузки',short='Проверка данных';
 chip.hidden=!current||current.empty;
 if(current&&!current.empty){
  if(attentionChecking){state='pending';msg='Проверяю структуру и распределение в фоне…';short='Проверяю данные…'}
  else if(attentionError){state='warn';msg=attentionError;short='Проверка не завершена'}
  else if(attentionChecked){
   const issues=attentionDiagnostics.filter(r=>!['Нет собственного правила','Пустой блок','Скрыты фильтром'].includes(r.type)&&(r.count==null||r.count!==0));
   const a=registryAuditFor(current),formatIssues=(a?.invalidMoney||0)+(a?.invalidDates||0)+(a?.ruleWarnings||0);
   const warn=!!(issues.length||formatIssues||rawWarnings);
   state=warn?'warn':'ok';short=warn?'Есть замечания':'Проверка выполнена';
   msg=warn?'Есть признаки для проверки: '+fmt(issues.length)+' замечаний распределения'+(formatIssues?' · '+fmt(formatIssues)+' замечаний форматов/правил':'')+(rawWarnings?' · предупреждения импорта':''):'Проверка выполнена. По проверенным показателям замечаний нет.';
   msg+=' '+(a?'Профиль Excel доступен.':'Без профиля исходного Excel.');
  }else{msg='Ожидается фоновая диагностика';short='Проверка данных'}
 }
 chip.textContent=short;chip.dataset.state=state;chip.title=msg;
}
function checkAttention(){
 if(attentionPromise)return attentionPromise;
 if(attentionChecked||!current||current.empty)return Promise.resolve();
 const job=computeJob,controller=new AbortController();attentionAbort=controller;attentionChecking=true;attentionError='';updateQualityStatus();if(attentionOpen)renderAttention();
 const task=(async()=>{
  try{
   const rows=await runAnalysis('diagnose',{current:W.cleanSnapshot(current),previous:!singleMode,analysis:singleMode?null:{beforeCount:analysis.beforeCount,blockAdded:analysis.blockAdded,blockRemoved:analysis.blockRemoved},nodes,opts:filterOptions()},controller.signal);
   if(job!==computeJob)return;attentionDiagnostics=rows;attentionChecked=true;
  }catch(e){if(job===computeJob)attentionError='Проверка не выполнена: '+e.message}
  finally{if(job===computeJob){attentionChecking=false;attentionPromise=null;attentionAbort=null;updateQualityStatus();renderDiagram(false);if(attentionOpen)renderAttention()}}
 })();
 attentionPromise=task;return task;
}
function enhanceInspector(){
 $('#inspectorLabel').textContent='Выбранный блок';const root=$('#inspectorBody'),n=byId[selected],id=n.id,stat=currentStats[id]||{},issues=attentionMap.get(id)||[];
 // Keep original data and handlers; surface work actions first, collapse technical detail.
 const old=root.querySelector('.block-tools');if(old){const controls=document.createElement('div');controls.className='quick-actions';const title=document.createElement('h3');title.textContent='Договоры и состав';controls.appendChild(title);
 const actions=[['data-members','Договоры'],['data-distribution','Распределение'],['data-export-block','Excel']];
 for(const [attr,label] of actions){const b=old.querySelector('['+attr+']');if(b){b.textContent=label;controls.appendChild(b)}}
 const head=root.querySelector('.selected-block');if(head){const visual=document.createElement('div');visual.className='visual-actions';for(const [label,fn] of [[(spotlightOn||branchFocus)?'Снять фокус':'Фокус на блоке',()=>setSpotlight(!(spotlightOn||branchFocus),id)]]){const b=document.createElement('button');b.className='btn';b.textContent=label;b.addEventListener('click',fn);visual.appendChild(b)}head.appendChild(visual);const s=document.createElement('div');s.className='quick-total';s.textContent=stat.noRule?'Не рассчитан':fmt(stat.count||0)+' строк'+(stat.known?' · '+compactMoney(stat.sum)+' ₽'+(stat.known<stat.count?'*':''):'');head.appendChild(s);head.after(controls)}else root.prepend(controls);
 const detail=document.createElement('details');detail.className='technical-info';const summary=document.createElement('summary');summary.textContent='Состав и пояснения';detail.appendChild(summary);old.before(detail);detail.appendChild(old);const rules=current?.rulesConfig?.[id];if(rules){for(const [title,values] of [['Пояснение',[rules.n,...(rules.txt||[])]],['Требует уточнения',rules.q||[]]]){const clean=values.filter(Boolean);if(!clean.length)continue;const heading=document.createElement('h3');heading.textContent=title;detail.append(heading);for(const v of clean){const p=document.createElement('p');p.textContent=v;detail.append(p)}}}
 }
 if(issues.length){const p=document.createElement('div');p.className='attention-note';p.textContent='Проверить: '+issues.map(r=>r.label+(r.count==null?'':' ('+fmt(r.count)+')')).join(' · ');const controls=root.querySelector('.quick-actions');controls?.after(p);if(issues.some(r=>r.kind==='lost'||r.kind==='overlap')){const b=document.createElement('button');b.className='btn';b.textContent='Открыть распределение и причины';b.addEventListener('click',()=>showDistribution(n));p.appendChild(b)}}
 if(!singleMode){const p=document.createElement('div');p.className='quick-directions';for(const [label,flows] of [['Куда ушли',analysis.flows.filter(f=>f.from===id)],['Откуда пришли',analysis.flows.filter(f=>f.to===id)]]){const section=document.createElement('section');const heading=document.createElement('h3');heading.textContent=label+' · '+fmt(flows.reduce((s,f)=>s+f.count,0));section.appendChild(heading);for(const f of flows.sort((a,b)=>b.count-a.count)){const b=document.createElement('button');b.className='flowrow';const other=f.from===id?f.to:f.from;b.innerHTML='<span>'+esc((isReturnRoute(f)?'↩ ':'')+(byId[other]?.t||other))+'</span><b>'+fmt(f.count)+'</b>';b.addEventListener('click',()=>openFlowDetails(f));section.appendChild(b)}if(!flows.length){const t=document.createElement('small');t.textContent='Нет однозначных переходов';section.appendChild(t)}p.appendChild(section)}const note=root.querySelector('.attention-note')||root.querySelector('.quick-actions');note?.after(p);for(const section of [...root.querySelectorAll('.sect')]){if(section.querySelector('[data-flowkey]')||section.querySelector('h3')?.textContent==='Подтверждённые переходы')section.hidden=true;if(section.querySelector('h3')?.textContent==='Как рассчитано'){const d=document.createElement('details');d.className='technical-info';const s=document.createElement('summary');s.textContent='Как рассчитано';d.appendChild(s);section.before(d);d.appendChild(section)}}}
}
const terminalHierarchies=new WeakMap();
function terminalText(s,id,prior){if(!s||s.empty||prior&&singleMode)return '—';const key=cleanID(id),i=s.idx?.get(key);if(!key||i==null)return 'Нет в реестре';if(s.duplicate?.has(key)||(!singleMode&&(current?.duplicate?.has(key)||previous?.duplicate?.has(key))))return 'Дубли ID — не сопоставлены';let h=terminalHierarchies.get(s);if(!h){h=window.FlowContext.hierarchy(s,nodes);terminalHierarchies.set(s,h)}const codes=h.at(i,masksFor(s));return codes.length?codes.map(h.label).join(' · '):'Нет в выборке'}
function enrichRow(r){let amount=r.amount;const i=current?.idx?.get(cleanID(r.id));if((amount==null||amount==='')&&i!==undefined&&!current.duplicate.has(cleanID(r.id))&&r.kind!=='ID выбыл из реестра')amount=current.amt?.[i]??'';if((amount==null||amount==='')&&r.kind==='ID выбыл из реестра'){const j=previous?.idx?.get(cleanID(r.id));if(j!==undefined&&!previous.duplicate.has(cleanID(r.id)))amount=previous.amt?.[j]??''}return {...r,amount}}
function refreshDetailRows(){const q=$('#detailSearch').value.trim().toLowerCase(),sort=$('#detailSort').value;detailFiltered=q?detailAll.filter(r=>[r.id,r.from,r.to,r.kind].some(x=>String(x??'').toLowerCase().includes(q))):detailAll;if(sort!=='original'){detailFiltered=detailFiltered.slice();if(sort==='id')detailFiltered.sort((x,y)=>String(x.id).localeCompare(String(y.id),'ru',{numeric:true}));else detailFiltered.sort((x,y)=>Number(enrichRow(y).amount||0)-Number(enrichRow(x).amount||0))}detailPage=0;paintDetailPage()}
function paintDetailPage(){const pages=Math.max(1,Math.ceil(detailFiltered.length/detailSize));detailPage=Math.min(pages-1,Math.max(0,detailPage));const body=$('#detailsRows');body.replaceChildren();const start=detailPage*detailSize;detailFiltered.slice(start,start+detailSize).forEach((raw,i)=>{const r=enrichRow(raw),tr=document.createElement('tr');for(const [col,v] of [start+i+1,r.id,r.from,r.to,r.amount==null||r.amount===''?'—':fmt(Number(r.amount)),r.kind,terminalText(previous,r.id,true),terminalText(current,r.id,false)].entries()){const td=document.createElement('td');td.textContent=v??'—';if(col===1&&r.id!=null){const b=document.createElement('button');b.className='id-link';b.textContent=r.id;b.addEventListener('click',()=>{$('#detailsDialog').close();openContract(r.id)});td.replaceChildren(b)}tr.appendChild(td)}body.appendChild(tr)});$('#detailPage').textContent=fmt(detailFiltered.length)+' строк · '+(detailPage+1)+' / '+pages;$('#detailPrev').disabled=detailPage===0;$('#detailNext').disabled=detailPage>=pages-1}
function openBlockMenu(ev,id){menu?.remove();menu=document.createElement('div');menu.className='block-menu';const items=[['Открыть блок',()=>focusBlock(id)],['Настроить блок и связи',()=>rulesEditor.open(id)],[(spotlightOn||branchFocus)&&selected===id?'Снять фокус':'Фокус на блоке',()=>setSpotlight(!((spotlightOn||branchFocus)&&selected===id),id)],['Договоры',()=>openRows(byId[id].t,'Состав блока по текущей выборке.',blockRowsFor(id))],['Выгрузить Excel',()=>rowExport(blockRowsFor(id),'Блок_'+id+'.xlsx')],['Распределение',()=>{chooseNode(id,true);showDistribution(byId[id])}]];for(const [label,fn] of items){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{menu?.remove();menu=null;fn()});menu.appendChild(b)}document.body.appendChild(menu);menu.style.left=Math.max(4,Math.min(ev.clientX,innerWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(ev.clientY,innerHeight-menu.offsetHeight-4))+'px'}
$('#mapView').addEventListener('change',e=>{mapView=e.target.value;document.body.dataset.mapview=mapView;attentionOpen=mapView==='attention';if(attentionOpen){$('#inspector').classList.add('open');checkAttention()}flowMetric=mapView==='debt'?'debt':'count';renderDiagram(false)});
$('#detailSearch').addEventListener('input',()=>{clearTimeout(detailTimer);detailTimer=setTimeout(refreshDetailRows,200)});$('#detailSort').addEventListener('change',refreshDetailRows);$('#detailPrev').addEventListener('click',()=>{detailPage--;paintDetailPage()});$('#detailNext').addEventListener('click',()=>{detailPage++;paintDetailPage()});$('#detailsXlsx').addEventListener('click',()=>exportTable('Договоры_выборка.xlsx',['ID','Из блока','В блок','Сумма долга','Категория','Конечные блоки до','Конечные блоки после'],detailFiltered.map(raw=>{const r=enrichRow(raw);return[r.id,r.from,r.to,r.amount??'',r.kind,terminalText(previous,r.id,true),terminalText(current,r.id,false)]})).catch(e=>setStatus(e.message)));
$('#pinInspector').addEventListener('click',()=>{prefs.pinInspector=!prefs.pinInspector;$('#pinInspector').setAttribute('aria-pressed',String(prefs.pinInspector));document.body.classList.toggle('inspector-pinned',prefs.pinInspector);W.savePrefs()});
const grip=$('#inspectorGrip');function setPanelWidth(w){w=Math.max(320,Math.min(740,Math.min(innerWidth-20,w)));document.body.style.setProperty('--inspector-width',w+'px');prefs.inspectorWidth=w;W.savePrefs()}
grip.addEventListener('pointerdown',e=>{e.preventDefault();grip.setPointerCapture(e.pointerId)});grip.addEventListener('pointermove',e=>{if(grip.hasPointerCapture(e.pointerId))setPanelWidth($('#inspector').getBoundingClientRect().right-e.clientX)});grip.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setPanelWidth((prefs.inspectorWidth||410)+(e.key==='ArrowLeft'?20:-20))}});
document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)){menu.remove();menu=null}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu){menu.remove();menu=null}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus()}});
document.body.classList.toggle('inspector-pinned',!!prefs.pinInspector);$('#pinInspector').setAttribute('aria-pressed',String(!!prefs.pinInspector));if(prefs.inspectorWidth)document.body.style.setProperty('--inspector-width',prefs.inspectorWidth+'px');

// Optional local AI: only a deliberately constructed aggregate reaches the API.
const AI=window.FlowLocalAI,Q=window.FlowRegistryQuery,Insights=window.FlowInsights;
let aiConnected=false,aiRunning=null,aiResult=null,aiChatScope=null,aiChatHistory=[],aiChatResetReason='',aiAutoPending=null;
const auditCache=new WeakMap();
function registryAuditFor(s){if(!s||s.empty||s.demo)return null;if(!auditCache.has(s))auditCache.set(s,RegistryAudit.auditSummary(s));return auditCache.get(s)}
function aiContext(full=false){
 if(!current||current.empty||!analysis||document.body.classList.contains('computing'))return null;
 const f=filterOptions();
 const context=AI.makeContext({
  demo:!!current.demo,comparison:!singleMode,selected,limits:full?{blocks:Infinity,routes:Infinity}:{},
  filters:{active:f.sum>0||f.death!=='all'||f.cessions.size>0,death:f.death,minDebt:f.sum,cessionCount:f.cessions.size},
  blocks:nodes.map(n=>{
   const a=currentStats[n.id],b=previousStats[n.id];
   return {code:n.id,name:blockLabel(n.id),parent:n.p,calculated:!!a&&!a.noRule&&!!current.bitsets[n.id],beforeCalculated:!singleMode&&!!b&&!b.noRule&&!!previous?.bitsets[n.id],
    now:a?.count,before:b?.count,entered:analysis.blockAdded[n.id],left:analysis.blockRemoved[n.id],known:a?.known,debt:a?.sum,previousKnown:b?.known,previousDebt:b?.sum,
    attention:(attentionMap.get(n.id)||[]).map(r=>({kind:r.label,count:r.count}))};
  }),
  routes:singleMode?[]:analysis.flows.map(r=>({from:r.from,to:r.to,count:r.count})),
  groups:singleMode?[]:[{name:'Подтверждённые переходы',count:analysis.cleanMoves},...comparisonGroups().map(([name,rows])=>({name,count:rows?.length||0})),{name:'Без смены блока (ID)',count:analysis.unchanged},{name:'Без ID (строк в обоих реестрах)',count:analysis.missing}]
 });
 const comparable=singleMode?null:nodes.filter(n=>current.sig?.[n.id]!=null&&current.sig[n.id]===previous.sig?.[n.id]).map(n=>n.id);
 context.insights=Insights.summarize(context,{returnCount:singleMode?0:analysis.flows.filter(isReturnRoute).reduce((n,f)=>n+f.count,0),comparableCodes:comparable});
 return context;
}
function runRegistryQuery(snapshot,plan,catalog,localNames,signal,period){
 const src=rawRegistrySources.get(snapshot);if(!src)return Promise.reject(Error('Исходный реестр недоступен. Загрузите Excel заново.'));
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('Отменено'));return}
  const worker=new Worker('registry-query-worker.js?v=4.16.0');let ended=false;
  const finish=(err,result)=>{if(ended)return;ended=true;worker.terminate();signal?.removeEventListener('abort',abort);err?reject(Error(err)):resolve({period,result})};
  const abort=()=>finish('Отменено');signal?.addEventListener('abort',abort,{once:true});
  worker.onmessage=({data:m})=>{if(m?.type==='progress')$('#aiProgress').textContent='Читаю исходный лист локально · '+(period==='previous'?'предыдущий':'текущий')+' · '+m.percent+'%';else if(m?.type==='result')finish(null,m.result);else if(m?.type==='error')finish(m.message)};
  worker.onerror=()=>finish('Не удалось выполнить запрос к исходному листу.');
  const scopeBits=Object.fromEntries([...plan.includeBlocks,...plan.excludeBlocks].map(code=>[code,snapshot.bitsets[code]]));
  const wire={...plan,filters:plan.filters.map(({column,op,value})=>({column,op,value}))};
  try{worker.postMessage({type:'query',file:src.file,sheet:src.sheet,expectedRows:snapshot.n,expectedIds:snapshot.ids,scopeBits,localNames,plan:wire,catalog})}catch(e){finish(e.message)}
 });
}
function aiQueryAccess(full,profile,required=false){
 if(!rawRegistrySources.has(current)||!profile)return null;
 const now=current,before=previous,canCompare=!singleMode&&rawRegistrySources.has(before);
 const catalog=Q.catalog(profile,full.blocks,canCompare);
 const localNames=Object.fromEntries((current.registryAudit?.columns||[]).map(c=>[c.code,c.name]));
 return {catalog,schema:Q.schema,required,onResult:(enriched,local)=>{if(aiFresh()){aiResult.context=enriched;aiResult.registryQueryLocal=local;aiRenderResult();$('#aiProgress').textContent='Расчёт готов · формирую пояснение ИИ…'}},execute:async(raw,signal)=>{
  const plan=Q.validate(raw,catalog);if(!plan)return null;
  if(plan.period==='both'&&[...plan.includeBlocks,...plan.excludeBlocks].some(code=>now.sig?.[code]!==before.sig?.[code]))throw Error('Правила запрошенного блока различаются между периодами.');
  const results=[];
  if(plan.period!=='previous')results.push(await runRegistryQuery(now,plan,catalog,localNames,signal,'current'));
  if(plan.period!=='current')results.push(await runRegistryQuery(before,plan,catalog,localNames,signal,'previous'));
  if(signal?.aborted)throw Error('Отменено');
  // Only model-safe aggregates go to the model; actual labels and filter values stay in the UI.
  return {model:{plan:Q.safePlan(plan),results:Q.safeResults(results,plan)},local:{plan,results:Q.localResults(results,plan),names:localNames}};
 }};
}
function aiSource(context,required=false){
 const audit=registryAuditFor(current),prior=singleMode?null:registryAuditFor(previous);
 if(!audit&&!prior&&context.blocks.length===context.blockCount&&context.routes.length===context.routeCount)return null;
 const full=aiContext(true),profile=RegistryAudit.safeProfile(audit);
 return {full,profile,priorProfile:RegistryAudit.safeProfile(prior),statusChanges:RegistryAudit.compareStatuses(audit,prior),queryAccess:aiQueryAccess(full,profile,required)};
}
const auditQuestion='Проанализируй качество загруженного реестра целиком: ID, дубли, заполненность, форматы долга и дат, статусы и замечания к правилам. Что проверить в первую очередь?';
const element=(tag,cls,t)=>{const e=document.createElement(tag);e.className=cls||'';if(t!=null)e.textContent=t;return e};
function auditMetrics(a){return [['Строк',a.rows],['Столбцов',a.columnCount],['Строк без ID',a.missingId],['Повторяющихся ID',a.duplicateIds],['Лишних повторов ID',a.duplicateExtraRows],['Некорректных сумм (ячейки)',a.invalidMoney],['Некорректных дат (ячейки)',a.invalidDates],['Замечаний к правилам',a.ruleWarnings],...(a.statusRuleCheck?[['Рабочий статус вне условий =/список (строк)',a.outsideStatusRules]]:[])]}
function columnFacts(c,total){
 const out=[['Заполнено',total-c.empty],['Пусто',c.empty],['Числовых ячеек',c.numeric],['Текстовых ячеек',c.text],['Дат Excel',c.date],['Логических ячеек',c.boolean]];
 if(c.kind==='money')out.push(['Сумма известных значений',c.sum],['Ошибки формата суммы',c.invalid],['Отрицательных сумм',c.negative],['Минимум',c.min],['Максимум',c.max]);
 if(c.kind==='date')out.push(['Некорректный формат даты',c.invalid]);
 if(c.kind==='category'){out.push(...c.knownCategories.map(([name,value])=>['Статус: '+name,value]),['Прочие значения (без раскрытия)',c.other]);if(c.uncovered!=null)out.push(['Вне перечисленных в правилах условий =/список',c.uncovered])}
 return out.filter(r=>r[1]!=null);
}
function showRegistryAudit(){
 const dialog=$('#registryAuditDialog'),p=registryAuditFor(current),body=$('#registryAuditBody');body.replaceChildren();
 const prior=singleMode?null:registryAuditFor(previous);
 $('#auditAsk').disabled=!p||!!aiRunning;$('#auditExport').disabled=!p;
 if(!p){body.append(element('p','audit-brief','Для этого снимка нет профиля исходного Excel. Загрузите исходный реестр Excel и рассчитайте исходный реестр.'));if(!dialog.open)dialog.showModal();return}
 body.append(element('p','audit-brief','Исходный Excel · '+(current.sheet?'лист «'+current.sheet+'» · ':'')+'все строки без фильтров. Проверка структуры выполнена локально.'));
 if(typeof rawWarnings!=='undefined'&&rawWarnings)body.append(element('p','audit-brief','Предупреждения импорта: '+rawWarnings));
 const renderGrid=(a,title)=>{body.append(element('h3','audit-section',title));const grid=element('div','audit-grid');for(const [name,value] of auditMetrics(a)){const el=element('div','audit-metric'+(value&&name!=='Строк'&&name!=='Столбцов'?' warn':''));el.append(element('small','',name),element('strong','',fmt(value)));grid.append(el)}body.append(grid)};
 renderGrid(p,'Текущий реестр');if(prior)renderGrid(prior,'Предыдущий реестр');
 body.append(element('p','audit-brief','Столбцы с суммами и датами проверяются по известным форматам. Статусы вне условий =/список не обязательно ошибочны: другие условия могут распределять эти строки. Успешная проверка не гарантирует юридическую или фактическую корректность реестра.'));
 const status=p.columns.find(c=>c.safeName==='Рабочий статус'),statusChanges=RegistryAudit.compareStatuses(p,prior);
 if(status?.localValues?.length){
  const d=element('details','audit-brief');d.append(element('summary','','Рабочие статусы · '+status.localValues.length+(status.localValuesComplete?' знач.':' или больше знач.')));
  if(statusChanges)d.append(element('p','','Новые относительно предыдущего листа: '+fmt(statusChanges.count)+' значений, '+fmt(statusChanges.rows)+' строк.'));
  const newNames=new Set((statusChanges?.added||[]).map(x=>x.name));
  for(const x of status.localValues.slice(0,40))d.append(element('p','',x.name+' · '+fmt(x.count)+' строк'+(newNames.has(x.name)?' · новый':'')+(x.outsideRules?' · вне условий =/список':'') ));
  if(status.localValues.length>40||!status.localValuesComplete)d.append(element('p','','Показаны первые 40 значений; при превышении 500 уникальных значений сравнение новых статусов недоступно.'));
  d.append(element('p','','Значения показаны только локально. В Ollama не передаются произвольные названия статусов из файла.'));body.append(d);
 }
 body.append(element('h3','audit-section','Профиль всех столбцов'));
 const scroll=element('div','audit-table-scroll'),table=element('table','audit-table'),head=element('thead'),row=element('tr');for(const x of ['Столбец','Заполнено','Пусто','Формат / вне правил'])row.append(element('th','',x));head.append(row);table.append(head);
 const tbody=element('tbody');for(const c of p.columns){const tr=element('tr'),td=element('td'),b=element('button','audit-column-btn',(c.name||c.code)+' · '+c.code);b.type='button';b.title='Запросить анализ столбца у ИИ';b.addEventListener('click',()=>{$('#registryAuditDialog').close();openAuditAI('Проанализируй столбец '+c.code+': заполненность, типы данных и доступные агрегированные показатели. Что требуется проверить?')});td.append(b);tr.append(td,element('td','',fmt(p.rows-c.empty)),element('td','',fmt(c.empty)),element('td','',String(c.invalid||0)+(c.recognizedRules?' / '+fmt(c.uncovered):'')));tbody.append(tr)}table.append(tbody);scroll.append(table);body.append(scroll);
 body.append(element('p','audit-brief','Нажмите название столбца, чтобы запросить его показатели у ИИ. Неизвестные названия и значения ячеек не передаются модели.'));
 if(!dialog.open)dialog.showModal();
}
function openAuditAI(question=auditQuestion){
 if($('#aiPanel').hidden)aiOpen();
 if(aiRunning)return;
 $('#aiQuestion').value=question;
 if(aiConnected)aiAsk(question===auditQuestion?'audit':'custom');else{$('#aiProgress').textContent='Подключите Ollama, затем нажмите «Спросить».';$('#aiConnect').focus()}
}
async function downloadRegistryAudit(){
 const p=registryAuditFor(current);if(!p)return;
 const profiles=[['Текущий',p],...(!singleMode&&registryAuditFor(previous)?[['Предыдущий',registryAuditFor(previous)]]:[])];
 const sheets=profiles.flatMap(([period,a])=>[{name:period+' · сводка',rows:[['Показатель','Значение'],...auditMetrics(a),['Охват','Все строки листа без фильтров'],['Статусы вне условий','Не обязательно ошибка']]},{name:period+' · столбцы',rows:[['Код','Название','Строк','Заполнено','Пусто','Числа','Даты Excel','Текст','Логические','Ошибки формата','Известная сумма','Прочие статусы','Вне условий =/список'],...a.columns.map(c=>[c.code,c.name,a.rows,a.rows-c.empty,c.empty,c.numeric,c.date,c.text,c.boolean,c.invalid,c.sum??'',c.kind==='category'?c.other:'',c.recognizedRules?c.uncovered:''])]}]);
 try{await W.exportXlsx(sheets,'NEON_FLOW_проверка_реестра.xlsx')}catch(e){setStatus('Ошибка выгрузки: '+e.message)}
}
$('#qualityBtn').addEventListener('click',showRegistryAudit);
$('#auditAsk').addEventListener('click',()=>{$('#registryAuditDialog').close();openAuditAI()});
$('#auditExport').addEventListener('click',downloadRegistryAudit);
function aiFresh(){return !!aiResult&&aiResult.job===computeJob&&aiResult.source===current&&aiResult.analysis===analysis}
function aiRenderHistory(){
 const list=$('#aiHistory'),wrap=$('#aiHistoryWrap');list.replaceChildren();
 // The latest successful turn is already in the result card. Show older turns separately.
 const past=aiResult?.reply&&aiChatHistory.length?aiChatHistory.slice(0,-1):aiChatHistory;
 wrap.hidden=!past.length;$('#aiHistoryTitle').textContent='Предыдущие сообщения · '+past.length;
 for(const turn of past){
  const block=document.createElement('article');block.className='ai-history-turn';
  const make=(cls,t)=>{const e=document.createElement('div');e.className=cls;e.textContent=t;return e};
  block.append(make('ai-history-by','Вы'+(turn.selection?' · '+turn.selection:'')),make('ai-history-q',turn.question),make('ai-history-by','ИИ · пояснение'),make('ai-history-a',turn.answer));list.appendChild(block);
 }
}
function aiSyncConversation(){
 if(!aiChatScope||AI.sameScope(aiChatScope,computeJob,current,analysis))return;
 aiChatScope=null;aiChatHistory=[];aiResult=null;$('#aiRawQuery').checked=false;aiChatResetReason='Данные или фильтры изменились · начат новый диалог';
 if(aiRunning?.type==='chat')aiRunning.c.abort();
 $('#aiResult').hidden=true;$('#aiEmpty').hidden=false;$('#aiEmpty p').textContent='Данные изменились. Задайте вопрос по новой выборке.';$('#aiQuestion').value='';aiRenderHistory();
}
function aiNewChat(){
 if(aiRunning)return;aiChatHistory=[];aiChatScope=null;aiResult=null;aiChatResetReason='';
 $('#aiResult').hidden=true;$('#aiEmpty').hidden=false;$('#aiEmpty p').textContent=aiConnected?'Новый диалог. Задайте первый вопрос.':'Подключите Ollama и задайте вопрос.';
 $('#aiQuestion').value='';$('#aiProgress').textContent='История диалога очищена.';$('#aiHistoryWrap').open=false;aiRenderHistory();aiUpdateScope();$('#aiQuestion').focus();
}
function aiMemoryLabel(){
 const recent=AI.historyMessages(aiChatHistory).length/2;
 $('#aiMemoryStatus').textContent=aiChatHistory.length?'Сообщений в истории: '+(aiChatHistory.length*2)+' · в контексте: '+recent+' пар':(aiChatResetReason||'Новый диалог · без истории');
 $('#aiNewChat').disabled=!!aiRunning||(!aiChatHistory.length&&!aiResult);
}

function aiRenderAutoSummary(){
 const box=$('#aiAutoSummary'),c=aiContext();box.replaceChildren();box.hidden=!c;if(!c)return;
 const i=c.insights,m=i.metrics,d=element('details','ai-query-summary');d.open=c.comparison;
 d.append(element('summary','',c.comparison?'Автоматическая сводка сравнения':'Приоритеты текущего реестра'));
 const add=(name,v)=>{if(v!=null)d.append(element('p','',name+': '+fmt(v)))};
 if(c.comparison){if(m.rootBefore!=null&&m.rootNow!=null)d.append(element('p','','Все должники, строк: '+fmt(m.rootBefore)+' → '+fmt(m.rootNow)));if(m.deadBefore!=null&&m.deadNow!=null)d.append(element('p','','Умершие, строк: '+fmt(m.deadBefore)+' → '+fmt(m.deadNow)));add('Подтверждённые переходы, ID',m.moves);add('Из них возвратные, ID',m.returns);add('Новые ID',m.newIds);add('Выбыли ID',m.goneIds);add('Неоднозначные ID',m.ambiguous);}
 const names=AI.displayNames(c),item=(code,t)=>{const b=element('button','ai-issue-item',t);b.type='button';b.addEventListener('click',()=>{if(!Object.hasOwn(byId,code))return;if(branch!=='all')chooseBranch('all');focusBlock(code);setSpotlight(true,code)});d.append(b)};
 if(c.comparison){
  if(c.routes.length){d.append(element('h4','ai-facts-subtitle','Крупнейшие подтверждённые переходы'));for(const [from,to,count] of c.routes.slice().sort((a,b)=>b[2]-a[2]).slice(0,3)){const b=element('button','ai-route-item',(names.get(from)||from)+' → '+(names.get(to)||to)+' · '+fmt(count)+' ID');b.type='button';b.addEventListener('click',()=>{const f=analysis.flows.find(r=>r.from===from&&r.to===to);if(!f)return;if(display!=='compare')setMode('compare');if(branch!=='all')chooseBranch('all');flowLimit=0;focusOnly=false;setSpotlight(true,to);syncFlows();const ix=filteredFlows.indexOf(f);if(ix>=0)selectFlow(ix,true)});d.append(b)}}
  d.append(element('h4','ai-facts-subtitle','Резкие изменения · ≥20 строк и ≥30%'));
  if(!i.changes.length)d.append(element('p','ai-facts-note','По заданному порогу резких изменений нет.'));
  for(const x of i.changes)item(x.code,(names.get(x.code)||x.name)+': '+fmt(x.before)+' → '+fmt(x.now)+' ('+(x.delta>0?'+':'')+fmt(x.delta)+'; '+(x.pct==null?'с нуля':x.pct+'%')+')');
  if(i.changeCount>i.changes.length)d.append(element('p','ai-facts-note','Показано '+i.changes.length+' из '+i.changeCount+'.'));
  d.append(element('h4','ai-facts-subtitle','Без изменения состава между снимками'));
  for(const x of i.noChange)item(x.code,(names.get(x.code)||x.name)+' · '+fmt(x.now)+' строк');
  if(!i.noChange.length)d.append(element('p','ai-facts-note','По заданному порогу таких блоков нет.'));
  if(i.noChangeCount>i.noChange.length)d.append(element('p','ai-facts-note','Показано '+i.noChange.length+' из '+i.noChangeCount+'.'));
 }
 d.append(element('h4','ai-facts-subtitle','Приоритеты для проверки'));
 for(const x of i.priorities)item(x.code,(names.get(x.code)||x.name)+' · '+fmt(x.now)+' строк · '+x.reasons.join('; '));
 if(!i.priorities.length)d.append(element('p','ai-facts-note','По доступным показателям приоритетов нет.'));
 d.append(element('p','ai-facts-note',i.caveat+' Сводка учитывает текущие экранные фильтры.'));
 box.append(d);
}
function aiAfterCompare(){
 if(singleMode||current?.empty)return;
 aiAutoPending={job:computeJob,source:current};
 if($('#aiPanel').hidden)aiOpen();else aiUpdateScope();
 aiMaybeAuto();
}
function aiMaybeAuto(){
 if(!aiAutoPending||aiRunning||!aiConnected||$('#aiPanel').hidden)return;
 const pending=aiAutoPending;aiAutoPending=null;
 if(pending.job!==computeJob||pending.source!==current||singleMode)return;
 $('#aiRawQuery').checked=false;
 $('#aiQuestion').value='Сформируй краткую сводку сравнения, объясни подтверждённые переходы, резкие изменения и приоритеты проверки. Не предполагай причины.';
 void aiAsk('report');
}
function aiUpdateScope(){
 aiSyncConversation();if($('#aiPanel').hidden)return;aiMemoryLabel();aiRenderAutoSummary();
 const available=!!current&&!current.empty&&!!analysis&&!document.body.classList.contains('computing');
 $('#aiScope').textContent=available?('Рабочие данные')+' · '+(singleMode?'один реестр':'сравнение')+' · '+blockLabel(selected):'Загрузите и рассчитайте реестр или демо';
 $('#aiSend').disabled=!available||!aiConnected||!!aiRunning;
 const rawAvailable=available&&rawRegistrySources.has(current);$('#aiRawQuery').disabled=!rawAvailable||!!aiRunning;$('#aiFields').disabled=!rawAvailable||!!aiRunning;$('#aiRawQueryLabel').hidden=!rawAvailable;
 $('#aiQuestion').disabled=!!aiRunning;
 $('#aiConnect').disabled=!!aiRunning;
 $('#aiCancel').hidden=!aiRunning;
 for(const b of $$('[data-ai-prompt]'))b.disabled=!available||!aiConnected||!!aiRunning;
 if(aiResult){const stale=!aiFresh();$('#aiStale').hidden=!stale;$('#aiExport').disabled=stale||!!aiRunning;for(const b of $$('#aiFocusLinks button,#aiFacts button'))b.disabled=stale||!!aiRunning;}
}
function aiStatus(text,state){const el=$('#aiStatus');el.textContent=text;el.dataset.state=state;$('#aiConnect').textContent=aiConnected?'Проверить':'Подключить'}
function aiRun(timeout,type='chat'){const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout);aiRunning={c,timer,type};aiUpdateScope();return aiRunning}
function aiDone(run){clearTimeout(run.timer);if(aiRunning===run)aiRunning=null;aiUpdateScope();aiMaybeAuto()}
// Pinned on wide screens; the setting is local and is independent of the chat/session.
const aiWide=window.matchMedia('(min-width: 900px)');
function aiDocked(){return !!prefs.pinAI&&aiWide.matches}
function aiSyncPin(){
 const pinned=aiDocked(),b=$('#aiPin');
 document.body.classList.toggle('ai-pinned',pinned);b.setAttribute('aria-pressed',String(pinned));
 b.textContent=pinned?'Открепить':'Закрепить';b.disabled=!aiWide.matches;
 b.title=!aiWide.matches?'Закрепление доступно при ширине окна от 900 px':pinned?'Открепить ИИ и вернуть режим поверх схемы':'Закрепить ИИ рядом со схемой';
}
function aiTogglePin(){if(!aiWide.matches)return;prefs.pinAI=!prefs.pinAI;aiSyncPin();W.savePrefs()}
function aiOpen(){const panel=$('#aiPanel');if(!panel.hidden){aiClose();return}panel.hidden=false;$('#aiBtn').setAttribute('aria-expanded','true');if(!aiDocked())$('#inspector').classList.remove('open');aiUpdateScope();aiRenderHistory();(aiConnected?$('#aiQuestion'):$('#aiConnect')).focus()}
function aiClose(){aiAutoPending=null;if(aiRunning)aiRunning.c.abort();$('#aiPanel').hidden=true;$('#aiBtn').setAttribute('aria-expanded','false');$('#aiBtn').focus()}
function aiShowBlock(code){
 if(!aiFresh()||!Object.hasOwn(byId,code)||aiRunning)return;
 if(!aiDocked())aiClose();if(!singleMode&&display!=='compare')setMode('compare');if(branch!=='all')chooseBranch('all');focusBlock(code);setSpotlight(true,code);
}
function aiShowRoute(from,to){
 if(!aiFresh()||singleMode||aiRunning)return;
 const route=analysis.flows.find(r=>r.from===from&&r.to===to);if(!route)return;
 if(!aiDocked())aiClose();if(display!=='compare')setMode('compare');if(branch!=='all')chooseBranch('all');
 flowLimit=0;focusOnly=false;playing=!motionReduced();setSpotlight(true,to);syncFlows();
 const index=filteredFlows.indexOf(route);if(index>=0)selectFlow(index,true);
}
function aiRenderFacts(){
 const {context,kind}=aiResult,facts=AI.buildFacts(context,kind),box=$('#aiFacts');box.replaceChildren();
 box.appendChild(element('h3','ai-facts-title',facts.title+' · из расчёта'));
 if(facts.metrics.length){const grid=element('div','ai-metrics');for(const m of facts.metrics){const tile=element('div','ai-metric');tile.append(element('small','',m.name),element('strong','',fmt(m.value)));grid.appendChild(tile)}box.appendChild(grid)}
 if(facts.comparison&&kind!=='attention'){
  box.appendChild(element('h4','ai-facts-subtitle',kind==='selected'?'Подтверждённые маршруты блока':'Крупнейшие подтверждённые маршруты'));
  if(!facts.routes.length)box.appendChild(element('p','ai-facts-note','В переданной сводке однозначных маршрутов нет.'));
  for(const r of facts.routes){const b=element('button','ai-route-item');b.type='button';b.title='Показать этот переход на схеме';
   const path=element('span','ai-route-path');path.append(element('small','','Из: '+r.fromName),element('small','','В: '+r.toName));b.append(path,element('strong','',fmt(r.count)+' ID →'));b.addEventListener('click',()=>aiShowRoute(r.from,r.to));box.appendChild(b)}
 }else if(!facts.comparison)box.appendChild(element('p','ai-facts-note','Загружен один реестр. Для анализа переходов нужен предыдущий снимок.'));
 if(facts.issues.length){box.appendChild(element('h4','ai-facts-subtitle','Что проверить'));for(const item of facts.issues){
  const b=element('button','ai-issue-item');b.type='button';b.append(element('strong','',item.name),element('small','',item.items.map(([name,n])=>name+(n==null?'':': '+fmt(n))).join(' · ')));b.addEventListener('click',()=>aiShowBlock(item.code));box.appendChild(b)
 }}
 if(facts.partial)box.appendChild(element('p','ai-facts-note','Показана ограниченная выборка блоков и маршрутов, не вся схема.'));
 box.appendChild(element('p','ai-facts-note','Вход и выход состава блока ≠ подтверждённый переход. Направления показаны отдельно.'));
}
function queryFacts(c){
 const rows=[];
 if(c.registryQuality)rows.push(['Текущий лист · без фильтров',''],...auditMetrics(c.registryQuality));
 if(c.previousRegistryQuality)rows.push(['Предыдущий лист · без фильтров',''],...auditMetrics(c.previousRegistryQuality));
 if(c.statusChanges)rows.push(['Новых значений рабочего статуса',c.statusChanges.count],['Строк с новыми статусами',c.statusChanges.rows]);
 for(const d of c.registryDetails||[]){rows.push([d.current.name+' · '+d.current.code,''],...columnFacts(d.current,c.registryQuality.rows));if(d.previous)rows.push(['Предыдущий лист · '+d.previous.name,''],...columnFacts(d.previous,c.previousRegistryQuality.rows))}
 const names=AI.displayNames(c);
 for(const d of c.routeTotals||[])rows.push([names.get(d.code)||d.code,''],['Подтверждённый вход по всем маршрутам',d.incoming],['Подтверждённый выход по всем маршрутам',d.outgoing],['Маршрутов показано / всего',d.shown+' / '+d.routeCount]);
 for(const code of c.queriedBlocks||[]){const d=c.blocks.find(b=>b[0]===code);if(d)rows.push([names.get(code)||code,''],['Строк сейчас',d[5]??'Не рассчитано'],['Строк до',d[4]??'Нет данных'],['Известный долг',d[9]??'Нет данных'])}
 return rows;
}
function rawQueryFacts(local,limit){
 if(!local)return [];limit??=Q.DISPLAY_GROUPS;
 const {plan,results,names}=local,rows=[['Запрос к исходному листу · без экранных фильтров',''],['Условия','И (все условия одновременно)']];
 for(const code of plan.includeBlocks)rows.push(['Входит в блок',blockLabel(code)]);
 for(const code of plan.excludeBlocks)rows.push(['Не входит в блок',blockLabel(code)]);
 const ops={filled:'заполнено',empty:'пусто',eq:'=',ne:'≠',gt:'>',gte:'≥',lt:'<',lte:'≤'};
 for(const f of plan.filters)rows.push([names[f.column]||f.column,ops[f.op]+' '+(['filled','empty'].includes(f.op)?'':f.value)]);
 if(plan.sumColumn)rows.push(['Суммируется',names[plan.sumColumn]||plan.sumColumn]);
 if(plan.groupBy)rows.push(['Разбивка',names[plan.groupBy]||plan.groupBy]);
 for(const {period,...r} of results){
  rows.push([period==='current'?'Текущий исходный лист':'Предыдущий исходный лист',''],['Прочитано строк',r.scanned],['Подходящих строк',r.matched],['Уникальных ID',r.uniqueIds],['Строк без ID',r.missingId]);
  if(plan.sumColumn)rows.push(['Строк с известной суммой',r.known],['Сумма известных значений, ₽',r.sum??'Нет данных']);
  if(plan.groupBy){rows.push(['Групп показано / всего',Math.min(r.groups.length,limit)+' / '+r.groupCount]);for(const g of r.groups.slice(0,limit))rows.push([(g.alias==='—'||g.alias===g.label?'':g.alias+' · ')+g.label,fmt(g.rows)+' строк'+(plan.sumColumn?' · '+(g.sum==null?'—':fmt(g.sum)+' ₽'):'')])}
 }
 return rows;
}
function renderQueryFacts(c,kind){
 const box=$('#aiQueryFacts'),rows=[...rawQueryFacts(aiResult?.registryQueryLocal),...(c.registryQueryError?[[c.registryQueryError,'']]:[]),...queryFacts(c)];box.replaceChildren();box.hidden=!rows.length;if(!rows.length)return;
 const d=element('details','ai-query-summary');d.open=!!aiResult?.registryQueryLocal||!!c.registryQueryError||kind==='audit'||!!c.registryDetails?.length||!!c.routeTotals?.length;d.append(element('summary','','Проверенные данные по запросу'));
 for(const [name,value] of rows){const row=element('p','',name+(value===''?'':': '+(typeof value==='number'?fmt(value):value)));if(value==='')row.style.fontWeight='700';d.append(row)}box.append(d)
}
function aiRenderResult(){
 const {context,reply,question}=aiResult;$('#aiResult').hidden=false;$('#aiEmpty').hidden=true;$('#aiAskedQuestion').textContent='Вы: '+question;aiRenderHistory();aiRenderFacts();renderQueryFacts(context,aiResult.kind);
 $('#aiAnswer').textContent=reply?AI.readableAnswer(reply.answer,context):'Формируется локальное пояснение…';
 const links=$('#aiFocusLinks');links.replaceChildren();
 const titles=AI.displayNames(context);
 for(const code of reply?.focus||[]){
  const button=document.createElement('button');button.type='button';button.textContent='◎ На схеме: '+titles.get(code);
  button.addEventListener('click',()=>aiShowBlock(code));links.appendChild(button)
 }
 const evidence=$('#aiEvidence');evidence.replaceChildren();
 const line=t=>{const el=document.createElement('div');el.textContent=t;evidence.appendChild(el)};
 line(context.type+' · '+(context.comparison?'два снимка':'один снимок')+' · '+(context.filters.active?'фильтры активны':'без фильтров')+'. Выбран: '+(titles.get(context.selected)||'—')+'.');
 line('Блоки '+context.blocks.length+' / '+context.blockCount+' · маршруты '+context.routes.length+' / '+context.routeCount+'. Если показана выборка, вывод относится только к ней.');
 for(const [name,value] of queryFacts(context))line(name+(value===''?'':': '+(typeof value==='number'?fmt(value):value)));
 for(const [name,n] of context.totals)line(name+': '+fmt(n));
 for(const [code,name,parent,calculated,before,now,entered,left,previousDebt,debt,known,attention] of context.blocks){
  line((titles.get(code)||name)+' — '+(calculated?(before!=null?fmt(before)+' → ':'')+fmt(now)+' строк': 'не рассчитан')+
    (entered!=null?' · вход '+fmt(entered)+' ID, выход '+fmt(left)+' ID':'')+(debt!=null?' · известный долг '+fmt(debt)+' ₽ ('+fmt(known)+' строк)':'')+
    (attention.length?' · '+attention.map(a=>a[0]+(a[1]==null?'':': '+fmt(a[1]))).join('; '):''));
 }
 for(const [from,to,n] of context.routes)line((titles.get(from)||from)+' → '+(titles.get(to)||to)+': '+fmt(n)+' ID');
 aiUpdateScope();
}
async function aiConnect(){
 if(aiRunning)return;const run=aiRun(20000,'connect');aiConnected=false;aiStatus('Проверяю локальную модель…','busy');$('#aiProgress').textContent='Подключение…';
 try{await AI.check(run.c.signal);if(run.c.signal.aborted)throw Error('Отменено');aiConnected=true;aiStatus('● Qwen3 4B доступна','ready');$('#aiProgress').textContent='Готово. Задайте вопрос.';$('#aiEmpty p').textContent='Модель подключена. Выберите быстрый вопрос или напишите свой.'}
 catch(e){aiStatus(run.c.signal.aborted?'Подключение отменено или истекло':'Не подключён','error');$('#aiProgress').textContent=run.c.signal.aborted?'Повторите проверку.':e.message;$('#aiPanel .ai-setup').open=true}
 finally{aiDone(run)}
}
async function aiAsk(kind='custom'){
 aiAutoPending=null;aiSyncConversation();const context=aiContext(),question=$('#aiQuestion').value.trim();if(!aiConnected||aiRunning||!context||!question)return;
 const job=computeJob,source=current,capturedAnalysis=analysis;
 // Scope changes reset the conversation; selections within one calculation do not.
 if(!AI.sameScope(aiChatScope,job,source,capturedAnalysis)){aiChatHistory=[];aiChatScope={job,source,analysis:capturedAnalysis}}
 const prior=aiChatHistory.slice();aiChatResetReason='';let run=null;
 try{
  const sourceQuery=aiSource(context,$('#aiRawQuery').checked);
  run=aiRun(sourceQuery?.queryAccess?600000:sourceQuery?300000:180000,'chat');$('#aiProgress').textContent=sourceQuery?'Подбираю проверенные показатели для вопроса… На CPU может занять несколько минут.':'Локальный анализ… На CPU может занять несколько минут.';aiStatus('Генерирую ответ…','busy');
  const initial=sourceQuery?AI.enrichContext(context,sourceQuery.full,sourceQuery.profile,sourceQuery.priorProfile,AI.matchPlan(question,sourceQuery.full,sourceQuery.profile),sourceQuery.statusChanges):context;
  aiResult={context:initial,reply:null,question,kind,job,source,analysis:capturedAnalysis};$('#aiQuestion').value='';aiRenderResult();$('#aiResult').scrollIntoView({block:'start',behavior:motionReduced()?'auto':'smooth'});
  const reply=await AI.ask(question,context,run.c.signal,undefined,prior,sourceQuery);
  if(run.c.signal.aborted||!aiFresh()||!AI.sameScope(aiChatScope,job,source,capturedAnalysis))throw Error('Отменено');
  aiResult.context=reply.context||context;aiResult.reply=reply;aiResult.registryQueryLocal=reply.registryQueryLocal;
  aiChatHistory=AI.addTurn(aiChatHistory,{question,answer:AI.readableAnswer(reply.answer,aiResult.context),selection:AI.displayNames(aiResult.context).get(aiResult.context.selected)||'',focus:reply.focus});
  aiRenderResult();aiStatus('● Qwen3 4B доступна','ready');$('#aiProgress').textContent='Ответ сохранён в диалоге. Можно задать уточнение.';
 }catch(e){
  if(AI.sameScope(aiChatScope,job,source,capturedAnalysis)){
   if(!run?.c.signal.aborted){aiStatus('Ошибка запроса','error');$('#aiProgress').textContent=e.message}else{aiStatus('● Qwen3 4B доступна','ready');$('#aiProgress').textContent='Запрос отменён или истекло время ожидания.'}
   $('#aiAnswer').textContent='Пояснение не получено. Проверенные показатели выше доступны независимо от модели.';$('#aiQuestion').value=question;
  }else{aiStatus('● Qwen3 4B доступна','ready');$('#aiProgress').textContent='Данные изменились. Начните новый диалог.'}
 }finally{if(run)aiDone(run)}
}
async function aiDownload(){
 if(!aiFresh()||aiRunning)return;const {context:c,reply,question,kind}=aiResult,b=$('#aiExport'),names=AI.displayNames(c),facts=AI.buildFacts(c,kind);b.disabled=true;
 try{await W.exportXlsx([
  {name:'Анализ ИИ',rows:[['Показатель','Значение'],['Тип',c.type],['Сравнение',c.comparison?'Два снимка':'Один снимок'],['Блок',names.get(c.selected)||'—'],['Фильтры',c.filters.active?'Активны':'Не активны'],['Вопрос',question],['Пояснение Qwen3 4B',reply?AI.readableAnswer(reply.answer,c):'Не получено'],['Проверенная сводка из расчёта',''],...facts.metrics.map(m=>[m.name,m.value]),...facts.routes.map(r=>[r.fromName+' → '+r.toName,r.count]),...facts.issues.map(r=>[r.name,r.items.map(([n,v])=>n+(v==null?'':': '+v)).join('; ')]),['Примечание','Текст ИИ требует проверки. Подтверждённые переходы — между снимками, не журнал событий.'],['Охват блоков',c.blocks.length+' / '+c.blockCount],['Охват маршрутов',c.routes.length+' / '+c.routeCount],...c.totals.filter(([n])=>!facts.metrics.some(m=>m.name===n))]},
  ...(queryFacts(c).length?[{name:'Данные по запросу',rows:[['Показатель','Значение'],...queryFacts(c)]}]:[]),
  ...(aiResult.registryQueryLocal?[{name:'Запрос к исходному листу',rows:[['Показатель','Значение'],...rawQueryFacts(aiResult.registryQueryLocal,Infinity)]}]:[]),
  {name:'Приоритеты и изменения',rows:[['Код','Блок','Строк','Признаки'],...(c.insights?.priorities||[]).map(x=>[x.code,x.name,x.now,x.reasons.join('; ')]),...(c.insights?.changes||[]).map(x=>[x.code,x.name,x.now,'Изменение '+x.delta+' строк'])]},
  {name:'Блоки',rows:[c.blockColumns,...c.blocks.map(r=>r.map((v,i)=>i===11?v.map(a=>a.join(': ')).join('; '):v===null?'':typeof v==='boolean'?(v?'Да':'Нет'):v))]},
  {name:'Переходы',rows:[['Из блока','В блок','Подтверждено ID'],...c.routes.map(r=>[names.get(r[0]),names.get(r[1]),r[2]])]}
 ],'NEON_FLOW_ИИ_аналитика.xlsx');$('#aiProgress').textContent='Отчёт Excel подготовлен.'}
 catch(e){$('#aiProgress').textContent='Ошибка Excel: '+e.message}finally{aiUpdateScope()}
}
$('#aiFields').addEventListener('click',showRegistryAudit);$('#aiNewChat').addEventListener('click',aiNewChat);$('#aiBtn').addEventListener('click',aiOpen);$('#aiClose').addEventListener('click',aiClose);$('#aiConnect').addEventListener('click',aiConnect);
$('#aiForm').addEventListener('submit',e=>{e.preventDefault();aiAsk()});$('#aiQuestion').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!$('#aiSend').disabled&&e.target.value.trim())$('#aiForm').requestSubmit()}});$('#aiCancel').addEventListener('click',()=>aiRunning?.c.abort());$('#aiExport').addEventListener('click',aiDownload);
for(const b of $$('[data-ai-prompt]'))b.addEventListener('click',()=>{$('#aiRawQuery').checked=false;$('#aiQuestion').value=b.dataset.aiPrompt;aiAsk(b.dataset.aiKind)});
$('#aiPin').addEventListener('click',aiTogglePin);aiWide.addEventListener('change',aiSyncPin);aiSyncPin();
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#aiPanel').hidden&&!aiDocked()){aiClose()}});

startEmpty();
})();
