(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], fmt=n=>Number(n||0).toLocaleString('ru-RU'), esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const W=window.FlowWorkspace,prefs=W.loadPrefs(),cessionSelected=new Set();let maskCache=new Map(),currentStats={},previousStats={},collapsed=false,presentation=false,viewEdit=false,layoutDrag=null,localLayout={},layoutKey='',placementIds=new Set(),placementDraft={},lockedPositions={},draftNodes=new Map(),distributionCache=new Map();
const colors={root:'#93afd9',cyan:'#8ab7da',mag:'#b9a3dc',vio:'#9ea9db',lime:'#83cbb4',amber:'#d6b88d',red:'#d996a3'};
const cardPalette={blue:['Синий','#79aaff'],cyan:['Бирюзовый','#5dcce1'],green:['Изумрудный','#65d8af'],yellow:['Золотистый','#f0c477'],orange:['Медный','#f0a37d'],red:['Красный','#f08999'],purple:['Аметистовый','#b69bf2'],pink:['Розовый','#e99acb'],gray:['Серебристый','#a8b6cb']};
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
const rows=[["root",null,"Все должники",920,25,210,"root","Вся база договоров"],["dead","root","Умершие",920,143,210,"root","Есть дата смерти"],["A","dead","Судебный акт вынесен",640,285,210,"mag","Дата или номер исполнительного документа заполнены"],["B","dead","Судебного акта нет",1370,285,205,"vio","Дата и номер исполнительного документа отсутствуют"],["C","dead","Исполнительная надпись нотариуса",2010,285,210,"lime","Тип исполнительного документа: нотариальная надпись"],["A1","A","Правопреемство на стороне должника",625,405,210,"cyan","Замена взыскателя или должника; проверка ИНН взыскателя"],["A1s","A1","На подачу",625,555,180,"amber","Подготовка заявления"],["A1c","A1s","На рассмотрении в суде",625,665,190,"cyan","Рабочий статус: наследство / контроль"],["A1r","A1c","Результат",625,775,185,"vio","Итог рассмотрения заявления"],["A1n","A1r","Отказ",510,875,157,"red","Есть определение об отказе"],["A1o","A1r","Удовлетворено",730,875,165,"lime","Есть определение о замене должника"],["A1na","A1n","Архив",490,1010,135,"red","Закрыто после отказа"],["A1nb","A1n","Обжалуем",655,1010,145,"amber","Обжалование отказа",true],["A2","A","Правопреемство на стороне взыскателя",270,405,215,"cyan","Замена взыскателя не установлена"],["A2s","A2","На подачу",270,555,183,"amber","Имущество по обогащению"],["A2c","A2s","На рассмотрении в суде",270,665,190,"cyan","Рабочий статус: замена взыскателя"],["A2r","A2c","Результат",270,775,185,"vio","Итог рассмотрения заявления"],["A2n","A2r","Отказ",145,875,150,"red","Определение об отказе"],["A2o","A2r","Удовлетворено",340,875,170,"lime","Определение о замене взыскателя"],["A2na","A2n","Архив",122,1010,130,"red","В архив"],["A2nb","A2n","Обжалуем",285,1010,145,"amber","Обжалование отказа",true],["Bm","B","СИД пропущен (архив)",1100,405,174,"red","Срок займа более 3 лет назад"],["Ba","B","СИД не пропущен",1390,405,178,"cyan","Срок займа менее 3 лет назад"],["Bc","B","Парсинг данных",1620,405,174,"amber","Проверка пропусков данных"],["I","Ba","Иск к наследникам / наследственной массе",1400,545,205,"cyan","Проверка КД, имущества, суммы по АПП"],["Is","I","На подачу",1400,660,183,"amber","Подготовка искового заявления"],["Ic","Is","На рассмотрении в суде",1400,760,190,"cyan","Рабочий статус: иск к наследству"],["Ir","Ic","Результат",1400,855,170,"vio","Итог рассмотрения иска"],["Iw","Ir","Без рассмотрения",1170,1000,170,"red","По инициативе взыскателя / имущества нет",true],["In","Ir","Отказ",1400,1000,145,"red","Отказ в удовлетворении"],["Io","Ir","Удовлетворено",1610,1000,170,"lime","Положительное решение суда"],["Ina","In","Архив",1330,1100,130,"red","Отказ — архив"],["Inb","In","Обжалуем",1485,1100,135,"amber","Обжалование решения",true],["U14","C","СИД пропущен (архив)",1840,405,175,"red","Срок займа больше 3 лет назад"],["U15","C","СИД не пропущен",2060,405,175,"cyan","Срок займа меньше 3 лет назад"],["U16","C","Парсинг данных",2275,405,175,"amber","Срок займа отсутствует"],["U10","A","СА отменён",930,405,155,"red","Судебный акт отменён"],["U4","A","Парсинг данных",66,405,160,"amber","Не хватает сведений"],["U3","A2","Нет имущества",50,545,150,"red","Не обнаружено имущество"],["U7","A2","Парсинг данных",50,660,160,"amber","Дополнительная проверка"],["U8","A2","Долг по ИП менее 100 т.р.",52,775,170,"amber","Сумма по ИП до 100 000 ₽"],["U9","A2","На обогащение",52,1010,165,"amber","Направление на обогащение"],["U6","A1","Парсинг данных",865,545,165,"amber","Неполные данные по ветке"],["U1","A1n","Анализ для подачи иска к наследникам",880,1010,185,"amber","Оценка перспектив иска"],["U2","A1c","Долго в суде",860,775,170,"mag","Длительное рассмотрение"],["U5","A2n","Анализ отказа в замене взыскателя",70,1100,192,"amber","Причина отказа / следующие действия"],["U11","I","Нет КД",1660,755,145,"red","Кредитный договор отсутствует"],["U12","I","Сумма по АПП менее 100 т.р.",1680,655,184,"red","Сумма по АПП ниже порога"],["U13","I","Нет имущества",1660,860,148,"red","Не обнаружено имущество"]];
const nodes=rows.map(([id,p,t,x,y,w,k,rule,q])=>({id,p,t,x,y,w,k,rule,q:!!q}));
const byId=Object.fromEntries(nodes.map(n=>[n.id,n]));
const nodeIds=nodes.map(n=>n.id);const nodeMap=new Map(nodes.map(n=>[n.id,n]));const baselineNodes=nodes.map(n=>({...n}));
const branchOf=id=>{let n=byId[id],i=0;while(n&&n.p&&i++<30){if(['A','B','C'].includes(n.id))return n.id;n=byId[n.p]}return ['A','B','C'].includes(id)?id:'all'};
const linkSet=id=>{const r=new Set([id]);let p=byId[id];for(let i=0;p?.p&&i<20;i++){r.add(p.p);p=byId[p.p]}for(const n of nodes)if(n.p===id)r.add(n.id);return r};
let seed=31415926;const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
const match=(id,r)=>{switch(id){case'root':return true;case'dead':return r.dead;case'A':return r.dead&&r.type==='A';case'B':return r.dead&&r.type==='B';case'C':return r.dead&&r.type==='C';case'A1':return match('A',r)&&r.route==='A1';case'A2':return match('A',r)&&r.route==='A2';case'A1s':return match('A1',r)&&r.phase===0;case'A1c':return match('A1',r)&&r.phase===1;case'A1r':return match('A1',r)&&r.phase>=2;case'A1n':return match('A1',r)&&r.phase===3;case'A1o':return match('A1',r)&&r.phase===4;case'A1na':return match('A1n',r)&&!r.appeal;case'A1nb':return match('A1n',r)&&r.appeal;case'A2s':return match('A2',r)&&r.phase===0;case'A2c':return match('A2',r)&&r.phase===1;case'A2r':return match('A2',r)&&r.phase>=2;case'A2n':return match('A2',r)&&r.phase===3;case'A2o':return match('A2',r)&&r.phase===4;case'A2na':return match('A2n',r)&&!r.appeal;case'A2nb':return match('A2n',r)&&r.appeal;case'Bm':return match('B',r)&&r.old;case'Ba':return match('B',r)&&!r.old;case'Bc':return match('B',r)&&r.parse;case'I':return match('Ba',r)&&r.asset;case'Is':return match('I',r)&&r.phase===0;case'Ic':return match('I',r)&&r.phase===1;case'Ir':return match('I',r)&&r.phase>=2;case'Iw':return match('I',r)&&r.phase===5;case'In':return match('I',r)&&r.phase===3;case'Io':return match('I',r)&&r.phase===4;case'Ina':return match('In',r)&&!r.appeal;case'Inb':return match('In',r)&&r.appeal;case'U14':return match('C',r)&&r.old;case'U15':return match('C',r)&&!r.old&&!r.parse;case'U16':return match('C',r)&&r.parse;case'U10':return match('A',r)&&r.ex;case'U4':return match('A',r)&&r.parse;case'U3':return match('A2',r)&&!r.asset;case'U7':return match('A2',r)&&r.parse;case'U8':return match('A2',r)&&r.amt<100000;case'U9':return match('A2',r)&&r.asset&&r.amt>100000;case'U6':return match('A1',r)&&r.parse;case'U1':return match('A1n',r)&&r.asset;case'U2':return match('A1c',r)&&r.old;case'U5':return match('A2n',r)&&r.asset;case'U11':return match('I',r)&&!r.contract;case'U12':return match('I',r)&&r.amt<100000;case'U13':return match('I',r)&&!r.asset;default:return false}};
function demoRow(i){const r=rnd();return{id:'TEST-'+String(i+1).padStart(6,'0'),dead:rnd()>.035,age:Math.floor(rnd()*95),amt:Math.floor(5000+Math.pow(rnd(),2)*2600000),type:r<.48?'A':r<.77?'B':'C',route:rnd()<.56?'A1':'A2',phase:Math.floor(rnd()*5),asset:rnd()<.6,contract:rnd()>.14,old:rnd()<.47,appeal:rnd()<.23,parse:rnd()<.17,ex:rnd()<.07}};
function makeDemo(){seed=31415926;const a=Array.from({length:3800},(_,i)=>demoRow(i));const b=a.map(r=>({...r}));for(let i=0;i<b.length;i++){
 const r=b[i];if(i%17===0){r.phase=(r.phase+1)%5;}
 if(i%41===0){r.type=r.type==='A'?'B':r.type==='B'?'C':'A'}
 if(i%47===0){r.asset=!r.asset;r.old=!r.old}
 if(i%53===0){r.route=r.route==='A1'?'A2':'A1'}
 if(i%67===0){r.parse=!r.parse}
}
const previous=a.filter((_,i)=>i%127!==0),current=b.filter((_,i)=>i%131!==0).concat(Array.from({length:118},(_,i)=>demoRow(3800+i)));
const build=(records,label)=>{const n=records.length,sets={},map={},own={},labels={},sig={};let ids=[],amt=[],dd=[];
 const bins=Object.fromEntries(nodes.map(nd=>[nd.id,new Uint8Array(Math.ceil(n/8))]));
 records.forEach((r,i)=>{ids.push(r.id);amt.push(r.amt);dd.push(r.dead?Math.floor(Date.now()/86400000)-Math.round(r.age*30.44):null);for(const nd of nodes){if(match(nd.id,r))bins[nd.id][i>>3]|=1<<(i&7)}});
 for(const nd of nodes){const k=nd.id;sets[k]=bytesToBase64(bins[k]);map[k]=k;labels[k]=nd.t;sig[k]=JSON.stringify([nd.p,nd.rule]);if(!['root','dead','A','B','C','A1r','A2r','Ir','Is','In','Io','Ina'].includes(k))own[k]=1}
 return{v:1,ver:label,at:new Date(Date.now()-(label==='demo-old'?86400000:0)).toISOString(),file:label==='demo-old'?'ДЕМО_вчера.xlsx':'ДЕМО_сегодня.xlsx',n,ids,amt,dd,sets,map,own,labels,sig,demo:true};};
 return [build(previous,'demo-old'),build(current,'demo-new')];}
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
let spotlightOn=false,colorPickerId=null;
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
 for(const el of $$('[data-mode="compare"],[data-action="compare"],[data-action="flows"],[data-action="ambiguous"],#playBtn,#summaryDownload,#summaryDownloadModal,#exportBtn,#focusFlows,#routesBtn'))el.disabled=singleMode;
 const both=[current,previous].filter(Boolean);
 $('#minAmt').disabled=both.some(s=>!Array.isArray(s.amt));
 $('#deathFilter').disabled=both.some(s=>!Array.isArray(s.dd));
 if($('#minAmt').disabled)$('#minAmt').value='';
 if($('#deathFilter').disabled)$('#deathFilter').value='all';paintCessions();
}
async function acceptSnapshots(cur,prev,source){
 cancelPlacement(false);spotlightOn=false;linkMode=false;linkFrom=null;
 const saved={current,previous,singleMode,analysis,currentStats,previousStats,display,branch,selected,source:$('#sourceLabel').textContent,rawWarnings};try{
 if(!validSnap(cur)||prev&&!validSnap(prev))throw Error('Не получен корректный рассчитанный снимок.');
 attentionOpen=false;singleMode=!prev;playing=!motionReduced();focusOnly=false;activeRouteKey=null;collapsed=false;$('#collapseBtn').classList.remove('on');$('#collapseBtn').setAttribute('aria-pressed','false');
 setSchema(prev,cur);
 current=prepareSnapshot(cur);previous=prev?prepareSnapshot(prev):current;$('#welcome').hidden=true;$('#minimapBox').hidden=!prefs.minimap;restoreLayout();
 rawWarnings=[cur.warning,prev?.warning].filter(Boolean).join(" · ");
 $('#sourceLabel').textContent=source;
 display=singleMode?'vertical':'compare';branch='all';$('#branchMobile').value='all';if(prefs.restore&&prefs.view){const v=prefs.view;$('#minAmt').value=v.minAmt||'';$('#deathFilter').value=['all','old','recent'].includes(v.death)?v.death:'all';cessionSelected.clear();for(const c of v.cessions||[])cessionSelected.add(c);if(['all','A','B','C'].includes(v.branch)){branch=v.branch;$('#branchMobile').value=branch}}setModeButtons();setBranchButtons();syncCompareControls();await recompute(true);if(prefs.restore&&prefs.view&&display===prefs.view.display){const v=prefs.view;setScale(Number(v.scale)||1);board.scrollLeft=Number(v.left)||0;board.scrollTop=Number(v.top)||0}
 }catch(err){current=saved.current;previous=saved.previous;singleMode=saved.singleMode;analysis=saved.analysis;currentStats=saved.currentStats;previousStats=saved.previousStats;display=saved.display;branch=saved.branch;selected=saved.selected;rawWarnings=saved.rawWarnings;$('#sourceLabel').textContent=saved.source;maskCache.clear();distributionCache.clear();setSchema(previous,current);$('#welcome').hidden=!current?.empty;restoreLayout();syncCompareControls();setModeButtons();indexCategoryCounts();if(analysis){syncFlows();renderDiagram(true);updateDataSummary()}throw err}
}

