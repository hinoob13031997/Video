const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
test('read-only dashboard renders custom blocks from calculated imported rules without draft editor',()=>{
 const nodes=[{id:'root',t:'Все',k:'root'},{id:'dead',t:'Умершие',p:'root',k:'root'}],byId={},nodeMap=new Map(),nodeIds=[];
 const ctx=vm.createContext({baselineNodes:nodes.map(n=>({...n})),nodes,byId,nodeMap,nodeIds,selected:'root',document:{querySelector:()=>null}});
 vm.runInContext(src.slice(src.indexOf('function setSchema('),src.indexOf('function emptySingleAnalysis(')),ctx);
 ctx.setSchema({map:{root:'r',dead:'d',Q1:'q'},labels:{Q1:'Новый блок'},nodesMeta:[{id:'root',t:'Все',p:null,k:'root'},{id:'dead',t:'Умершие',p:'root',k:'root'},{id:'Q1',p:'dead',t:'Новый блок',k:'stage',parents:['dead'],returns:[],bases:['dead'],x:200,y:500,criteria:[]}]});
 assert.deepEqual(nodeIds,['root','dead','Q1']);assert.equal(byId.Q1.t,'Новый блок');assert.equal(byId.Q1.p,'dead');assert.equal(byId.Q1.x,200);
});
