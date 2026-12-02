const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','rules-editor.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));
function setup(){
 const elements=new Map(),storage=new Map(),calls=[],applied=[],placed=[],saved=[];
 class E{
  constructor(tag='div',text=''){this.tag=tag;this.textContent=text;this.children=[];this.handlers={};this.value='';this.className='';this.hidden=false;this.disabled=false;this.open=false;this.classList={add:cls=>this.className+=' '+cls};}
  set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}
  appendChild(x){this.children.push(x);x.parentNode=this;return x}
  append(...xs){xs.forEach(x=>this.appendChild(x))}
  replaceChildren(...xs){this.children=[];this.append(...xs)}
  setAttribute(){}
  addEventListener(event,fn){this.handlers[event]=fn}
  showModal(){this.open=true}close(){this.open=false}
  querySelectorAll(selector){const cls=selector.replace(/^\./,'');return this.children.flatMap(x=>[...(x.className.split(/\s+/).includes(cls)?[x]:[]),...x.querySelectorAll(selector)])}
  querySelector(selector){return this.querySelectorAll(selector)[0]}
  remove(){this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}
  click(){return this.handlers.click?.({})}
 }
 const get=id=>elements.get(id)||null;
 for(const m of html.matchAll(/id="([^"]+)"/g)){const e=new E();e.id=m[1]}
 const d=(id,t,parents=[],data={c:[]})=>({id,t,k:id==='root'?'root':'stage',parents,returns:[],custom:id.startsWith('N_'),protected:id==='root'||id==='dead',data});
 const stateFrom=config=>({config:plain(config),nodes:[d('root','Все'),d('dead','Умершие',['root']),...config.__nodes.map(n=>d(n.id,config[n.id].uname,[n.p],config[n.id]))],ops:[['eq','Равно'],['filled','Заполнено']],kinds:{root:'Корень',stage:'Этап'},colors:[['cyan','Бирюзовый']],columns:['Статус']});
 const baseline={root:{c:[]},dead:{c:[]},__nodes:[]};
 const rpc=async(action,config,extra={})=>{
  calls.push({action,config:plain(config),extra:plain(extra)});
  const c=plain(config||baseline),p=extra.patch;
  if(action==='add'||action==='edit'){
   if(!p.name)throw Error('Укажите название блока.');
   if(action==='add')c.__nodes.push({id:p.id,p:p.parents[0],t:p.name});
   c[p.id]={uname:p.name,c:p.criteria,links:p.links,rets:p.rets,ps:p.parents};
  }else if(!['read','validate'].includes(action))throw Error('Unexpected '+action);
  return {state:stateFrom(c),warnings:[]};
 };
 const ctx=vm.createContext({document:{getElementById:get,createElement:t=>new E(t)},window:{},Option:class extends E{constructor(text,value){super('option',text);this.value=value}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},confirm:()=>true,__rpc:rpc});
 const replacement=src.replace(src.slice(src.indexOf('function rpc('),src.indexOf('function create(options)')),'const rpc=__rpc;\n');
 vm.runInContext(replacement,ctx);
 const options={context:()=>({key:'baseline',config:null,columns:['Статус']}),onDraft:(key,c)=>saved.push(plain(c)),isDraft:id=>id.startsWith('N_'),apply:c=>applied.push(plain(c)),place:id=>placed.push(id)};
 const editor=ctx.window.FlowRules.create(options);
 return {get,editor,calls,saved,storage,applied,placed};
}
test('add with name, parent, criterion and visual link; save without changing analytics; then place and apply',async()=>{
 const h=setup(),g=h.get;await h.editor.open('dead');
 assert.equal(g('rulesDialog').open,true);assert.equal(g('ruleNodes').children.length,2);
 g('ruleAdd').click();assert.match(g('ruleCode').value,/^N_/);const id=g('ruleCode').value;
 g('ruleName').value='Проверка наследников';assert.equal(g('ruleParents').value,'dead');g('ruleLinks').value='root';
 const section=g('ruleCriteria').parentNode,add=section.children.at(-1);add.click();
 const crit=g('ruleCriteria').children[0];crit.querySelector('.crit-col').value='Статус';crit.querySelector('.crit-op').value='eq';crit.querySelector('.crit-op').handlers.change();crit.querySelector('.crit-val').value='Проверить';
 await g('ruleSave').click();assert.equal(h.calls.at(-1).action,'add');assert.equal(h.saved.length,1);assert.equal(h.applied.length,0);assert.equal(h.saved[0].__nodes[0].id,id);assert.equal(h.saved[0][id].c[0].r.val,'Проверить');assert.equal(h.saved[0][id].links[0],'root');
 assert.equal(g('rulePlace').hidden,false);await g('rulePlace').click();assert.deepEqual(h.placed,[id]);assert.equal(g('rulesDialog').open,false);
 await h.editor.open(id);g('ruleName').value='Проверка наследников 2';g('ruleForm').handlers.input();
 await g('ruleSave').click();assert.equal(h.calls.at(-1).action,'edit');assert.equal(h.saved.at(-1)[id].uname,'Проверка наследников 2');
 await g('ruleApply').click();assert.equal(h.applied.length,1);assert.equal(h.applied[0][id].uname,'Проверка наследников 2');
});
test('invalid blank title is rejected without persisting a draft',async()=>{
 const h=setup();await h.editor.open('dead');h.get('ruleAdd').click();await h.get('ruleSave').click();
 assert.match(h.get('ruleNotice').textContent,/Укажите название/);assert.equal(h.saved.length,0);assert.equal(h.applied.length,0);
});