const CARD_W=272,CARD_H=158,ROW_STEP=198,LANES=[{x:180,title:'Замена взыскателя',items:['A2','A2s','A2c','A2r','A2n','A2o','A2na','A2nb','U5','U3','U7','U8','U9','U4']},{x:520,title:'Замена должника',items:['A1','A1s','A1c','A1r','A1n','A1o','A1na','A1nb','U1','U2','U6','U10']},{x:860,title:'Без судебного акта',items:['Bm','Ba','Bc','I','Is','Ic','Ir','Iw','In','Io','Ina','Inb','U11','U12','U13']},{x:1200,title:'Нотариальная надпись',items:['U14','U15','U16']}];
function verticalPositions(){
 const pos={root:{x:690,y:26},dead:{x:690,y:204},A:{x:350,y:398},B:{x:860,y:398},C:{x:1200,y:398}};
 for(const lane of LANES)lane.items.filter(id=>byId[id]).forEach((id,j)=>pos[id]={x:lane.x,y:610+j*ROW_STEP});
 for(const n of nodes){if(pos[n.id])continue;const p=pos[n.p],x=p?.x||({A:520,B:860,C:1200}[branchOf(n.id)]||690);const y=Math.max(610,...Object.values(pos).filter(v=>v.x===x).map(v=>v.y+ROW_STEP));pos[n.id]={x,y}}
 return pos;
}
function originalPositions(){
 const pos={},used=[];
 for(const n of [...nodes].sort((a,b)=>a.y-b.y||a.x-b.x)){
  const p={x:n.x*2.05+160,y:n.y*2.05+36};
  while(used.some(q=>Math.abs(q.x-p.x)<CARD_W+12&&Math.abs(q.y-p.y)<CARD_H+12)){
   p.y=Math.max(...used.filter(q=>Math.abs(q.x-p.x)<CARD_W+12&&Math.abs(q.y-p.y)<CARD_H+12).map(q=>q.y+CARD_H+18));
  }
  pos[n.id]=p;used.push(p);
 }
 return pos;
}
const MIN_ZOOM=.05,MAX_ZOOM=2.5,BOARD_MARGIN=96;let worldSize={w:1,h:1};
function calcSize(p){let maxX=0,maxY=0;for(const v of Object.values(p)){maxX=Math.max(maxX,v.x+CARD_W/2);maxY=Math.max(maxY,v.y+CARD_H)}return{w:Math.ceil(maxX+BOARD_MARGIN),h:Math.ceil(maxY+BOARD_MARGIN)}}
function normalizePositions(p){const values=Object.values(p);if(!values.length)return p;const dx=Math.max(0,BOARD_MARGIN-Math.min(...values.map(v=>v.x-CARD_W/2))),dy=Math.max(0,BOARD_MARGIN-Math.min(...values.map(v=>v.y)));if(dx||dy)for(const v of values){v.x+=dx;v.y+=dy}return p}
function bezier(from,to,positions,compare=false){
 const a=positions[from],b=positions[to];if(!a||!b)return '';
 const dx=b.x-a.x,dy=b.y-a.y,midY=(a.y+b.y)/2,dir=dx>=0?1:-1;
 const nearColumn=Math.abs(dx)<CARD_W*.65;
 if(nearColumn&&Math.abs(dy)>CARD_H+ROW_STEP*.6){
  // Long jumps avoid intervening cards by using the gutter on their right.
  const sy=a.y+CARD_H*.5,ey=b.y+CARD_H*.5,sx=a.x+CARD_W/2,ex=b.x+CARD_W/2,gutter=Math.max(sx,ex)+24;
  const sign=dy>0?1:-1,r=12;
  return 'M'+sx+' '+sy+' H'+(gutter-r)+' Q'+gutter+' '+sy+' '+gutter+' '+(sy+sign*r)+' V'+(ey-sign*r)+' Q'+gutter+' '+ey+' '+(gutter-r)+' '+ey+' H'+(ex+3);
 }
 if(nearColumn&&Math.abs(dy)>CARD_H){
  const down=dy>0,sy=a.y+(down?CARD_H:0),ey=b.y+(down?-4:CARD_H+4),mid=(sy+ey)/2;
  return 'M'+a.x+' '+sy+' C'+a.x+' '+mid+','+b.x+' '+mid+','+b.x+' '+ey;
 }
 if(dy>CARD_H+25&&!compare){
  const sy=a.y+CARD_H,ey=b.y-4,m=(sy+ey)/2;return 'M'+a.x+' '+sy+' C'+a.x+' '+m+','+b.x+' '+m+','+b.x+' '+ey;
 }
 const sx=a.x+dir*CARD_W/2,ex=b.x-dir*(CARD_W/2+4),sy=a.y+CARD_H/2,ey=b.y+CARD_H/2;
 const bend=Math.max(22,Math.abs(ex-sx)*.34);return 'M'+sx+' '+sy+' C'+(sx+dir*bend)+' '+sy+','+(ex-dir*bend)+' '+ey+','+ex+' '+ey;
}
function addDirectionMarkers(){
 const defs=document.createElementNS(svgNS,'defs');defs.setAttribute('class','direction-defs');
 for(const [id,color] of [['arrowBase','#a1afc1'],['arrowIn','#a7d6ff'],['arrowOut','#f5cb88']]){
  const m=document.createElementNS(svgNS,'marker');
  for(const [k,v] of Object.entries({id,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'9',markerHeight:'9',orient:'auto',markerUnits:'userSpaceOnUse'}))m.setAttribute(k,v);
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
function addStructuralEdges(){
 addDirectionMarkers();
 const frag=document.createDocumentFragment();
 for(const edge of structuralLinks()){
  const d=bezier(edge.from,edge.to,viewPositions);if(!d)continue;
  const p=pathEl(d,'base-edge'+(edge.kind==='extra'?' extra-edge':edge.kind==='return'?' return-edge':''));
  p.dataset.a=edge.from;p.dataset.b=edge.to;p.dataset.kind=edge.kind;p.setAttribute('marker-end','url(#arrowBase)');frag.appendChild(p);
 }
 svg.appendChild(frag);
}
const svgNS='http://www.w3.org/2000/svg';function pathEl(d,clazz,ec){const p=document.createElementNS(svgNS,'path');p.setAttribute('d',d);p.setAttribute('class',clazz);if(ec)p.style.setProperty('--ec',ec);return p}
function existingGraphPositions(){
 const pos=normalizePositions(originalPositions());
 for(const [id,p] of Object.entries({...localLayout.graph,...lockedPositions}))if(pos[id]&&Number.isFinite(p.x)&&Number.isFinite(p.y))pos[id]={x:Math.max(CARD_W/2+BOARD_MARGIN,p.x),y:Math.max(BOARD_MARGIN,p.y)};
 return pos;
}
function preserveGraphPositions(positions){
 localLayout.graph={...localLayout.graph,...Object.fromEntries(Object.entries(positions).filter(([id])=>byId[id]))};
 try{localStorage.setItem(layoutKey,JSON.stringify(localLayout))}catch{}
 if(display==='graph')renderDiagram(false);
}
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
 $('#draftCountBtn').hidden=!draftNodes.size;$('#draftCountBtn').textContent='Черновики · '+draftNodes.size;
 if(display!=='graph')return;
 for(const d of draftNodes.values())viewPositions[d.id]=draftPosition(d.id,viewPositions,d.parents,viewEdit&&placementDraft[d.id]||lockedPositions[d.id]);
}
function drawDraftEdges(){
 svg.querySelectorAll('.draft-edge').forEach(e=>e.remove());if(display!=='graph')return;
 for(const d of draftNodes.values())for(const id of new Set([...d.parents,...d.links,...d.returns])){
  const path=bezier(id,d.id,viewPositions);if(!path)continue;const e=pathEl(path,'draft-edge');e.setAttribute('marker-end','url(#arrowOut)');svg.appendChild(e);
 }
}
function drawDraftCards(){
 if(display!=='graph')return;
 for(const d of draftNodes.values()){
  const p=viewPositions[d.id];if(!p)continue;
  const b=document.createElement('button');b.type='button';b.className='node draft-node';b.dataset.id=d.id;b.style.left=p.x+'px';b.style.top=p.y+'px';
  if(canMoveCard(d.id))b.classList.add('placement-card');
  b.innerHTML='<span class="draft-tag">ЧЕРНОВИК</span><div class="code">'+esc(d.id)+'</div><div class="node-name">'+esc(d.t)+'</div><div class="node-bottom"><span class="mini">'+(canMoveCard(d.id)?'Перетащите блок':d.configured?'Правила сохранены · без расчёта':'Настроить правила')+'</span><span class="count">—</span></div>';
  b.title=d.t+' · Черновик, не входит в расчёт. Нажмите для редактирования правил; ПКМ — переместить.';
  b.addEventListener('click',()=>{if(!viewEdit)rulesEditor.open(d.id)});
  b.addEventListener('contextmenu',e=>{e.preventDefault();openDraftMenu(e,d.id)});
  if(canMoveCard(d.id))b.addEventListener('pointerdown',e=>startCardMove(e,d.id));layer.appendChild(b)
 }
}
function openDraftMenu(ev,id){menu?.remove();menu=document.createElement('div');menu.className='block-menu';
 for(const [label,action] of [['Настроить правила и связи',()=>rulesEditor.open(id)],['Переместить черновик',()=>beginPlacement([id])]]){
  const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{menu?.remove();menu=null;action()});menu.appendChild(b)
 }
 document.body.appendChild(menu);menu.style.left=Math.max(4,Math.min(ev.clientX,innerWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(ev.clientY,innerHeight-menu.offsetHeight-4))+'px';
}
function renderDiagram(reset=false){if(!analysis)return;structureMotionKey='';
 hoveredNode=null;viewPositions=normalizePositions(display==='graph'?originalPositions():verticalPositions());const laneOffset={x:(viewPositions.root?.x||690)-690,y:(viewPositions.root?.y||26)-26};for(const [id,p] of Object.entries({...localLayout[display],...(display==='graph'?lockedPositions:{}),...(display==='graph'&&viewEdit?placementDraft:{})}))if(viewPositions[id]&&Number.isFinite(p.x)&&Number.isFinite(p.y))viewPositions[id]={x:Math.max(CARD_W/2+BOARD_MARGIN,p.x),y:Math.max(BOARD_MARGIN,p.y)};refreshDraftPositions();const sz=calcSize(viewPositions);worldSize=sz;canvas.style.width=sz.w+'px';canvas.style.height=sz.h+'px';svg.setAttribute('width',sz.w);svg.setAttribute('height',sz.h);svg.setAttribute('viewBox',`0 0 ${sz.w} ${sz.h}`);svg.replaceChildren();layer.replaceChildren();badges.replaceChildren();
 rebuildAttention();const frag=document.createDocumentFragment();addStructuralEdges();
 for(const n of nodes){const p=viewPositions[n.id];if(!p)continue;const b=document.createElement('button');b.type='button';b.className='node';b.style.left=p.x+'px';b.style.top=p.y+'px';b.dataset.cardColor=cardColorKey({...n,t:current?.labels?.[n.id]||n.t},prefs.cardColors,current?.rulesConfig);b.dataset.id=n.id;if(canMoveCard(n.id)){b.classList.add('placement-card');b.setAttribute('aria-label',n.t+' · новый блок, можно переместить')}
 const a=analysis.afterCount[n.id],before=analysis.beforeCount[n.id],delta=a-before;const title=current?.labels?.[n.id]||n.t;const noRule=n.id!=="root"&&!current?.own?.[n.id]&&!current?.demo;
 const stat=currentStats[n.id]||{},issue=attentionMap.get(n.id);const shown=mapView==='debt'?(stat.known?compactMoney(stat.sum)+(stat.known<stat.count?'*':''):'—'):noRule?'—':fmt(a);b.innerHTML=`<div class="code">${esc(n.id)}</div><div class="node-name">${esc(title)}</div><div class="node-bottom"><span class="mini">${mapView==='debt'?'Долг, ₽':display==='compare'?'Было '+fmt(before):'Договоров'}</span><span class="count">${shown}</span></div>${display==='compare'&&(analysis.blockAdded[n.id]||analysis.blockRemoved[n.id])?`<span class="delta change-pair" title="Пришли / ушли из блока — уникальные ID, без дублей; не обязательно переход между этапами"><span class="plus">${analysis.blockAdded[n.id]?'<i aria-hidden="true">↓</i>':''}+${fmt(analysis.blockAdded[n.id])}</span><span class="minus">${analysis.blockRemoved[n.id]?'<i aria-hidden="true">↑</i>':''}−${fmt(analysis.blockRemoved[n.id])}</span></span>`:''}`;
 if(issue&&mapView==='attention'){const mark=document.createElement('span');mark.className='node-attention';mark.textContent=issue[0].label;mark.title=issue.map(x=>x.label).join(' · ');b.appendChild(mark)}b.title=title+(currentStats[n.id]?.known?' · Долг '+fmt(Math.round(currentStats[n.id].sum))+' ₽':'')+(noRule?' · нет собственного условия расчёта':singleMode?' · строк '+fmt(a):' · было '+fmt(before)+' · стало '+fmt(a));b.addEventListener('click',()=>{if(!viewEdit)chooseNode(n.id,true)});b.addEventListener('dblclick',ev=>{ev.preventDefault();if(!viewEdit)focusBlock(n.id)});b.addEventListener('contextmenu',ev=>{ev.preventDefault();if(!viewEdit)openBlockMenu(ev,n.id)});if(canMoveCard(n.id))b.addEventListener('pointerdown',e=>startCardMove(e,n.id));b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!draggingView&&!spotlightOn){hoveredNode=n.id;highlight()}});b.addEventListener('pointerleave',()=>{if(hoveredNode===n.id){hoveredNode=null;highlight()}});frag.appendChild(b)}layer.appendChild(frag);drawDraftCards();drawDraftEdges();
 if(display==='vertical'||display==='compare'){for(const {x,title:text} of LANES){const e=document.createElement('div');e.className='lane-head';e.style.left=(x+laneOffset.x)+'px';e.style.top=(562+laneOffset.y)+'px';e.textContent=text;layer.appendChild(e)}}
 $('#boardTitle').textContent=display==='graph'?'Полная схема':display==='compare'?'Сравнение реестров':'Вертикальный обзор';
 $('#boardSub').textContent=nodes.length+' блоков'+(display==='graph'&&draftNodes.size?' · '+draftNodes.size+' черновиков':'')+' · '+(current?.empty?'ожидание загрузки':current?.demo?'условные данные':singleMode?'локальный расчёт · строки реестра':'строки блоков · переходы по ID');$('#comparisonLabel').textContent=singleMode?(current?.file||'—')+' · '+(current.rulesName||'без предыдущего снимка'):(previous?.file||'—')+' → '+(current?.file||'—');
 setScale(scale);showFlow();highlight();drawMinimap();if(reset){if(display==='graph')fitAll();else if(display==='compare'){fitZoom()}else{const target=window.innerWidth<850?1:Math.min(1,Math.max(.85,(board.clientWidth-24)/sz.w));setScale(target);const p=viewPositions[branch==='all'?'root':branch]||viewPositions.root;board.scrollLeft=Math.max(0,(p?.x||690)*scale-board.clientWidth*.5);board.scrollTop=branch==='all'?0:Math.max(0,(p?.y||0)*scale-32);}}}
