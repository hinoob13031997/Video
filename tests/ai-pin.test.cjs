const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
function classes(){const set=new Set();return {contains:k=>set.has(k),add:k=>set.add(k),remove:k=>set.delete(k),toggle(k,v){const next=v===undefined?!set.has(k):!!v;if(next)set.add(k);else set.delete(k);return next}}}
function harness({pinned=false,wide=true}={}){
 const elements=new Map(),events={},actions=[],route={from:'a',to:'b'},history=[{question:'Вопрос',answer:'Ответ'}],prefs={pinAI:pinned};
 const $=key=>{if(!elements.has(key))elements.set(key,{hidden:false,disabled:false,attrs:{},classList:classes(),handlers:{},focus(){actions.push(['focus',key])},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){this.handlers[k]=f},click(){if(!this.disabled)this.handlers.click?.()}});return elements.get(key)};
 $('#aiPanel').hidden=true;$('#inspector').classList.add('open');$('#aiQuestion').value='Уточняющий вопрос';
 const media={matches:wide,addEventListener(k,f){this.listener=f}},body={classList:classes()};
 let saves=0,aborts=0;
 const env={console,$,prefs,document:{body},W:{savePrefs(){saves++}},window:{matchMedia:q=>media,addEventListener:(k,f)=>events[k]=f},aiConnected:true,aiRunning:null,aiChatHistory:history,
  aiUpdateScope(){actions.push(['scope'])},aiRenderHistory(){actions.push(['history'])},
  aiFresh:()=>true,byId:{a:{},b:{}},viewEdit:false,linkMode:false,singleMode:false,display:'compare',branch:'all',analysis:{flows:[route]},
  setMode:x=>actions.push(['mode',x]),chooseBranch:x=>actions.push(['branch',x]),focusBlock:x=>actions.push(['block',x]),setSpotlight:(...x)=>actions.push(['spot',...x]),syncFlows:()=>actions.push(['sync']),filteredFlows:[route],selectFlow:(...x)=>actions.push(['route',...x]),flowLimit:1,focusOnly:true,playing:false,motionReduced:()=>false
 };
 vm.createContext(env);
 vm.runInContext(source.slice(source.indexOf('const aiWide='),source.indexOf('function aiRenderFacts()'))+'\n'+source.slice(source.indexOf("$('#aiPin').addEventListener"),source.lastIndexOf('startEmpty();')),env);
 return {env,$,prefs,body,media,history,actions,events,saves:()=>saves,aborts:()=>aborts,startRequest(){env.aiRunning={c:{abort(){aborts++}}}}};
}
test('pin is a local preference; toggling does not cancel requests, clear questions, or reset chat',()=>{
 const h=harness();h.env.aiOpen();h.startRequest();
 h.$('#aiPin').click();assert.equal(h.prefs.pinAI,true);assert.equal(h.body.classList.contains('ai-pinned'),true);
 assert.equal(h.$('#aiPin').textContent,'Открепить');assert.equal(h.$('#aiPin').attrs['aria-pressed'],'true');assert.equal(h.saves(),1);
 h.$('#aiPin').click();assert.equal(h.body.classList.contains('ai-pinned'),false);assert.equal(h.saves(),2);
 assert.equal(h.aborts(),0);assert.equal(h.$('#aiQuestion').value,'Уточняющий вопрос');assert.equal(h.env.aiChatHistory,h.history);
});
test('reopen with saved pin retains the current details and explicit close remains available',()=>{
 const h=harness({pinned:true});h.env.aiOpen();assert.equal(h.$('#inspector').classList.contains('open'),true);assert.equal(h.$('#aiPanel').hidden,false);
 h.startRequest();h.events.keydown({key:'Escape'});assert.equal(h.aborts(),0);assert.equal(h.$('#aiPanel').hidden,false);
 h.env.aiClose();assert.equal(h.aborts(),1);assert.equal(h.$('#aiPanel').hidden,true);assert.equal(h.prefs.pinAI,true);assert.equal(h.$('#aiBtn').attrs['aria-expanded'],'false');
});
test('pinned result links navigate to a block or a confirmed route without hiding chat',()=>{
 const h=harness({pinned:true});h.env.aiOpen();h.env.aiShowBlock('a');h.env.aiShowRoute('a','b');
 assert.equal(h.$('#aiPanel').hidden,false);assert.ok(h.actions.some(x=>x[0]==='block'&&x[1]==='a'));assert.ok(h.actions.some(x=>x[0]==='route'&&x[1]===0));assert.equal(h.env.aiChatHistory,h.history);
});
test('unpinned result links and Escape retain the original overlay behavior',()=>{
 const h=harness();h.env.aiOpen();assert.equal(h.$('#inspector').classList.contains('open'),false);
 h.env.aiShowBlock('a');assert.equal(h.$('#aiPanel').hidden,true);h.env.aiOpen();h.env.aiShowRoute('a','b');assert.equal(h.$('#aiPanel').hidden,true);
 h.env.aiOpen();h.events.keydown({key:'Escape'});assert.equal(h.$('#aiPanel').hidden,true);
});
test('narrow windows fall back to overlay without losing saved preference; resizing restores docking',()=>{
 const h=harness({pinned:true,wide:false});h.env.aiOpen();assert.equal(h.env.aiDocked(),false);assert.equal(h.$('#aiPin').disabled,true);assert.equal(h.prefs.pinAI,true);
 h.media.matches=true;h.media.listener();assert.equal(h.env.aiDocked(),true);assert.equal(h.$('#aiPin').disabled,false);assert.equal(h.body.classList.contains('ai-pinned'),true);
 h.media.matches=false;h.media.listener();assert.equal(h.body.classList.contains('ai-pinned'),false);assert.equal(h.prefs.pinAI,true);
});
test('accessible button and layout rules reserve space only while the AI panel is visible',()=>{
 assert.match(html,/<button[^>]*id="aiPin"[^>]*aria-pressed="false"[^>]*>Закрепить<\/button>/);
 assert.match(css,/\.ai-pinned \.workspace:has\(\.ai-panel:not\(\[hidden\]\)\) \.content\{margin-right:var\(--ai-dock-width\)\}/);
 assert.match(css,/right:var\(--ai-dock-width\);width:var\(--dock-inspector-width\)/);
 assert.match(css,/margin-right:calc\(var\(--ai-dock-width\) \+ var\(--dock-inspector-width\)\)/);
});