function setScale(v){
 scale=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,Number(v)||1));canvas.style.transform='scale('+scale+')';canvas.classList.toggle('zoom-compact',scale<.5);canvas.classList.toggle('zoom-detail',scale>=1.15);
 // The scroll surface is sized in scaled world coordinates, not the transformed element's layout box.
 const width=Math.max(board.clientWidth,Math.ceil(worldSize.w*scale)),height=Math.max(board.clientHeight,Math.ceil(worldSize.h*scale));
 wrap.style.width=width+'px';wrap.style.height=height+'px';
 $('#zoomVal').textContent=Math.round(scale*100)+'%';updateMinimapViewport();
}
function zoomAt(v,x=board.clientWidth/2,y=board.clientHeight/2){
 const prev=scale,wx=(board.scrollLeft+x)/prev,wy=(board.scrollTop+y)/prev;
 setScale(v);board.scrollLeft=wx*scale-x;board.scrollTop=wy*scale-y;updateMinimapViewport();saveViewSoon();
}
function fitZoom(){const v=(board.clientWidth-20)/Math.max(1,worldSize.w);setScale(Math.min(1,v));board.scrollLeft=0;board.scrollTop=0;}
function fitAll(){const w=Math.max(1,board.clientWidth-20),h=Math.max(1,board.clientHeight-20);setScale(Math.min(1,w/worldSize.w,h/worldSize.h));board.scrollLeft=0;board.scrollTop=0;updateMinimapViewport();saveViewSoon();}
function pauseForManualNavigation(){/* The map has no automatic camera; manual navigation never pauses motion. */}
function chooseNode(id,go){
 if(!byId[id])return;attentionOpen=false;if(linkMode){if(!linkFrom){linkFrom=id;selected=id;highlight();setStatus('Источник: '+byId[id].t+' · выберите получателя');return}if(linkFrom===id){setStatus('Выберите другой блок.');return}const from=linkFrom;linkMode=false;linkFrom=null;highlight();rulesEditor.open(id,from);return}selected=id;hoveredNode=null;
 if(display==='compare'){
  activeRouteKey=null;showFlow()
 }
 highlight();renderInspector();if(go&&!spotlightOn)$('#inspector').classList.add('open');
}
function highlight(){
 if(!analysis)return;
 aiUpdateScope();
 const target=spotlightOn?selected: hoveredNode||selected,s=$('#search').value.trim().toLowerCase(),incoming=new Set(),outgoing=new Set();
 const links=structuralLinks();for(const e of links){if(e.to===target)incoming.add(e.from);if(e.from===target)outgoing.add(e.to)}if(prefs.chain&&!spotlightOn){let changed=true;while(changed){changed=false;for(const e of links.filter(x=>x.kind==='parent')){if(incoming.has(e.to)&&!incoming.has(e.from)&&e.from!==target){incoming.add(e.from);changed=true}if(outgoing.has(e.from)&&!outgoing.has(e.to)&&e.to!==target){outgoing.add(e.to);changed=true}}}}
 const routes=display==='compare'?displayedRoutes():[],f=routes.find(r=>r.key===activeRouteKey);const sourceIds=new Set(routes.map(r=>r.from)),targetIds=new Set(routes.map(r=>r.to)),peers=spotlightOn?spotlightPeers(target,links,routes):null;
 document.body.classList.toggle('spotlight-active',spotlightOn);$('#spotlightBtn').classList.toggle('on',spotlightOn);$('#spotlightBtn').setAttribute('aria-pressed',String(spotlightOn));$('#spotlightBtn').textContent=spotlightOn?'Снять фокус':'Фокус';$('#spotlightBtn').title=spotlightOn?'Фокус: '+(byId[target]?.t||target)+' · Esc — снять':'Выделить выбранный блок и его связи';$('#spotlightBtn').disabled=!!(viewEdit||linkMode||!byId[selected]);
 for(const e of $$('.node')){
  const id=e.dataset.id;e.classList.toggle('spot-main',spotlightOn&&id===target);e.classList.toggle('spot-neighbor',spotlightOn&&id!==target&&peers.has(id));e.classList.toggle('spot-muted',spotlightOn&&!peers.has(id));if(draftNodes.has(id)){const d=draftNodes.get(id);e.classList.toggle('dim',!!s&&!(id+' '+d.t).toLowerCase().includes(s));continue}const n=byId[id],txt=(id+' '+(current?.labels?.[id]||n?.t||id)).toLowerCase();
  const okBranch=branch==='all'||branchOf(id)===branch||['root','dead'].includes(id);
  const actual=sourceIds.has(id)||targetIds.has(id);
  const unchanged=display==='compare'&&changedOnly&&!actual&&!analysis.blockAdded[id]&&!analysis.blockRemoved[id]&&analysis.beforeCount[id]===analysis.afterCount[id]&&id!==target;e.classList.toggle('collapsed',!(spotlightOn&&peers.has(id))&&(unchanged||collapsed&&branch!=='all'&&!okBranch&&!actual));e.classList.toggle('dim',!actual&&id!==target&&!incoming.has(id)&&!outgoing.has(id)&&(!okBranch||(s&&!txt.includes(s))));
  e.classList.toggle('attention-flag',mapView==='attention'&&attentionMap.has(id));e.classList.toggle('connection-in',incoming.has(id));e.classList.toggle('connection-out',outgoing.has(id));e.classList.toggle('connection-focus',id===target);
  e.classList.toggle('route-source',f?.from===id);e.classList.toggle('route-target',f?.to===id);e.classList.toggle('selected',id===selected);e.classList.toggle('flight',actual);e.classList.toggle('flow-origin',sourceIds.has(id));e.classList.toggle('flow-destination',targetIds.has(id));
 }
 for(const e of $$('.base-edge')){
  const into=e.dataset.b===target||prefs.chain&&incoming.has(e.dataset.a)&&incoming.has(e.dataset.b),out=e.dataset.a===target||prefs.chain&&outgoing.has(e.dataset.a)&&outgoing.has(e.dataset.b);
  const nearSpot=spotlightOn&&(e.dataset.a===target||e.dataset.b===target);e.classList.toggle('spot-muted',spotlightOn&&!nearSpot);e.classList.toggle('spot-link',nearSpot);e.classList.toggle('collapsed',!nearSpot&&((display==='compare'&&changedOnly&&[e.dataset.a,e.dataset.b].some(id=>!sourceIds.has(id)&&!targetIds.has(id)&&!analysis.blockAdded[id]&&!analysis.blockRemoved[id]&&analysis.beforeCount[id]===analysis.afterCount[id]&&id!==target))||collapsed&&branch!=='all'&&[e.dataset.a,e.dataset.b].some(id=>!['root','dead'].includes(id)&&branchOf(id)!==branch)));e.classList.toggle('near',into||out);e.classList.toggle('edge-in',into);e.classList.toggle('edge-out',out);
  e.setAttribute('marker-end','url(#'+(into?'arrowIn':out?'arrowOut':'arrowBase')+')');
 }
 for(const e of $$('.flow-route,.map-badge')){const related=e.dataset.from===target||e.dataset.to===target;e.classList.toggle('spot-muted',spotlightOn&&!related);e.classList.toggle('spot-link',spotlightOn&&related)}
 for(const e of $$('.draft-edge'))e.classList.toggle('spot-muted',spotlightOn);
 syncStructuralMotion(target);
}
function setSpotlight(on,id=selected){
 if(on&&(viewEdit||linkMode||!byId[id]))return;
 spotlightOn=!!on;hoveredNode=null;if(on){selected=id;attentionOpen=false;$('#inspector').classList.remove('open')}
 if(display==='compare')showFlow();else{highlight();renderInspector()}
 if(on){const p=viewPositions[id];if(p){const cx=p.x*scale,cy=(p.y+CARD_H/2)*scale;if(cx<board.scrollLeft+30||cx>board.scrollLeft+board.clientWidth-30||cy<board.scrollTop+30||cy>board.scrollTop+board.clientHeight-30)board.scrollTo({left:Math.max(0,cx-board.clientWidth/2),top:Math.max(0,cy-board.clientHeight/2),behavior:motionReduced()?'auto':'smooth'})}}
}
function paintColorPicker(){
 const id=colorPickerId,n=byId[id];if(!n)return;const currentKey=cardColorKey({...n,t:current?.labels?.[id]||n.t},prefs.cardColors,current?.rulesConfig),manual=prefs.cardColors?.[id];
 $('#blockColorTitle').textContent=current?.labels?.[id]||n.t;const root=$('#blockColorSwatches');root.replaceChildren();
 for(const [key,[name,hex]] of Object.entries(cardPalette)){
  const b=document.createElement('button');b.type='button';b.className='color-tile';b.dataset.color=key;b.setAttribute('aria-pressed',String(key===currentKey));b.style.setProperty('--swatch',hex);b.innerHTML='<i></i><span>'+esc(name)+'</span>'+(key===currentKey?'<small>Выбран</small>':'');b.addEventListener('click',()=>applyBlockColor(key));root.appendChild(b)
 }
 $('#blockColorAuto').textContent=manual?'Вернуть автоматический цвет':'Автоматический цвет';$('#blockColorAuto').disabled=!manual;
}
function openBlockColor(id=selected){if(!byId[id])return;colorPickerId=id;paintColorPicker();if(!$('#blockColorDialog').open)$('#blockColorDialog').showModal()}
function applyBlockColor(key){
 const id=colorPickerId;if(!byId[id]||key!==null&&!Object.prototype.hasOwnProperty.call(cardPalette,key))return;
 const next={...(prefs.cardColors||{})};if(key===null)delete next[id];else Object.defineProperty(next,id,{value:key,writable:true,enumerable:true,configurable:true});prefs.cardColors=next;W.savePrefs();
 const card=$$('.node').find(e=>e.dataset.id===id);if(card)card.dataset.cardColor=cardColorKey({...byId[id],t:current?.labels?.[id]||byId[id].t},next,current?.rulesConfig);
 paintColorPicker();renderInspector();setStatus('Цвет блока изменён только в интерфейсе. Расчёты и правила не изменены.');
}
$('#spotlightBtn').addEventListener('click',()=>setSpotlight(!spotlightOn));
$('#blockColorAuto').addEventListener('click',()=>applyBlockColor(null));
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&spotlightOn&&!viewEdit&&!linkMode&&!document.querySelector('dialog[open]'))setSpotlight(false)});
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
 const allowed=liveLinks&&!motionReduced()&&!draggingView&&!viewEdit&&!current?.empty&&!compare;
 $('#liveLinksBtn').hidden=false;$('#liveLinksBtn').classList.toggle('on',liveLinks);$('#liveLinksBtn').setAttribute('aria-pressed',String(liveLinks));
 $('#motionHint').textContent=compare?'Зелёные линии — только подтверждённые переходы по ID':'Световые импульсы показывают направление связей, не фактические переходы';
 if(!allowed){removeStructureMotion();return}
 const edges=$$('.base-edge').filter(e=>!e.classList.contains('collapsed'));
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
  const close=e.classList.contains('near'),color=e.classList.contains('edge-in')?'#a7d6ff':e.classList.contains('edge-out')?'#f5cb88':'#b7c5d6';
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
 const a=viewPositions[f.from],b=viewPositions[f.to];if(!a||!b)return '';
 const dx=b.x-a.x,dy=b.y-a.y;
 if(!reversePair&&Math.abs(dx)<CARD_W*.65)return bezier(f.from,f.to,viewPositions,true);
 if(Math.abs(dx)<CARD_W*.65){const sign=f.from.localeCompare(f.to)<0?1:-1,sx=a.x+sign*CARD_W/2,ex=b.x+sign*CARD_W/2,sy=a.y+CARD_H*.5,ey=b.y+CARD_H*.5,g=sign>0?Math.max(sx,ex)+25:Math.min(sx,ex)-25;return 'M'+sx+' '+sy+' H'+g+' V'+ey+' H'+(ex+sign*5)}
 const dir=dx>0?1:-1,offset=reversePair?22:0,sx=a.x+dir*CARD_W/2,ex=b.x-dir*(CARD_W/2+5),sy=a.y+CARD_H/2+offset,ey=b.y+CARD_H/2+offset;
 if(Math.abs(dx)>CARD_W*1.45){const g1=sx+dir*22,g2=ex-dir*22,channel=a.y+CARD_H+12+(reversePair?(dir>0?0:9):0);return 'M'+sx+' '+sy+' H'+g1+' V'+channel+' H'+g2+' V'+ey+' H'+ex}
 return 'M'+sx+' '+sy+' C'+(sx+dir*40)+' '+sy+','+(ex-dir*40)+' '+ey+','+ex+' '+ey;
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
 const active=display==='compare'&&!singleMode;$('#motionPanel').hidden=!active;document.body.classList.toggle('compare-playing',active&&playing&&!motionReduced());
 $('#playBtn').textContent=playing?'Ⅱ Пауза':'▷ Движение';$('#playBtn').classList.toggle('on',playing);$('#playBtn').setAttribute('aria-pressed',String(playing));
 $('#focusFlows').classList.toggle('on',focusOnly);$('#focusFlows').setAttribute('aria-pressed',String(focusOnly));
 if(!active){highlight();renderInspector();return}
 const routes=displayedRoutes();
 const included=routes.reduce((sum,r)=>sum+r.count,0);
 $('#flowCount').textContent=routes.length?fmt(included)+' переходов · '+fmt(routes.length)+' маршрутов':'Нет подтверждённых переходов';
 $('#flowCount').title='Показанные маршруты; полная разбивка — в сводке. Сравнение двух снимков, не события в реальном времени.';
 const defs=document.createElementNS(svgNS,'defs');defs.setAttribute('class','route-defs');
 for(const [id,c] of [['routeArrow','#95e5c9'],['routeArrowSelected','#e5fff5']]){
  const arrow=document.createElementNS(svgNS,'marker');for(const [k,v] of Object.entries({id,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'10',markerHeight:'10',markerUnits:'userSpaceOnUse',orient:'auto'}))arrow.setAttribute(k,v);
  const p=document.createElementNS(svgNS,'path');p.setAttribute('d','M0 0 L10 5 L0 10 Z');p.setAttribute('fill',c);arrow.appendChild(p);defs.appendChild(arrow)
 }svg.appendChild(defs);
 const keys=new Set(routes.map(f=>f.key)),max=Math.max(1,...routes.map(routeValue)),placed=[];
 const ordered=[...routes].sort((a,b)=>Number(a.key===activeRouteKey)-Number(b.key===activeRouteKey)||a.count-b.count);
 const animate=playing&&!motionReduced();const animatedKeys=new Set(routes.slice(0,prefs.performance==='motion'?100:24).map(f=>f.key));const group=document.createElementNS(svgNS,'g');group.setAttribute('class','map-route');svg.appendChild(group);
 for(const route of ordered){
  const d=routePath(route,keys.has(route.to+'|'+route.from));if(!d)continue;const chosen=route.key===activeRouteKey,width=3.1+4.8*Math.sqrt(routeValue(route)/max);
  const g=document.createElementNS(svgNS,'g');g.setAttribute('class','flow-route'+(chosen?' focused':''));
  g.dataset.key=route.key;g.dataset.from=route.from;g.dataset.to=route.to;
  const track=pathEl(d,'map-track');track.style.setProperty('--route-width',width+'px');track.setAttribute('marker-end','url(#'+(chosen?'routeArrowSelected':'routeArrow')+')');g.appendChild(track);
  if(animate&&(animatedKeys.has(route.key)||chosen||spotlightOn&&(route.from===selected||route.to===selected))){const pulse=pathEl(d,'map-pulse');pulse.setAttribute('pathLength','100');pulse.style.setProperty('--route-width',Math.max(2.7,width-.6)+'px');pulse.style.setProperty('--speed',(3.1/motionSpeed)+'s');pulse.style.setProperty('--delay',(-((route.from.length*7+route.to.length*11)%13)/5)+'s');g.appendChild(pulse)}
  const hit=pathEl(d,'click-edge');hit.setAttribute('tabindex','0');hit.setAttribute('role','button');hit.setAttribute('aria-label',route.from+' → '+route.to+': '+route.count+' ID');const t=document.createElementNS(svgNS,'title');t.textContent=(byId[route.from]?.t||route.from)+' → '+(byId[route.to]?.t||route.to)+' · '+fmt(route.count);hit.appendChild(t);
  const select=()=>{activeRouteKey=route.key;flowIndex=filteredFlows.indexOf(route);if(!focusOnly)selected=route.to;showFlow();openFlowDetails(route)};
  hit.addEventListener('click',select);hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select()}});g.appendChild(hit);group.appendChild(g);
  const pt=badgeLocation(track,route,placed);
  if(pt){const badge=document.createElement('button');badge.className='flowbadge map-badge'+(chosen?' focused':'');badge.dataset.key=route.key;badge.dataset.from=route.from;badge.dataset.to=route.to;badge.style.left=pt.x+'px';badge.style.top=pt.y+'px';badge.textContent='→ '+routeLabel(route);badge.title=t.textContent;badge.addEventListener('click',select);badges.appendChild(badge)}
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
  if(q&&!(f.from+' '+f.to+' '+blockLabel(f.from)+' '+blockLabel(f.to)).toLowerCase().includes(q))continue;
  const b=document.createElement('button');b.className='flowrow route-option'+(f.key===activeRouteKey?' active':'');b.type='button';b.innerHTML='<span><span class="flowlist-title">'+esc(blockLabel(f.from))+' → '+esc(blockLabel(f.to))+'</span><span class="flowlist-sub">'+esc(f.from)+' → '+esc(f.to)+'</span></span><b>'+fmt(f.count)+' ID</b>';
  b.addEventListener('click',()=>{$('#routesDialog').close();if(branch!=='all')chooseBranch('all');if(flowLimit){flowLimit=0;$('#flowLimit').value='0'}selectFlow(filteredFlows.findIndex(x=>x.key===f.key),true)});list.appendChild(b)
 }
 if(!list.children.length)list.textContent='Нет подходящих маршрутов.';
}
function summaryMetrics(){
 return [['Перешли между блоками',analysis.cleanMoves,'move'],['Новые в реестре',analysis.newTotal,'new'],['Выбыли из реестра',analysis.goneTotal,'gone'],['Другие изменения',comparisonGroups().filter(x=>!['new','gone'].includes(x[2])).reduce((s,x)=>s+(x[1]?.length||0),0),'other']];
}
function summaryBlockRows(){
 return nodeIds.filter(id=>analysis.blockAdded[id]||analysis.blockRemoved[id]||analysis.beforeCount[id]!==analysis.afterCount[id]).map(id=>[id,blockLabel(id),analysis.beforeCount[id]||0,analysis.afterCount[id]||0,analysis.blockAdded[id]||0,analysis.blockRemoved[id]||0]);
}
function openRoutes(){
 if(!analysis||singleMode)return;
 $('#routesSummary').textContent=(analysis.source||'Сравнение реестров')+' · все направления, с учётом фильтров реестра (дубли — вне фильтра). Переходы определены по двум снимкам, не по времени события.';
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
 const metrics=[['Показатель','Количество / значение'],['Сравнение',analysis.source],['Область','Все направления, фильтры реестра; дубли — вне фильтра'],['Подтверждённые переходы',analysis.cleanMoves],...comparisonGroups().map(([name,rows])=>[name,rows?.length||0]),['Без ID (строк в обоих реестрах)',analysis.missing||0],['Без смены блока (ID)',analysis.unchanged||0],['Примечание','Переходы определены по двум снимкам, не по журналу событий. Блоки могут пересекаться.']];
 const routes=[['ID блока до','Из блока','ID блока после','В блок','ID договоров','Долг до, ₽','Известны суммы до','Долг после, ₽','Известны суммы после'],...analysis.flows.map(f=>[f.from,blockLabel(f.from),f.to,blockLabel(f.to),f.count,f.beforeKnown?f.beforeDebt:'',f.beforeKnown,f.afterKnown?f.afterDebt:'',f.afterKnown])];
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
 h+=`<div class="sect"><h3>Подтверждённые переходы</h3>`;
 const listed=[...incoming,...outgoing].sort((a,b)=>b.count-a.count);h+=listed.length?listed.map(f=>`<button class="flowrow ${activeRouteKey===f.key?'active':''}" data-flowkey="${esc(f.key)}"><span><span class="flowlist-title">${esc(f.from)} → ${esc(f.to)}</span><span class="flowlist-sub">${esc(byId[f.from]?.t||f.from)} → ${esc(byId[f.to]?.t||f.to)}</span></span><b>${fmt(f.count)}</b></button>`).join(''):'<div class="empty">Однозначных переходов для блока не выявлено. Возможно, изменился только состав или несколько блоков одновременно.</div>';
 h+=`</div><div class="sect"><h3>Другие изменения блока</h3>`;for(const [name,rows,kind] of comparisonGroups()){const n=comparisonCounts.get(kind)?.get(selected)||0;if(n)h+='<button class="flowrow" data-category="'+kind+'"><span>'+esc(name)+'</span><b>'+fmt(n)+'</b></button>'}h+=`</div><div class="sect"><h3>Как рассчитано</h3><p>В исходном коде «Брать из блока», исключения и правила И/ИЛИ влияют на расчёт. Эти значения получены из уже рассчитанных наборов. При множественном изменении блоков переход не выдумывается.</p></div>`;
 $('#inspectorBody').innerHTML=h;attachBlockTools(n);$('#inspectorBody').querySelectorAll('[data-category]').forEach(b=>b.addEventListener('click',()=>{const item=comparisonGroups().find(x=>x[2]===b.dataset.category);if(item)openRows(item[0]+' · '+n.t,'Отдельные изменения состава, без предположения о маршруте.',groupRowsForNode(item[1],n.id))}));$('#inspectorBody').querySelector('[data-blockdetails]')?.addEventListener('click',()=>openBlockDetails(selected));$('#inspectorBody').querySelectorAll('[data-flowkey]').forEach(el=>el.addEventListener('click',()=>{const f=analysis.flows.find(x=>x.key===el.dataset.flowkey);if(!f)return;display='compare';setModeButtons();renderDiagram();let ix=filteredFlows.findIndex(x=>x.key===f.key);if(ix<0){branch='all';setBranchButtons();syncFlows();ix=filteredFlows.findIndex(x=>x.key===f.key)}selectFlow(ix);$('#inspector').classList.remove('open')}));}
function setModeButtons(){$$('[data-mode]').forEach(b=>{b.classList.toggle('on',b.dataset.mode===display);b.setAttribute('aria-pressed',String(b.dataset.mode===display))});$$('[data-workspace]').forEach(b=>b.classList.toggle('active',b.dataset.workspace===(display==='compare'?'changes':'funnel')));document.body.dataset.mode=display;}
function setBranchButtons(){$$('[data-branch]').forEach(b=>b.classList.toggle('active',b.dataset.branch===branch));}
function setMode(m){if(viewEdit&&m!=='graph')cancelPlacement(false);if(linkMode&&m!=='graph'){linkMode=false;linkFrom=null}attentionOpen=false;if(singleMode&&m==='compare'){setStatus('Для сравнения требуется предыдущий реестр');return}display=m;$('#welcome').hidden=!current?.empty||m==='graph';setModeButtons();renderDiagram(true);if(m==='compare'){activeRouteKey=null;focusOnly=false;$('#flowOptions').hidden=true;$('#flowAdvanced').setAttribute('aria-expanded','false');showFlow();fitZoom()}saveViewSoon()}
function setStatus(s){$('#status').textContent=s}
function openRows(title,note,rows,getAll){$('#detailsTitle').textContent=title;$('#detailsNote').textContent=note;detailAll=rows;detailPage=0;$('#detailSearch').value='';$('#detailSort').value='original';refreshDetailRows();if(!$('#detailsDialog').open)$('#detailsDialog').showModal();}
function openFlowDetails(f){openRows(`Переход ${f.from} → ${f.to} · ${fmt(f.count)} ID`,'Однозначная смена принадлежности по двум снимкам. Промежуточные этапы и время движения неизвестны. Сумма по этим ID: было '+(f.beforeKnown?fmt(Math.round(f.beforeDebt))+' ₽ ('+fmt(f.beforeKnown)+' ID)':'—')+'; стало '+(f.afterKnown?fmt(Math.round(f.afterDebt))+' ₽ ('+fmt(f.afterKnown)+' ID)':'—')+'.',f.ids.map(id=>({id,from:f.from,to:f.to,kind:'Однозначная смена блока'})),()=>f.ids.map(id=>({id,from:f.from,to:f.to,kind:'Однозначная смена блока'})));}
function openBlockDetails(code){const add=analysis.blockAddedIds[code].map(id=>({id,from:'—',to:code,kind:'Добавился в блок'})),rem=analysis.blockRemovedIds[code].map(id=>({id,from:code,to:'—',kind:'Выбыл из блока'}));openRows(`Изменения блока ${code}`,'Все сопоставленные изменения состава доступны в списке; дубли исключены.',add.concat(rem));}
function csvSafe(v){const raw=String(v??''),s=/^[=+@-]/.test(raw)&&!/^[-+]?\d+(\.\d+)?$/.test(raw)?"'"+raw:raw;return/[;"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
function downloadRows(rows,name){const head=['ID договора','Блок до','Блок после','Категория','Сумма долга + ГП','Дата смерти','Цессия'];const lines=[head,...rows.map(r=>[r.id,r.from,r.to,r.kind,r.amount??'',r.death??'',r.cession??''])].map(row=>row.map(csvSafe).join(';')).join('\r\n');const b=new Blob(['\ufeff'+lines],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function exportAll(){downloadRows(allChangeRows(),'NEON_FLOW_изменения.csv')}
function parseCSV(text){const delimiter=text.split(/\r?\n/,1)[0].includes(';')?';':',';const rows=[];let row=[],v='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'&&text[i+1]==='"'){v+='"';i++}else if(c==='"')q=false;else v+=c}else if(c==='"')q=true;else if(c===delimiter){row.push(v);v=''}else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(v);if(row.some(x=>x!==''))rows.push(row);row=[];v=''}else v+=c}if(v||row.length){row.push(v);rows.push(row)}return rows;}
function excelCol(c){let n=0;for(const x of c)n=n*26+x.charCodeAt(0)-64;return n-1}
async function parseXlsx(file){if(typeof JSZip==='undefined')throw Error('Не найдена библиотека JSZip');if(file.size>35*1024*1024)throw Error('Для больших Excel лучше использовать data.bin из оригинального сайта: этот тестовый парсер ограничен 35 МБ.');const zip=await JSZip.loadAsync(file);const get=async name=>{const f=zip.file(name);return f?await f.async('string'):null};const ss=await get('xl/sharedStrings.xml');const parser=new DOMParser(),shared=[];if(ss){const doc=parser.parseFromString(ss,'application/xml');for(const si of [...doc.getElementsByTagName('si')]){shared.push([...si.getElementsByTagName('t')].map(x=>x.textContent).join(''))}}
 const workbook=await get('xl/workbook.xml'),rels=await get('xl/_rels/workbook.xml.rels');if(!workbook||!rels)throw Error('Файл XLSX без структуры workbook');const wd=parser.parseFromString(workbook,'application/xml'),rd=parser.parseFromString(rels,'application/xml');const relMap={};for(const r of [...rd.getElementsByTagName('Relationship')])relMap[r.getAttribute('Id')]=r.getAttribute('Target');const sheets=[...wd.getElementsByTagName('sheet')];const pick=sheets.find(x=>/реестр/i.test(x.getAttribute('name')||''))||sheets[0];if(!pick)throw Error('В книге нет листов');const rid=pick.getAttribute('r:id')||pick.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');let target=relMap[rid]||'';target=target.replace(/^\//,'').replace(/^xl\//,'');target='xl/'+target.replace(/^\.\.\//,'');const xml=await get(target);if(!xml)throw Error('Не найден лист '+target);const doc=parser.parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error('Ошибка разбора XML XLSX');const rows=[];for(const row of [...doc.getElementsByTagName('row')]){let a=[];for(const c of [...row.getElementsByTagName('c')]){const ref=c.getAttribute('r'),col=ref?excelCol((ref.match(/^[A-Z]+/)||[''])[0]):a.length;const t=c.getAttribute('t');const v=c.getElementsByTagName('v')[0];let val=v?.textContent??'';if(t==='s')val=shared[Number(val)]??'';if(t==='inlineStr')val=[...c.getElementsByTagName('t')].map(n=>n.textContent).join('');a[col]=val}if(a.length)rows.push(a)}return rows;}
function parseDateDays(v){if(v==null||v==='')return null;const str=String(v).trim();if(/^\d+(\.\d+)?$/.test(str)){const n=Number(str);if(n>10000&&n<200000)return Math.round(n+Date.UTC(1899,11,30)/86400000);return null}const ru=str.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);const d=ru?new Date(Date.UTC(+ru[3],+ru[2]-1,+ru[1])):new Date(str);return Number.isFinite(d.getTime())?Math.floor(d.getTime()/86400000):null}
function snapshotFromRows(rows,fileName){const head=rows.findIndex(r=>r&&r.some(x=>/^(блок|код блока)$/i.test(String(x||'').trim())));if(head<0)throw Error('Нужна таблица с колонкой «Блок» или «Код блока». Сырой реестр нельзя достоверно пересчитать без исходного движка правил.');const hdr=rows[head].map(x=>String(x??'').trim().toLowerCase().replace(/[.\s]+/g,' '));const find=(names)=>hdr.findIndex(x=>names.some(v=>x===v||x.startsWith(v+' ')));const cCode=find(['код блока','блок']),cId=find(['id договора внутренний','внутренний id договора','id договора','номер договора']),cPath=find(['путь']),cAmt=find(['сумма долга + гп остаток','сумма долга']),cDate=find(['дата смерти']);if(cId<0)throw Error('Не найдена колонка ID договора.');const seen=new Map(),missed=new Set();const active={};for(const n of nodes)active[n.id]=new Set();const ids=[],amt=[],dd=[];let skipped=0;
 const titleMatch=Object.fromEntries(nodes.map(n=>[n.id,(n.t||'').trim().toLowerCase()]));
 for(let ri=head+1;ri<rows.length;ri++){const row=rows[ri];if(!row)continue;const id=cleanID(row[cId]);if(!id)continue;const literal=String(row[cCode]??'').trim();let code=nodeMap.has(literal)?literal:null;if(!code){const m=literal.match(/\(([A-Za-z]\w*)\)\s*$/);if(m&&nodeMap.has(m[1]))code=m[1]}
 if(!code){const candidates=nodes.filter(n=>titleMatch[n.id]===literal.toLowerCase());if(candidates.length===1)code=candidates[0].id;else if(candidates.length>1&&cPath>=0){const path=String(row[cPath]??'').toLowerCase();const matches=candidates.filter(n=>{let p=n,parts=[];while(p&&parts.length<12){parts.push(p.t.toLowerCase());p=byId[p.p]}return parts.slice(1).some(t=>path.includes(t))});if(matches.length===1)code=matches[0].id}}
 if(!code){skipped++;missed.add(literal);continue}let i=seen.get(id);if(i==null){i=ids.length;seen.set(id,i);ids.push(id);amt.push(cAmt>=0?(String(row[cAmt]??'').trim()===''?null:(Number(String(row[cAmt]).replace(/\s/g,'').replace(',','.'))||0)):null);dd.push(cDate>=0?parseDateDays(row[cDate]):null)}active[code].add(i)}
 if(!ids.length)throw Error('Не удалось определить ни одного блока. Используйте код блока (например A1s), название с кодом или data.bin. Пропущенные: '+[...missed].slice(0,3).join(', '));
 const n=ids.length;for(let i=0;i<n;i++)active.root.add(i);const sets={},map={},own={},labels={},sig={};for(const nd of nodes){const bits=new Uint8Array(Math.ceil(n/8));for(const i of active[nd.id])bits[i>>3]|=1<<(i&7);sets[nd.id]=bytesToBase64(bits);map[nd.id]=nd.id;own[nd.id]=active[nd.id].size?1:0;labels[nd.id]=nd.t;sig[nd.id]='export-'+nd.id}
 return{v:1,file:fileName,n,ids,amt:cAmt>=0?amt:null,dd:cDate>=0?dd:null,sets,map,own,labels,sig,at:new Date().toISOString(),warning:skipped?`Не сопоставлено ${fmt(skipped)} строк с блоками: ${[...missed].slice(0,5).join(', ')}`:''};}
async function readInput(file){const lower=file.name.toLowerCase();let raw;if(lower.endsWith('.bin')){if(typeof DecompressionStream==='undefined')throw Error('Браузер не поддерживает распаковку gzip');const bytes=await file.arrayBuffer();const text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();raw=JSON.parse(text)}else if(lower.endsWith('.json'))raw=JSON.parse(await file.text());else if(lower.endsWith('.csv'))raw=snapshotFromRows(parseCSV((await file.text()).replace(/^\ufeff/,'')),file.name);else if(lower.endsWith('.xlsx'))raw=snapshotFromRows(await parseXlsx(file),file.name);else throw Error('Поддерживаются .bin, .json, .csv, .xlsx');
 if(validSnap(raw))return{snapshot:raw,previous:validSnap(raw.previous)?raw.previous:null};if(validSnap(raw.current))return{snapshot:raw.current,previous:validSnap(raw.previous)?raw.previous:null};throw Error('Неверная структура публикации: нужны ids, map, sets');}
let imported={old:null,new:null};async function loadChoice(file,which){const textEl=$(which==='old'?'#priorInfo':'#currentInfo');const loading=$('#loadInfo');loading.textContent='Чтение: '+file.name+'…';$('#applyFiles').disabled=true;try{const result=await readInput(file);imported[which]=result;textEl.textContent=`✓ ${file.name} · ${fmt(result.snapshot.n)} строк${result.previous?' · есть предыдущая публикация':''}${result.snapshot.warning?' · '+result.snapshot.warning:''}`;loading.textContent='Файл обработан локально.';$('#applyFiles').disabled=!(imported.new||imported.old)}catch(e){imported[which]=null;textEl.textContent='Ошибка: '+e.message;loading.textContent='Данные не изменены';$('#applyFiles').disabled=!(imported.new||imported.old)}}
async function applyImports(){try{const cur=imported.new?.snapshot||imported.old?.snapshot;const prev=imported.old&&imported.new?imported.old.snapshot:imported.new?.previous||imported.old?.previous;if(!cur)throw Error('Выберите текущий снимок.');await acceptSnapshots(cur,prev,'Загруженные снимки');await autoSaveHistory(current,singleMode?null:previous);$('#uploadDialog').close();}catch(e){$('#loadInfo').textContent='Ошибка сравнения: '+e.message}}
async function recompute(reset=false){if(!previous||!current)return;const start=performance.now(),job=++computeJob;aiUpdateScope();maskCache.clear();distributionCache.clear();attentionAbort?.abort();attentionAbort=null;attentionDiagnostics=[];attentionPromise=null;attentionChecked=false;attentionChecking=false;attentionError='';if(current.n+(singleMode?0:previous.n)>=100000&&typeof Worker!=='undefined'){document.body.classList.add('computing');aiUpdateScope();setStatus('Сравнение и статистика · локальный фоновый поток…');try{const r=await runAnalysis('compare',{current:W.cleanSnapshot(current),previous:singleMode?null:W.cleanSnapshot(previous),ids:nodeIds.slice(),opts:filterOptions()});if(job!==computeJob)return;currentStats=r.currentStats;previousStats=r.previousStats;analysis=r.analysis}catch(e){if(job!==computeJob)return;setStatus('Ошибка фонового расчёта: '+e.message);throw e}finally{if(job===computeJob){document.body.classList.remove('computing');aiUpdateScope()}}}else{currentStats=W.allStats(current,masksFor(current),nodeIds);previousStats=previous===current?currentStats:W.allStats(previous,masksFor(previous),nodeIds);analysis=singleMode?emptySingleAnalysis(current):analyze(previous,current);}indexCategoryCounts();if(reset)flowIndex=0;syncFlows();renderDiagram(reset);if(reset&&display==='compare')fitZoom();renderInspector();updateDataSummary();if(!current.empty)void checkAttention();if(current.empty){setStatus('Загрузите реестр для начала работы.');return}if(singleMode){setStatus('Текущий реестр рассчитан локально · '+fmt(current.n)+' строк · '+(rawWarnings?'Предупреждения: '+rawWarnings:'для сравнения загрузите предыдущий реестр'));return;}setStatus(`${current.demo?'Демо':'Реальные наборы'} · ${fmt(analysis.cleanMoves)} однозначных изменений · ${fmt(analysis.ambiguous)} неоднозначных · ${fmt(analysis.ruleAffected)} затронуты правилами · дублей ID исключено ${fmt(analysis.skipped)} · обработано за ${((performance.now()-start)/1000).toFixed(1)} с`)}
let timer=null;function turnDemo(){cancelPlacement(false);spotlightOn=false;linkMode=false;linkFrom=null;attentionOpen=false;mapView='count';$('#mapView').value='count';singleMode=false;rawWarnings='';playing=!motionReduced();focusOnly=false;activeRouteKey=null;setSchema();const pair=makeDemo();previous=prepareSnapshot(pair[0]);current=prepareSnapshot(pair[1]);$('#welcome').hidden=true;$('#minAmt').value='';$('#deathFilter').value='all';cessionSelected.clear();restoreLayout();syncCompareControls();$('#sourceLabel').textContent='Демо · условные данные';display='vertical';branch='all';collapsed=false;$('#branchMobile').value='all';setBranchButtons();setModeButtons();recompute(true)}
$$('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
function chooseBranch(value){branch=value;saveViewSoon();$('#branchMobile').value=value;setBranchButtons();flowIndex=0;syncFlows();highlight();if(display==='compare'){activeRouteKey=null;showFlow();fitZoom();return}const p=viewPositions[value==='all'?'root':value];if(p)board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,(p.y-22)*scale),behavior:'smooth'});}
$$('[data-branch]').forEach(b=>b.addEventListener('click',()=>chooseBranch(b.dataset.branch)));$('#branchMobile').addEventListener('change',e=>chooseBranch(e.target.value));
$$('[data-action=compare]').forEach(b=>b.addEventListener('click',()=>setMode('compare')));
$('#zoomIn').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(scale*1.15)});$('#zoomOut').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(scale/1.15)});$('#zoomFit').addEventListener('click',()=>{pauseForManualNavigation();fitZoom()});$('#zoomAll').addEventListener('click',()=>{pauseForManualNavigation();fitAll()});$('#zoomReset').addEventListener('click',()=>{pauseForManualNavigation();zoomAt(1)});bindCanvasNavigation();$('#search').addEventListener('input',highlight);$('#search').addEventListener('keydown',e=>{if(e.key==='Enter'){const q=e.target.value.trim().toLowerCase();if(!q)return;const d=[...draftNodes.values()].find(d=>(d.id+' '+d.t).toLowerCase().includes(q));if(d){setMode('graph');const p=viewPositions[d.id];if(p){setScale(Math.max(.65,Math.min(1,scale)));board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,p.y*scale-board.clientHeight/2),behavior:'smooth'})}return}const n=nodes.find(n=>(n.id+' '+n.t).toLowerCase().includes(q));if(n){pauseForManualNavigation();const p=viewPositions[n.id];if(p)board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,p.y*scale-board.clientHeight/2),behavior:'smooth'});chooseNode(n.id,true)}else if(current?.idx?.has(cleanID(e.target.value)))openContract(cleanID(e.target.value));else setStatus('Блок или точный ID не найден.')}});
// Filters are committed together in the filter dialog.
$('#playBtn').addEventListener('click',()=>{playing=!playing;showFlow()});$('#liveLinksBtn').addEventListener('click',()=>{liveLinks=!liveLinks;highlight()});$('#motionSpeed').addEventListener('change',e=>{motionSpeed=Math.max(.7,Math.min(2,Number(e.target.value)||1));showFlow()});$('#focusFlows').addEventListener('click',()=>{focusOnly=!focusOnly;activeRouteKey=null;showFlow()});$('#routesBtn').addEventListener('click',openRoutes);$('#inspectToggle').addEventListener('click',()=>$('#inspector').classList.toggle('open'));
$('#routeSearch').addEventListener('input',renderRouteList);
$('#summaryDownload').addEventListener('click',downloadChangeSummary);$('#summaryDownloadModal').addEventListener('click',downloadChangeSummary);$('#exportBtn').addEventListener('click',exportAll);$('#detailsCsv').addEventListener('click',()=>downloadRows(detailFiltered.map(enrichRow),'NEON_FLOW_детали.csv'));$('#closeInspector').addEventListener('click',()=>$('#inspector').classList.remove('open'));
$('#loadBtn').addEventListener('click',()=>{$('#dataDialog').close();$('#uploadDialog').showModal()});$('#choosePrior').addEventListener('click',()=>$('#priorFile').click());$('#chooseCurrent').addEventListener('click',()=>$('#currentFile').click());$('#priorFile').addEventListener('change',e=>{if(e.target.files[0])loadChoice(e.target.files[0],'old')});$('#currentFile').addEventListener('change',e=>{if(e.target.files[0])loadChoice(e.target.files[0],'new')});$('#applyFiles').addEventListener('click',applyImports);$('#demoBtn').addEventListener('click',()=>{$('#settingsDialog').close();turnDemo()});
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>$('#'+b.dataset.close).close()));
window.addEventListener('keydown',e=>{if(e.key==='Escape')$('#inspector').classList.remove('open');if(e.target.closest('input,select,textarea,dialog,button'))return;const steps={ArrowLeft:[-160,0],ArrowRight:[160,0],ArrowUp:[0,-160],ArrowDown:[0,160]};if(steps[e.key]){e.preventDefault();pauseForManualNavigation();board.scrollLeft+=steps[e.key][0];board.scrollTop+=steps[e.key][1]}});
// No timed route changes or camera jumps. Animation is continuous on the map.
window.addEventListener('resize',()=>{if(board.clientWidth&&board.clientHeight)setScale(scale)});if(typeof ResizeObserver!=='undefined'){const boardResize=new ResizeObserver(()=>{if(board.clientWidth&&board.clientHeight)setScale(scale)});boardResize.observe(board)}

let rawActive=false,rawAbort=null,rawCancelled=false,rawDraft=null,lastRaw=null,rawBaseline=null,rawCompareRequested=false;
const rawDialog=$('#rawDialog'),rawRun=$('#rawRun'),rawInfo=$('#rawInfo');
const rawChecks=new Map(),rawCheckWorkers=new Map();
const rawIds=['rawRules','rawCurrent','rawPrevious'];
function checkReady(id){const file=$('#'+id).files[0],r=rawChecks.get(id);return !!file&&r?.file===file&&r.ok&&(!r.multiple||!!$('#'+id+'Sheet').value)}
function rawPriorChoice(){
 return $('#rawPrevious').files[0]?'file':rawBaseline&&$('#rawUseBaseline').checked?'baseline':'none';
}
function refreshRaw(){
 const use=!!(rawDraft&&$('#rawUseDraft').checked),prior=rawPriorChoice(),hasFile=prior==='file',hasRulesFile=!!$('#rawRules').files[0];
 $('#rawDraftLabel').hidden=!rawDraft;$('#rawUseDraft').disabled=rawActive;$('#rawRules').disabled=rawActive||use;
 $('#rawRuleStatus').textContent=use?'· '+rawDraft.name:hasRulesFile?(checkReady('rawRules')?'· файл проверен':'· проверьте Excel'):'· встроенные от 01.12.2026';
 $('#rawClearRules').hidden=!hasRulesFile||use;$('#rawClearRules').disabled=rawActive;
 $('#rawBaselineLabel').hidden=!rawBaseline;$('#rawUseBaseline').disabled=rawActive||hasFile;
 $('#rawBaselineName').textContent=rawBaseline?(hasFile?'Используется выбранный предыдущий файл.':'Предыдущий: '+rawBaseline.file+' · '+fmt(rawBaseline.n)+' строк. Сравнение по рассчитанному составу; изменение правил учитывается отдельно.'):'';
 $('#rawPreviousStatus').textContent=hasFile?'· файл выбран':prior==='baseline'?'· используется реестр на экране':rawCompareRequested?'· требуется для сравнения':'· необязательно';
 $('#rawClearPrevious').hidden=!hasFile;$('#rawClearPrevious').disabled=rawActive;
 for(const id of ['rawCurrent','rawPrevious','rawCurrentDate','rawPreviousDate','rawReasons','rawAutoAI','rawCurrentSheet','rawPreviousSheet'])$('#'+id).disabled=rawActive;
 rawRun.disabled=rawActive||(!use&&hasRulesFile&&!checkReady('rawRules'))||!checkReady('rawCurrent')||(hasFile&&!checkReady('rawPrevious'))||(rawCompareRequested&&prior==='none');
 rawRun.textContent=prior==='none'?'Рассчитать воронку':'Рассчитать и сравнить';
 $('#rawCancel').hidden=!rawActive;$('#rawClose').disabled=rawActive;
}
function resetRawRegistry(id){
 $('#'+id).value='';inspectRawFile(id);
}
function openRaw(compare=false){
 if(rawActive)return;
 closeData();
 rawBaseline=realData()?current:null;rawCompareRequested=compare;
 rawDraft=current?.rulesConfig&&!current.demo&&!current.empty?{config:current.rulesConfig,name:current.rulesName||'Действующие правила',placementIds:[]}:null;
 $('#rawUseDraft').checked=!!rawDraft;
 resetRawRegistry('rawCurrent');resetRawRegistry('rawPrevious');resetRawRegistry('rawRules');
 $('#rawCurrentDate').value='';$('#rawPreviousDate').value='';
 $('#rawUseBaseline').checked=!!rawBaseline;
 $('#rawTitle').textContent=compare?'Сравнить реестры':'Загрузить реестр';
 $('#rawRulesDetails').open=false;
 $('#rawPreviousDetails').open=compare&&!rawBaseline;
 $('#rawOptions').open=false;
 rawInfo.textContent=compare&&!rawBaseline?'Выберите текущий и предыдущий реестры.':'Выберите актуальный Excel.';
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
  frame.onload=()=>{if(!ended)frame.contentWindow.postMessage({type:'neon-calculate-raw',request,rules,registry,sheet,rulesConfig:draft?.config||null,rulesName:draft?.name||'',useBuiltInRules:!draft&&!rules,reasons:$('#rawReasons').checked},location.origin)};
  frame.onerror=()=>fail('Не удалось загрузить локальный движок.');
  timeout=setTimeout(()=>fail('Превышено время расчёта. Проверьте файл и ресурсы браузера.'),20*60*1000);
  frame.src='engine.html?v=4.14.1-rules';document.body.appendChild(frame);
 });
}
$('#rawLoadBtn').addEventListener('click',()=>openRaw());$('#compareLoadBtn').addEventListener('click',()=>openRaw(true));
$('#rawClearRules').addEventListener('click',()=>resetRawRegistry('rawRules'));
$('#rawClearPrevious').addEventListener('click',()=>{resetRawRegistry('rawPrevious');$('#rawPreviousDate').value='';refreshRaw()});
for(const id of rawIds)$('#'+id).addEventListener('change',()=>inspectRawFile(id));
for(const id of ['rawUseDraft','rawUseBaseline','rawCurrentSheet','rawPreviousSheet'])$('#'+id).addEventListener('change',refreshRaw);
$('#rawClose').addEventListener('click',()=>{if(!rawActive)rawDialog.close()});
rawDialog.addEventListener('cancel',e=>{if(rawActive)e.preventDefault()});
$('#rawCancel').addEventListener('click',()=>{rawCancelled=true;rawAbort?.()});
rawRun.addEventListener('click',async()=>{
 if(rawActive)return;
 const rules=$('#rawRules').files[0],cur=$('#rawCurrent').files[0],prev=$('#rawPrevious').files[0],draft=rawDraft&&$('#rawUseDraft').checked?rawDraft:null,baseline=rawPriorChoice()==='baseline'?rawBaseline:null;
 if(rawRun.disabled||!cur)return;
 rawActive=true;rawCancelled=false;refreshRaw();let applied=false;
 try{
  let a=baseline?W.cleanSnapshot(baseline):null;rawInfo.textContent='Загружаю текущий реестр…';const b=await calculateRaw(rules,cur,draft,rawSheet('rawCurrent'));const date=$('#rawCurrentDate').value,priorDate=$('#rawPreviousDate').value;if(date)b.observedAt=date+'T12:00:00Z';if(date&&((prev&&priorDate&&priorDate>=date)||(baseline?.observedAt&&String(baseline.observedAt).slice(0,10)>=date)))throw Error('Дата предыдущего реестра должна быть раньше текущего.');if(rawCancelled)throw Error('Расчёт отменён.');if(draft&&lastRaw?.ver===current?.ver&&lastRaw.cur===cur){rawInfo.textContent='Проверяю последствия правок…';const changes=await runAnalysis('preview',{previous:W.cleanSnapshot(current),current:b});if(!await confirmPreview(changes))throw Error('Применение отменено; прежние результаты сохранены.')}if(prev){rawInfo.textContent='Загружаю предыдущий реестр…';a=await calculateRaw(rules,prev,draft,rawSheet('rawPrevious'));if(priorDate)a.observedAt=priorDate+'T12:00:00Z'}if(rawCancelled)throw Error('Расчёт отменён.');const added=(draft?.placementIds||[]).filter(id=>!byId[id]&&b.map?.[id]!=null),fresh=added.filter(id=>!lockedPositions[id]),existing=added.length?existingGraphPositions():null;await acceptSnapshots(b,a,'Excel · '+(b.rulesName||draft?.name||rules?.name||'Встроенные правила'));applied=true;if(existing)preserveGraphPositions(existing);lastRaw={ver:b.ver,cur,prev,baseline};await autoSaveHistory(current,singleMode?null:previous);
  rawDialog.close();if(fresh.length){draft.placementIds=[];beginPlacement(fresh)}else if(added.length){draft.placementIds=[];setMode('graph');focusBlock(added[0])}else if($('#rawAutoAI').checked&&aiConnected&&!aiRunning){openAuditAI();}
 }catch(e){if(applied){rawInfo.textContent='Расчёт выполнен. Ошибка отображения: '+e.message;setStatus(rawInfo.textContent+' · Откройте «Реестры → Контроль качества данных».')}else rawInfo.textContent='Ошибка: '+e.message+' · Данные не изменены.'}
 finally{rawActive=false;refreshRaw()}
});


// Workspace controller: local history, block inspection, presentation and settings.
function realData(){return !!current&&!current.demo&&!current.empty}
function updateDataSummary(){
 const msg=current.empty?'Реестр не загружен':(current.demo?'Демо · ':'')+current.file+' · '+fmt(current.n)+' строк'+(singleMode?'':' · сравнение с '+previous.file);
 $('#dataSummary').textContent=msg+(current.empty?'':' · В выборке: '+fmt(analysis.afterCount.root)+' строк, умершие: '+fmt(analysis.afterCount.dead))+(!singleMode?' · Переходы: '+fmt(analysis.cleanMoves)+' · Новые ID: '+fmt(analysis.newTotal)+' · Выбыли: '+fmt(analysis.goneTotal):'')+(rawWarnings?' · Есть предупреждения импорта':'');
 $('#rulesSummary').textContent=current.rulesName?'Активная таблица: '+current.rulesName:'Правила из исходной структуры / снимка.';
 for(const id of ['saveSnapBtn','downloadSnapBtn'])$('#'+id).disabled=!realData();
 for(const id of ['idCheckBtn','reportBtn','filtersBtn','inspectToggle','diagnoseBtn','contractHistoryBtn'])$('#'+id).disabled=!!current.empty;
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
 section.innerHTML='<h3>Состав блока</h3><div class="info">Сумма долга + ГП: <b>'+ (stats.known?fmt(Math.round(stats.sum))+' ₽':'—')+'</b><br>Договоров с суммой: '+fmt(stats.known)+' из '+fmt(stats.count)+(debtDelta!==null?'<br>Изменение суммы: '+(debtDelta>0?'+':'')+fmt(Math.round(debtDelta))+' ₽':'')+(share!==null?'<br>Отношение к числу строк родителя: '+share.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'')+'</div><button class="btn" data-members>Список договоров</button><button class="btn" data-export-block>Выгрузить Excel по блоку</button><button class="btn" data-distribution>Куда уходят должники</button><button class="btn" data-aging>Контроль застоя</button><button class="btn" data-block-history>Динамика блока</button><button class="btn" data-edit-rules>Редактировать правила</button>';
 root.appendChild(section);
 section.querySelector('[data-members]').addEventListener('click',()=>openRows(n.t+' · договоры','Состав текущего блока. Поиск и экспорт работают по всей выборке.',blockRowsFor(n.id)));
 section.querySelector('[data-export-block]').addEventListener('click',()=>rowExport(blockRowsFor(n.id),'Блок_'+n.id+'.xlsx'));
 section.querySelector('[data-distribution]').addEventListener('click',()=>showDistribution(n));
 section.querySelector('[data-aging]').addEventListener('click',()=>openAging(n.id));section.querySelector('[data-block-history]').addEventListener('click',openHistory);section.querySelector('[data-edit-rules]').addEventListener('click',()=>rulesEditor.open(n.id));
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
async function openHistory(){
 if($('#dataDialog').open)$('#dataDialog').close();
 if(!$('#historyDialog').open)$('#historyDialog').showModal();refreshHistoryPreference();$('#saveSnapBtn').disabled=!realData();const status=$('#historyStatus');status.textContent='Читаю локальную историю…';
 try{const entries=(await W.list()).sort((a,b)=>String(a.at).localeCompare(String(b.at))),list=$('#historyList'),before=$('#historyBefore'),after=$('#historyAfter');list.replaceChildren();before.replaceChildren();after.replaceChildren();
 const empty=document.createElement('option');empty.value='';empty.textContent='Без сравнения';before.appendChild(empty);
 for(const e of entries){const label=new Date(e.at).toLocaleString('ru-RU')+' · '+e.file;
 for(const el of [before,after]){const o=document.createElement('option');o.value=e.id;o.textContent=label;el.appendChild(o)}
 const row=document.createElement('div');row.className='history-row';const info=document.createElement('div');info.textContent=label+' · '+fmt(e.n)+' строк';const del=document.createElement('button');del.className='btn';del.textContent='Удалить';del.addEventListener('click',async()=>{if(confirm('Удалить локальный снимок?')){await W.remove(e.id);openHistory()}});row.appendChild(info);row.appendChild(del);list.appendChild(row)}
 after.value=entries.at(-1)?.id||'';before.value=entries.at(-2)?.id||'';$('#historyOpen').disabled=!entries.length;status.textContent=entries.length?'Снимков: '+entries.length:'Нет сохранённых снимков. Сохраните текущий реестр здесь или включите автосохранение.';
 historyEntries=entries;const other=$('#historyOther');other.replaceChildren(new Option('Без второго блока',''));for(const n of nodes)if(n.id!==selected)other.appendChild(new Option(n.t,n.id));drawPeriod();
 }catch(e){status.textContent='Ошибка локального хранилища: '+e.message}
}
function drawHistory(entries){
 const chart=$('#historyChart');chart.replaceChildren();const title=byId[selected]?.t||selected;$('#historyChartTitle').textContent='Динамика · '+title;
 const vals=entries.filter(e=>Number.isFinite(e.counts?.[selected])).map(e=>({at:e.at,n:e.counts[selected]}));if(!vals.length){chart.textContent='Нет данных для выбранного блока.';return}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 160');svg.setAttribute('aria-label','Динамика количества строк');const min=Math.min(...vals.map(x=>x.n)),max=Math.max(...vals.map(x=>x.n)),pts=vals.map((v,i)=>({x:30+(vals.length===1?270:i*540/(vals.length-1)),y:120-(v.n-min)/Math.max(1,max-min)*86,v}));
 const line=document.createElementNS(ns,'polyline');line.setAttribute('points',pts.map(p=>p.x+','+p.y).join(' '));line.setAttribute('class','history-line');svg.appendChild(line);
 for(const p of pts){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',p.x);c.setAttribute('cy',p.y);c.setAttribute('r','4');c.setAttribute('class','history-dot');const t=document.createElementNS(ns,'title');t.textContent=new Date(p.v.at).toLocaleString('ru-RU')+': '+fmt(p.v.n);c.appendChild(t);svg.appendChild(c)}
 chart.appendChild(svg);const text=document.createElement('p');text.textContent='Первый: '+fmt(vals[0].n)+' · Последний: '+fmt(vals.at(-1).n)+' · Изменение: '+fmt(vals.at(-1).n-vals[0].n);chart.appendChild(text);
}
async function report(){
 if(!current||current.empty)return;const button=$('#reportBtn');button.disabled=true;
 try{
 const summary=[['Код','Блок','Было, строк','Стало, строк','Изменение, строк','Долг было','Долг стало','Сумма известна, строк']];
 for(const n of nodes){const a=previousStats[n.id]||{},b=currentStats[n.id]||{};summary.push([n.id,n.t,singleMode||a.noRule?'':a.count||0,b.noRule?'Нет правил':b.count||0,singleMode||a.noRule||b.noRule?'':(b.count||0)-(a.count||0),singleMode?'':a.known?a.sum:'',b.known?b.sum:'',b.known||0])}
 const meta=[['Параметр','Значение'],['Текущий',current.file],['Предыдущий',singleMode?'—':previous.file],['Демо',current.demo?'Да':'Нет'],['Фильтр долга',Number($('#minAmt').value)||0],['Дата смерти',$('#deathFilter').value],['Цессии',[...cessionSelected].join('; ')],['Дубли исключены из сравнения',analysis.skipped],['Предупреждения',rawWarnings||'—']];
 const sheets=[{name:'Блоки',rows:summary},{name:'Параметры',rows:meta}];
 if(!singleMode){const changes=[['ID договора','Откуда','Куда','Категория']];for(const r of allChangeRows())changes.push([r.id,r.from,r.to,r.kind]);sheets.push({name:'Изменения',rows:changes})}
 await W.exportXlsx(sheets,'NEON_FLOW_отчёт.xlsx');setStatus('Отчёт Excel сформирован');
 }catch(e){setStatus('Ошибка отчёта: '+e.message)}finally{button.disabled=false}
}
function drawMinimap(){
 const el=$('#minimap');if(!el)return;el.replaceChildren();if(!Object.keys(viewPositions).length)return;
 const sz=worldSize,ns='http://www.w3.org/2000/svg';el.setAttribute('viewBox','0 0 '+sz.w+' '+sz.h);
 for(const [id,p] of Object.entries(viewPositions)){const r=document.createElementNS(ns,'rect');r.setAttribute('x',p.x-CARD_W/2);r.setAttribute('y',p.y);r.setAttribute('width',CARD_W);r.setAttribute('height',CARD_H);r.setAttribute('rx','16');r.setAttribute('class','mini-node');el.appendChild(r)}
 const v=document.createElementNS(ns,'rect');v.id='minimapView';v.setAttribute('class','mini-view');el.appendChild(v);updateMinimapViewport();
}
function updateMinimapViewport(){const v=$('#minimapView');if(!v)return;v.setAttribute('x',String(board.scrollLeft/scale));v.setAttribute('y',String(board.scrollTop/scale));v.setAttribute('width',String(board.clientWidth/scale));v.setAttribute('height',String(board.clientHeight/scale))}
function restoreLayout(){layoutKey='neon-layout-v4:'+String(current?.rulesName||'default');try{localLayout=JSON.parse(localStorage.getItem(layoutKey)||'{}')}catch{localLayout={}}try{lockedPositions=JSON.parse(localStorage.getItem('neon-layout-v4:locked-placements')||'{}');if(!lockedPositions||typeof lockedPositions!=='object'||Array.isArray(lockedPositions))lockedPositions={}}catch{lockedPositions={}}}
function canMoveCard(id){return viewEdit&&display==='graph'&&placementIds.has(id)&&!linkMode}
function startCardMove(e,id){
 if(!canMoveCard(id)||e.button!==0)return;e.stopPropagation();e.preventDefault();const p=viewPositions[id];if(!p)return;layoutDrag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,px:p.x,py:p.y};try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
}
window.addEventListener('pointermove',e=>{if(!layoutDrag||layoutDrag.pointer!==e.pointerId||!canMoveCard(layoutDrag.id))return;const m=layoutDrag,p={x:Math.max(CARD_W/2+BOARD_MARGIN,m.px+(e.clientX-m.x)/scale),y:Math.max(BOARD_MARGIN,m.py+(e.clientY-m.y)/scale)};viewPositions[m.id]=p;const next=calcSize(viewPositions);if(next.w>worldSize.w||next.h>worldSize.h){worldSize={w:Math.max(next.w,worldSize.w),h:Math.max(next.h,worldSize.h)};canvas.style.width=worldSize.w+'px';canvas.style.height=worldSize.h+'px';svg.setAttribute('width',worldSize.w);svg.setAttribute('height',worldSize.h);svg.setAttribute('viewBox','0 0 '+worldSize.w+' '+worldSize.h);setScale(scale)}const el=$$('.node').find(n=>n.dataset.id===m.id);if(el){el.style.left=p.x+'px';el.style.top=p.y+'px'}svg.querySelectorAll('.direction-defs,.base-edge').forEach(x=>x.remove());addStructuralEdges();drawDraftEdges();highlight()});
function overlapsCard(id,p,positions){return Object.entries(positions).some(([other,q])=>other!==id&&Math.abs(q.x-p.x)<CARD_W+8&&Math.abs(q.y-p.y)<CARD_H+8)}
function finishCardMove(e){if(!layoutDrag||layoutDrag.pointer!==e.pointerId)return;const m=layoutDrag,id=m.id;layoutDrag=null;if(!canMoveCard(id))return;const p=viewPositions[id];if(e.type==='pointercancel'||overlapsCard(id,p,viewPositions)){placementDraft[id]={x:m.px,y:m.py};setStatus('Перемещение отменено: оставьте свободное место между карточками.')}else placementDraft[id]={x:p.x,y:p.y};renderDiagram(false)}
window.addEventListener('pointerup',finishCardMove);window.addEventListener('pointercancel',finishCardMove);
function updatePlacementUI(){document.body.classList.toggle('layout-edit',viewEdit);$('#placementControls').hidden=!viewEdit;$('#placementCount').textContent=placementIds.size+' новых блоков · перетащите выделенные карточки; остальные закреплены'}
function cancelPlacement(redraw=true){if(!viewEdit)return;viewEdit=false;placementIds.clear();placementDraft={};layoutDrag=null;updatePlacementUI();if(redraw){renderDiagram(false);setStatus('Размещение отменено. Все блоки закреплены.')}}
function beginPlacement(ids){
 const previews=collectDraftNodes(rulesEditor.draftConfig(),new Set(nodeIds));
 const fresh=ids.filter(id=>previews.has(id)||(current?.map?.[id]!=null&&byId[id]));if(!fresh.length)return;
 cancelPlacement(false);spotlightOn=false;linkMode=false;linkFrom=null;for(const id of fresh)if(!previews.has(id)){delete lockedPositions[id];for(const key of Object.keys(localLayout))if(localLayout[key]&&typeof localLayout[key]==='object')delete localLayout[key][id]}
 if(branch!=='all'){branch='all';$('#branchMobile').value='all';setBranchButtons();syncFlows()}
 mapView='count';$('#mapView').value='count';document.body.dataset.mapview='count';setMode('graph');placementIds=new Set(fresh);placementDraft={};viewEdit=true;if(byId[fresh[0]])selected=fresh[0];updatePlacementUI();$('#inspector').classList.remove('open');renderDiagram(false);
 const p=viewPositions[fresh[0]];if(p){setScale(Math.max(.65,Math.min(1,scale)));board.scrollLeft=Math.max(0,p.x*scale-board.clientWidth/2);board.scrollTop=Math.max(0,(p.y+CARD_H/2)*scale-board.clientHeight/2)}
 setStatus('Разместите новый блок и нажмите «Закрепить новые блоки». Числа реестра не изменены.')
}
function confirmPlacement(){if(!viewEdit||layoutDrag)return;const next={...lockedPositions};for(const id of placementIds){const p=viewPositions[id];if(!p||overlapsCard(id,p,viewPositions)){setStatus('Новый блок перекрывает соседний. Переместите его в свободное место.');return}next[id]={x:p.x,y:p.y}}try{localStorage.setItem('neon-layout-v4:locked-placements',JSON.stringify(next))}catch{setStatus('Не удалось сохранить расположение. Освободите место в хранилище браузера.');return}const isDraft=[...placementIds].some(id=>draftNodes.has(id));lockedPositions=next;cancelPlacement(false);renderDiagram(false);setStatus(isDraft?'Черновик закреплён. Нажмите на него, чтобы настроить правила и связи.':'Новые блоки закреплены. Перемещение карточек запрещено.')}

let viewTimer=null;function saveViewSoon(){if(!prefs.restore||!current||current.empty)return;clearTimeout(viewTimer);viewTimer=setTimeout(()=>{prefs.view={scale,left:board.scrollLeft,top:board.scrollTop,branch,display,minAmt:$('#minAmt').value,death:$('#deathFilter').value,cessions:[...cessionSelected]};W.savePrefs()},180)}
function applyPrefs(){
 $('#perfMode').value=prefs.performance==='motion'?'motion':'fast';$('#autoHistoryToggle').checked=!!prefs.autoHistory;$('#chainToggle').checked=!!prefs.chain;document.body.dataset.theme=prefs.theme;document.body.classList.toggle('show-codes',prefs.codes);$('#themeSelect').value=prefs.theme;$('#codesToggle').checked=prefs.codes;$('#minimapToggle').checked=prefs.minimap;$('#restoreViewToggle').checked=prefs.restore;$('#minimapBox').hidden=!prefs.minimap;liveLinks=prefs.live;W.savePrefs()
}
function openData(){updateDataSummary();$('#dataAdvanced').open=false;if(!$('#dataDialog').open)$('#dataDialog').showModal()}
$('#dataBtn').addEventListener('click',openData);$('#welcomeData').addEventListener('click',()=>openRaw());$('#welcomeDemo').addEventListener('click',turnDemo);
$$('[data-workspace=funnel]').forEach(b=>b.addEventListener('click',()=>setMode('vertical')));
let newBlockBusy=false;
async function openQuickBlock(parent=selected){
 if(newBlockBusy)return;
 if(viewEdit)cancelPlacement();
 const dlg=$('#newBlockDialog'),name=$('#newBlockName'),pick=$('#newBlockParent'),status=$('#newBlockStatus'),create=$('#newBlockCreate');
 name.value='';pick.replaceChildren();pick.disabled=true;create.disabled=true;status.textContent='Загружаю список блоков…';status.className='';if(!dlg.open)dlg.showModal();
 newBlockBusy=true;$('#newBlockClose').disabled=true;
 try{const parents=await rulesEditor.quickParents();for(const n of parents){const o=document.createElement('option');o.value=n.id;o.textContent=n.name+' ['+n.id+']';pick.appendChild(o)}if(parents.some(n=>n.id===parent))pick.value=parent;else if(parents.some(n=>n.id==='dead'))pick.value='dead';status.textContent='';pick.disabled=false;create.disabled=!parents.length;name.focus()}
 catch(e){status.textContent=e.message;status.className='new-block-error'}
 finally{newBlockBusy=false;$('#newBlockClose').disabled=false}
}
$('#newBlockBtn').addEventListener('click',()=>{$('#settingsDialog').close();openQuickBlock()});
$('#newBlockClose').addEventListener('click',()=>{if(!newBlockBusy)$('#newBlockDialog').close()});
$('#newBlockDialog').addEventListener('cancel',e=>{if(newBlockBusy)e.preventDefault()});
$('#newBlockForm').addEventListener('submit',async e=>{
 e.preventDefault();if(newBlockBusy)return;const status=$('#newBlockStatus'),create=$('#newBlockCreate');newBlockBusy=true;create.disabled=true;$('#newBlockClose').disabled=true;status.className='';status.textContent='Создаю черновик…';
 try{const result=await rulesEditor.quickCreate($('#newBlockName').value,$('#newBlockParent').value);$('#newBlockDialog').close();beginPlacement([result.id]);if(!result.saved)setStatus('Черновик создан в этой вкладке; локальное сохранение недоступно.')}
 catch(e){status.textContent=e.message;status.className='new-block-error'}
 finally{newBlockBusy=false;create.disabled=false;$('#newBlockClose').disabled=false}
});
$('#draftCountBtn').addEventListener('click',()=>{setMode('graph');const id=draftNodes.keys().next().value,p=viewPositions[id];if(!p)return;setScale(Math.max(.65,Math.min(1,scale)));board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth/2),top:Math.max(0,p.y*scale-board.clientHeight/2),behavior:'smooth'})});
const rulesEditor=window.FlowRules.create({
 requestAdd:openQuickBlock,onDraft:()=>{if(analysis)renderDiagram(false)},isDraft:id=>!nodeMap.has(id),place:id=>beginPlacement([id]),
 context:()=>({key:current?.empty||current?.demo?'baseline':String(current?.ver||current?.file||'snapshot'),config:current?.rulesConfig||null,columns:current?.rulesColumns||[],name:current?.rulesName||'',legacy:!!current&&!current.empty&&!current.demo&&!current.rulesConfig}),
 apply:(config)=>{
  rawDraft={config,name:'Локальные правила · '+new Date().toLocaleString('ru-RU'),placementIds:Object.keys(config).filter(id=>!id.startsWith('__')&&!byId[id])};
  const matching=lastRaw&&lastRaw.ver===current?.ver&&$('#rawCurrent').files[0]===lastRaw.cur&&($('#rawPrevious').files[0]||undefined)===(lastRaw.prev||undefined);
  if(!matching){resetRawRegistry('rawCurrent');resetRawRegistry('rawPrevious');$('#rawCurrentDate').value='';$('#rawPreviousDate').value=''}
  rawBaseline=matching?lastRaw.baseline||null:null;rawCompareRequested=false;
  $('#rawUseBaseline').checked=!!rawBaseline;$('#rawUseDraft').checked=true;
  $('#rawTitle').textContent='Пересчёт по новым правилам';$('#rawRulesDetails').open=false;$('#rawPreviousDetails').open=!!rawBaseline||!!$('#rawPrevious').files[0];
  rawDialog.showModal();refreshRaw();
  rawInfo.textContent=matching&&rawBaseline?'Предыдущий снимок рассчитан по прежним правилам. Для пересчёта обоих реестров выберите предыдущий исходный файл.':matching?'Правки сохранены локально. Пересчёт исходных реестров использует одинаковые правила.':'Правки сохранены. Выберите исходный реестр для пересчёта; прежние цифры пока не изменены.';
  if(matching&&!rawBaseline)rawRun.click();
 }
});
$('#rulesBtn').addEventListener('click',()=>{$('#settingsDialog').close();rulesEditor.open(selected)});
$('#filtersBtn').addEventListener('click',()=>{paintCessions();$('#filtersDialog').showModal()});$('#cessionSearch').addEventListener('input',paintCessions);$('#filtersApply').addEventListener('click',()=>{$('#filtersDialog').close();recompute().catch(e=>setStatus('Фильтры не рассчитаны: '+e.message));saveViewSoon()});$('#filtersReset').addEventListener('click',()=>{$('#minAmt').value='';$('#deathFilter').value='all';cessionSelected.clear();paintCessions();recompute().catch(e=>setStatus('Фильтры не рассчитаны: '+e.message));saveViewSoon()});
$('#settingsBtn').addEventListener('click',()=>$('#settingsDialog').showModal());$('#themeSelect').addEventListener('change',e=>{prefs.theme=e.target.value;applyPrefs()});$('#codesToggle').addEventListener('change',e=>{prefs.codes=e.target.checked;applyPrefs()});$('#minimapToggle').addEventListener('change',e=>{prefs.minimap=e.target.checked;applyPrefs();drawMinimap()});$('#restoreViewToggle').addEventListener('change',e=>{prefs.restore=e.target.checked;if(!prefs.restore)prefs.view=null;applyPrefs()});$('#liveLinksBtn').addEventListener('click',()=>{prefs.live=liveLinks;W.savePrefs()});
$('#collapseBtn').addEventListener('click',()=>{collapsed=!collapsed;$('#collapseBtn').setAttribute('aria-pressed',String(collapsed));$('#collapseBtn').classList.toggle('on',collapsed);highlight()});
$('#branchMobile').addEventListener('change',()=>{$('#collapseBtn').disabled=branch==='all';if(branch==='all'){collapsed=false;$('#collapseBtn').classList.remove('on');$('#collapseBtn').setAttribute('aria-pressed','false');highlight()}});
$('#fullBtn').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('fullscreen-fallback')}});
$('#presentBtn').addEventListener('click',()=>{presentation=!presentation;document.body.classList.toggle('presentation',presentation);$('#presentBtn').textContent=presentation?'Вернуть панели':'На весь экран';if(presentation){$('#inspector').classList.remove('open');requestAnimationFrame(fitAll)}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&presentation){presentation=false;document.body.classList.remove('presentation');$('#presentBtn').textContent='На весь экран'}});
$('#minimap').addEventListener('click',e=>{pauseForManualNavigation();const svg=$('#minimap'),r=svg.getBoundingClientRect(),sz=worldSize,ratio=Math.min(r.width/sz.w,r.height/sz.h);if(!ratio)return;const x=(e.clientX-r.left-(r.width-sz.w*ratio)/2)/ratio,y=(e.clientY-r.top-(r.height-sz.h*ratio)/2)/ratio;board.scrollLeft=x*scale-board.clientWidth/2;board.scrollTop=y*scale-board.clientHeight/2});
board.addEventListener('scroll',()=>{updateMinimapViewport();saveViewSoon()});
$('#historyBtn').addEventListener('click',openHistory);$('#historyOpen').addEventListener('click',async()=>{try{const after=await W.get($('#historyAfter').value),before=$('#historyBefore').value?await W.get($('#historyBefore').value):null;if(!after)throw Error('Выберите текущий снимок');await acceptSnapshots(after.snapshot,before&&before.id!==after.id?before.snapshot:null,'Локальная история');$('#historyDialog').close()}catch(e){$('#historyStatus').textContent=e.message}});
$('#saveSnapBtn').addEventListener('click',async()=>{const btn=$('#saveSnapBtn');if(!realData())return;btn.disabled=true;try{await saveHistorySnapshot(current);await openHistory();$('#historyStatus').textContent='Текущий реестр сохранён в этом браузере. '+current.file}catch(e){$('#historyStatus').textContent='Ошибка: '+e.message}finally{btn.disabled=!realData()}});
function refreshHistoryPreference(){
 const btn=$('#historySettings');btn.textContent='Автосохранение: '+(prefs.autoHistory?'включено':'выключено');btn.setAttribute('aria-pressed',String(!!prefs.autoHistory));$('#autoHistoryToggle').checked=!!prefs.autoHistory;
}
$('#historySettings').addEventListener('click',()=>{if(!prefs.autoHistory&&!confirm('Автоматически сохранять снимки с внутренними ID, суммами и датами в этом браузере? Включайте только в разрешённом контуре.'))return;prefs.autoHistory=!prefs.autoHistory;refreshHistoryPreference();W.savePrefs()});
$('#downloadSnapBtn').addEventListener('click',()=>{if(realData()){const snap=W.cleanSnapshot(current);if(!singleMode)snap.previous=W.cleanSnapshot(previous);W.download(new Blob([JSON.stringify(snap)],{type:'application/json'}),'NEON_FLOW_снимок.json')}});
$('#reportBtn').addEventListener('click',report);
$('#idCheckBtn').addEventListener('click',()=>{$('#dataDialog').close();$('#idsDialog').showModal()});$('#idRun').addEventListener('click',()=>{const rows=[];for(const id of new Set($('#idText').value.split(/[;\r\n\t]+/).map(cleanID).filter(Boolean))){const i=current.idx.get(id);rows.push({id,from:'—',to:i==null?'—':membership(current,i).filter(code=>code==='root'||current.own?.[code]).join('; '),kind:i==null?'Не найден':current.duplicate.has(id)?'Дублируется ID; показана первая строка':'Найден'})}$('#idsDialog').close();openRows('Проверка ID','Проверка по текущему снимку, без фильтров.',rows)});
$('#placementSave').addEventListener('click',confirmPlacement);$('#placementCancel').addEventListener('click',()=>cancelPlacement());
function startEmpty(){
 setSchema();const map={},sets={},own={},labels={},sig={};for(const n of nodes){map[n.id]=n.id;sets[n.id]='';own[n.id]=1;labels[n.id]=n.t;sig[n.id]='empty'}
 const s={v:1,n:0,ids:[],map,sets,own,labels,sig,file:'Реестр не загружен',amt:[],dd:[],empty:true};
 singleMode=true;current=prepareSnapshot(s);previous=current;applyPrefs();restoreLayout();syncCompareControls();setModeButtons();recompute(true);$('#welcome').hidden=false;
}

let linkMode=false,linkFrom=null,computeJob=0,flowMetric='count',flowLimit=0,changedOnly=false,historyEntries=[],diagnosticRows=[],agingRows=[];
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
function saveHistorySnapshot(s){const prepared=s.bitsets?s:prepareSnapshot(s),counts={},debts={};for(const id of Object.keys(prepared.bitsets)){if(id!=='root'&&!prepared.own?.[id])continue;const stat=W.blockStats(prepared,id,null);counts[id]=stat.count;debts[id]={sum:stat.known?stat.sum:null,known:stat.known,count:stat.count}}return W.save(prepared,counts,debts)}
async function autoSaveHistory(cur,prev){if(!prefs.autoHistory||!cur||cur.demo||cur.empty)return;try{if(prev?.observedAt&&!prev.demo&&!prev.empty)await saveHistorySnapshot(prev);await saveHistorySnapshot(cur)}catch(e){setStatus('Расчёт завершён, но история не сохранена: '+e.message)}}
function closeData(){if($('#dataDialog').open)$('#dataDialog').close()}
$('#diagnoseBtn').addEventListener('click',async()=>{
 if(!current||current.empty)return;closeData();const dialog=$('#diagnosticDialog');if(!dialog.open)dialog.showModal();
 $('#diagnosticStatus').textContent='Проверяю в фоновом потоке…';$('#diagnosticRows').replaceChildren();$('#diagnosticExport').disabled=true;
 const job=computeJob;await checkAttention();if(job!==computeJob)return;
 if(!attentionChecked){$('#diagnosticStatus').textContent=attentionError||'Проверку не удалось выполнить.';return}
 diagnosticRows=attentionDiagnostics;tableRows($('#diagnosticRows'),diagnosticRows,['type','code',r=>r.count==null?'—':fmt(r.count),'note']);
 $('#diagnosticStatus').textContent='Проверок / замечаний: '+fmt(diagnosticRows.length)+'. Пересечения и разница строк/ID не обязательно ошибки.';$('#diagnosticExport').disabled=false;
});
$('#diagnosticExport').addEventListener('click',()=>exportTable('Диагностика.xlsx',['Проверка','Блок','Количество','Пояснение'],diagnosticRows.map(r=>[r.type,r.code,r.count??'',r.note])).catch(e=>$('#diagnosticStatus').textContent=e.message));
function openContract(id=''){closeData();if(!$('#contractDialog').open)$('#contractDialog').showModal();$('#contractId').value=id;$('#contractTimeline').replaceChildren();$('#contractStatus').textContent='История по локальным снимкам, без восстановления неизвестных промежуточных событий.';if(id)$('#contractRun').click()}
$('#contractHistoryBtn').addEventListener('click',()=>openContract());
$('#contractRun').addEventListener('click',async()=>{const id=cleanID($('#contractId').value);if(!id||!current||current.empty){$('#contractStatus').textContent='Введите ID и загрузите реестр.';return}$('#contractRun').disabled=true;$('#contractStatus').textContent='Читаю историю…';try{const records=await runAnalysis('timeline',{current:W.cleanSnapshot(current),previous:!singleMode&&previous.observedAt?W.cleanSnapshot(previous):null,id}),box=$('#contractTimeline');box.replaceChildren();const seen=new Set();for(const r of records){const k=JSON.stringify(r);if(seen.has(k))continue;seen.add(k);const row=document.createElement('div');row.className='history-event';const title=document.createElement('strong');title.textContent=(r.at?new Date(r.at).toLocaleString('ru-RU'):'Дата неизвестна')+' · '+r.file;const p=document.createElement('p');p.textContent=r.duplicate?'Дубли ID — состав не определён':!r.exists?'Нет в снимке':r.blocks.map(b=>b.name+' ['+b.id+']').join(' · ');const amount=document.createElement('span');amount.textContent=r.amount==null?'Сумма неизвестна':fmt(r.amount)+' ₽';row.append(title,p,amount);box.appendChild(row)}$('#contractStatus').textContent='ID '+id+' · '+seen.size+' наблюдений. Смена правил может менять принадлежность без фактической работы.'}catch(e){$('#contractStatus').textContent=e.message}finally{$('#contractRun').disabled=false}});
async function openAging(code){$('#agingDialog').showModal();$('#agingStatus').textContent='Проверяю сохранённые снимки…';$('#agingBuckets').replaceChildren();$('#agingExport').disabled=true;try{const r=await runAnalysis('aging',{current:W.cleanSnapshot(current),code,opts:filterOptions()});agingRows=r.rows;$('#agingStatus').textContent=(byId[code]?.t||code)+' · '+r.used+' предыдущих сопоставимых снимков. Дни между первой и последней непрерывной фиксацией; это не точный срок нахождения. Дубли исключены.';for(const [name,min,max] of [['Только текущий снимок',-1,-1],['До 7 дней',0,7],['8–14 дней',8,14],['15–30 дней',15,30],['31–60 дней',31,60],['Более 60 дней',61,Infinity]]){const group=r.rows.filter(x=>min<0?x.observations===1:x.observations>1&&x.days>=min&&x.days<=max),b=document.createElement('button');b.className='distribution-row';b.textContent=name+' · '+fmt(group.length);b.addEventListener('click',()=>{$('#agingDialog').close();openRows(name,'Период между наблюдениями; не фактическая дата начала этапа.',group.map(x=>({id:x.id,from:code,to:code,kind:x.observations===1?'Стаж неизвестен':x.days+' дней / '+x.observations+' снимков',amount:x.amount})))});$('#agingBuckets').appendChild(b)}$('#agingExport').disabled=false}catch(e){$('#agingStatus').textContent=e.message}}
$('#agingExport').addEventListener('click',()=>exportTable('Контроль застоя.xlsx',['ID','Дней наблюдения','Снимков','Сумма'],agingRows.map(r=>[r.id,r.observations>1?r.days:'Неизвестно',r.observations,r.amount??''])).catch(e=>$('#agingStatus').textContent=e.message));
function confirmPreview(rows){return new Promise(resolve=>{const dlg=$('#previewDialog'),changed=rows.filter(r=>r.added||r.removed||r.ruleChanged||r.before!==r.after);tableRows($('#previewRows'),changed,[r=>r.name+' ['+r.id+']',r=>r.before??'—',r=>r.after??'—',r=>'+'+fmt(r.added)+' / −'+fmt(r.removed),r=>(r.beforeDebt==null?'—':fmt(Math.round(r.beforeDebt)))+' / '+(r.afterDebt==null?'—':fmt(Math.round(r.afterDebt)))]);$('#previewStatus').textContent='Затронуто блоков: '+changed.length+'. Суммы только по известным значениям, строки разных блоков могут пересекаться.';let result=false;$('#previewConfirm').onclick=()=>{result=true;dlg.close()};$('#previewReject').onclick=()=>dlg.close();dlg.addEventListener('close',()=>resolve(result),{once:true});dlg.showModal()})}
function drawPeriod(){const from=$('#historyStart').value,to=$('#historyEnd').value,metric=$('#historyMetric').value,other=$('#historyOther').value,entries=historyEntries.filter(e=>{const day=String(e.at).slice(0,10);return (!from||day>=from)&&(!to||day<=to)});const box=$('#historyChart');box.replaceChildren();const ids=[selected,...(other?[other]:[])],get=(e,id)=>metric==='debt'?e.debts?.[id]?.sum:e.counts?.[id],values=entries.flatMap(e=>ids.map(id=>get(e,id))).filter(Number.isFinite);$('#historyChartTitle').textContent='Динамика · '+(metric==='debt'?'долг':'строки');if(!values.length){box.textContent='Нет данных за период. Для старых снимков суммы могли не сохраняться.';return}const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 160');const min=Math.min(...values),max=Math.max(...values);ids.forEach((id,j)=>{let prev=null;entries.forEach((e,i)=>{const v=get(e,id);if(!Number.isFinite(v)){prev=null;return}const x=30+i*540/Math.max(1,entries.length-1),y=130-(v-min)/Math.max(1,max-min)*100;const c=document.createElementNS(ns,'circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',4);c.setAttribute('fill',j?'#d5b17d':'#8ab7da');const t=document.createElementNS(ns,'title');t.textContent=String(e.at)+' · '+fmt(Math.round(v));c.appendChild(t);if(prev){const l=document.createElementNS(ns,'line');for(const [k,val] of Object.entries({x1:prev.x,y1:prev.y,x2:x,y2:y,stroke:j?'#d5b17d':'#8ab7da','stroke-width':2}))l.setAttribute(k,val);svg.appendChild(l)}svg.appendChild(c);prev={x,y}})});box.appendChild(svg);for(const id of ids){const p=document.createElement('p'),vals=entries.map(e=>get(e,id)).filter(Number.isFinite);p.textContent=(byId[id]?.t||id)+': '+(vals.length?fmt(Math.round(vals[0]))+' → '+fmt(Math.round(vals.at(-1)))+' · изменение '+fmt(Math.round(vals.at(-1)-vals[0])):'нет данных');box.appendChild(p)}}
for(const id of ['historyStart','historyEnd','historyMetric','historyOther'])$('#'+id).addEventListener('change',drawPeriod);
$('#flowMetric').addEventListener('change',e=>{flowMetric=e.target.value;showFlow()});$('#flowLimit').addEventListener('change',e=>{flowLimit=Number(e.target.value);showFlow()});$('#changedOnly').addEventListener('click',()=>{changedOnly=!changedOnly;$('#changedOnly').setAttribute('aria-pressed',String(changedOnly));$('#changedOnly').classList.toggle('on',changedOnly);highlight()});
$('#linkModeBtn').addEventListener('click',()=>{if(current.empty){setStatus('Сначала загрузите реестр или демо.');return}$('#settingsDialog').close();cancelPlacement();if(spotlightOn)setSpotlight(false);if(display!=='graph')setMode('graph');linkMode=true;linkFrom=null;highlight();setStatus('Создание связи: нажмите исходный блок, затем блок назначения. Esc — отмена.')});window.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&linkMode){linkMode=false;linkFrom=null;highlight();setStatus('Создание связи отменено.')}else if(ev.key==='Escape'&&viewEdit&&!document.querySelector('dialog[open]'))cancelPlacement()});
$('#autoHistoryToggle').addEventListener('change',e=>{prefs.autoHistory=e.target.checked;refreshHistoryPreference();W.savePrefs()});$('#chainToggle').addEventListener('change',e=>{prefs.chain=e.target.checked;W.savePrefs();highlight()});
$('#backupBtn').addEventListener('click',()=>{const settings={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k==='neon-workspace-v4'||k.startsWith('neon-layout-v4:')||k.startsWith('neon-rules-v44-'))settings[k]=localStorage.getItem(k)}W.download(new Blob([JSON.stringify({type:'neon-settings-v1',settings},null,2)],{type:'application/json'}),'NEON_настройки.json')});
$('#restoreBackupBtn').addEventListener('click',()=>$('#backupFile').click());$('#backupFile').addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;const data=JSON.parse(await f.text());if(data.type!=='neon-settings-v1'||!data.settings||typeof data.settings!=='object')throw Error('Неверный формат');const pairs=Object.entries(data.settings);if(pairs.some(([k,v])=>!(k==='neon-workspace-v4'||k.startsWith('neon-layout-v4:')||k.startsWith('neon-rules-v44-'))||typeof v!=='string'))throw Error('Недопустимые параметры');if(!confirm('Восстановить локальные настройки? После этого перезагрузите страницу.'))return;for(const [k,v] of pairs)localStorage.setItem(k,v);$('#backupStatus').textContent='Настройки восстановлены. Перезагрузите страницу для применения.'}catch(err){$('#backupStatus').textContent=err.message}finally{e.target.value=''}});

let mapView='count',attentionOpen=false,attentionMap=new Map(),detailAll=[],detailFiltered=[],detailPage=0,detailTimer=null,detailSize=100,menu=null;
function compactMoney(n){const v=Math.abs(n),unit=v>=1e9?[1e9,' млрд']:v>=1e6?[1e6,' млн']:v>=1e3?[1e3,' тыс.']:[1,''];return (n/unit[0]).toLocaleString('ru-RU',{maximumFractionDigits:unit[0]===1?0:1})+unit[1]}
let attentionDiagnostics=[],attentionPromise=null,attentionAbort=null,attentionChecking=false,attentionChecked=false,attentionError='';
function rebuildAttention(){
 attentionMap=new Map();if(!current||current.empty||!analysis){$('#attentionBtn').textContent='Внимание';$('#attentionBtn').disabled=true;return}
 const add=(id,label,count,kind)=>{if(!attentionMap.has(id))attentionMap.set(id,[]);attentionMap.get(id).push({label,count,kind})};
 for(const n of nodes){const id=n.id,s=currentStats[id]||{},old=analysis.beforeCount[id]||0,now=analysis.afterCount[id]||0;
 if(s.noRule)continue;
 if(!singleMode&&id!=='root'&&old>=20&&Math.abs(now-old)/old>=.30)add(id,'Изменение ≥ 30%',now-old,'delta');
 if(!singleMode)for(const [key,label] of [['other','Неоднозначный маршрут'],['rules','Изменены правила'],['filter','Изменён фильтр']]){const count=comparisonCounts.get(key)?.get(id)||0;if(count)add(id,label,count,key)}
 if(s.count>s.known&&Array.isArray(current.amt))add(id,'Неизвестная сумма',s.count-s.known,'amount');
 }
 for(const d of attentionDiagnostics){if(!byId[d.code]||!d.count)continue;if(d.type==='Не попали в дочерние')add(d.code,'Не прошли дальше',d.count,'lost');if(d.type==='Пересечение дочерних')add(d.code,'Пересечение дочерних',d.count,'overlap')}
 $('#attentionBtn').disabled=false;$('#attentionBtn').textContent='Внимание'+(attentionMap.size?' · '+fmt(attentionMap.size):'');$('#attentionBtn').classList.toggle('on',attentionOpen||mapView==='attention');
}
function focusBlock(id){if(!byId[id])return;const p=viewPositions[id];if(!p)return;if(branch!=='all'&&branchOf(id)!==branch&&!['root','dead'].includes(id)){branch='all';$('#branchMobile').value='all';setBranchButtons();syncFlows()}setScale(Math.min(1.2,Math.max(.8,scale)));board.scrollTo({left:Math.max(0,p.x*scale-board.clientWidth*.5),top:Math.max(0,(p.y+CARD_H/2)*scale-board.clientHeight*.45),behavior:'smooth'});chooseNode(id,true)}
function renderAttention(){
 const root=$('#inspectorBody');root.replaceChildren();$('#inspectorLabel').textContent='Зоны внимания';
 const info=document.createElement('div');info.className='info';info.textContent=attentionMap.size?attentionMap.size+' блоков с признаками для проверки. Это не автоматически ошибки. Застой проверяется по истории. Распределение проверяется автоматически в фоне.':'По текущим быстрым проверкам замечаний нет. Это не заменяет полную диагностику.';root.appendChild(info);const check=document.createElement('button');check.className='btn';check.textContent=attentionChecking?'Проверяю дочерние блоки…':attentionChecked?'Дочерние блоки проверены':'Проверить распределение по блокам';check.disabled=attentionChecking||attentionChecked;check.addEventListener('click',checkAttention);root.appendChild(check);if(attentionError){const p=document.createElement('p');p.className='attention-note';p.textContent=attentionError;root.appendChild(p)}
 for(const [id,issues] of attentionMap){const n=byId[id],b=document.createElement('button');b.className='attention-item';const title=document.createElement('strong');title.textContent=n?.t||id;b.appendChild(title);for(const r of issues){const p=document.createElement('small');p.textContent=r.label+(r.count==null?'':' · '+(r.kind==='delta'&&r.count>0?'+':'')+fmt(r.count));b.appendChild(p)}b.addEventListener('click',()=>{attentionOpen=false;focusBlock(id)});root.appendChild(b)}
 const diag=document.createElement('button');diag.className='btn';diag.textContent='Полная диагностика';diag.addEventListener('click',()=>$('#diagnoseBtn').click());root.appendChild(diag)
}
function updateQualityStatus(){
 const chip=$('#qualityBtn'),label=$('#dataQualityStatus'),summary=label.closest('.quality-summary');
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
 chip.textContent=short;chip.dataset.state=state;label.textContent=msg;summary.dataset.state=state;
 $('#registryAuditBtn').disabled=!!current?.empty;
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
 const old=root.querySelector('.block-tools');if(old){const controls=document.createElement('div');controls.className='quick-actions';const title=document.createElement('h3');title.textContent='Что делать';controls.appendChild(title);
 const actions=[['data-members','Договоры'],['data-distribution','Распределение'],['data-aging','Проверить застой'],['data-export-block','Excel'],['data-block-history','Динамика'],['data-edit-rules','Правила']];
 for(const [attr,label] of actions){const b=old.querySelector('['+attr+']');if(b){b.textContent=label;controls.appendChild(b)}}
 const head=root.querySelector('.selected-block');if(head){const visual=document.createElement('div');visual.className='visual-actions';for(const [label,fn] of [[spotlightOn?'Снять фокус':'Фокус на блоке',()=>setSpotlight(!spotlightOn,id)],['Цвет блока',()=>openBlockColor(id)]]){const b=document.createElement('button');b.className='btn';b.textContent=label;b.addEventListener('click',fn);visual.appendChild(b)}head.appendChild(visual);const s=document.createElement('div');s.className='quick-total';s.textContent=stat.noRule?'Не рассчитан':fmt(stat.count||0)+' строк'+(stat.known?' · '+compactMoney(stat.sum)+' ₽'+(stat.known<stat.count?'*':''):'');head.appendChild(s);head.after(controls)}else root.prepend(controls);
 const detail=document.createElement('details');detail.className='technical-info';const summary=document.createElement('summary');summary.textContent='Состав и пояснения';detail.appendChild(summary);old.before(detail);detail.appendChild(old)
 }
 if(issues.length){const p=document.createElement('div');p.className='attention-note';p.textContent='Проверить: '+issues.map(r=>r.label+(r.count==null?'':' ('+fmt(r.count)+')')).join(' · ');const controls=root.querySelector('.quick-actions');controls?.after(p);if(issues.some(r=>r.kind==='lost'||r.kind==='overlap')){const b=document.createElement('button');b.className='btn';b.textContent='Открыть распределение и причины';b.addEventListener('click',()=>showDistribution(n));p.appendChild(b)}}
 if(!singleMode){const p=document.createElement('div');p.className='quick-directions';for(const [label,flows] of [['Куда ушли',analysis.flows.filter(f=>f.from===id)],['Откуда пришли',analysis.flows.filter(f=>f.to===id)]]){const section=document.createElement('section');const heading=document.createElement('h3');heading.textContent=label+' · '+fmt(flows.reduce((s,f)=>s+f.count,0));section.appendChild(heading);for(const f of flows.sort((a,b)=>b.count-a.count)){const b=document.createElement('button');b.className='flowrow';const other=f.from===id?f.to:f.from;b.innerHTML='<span>'+esc(byId[other]?.t||other)+'</span><b>'+fmt(f.count)+'</b>';b.addEventListener('click',()=>openFlowDetails(f));section.appendChild(b)}if(!flows.length){const t=document.createElement('small');t.textContent='Нет однозначных переходов';section.appendChild(t)}p.appendChild(section)}const note=root.querySelector('.attention-note')||root.querySelector('.quick-actions');note?.after(p);for(const section of [...root.querySelectorAll('.sect')]){if(section.querySelector('[data-flowkey]')||section.querySelector('h3')?.textContent==='Подтверждённые переходы')section.hidden=true;if(section.querySelector('h3')?.textContent==='Как рассчитано'){const d=document.createElement('details');d.className='technical-info';const s=document.createElement('summary');s.textContent='Как рассчитано';d.appendChild(s);section.before(d);d.appendChild(section)}}}
}
function enrichRow(r){let amount=r.amount;const i=current?.idx?.get(cleanID(r.id));if((amount==null||amount==='')&&i!==undefined&&!current.duplicate.has(cleanID(r.id))&&r.kind!=='ID выбыл из реестра')amount=current.amt?.[i]??'';if((amount==null||amount==='')&&r.kind==='ID выбыл из реестра'){const j=previous?.idx?.get(cleanID(r.id));if(j!==undefined&&!previous.duplicate.has(cleanID(r.id)))amount=previous.amt?.[j]??''}return {...r,amount}}
function refreshDetailRows(){const q=$('#detailSearch').value.trim().toLowerCase(),sort=$('#detailSort').value;detailFiltered=q?detailAll.filter(r=>[r.id,r.from,r.to,r.kind].some(x=>String(x??'').toLowerCase().includes(q))):detailAll;if(sort!=='original'){detailFiltered=detailFiltered.slice();if(sort==='id')detailFiltered.sort((x,y)=>String(x.id).localeCompare(String(y.id),'ru',{numeric:true}));else detailFiltered.sort((x,y)=>Number(enrichRow(y).amount||0)-Number(enrichRow(x).amount||0))}detailPage=0;paintDetailPage()}
function paintDetailPage(){const pages=Math.max(1,Math.ceil(detailFiltered.length/detailSize));detailPage=Math.min(pages-1,Math.max(0,detailPage));const body=$('#detailsRows');body.replaceChildren();const start=detailPage*detailSize;detailFiltered.slice(start,start+detailSize).forEach((raw,i)=>{const r=enrichRow(raw),tr=document.createElement('tr');for(const [col,v] of [start+i+1,r.id,r.from,r.to,r.amount==null||r.amount===''?'—':fmt(Number(r.amount)),r.kind].entries()){const td=document.createElement('td');td.textContent=v??'—';if(col===1&&r.id!=null){const b=document.createElement('button');b.className='id-link';b.textContent=r.id;b.addEventListener('click',()=>{$('#detailsDialog').close();openContract(r.id)});td.replaceChildren(b)}tr.appendChild(td)}body.appendChild(tr)});$('#detailPage').textContent=fmt(detailFiltered.length)+' строк · '+(detailPage+1)+' / '+pages;$('#detailPrev').disabled=detailPage===0;$('#detailNext').disabled=detailPage>=pages-1}
function openBlockMenu(ev,id){menu?.remove();menu=document.createElement('div');menu.className='block-menu';const items=[['Открыть блок',()=>focusBlock(id)],[spotlightOn&&selected===id?'Снять фокус':'Фокус на блоке',()=>setSpotlight(!(spotlightOn&&selected===id),id)],['Цвет блока',()=>openBlockColor(id)],['Договоры',()=>openRows(byId[id].t,'Состав блока по текущей выборке.',blockRowsFor(id))],['Выгрузить Excel',()=>rowExport(blockRowsFor(id),'Блок_'+id+'.xlsx')],['Распределение',()=>{chooseNode(id,true);showDistribution(byId[id])}],['Правила',()=>rulesEditor.open(id)]];for(const [label,fn] of items){const b=document.createElement('button');b.textContent=label;b.addEventListener('click',()=>{menu?.remove();menu=null;fn()});menu.appendChild(b)}document.body.appendChild(menu);menu.style.left=Math.max(4,Math.min(ev.clientX,innerWidth-menu.offsetWidth-4))+'px';menu.style.top=Math.max(4,Math.min(ev.clientY,innerHeight-menu.offsetHeight-4))+'px'}
$('#mapView').addEventListener('change',e=>{mapView=e.target.value;document.body.dataset.mapview=mapView;attentionOpen=false;if(mapView==='debt'){flowMetric='debt';$('#flowMetric').value='debt'}else{flowMetric='count';$('#flowMetric').value='count'}renderDiagram(false)});
$('#attentionBtn').addEventListener('click',()=>{attentionOpen=true;mapView='attention';$('#mapView').value=mapView;document.body.dataset.mapview=mapView;renderDiagram(false);$('#inspector').classList.add('open');checkAttention()});
$('#flowAdvanced').addEventListener('click',()=>{const open=$('#flowOptions').hidden;$('#flowOptions').hidden=!open;$('#flowAdvanced').setAttribute('aria-expanded',String(open))});
$('#detailSearch').addEventListener('input',()=>{clearTimeout(detailTimer);detailTimer=setTimeout(refreshDetailRows,200)});$('#detailSort').addEventListener('change',refreshDetailRows);$('#detailPrev').addEventListener('click',()=>{detailPage--;paintDetailPage()});$('#detailNext').addEventListener('click',()=>{detailPage++;paintDetailPage()});$('#detailsXlsx').addEventListener('click',()=>exportTable('Договоры_выборка.xlsx',['ID','Из блока','В блок','Сумма долга','Категория'],detailFiltered.map(raw=>{const r=enrichRow(raw);return[r.id,r.from,r.to,r.amount??'',r.kind]})).catch(e=>setStatus(e.message)));
$('#perfMode').addEventListener('change',e=>{prefs.performance=e.target.value;W.savePrefs();structureMotionKey='';showFlow()});
$('#pinInspector').addEventListener('click',()=>{prefs.pinInspector=!prefs.pinInspector;$('#pinInspector').setAttribute('aria-pressed',String(prefs.pinInspector));document.body.classList.toggle('inspector-pinned',prefs.pinInspector);W.savePrefs()});
const grip=$('#inspectorGrip');function setPanelWidth(w){w=Math.max(320,Math.min(740,Math.min(innerWidth-20,w)));document.body.style.setProperty('--inspector-width',w+'px');prefs.inspectorWidth=w;W.savePrefs()}
grip.addEventListener('pointerdown',e=>{e.preventDefault();grip.setPointerCapture(e.pointerId)});grip.addEventListener('pointermove',e=>{if(grip.hasPointerCapture(e.pointerId))setPanelWidth($('#inspector').getBoundingClientRect().right-e.clientX)});grip.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setPanelWidth((prefs.inspectorWidth||410)+(e.key==='ArrowLeft'?20:-20))}});
document.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target)){menu.remove();menu=null}});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu){menu.remove();menu=null}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus()}});
document.body.classList.toggle('inspector-pinned',!!prefs.pinInspector);$('#pinInspector').setAttribute('aria-pressed',String(!!prefs.pinInspector));if(prefs.inspectorWidth)document.body.style.setProperty('--inspector-width',prefs.inspectorWidth+'px');

// Optional local AI: only a deliberately constructed aggregate reaches the API.
const AI=window.FlowLocalAI;
let aiConnected=false,aiRunning=null,aiResult=null,aiChatScope=null,aiChatHistory=[],aiChatResetReason='';
const auditCache=new WeakMap();
function registryAuditFor(s){if(!s||s.empty||s.demo)return null;if(!auditCache.has(s))auditCache.set(s,RegistryAudit.auditSummary(s));return auditCache.get(s)}
function aiContext(full=false){
 if(!current||current.empty||!analysis||document.body.classList.contains('computing'))return null;
 const f=filterOptions();
 return AI.makeContext({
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
}
function aiSource(context){
 const audit=registryAuditFor(current),prior=singleMode?null:registryAuditFor(previous);
 if(!audit&&!prior&&context.blocks.length===context.blockCount&&context.routes.length===context.routeCount)return null;
 return {full:aiContext(true),profile:RegistryAudit.safeProfile(audit),priorProfile:RegistryAudit.safeProfile(prior),statusChanges:RegistryAudit.compareStatuses(audit,prior)};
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
 $('#auditAsk').disabled=!p||!!aiRunning;$('#auditExport').disabled=!p;$('#auditDiagnostics').disabled=!!current?.empty;
 if(!p){body.append(element('p','audit-brief','Для этого снимка нет профиля исходного Excel. Откройте «Реестры → Загрузить реестр» и рассчитайте исходный реестр.'));if(!dialog.open)dialog.showModal();return}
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
 const tbody=element('tbody');for(const c of p.columns){const tr=element('tr'),td=element('td'),b=element('button','audit-column-btn',c.name||c.code);b.type='button';b.title='Запросить анализ столбца у ИИ';b.addEventListener('click',()=>{$('#registryAuditDialog').close();openAuditAI('Проанализируй столбец '+c.code+': заполненность, типы данных и доступные агрегированные показатели. Что требуется проверить?')});td.append(b);tr.append(td,element('td','',fmt(p.rows-c.empty)),element('td','',fmt(c.empty)),element('td','',String(c.invalid||0)+(c.recognizedRules?' / '+fmt(c.uncovered):'')));tbody.append(tr)}table.append(tbody);scroll.append(table);body.append(scroll);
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
$('#registryAuditBtn').addEventListener('click',()=>{$('#dataDialog').close();if(current&&!current.empty&&!registryAuditFor(current))$('#diagnoseBtn').click();else showRegistryAudit()});
$('#auditDiagnostics').addEventListener('click',()=>{$('#registryAuditDialog').close();$('#diagnoseBtn').click()});
$('#qualityBtn').addEventListener('click',()=>{if(registryAuditFor(current))showRegistryAudit();else $('#diagnoseBtn').click()});
$('#aiAuditBtn').addEventListener('click',showRegistryAudit);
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
 aiChatScope=null;aiChatHistory=[];aiResult=null;aiChatResetReason='Данные или фильтры изменились · начат новый диалог';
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

function aiUpdateScope(){
 aiSyncConversation();if($('#aiPanel').hidden)return;aiMemoryLabel();
 const available=!!current&&!current.empty&&!!analysis&&!document.body.classList.contains('computing');
 $('#aiScope').textContent=available?(current.demo?'Демо':'Рабочие данные')+' · '+(singleMode?'один реестр':'сравнение')+' · '+blockLabel(selected):'Загрузите и рассчитайте реестр или демо';
 $('#aiSend').disabled=!available||!aiConnected||!!aiRunning;
 $('#aiQuestion').disabled=!!aiRunning;
 $('#aiConnect').disabled=!!aiRunning;
 $('#aiAuditBtn').disabled=!registryAuditFor(current)||!!aiRunning;
 $('#aiCancel').hidden=!aiRunning;
 for(const b of $$('[data-ai-prompt]'))b.disabled=!available||!aiConnected||!!aiRunning;
 if(aiResult){const stale=!aiFresh();$('#aiStale').hidden=!stale;$('#aiExport').disabled=stale||!!aiRunning;for(const b of $$('#aiFocusLinks button,#aiFacts button'))b.disabled=stale||!!aiRunning||viewEdit||linkMode;}
}
function aiStatus(text,state){const el=$('#aiStatus');el.textContent=text;el.dataset.state=state;$('#aiConnect').textContent=aiConnected?'Проверить':'Подключить'}
function aiRun(timeout,type='chat'){const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout);aiRunning={c,timer,type};aiUpdateScope();return aiRunning}
function aiDone(run){clearTimeout(run.timer);if(aiRunning===run)aiRunning=null;aiUpdateScope()}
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
function aiClose(){if(aiRunning)aiRunning.c.abort();$('#aiPanel').hidden=true;$('#aiBtn').setAttribute('aria-expanded','false');$('#aiBtn').focus()}
function aiShowBlock(code){
 if(!aiFresh()||!Object.hasOwn(byId,code)||viewEdit||linkMode||aiRunning)return;
 if(!aiDocked())aiClose();if(!singleMode&&display!=='compare')setMode('compare');if(branch!=='all')chooseBranch('all');focusBlock(code);setSpotlight(true,code);
}
function aiShowRoute(from,to){
 if(!aiFresh()||singleMode||viewEdit||linkMode||aiRunning)return;
 const route=analysis.flows.find(r=>r.from===from&&r.to===to);if(!route)return;
 if(!aiDocked())aiClose();if(display!=='compare')setMode('compare');if(branch!=='all')chooseBranch('all');
 flowLimit=0;$('#flowLimit').value='0';focusOnly=false;playing=!motionReduced();setSpotlight(true,to);syncFlows();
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
function renderQueryFacts(c,kind){
 const box=$('#aiQueryFacts'),rows=queryFacts(c);box.replaceChildren();box.hidden=!rows.length;if(!rows.length)return;
 const d=element('details','ai-query-summary');d.open=kind==='audit'||!!c.registryDetails?.length||!!c.routeTotals?.length;d.append(element('summary','','Проверенные данные по запросу'));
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
 aiSyncConversation();const context=aiContext(),question=$('#aiQuestion').value.trim();if(!aiConnected||aiRunning||!context||!question)return;
 const job=computeJob,source=current,capturedAnalysis=analysis;
 // Scope changes reset the conversation; selections within one calculation do not.
 if(!AI.sameScope(aiChatScope,job,source,capturedAnalysis)){aiChatHistory=[];aiChatScope={job,source,analysis:capturedAnalysis}}
 const prior=aiChatHistory.slice();aiChatResetReason='';let run=null;
 try{
  const sourceQuery=aiSource(context);
  run=aiRun(sourceQuery?300000:180000,'chat');$('#aiProgress').textContent=sourceQuery?'Подбираю проверенные показатели для вопроса… На CPU может занять несколько минут.':'Локальный анализ… На CPU может занять несколько минут.';aiStatus('Генерирую ответ…','busy');
  const initial=sourceQuery?AI.enrichContext(context,sourceQuery.full,sourceQuery.profile,sourceQuery.priorProfile,AI.matchPlan(question,sourceQuery.full,sourceQuery.profile),sourceQuery.statusChanges):context;
  aiResult={context:initial,reply:null,question,kind,job,source,analysis:capturedAnalysis};$('#aiQuestion').value='';aiRenderResult();$('#aiResult').scrollIntoView({block:'start',behavior:motionReduced()?'auto':'smooth'});
  const reply=await AI.ask(question,context,run.c.signal,undefined,prior,sourceQuery);
  if(run.c.signal.aborted||!aiFresh()||!AI.sameScope(aiChatScope,job,source,capturedAnalysis))throw Error('Отменено');
  aiResult.context=reply.context||context;aiResult.reply=reply;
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
  {name:'Блоки',rows:[c.blockColumns,...c.blocks.map(r=>r.map((v,i)=>i===11?v.map(a=>a.join(': ')).join('; '):v===null?'':typeof v==='boolean'?(v?'Да':'Нет'):v))]},
  {name:'Переходы',rows:[['Из блока','В блок','Подтверждено ID'],...c.routes.map(r=>[names.get(r[0]),names.get(r[1]),r[2]])]}
 ],'NEON_FLOW_ИИ_аналитика.xlsx');$('#aiProgress').textContent='Отчёт Excel подготовлен.'}
 catch(e){$('#aiProgress').textContent='Ошибка Excel: '+e.message}finally{aiUpdateScope()}
}
$('#aiNewChat').addEventListener('click',aiNewChat);$('#aiBtn').addEventListener('click',aiOpen);$('#aiClose').addEventListener('click',aiClose);$('#aiConnect').addEventListener('click',aiConnect);
$('#aiForm').addEventListener('submit',e=>{e.preventDefault();aiAsk()});$('#aiQuestion').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!$('#aiSend').disabled&&e.target.value.trim())$('#aiForm').requestSubmit()}});$('#aiCancel').addEventListener('click',()=>aiRunning?.c.abort());$('#aiExport').addEventListener('click',aiDownload);
for(const b of $$('[data-ai-prompt]'))b.addEventListener('click',()=>{$('#aiQuestion').value=b.dataset.aiPrompt;aiAsk(b.dataset.aiKind)});
$('#aiPin').addEventListener('click',aiTogglePin);aiWide.addEventListener('change',aiSyncPin);aiSyncPin();
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#aiPanel').hidden&&!aiDocked()){aiClose()}});

startEmpty();
})();
