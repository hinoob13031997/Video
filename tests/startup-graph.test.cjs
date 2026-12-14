const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm');
const D=require('../diagram-layout.js'),C=require('../flow-context.js');
const {graph,out}=require('../scripts/sync-startup-graph.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const links=graph.flatMap(n=>[['parent',n.parents],['extra',n.extra],['return',n.returns]].flatMap(([kind,ids])=>ids.map(from=>({from,to:n.id,kind}))));
test('empty map and built-in rules stay in sync (including all dashed returns)',()=>{
 assert.equal(read('startup-graph.js'),out);
 assert.equal(graph.length,51);
 assert.equal(links.filter(e=>e.kind==='parent').length,50);
 assert.equal(links.filter(e=>e.kind==='return').length,7);
 assert.deepEqual(links.filter(e=>e.kind==='return'&&e.to==='U2').map(e=>e.from),['A1c','A2c','Ic']);
});
test('clicking each court-review branch keeps the shared long-in-court card and its dashed edge lit',()=>{
 for(const id of ['A1c','A2c','Ic']){
  const branch=C.branchFor(id,'',graph,links),mask=C.branchMask(branch,graph,links);
  assert.ok(mask.visible.has('U2'),id);assert.ok(mask.edge(id,'U2','return'),id);
 }
});
test('the three dashed routes into U2 do not stack on the solid route or one another',()=>{
 const app=read('app.js'),layout={byId:Object.fromEntries(graph.map(n=>[n.id,n])),nodes:graph,FlowDiagram:D,branchOf:()=> 'all'};
 const vertical=vm.runInNewContext(app.slice(app.indexOf('const D=window.FlowDiagram'),app.indexOf('function originalPositions')).replace('window.FlowDiagram','FlowDiagram')+'verticalPositions()',layout);
 const toU2=links.filter(e=>e.to==='U2');
 const points=s=>[...s.matchAll(/([MLQ])([\d.]+) ([\d.]+)(?: ([\d.]+) ([\d.]+))?/g)].map(([,command,x,y,u,v])=>({command,x:Number(u??x),y:Number(v??y)}));
 const common=(a,b,c,d)=>(a.x===b.x&&a.x===c.x&&a.x===d.x)?Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y))-Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y)):(a.y===b.y&&a.y===c.y&&a.y===d.y)?Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))-Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x)):0;
 for(const positions of [vertical,D.fullPositions(graph)]){
  const router=D.createRouter(positions),paths=router.separateIncoming(links,'U2');
  assert.equal(paths.size,3);
  const routes=toU2.map(e=>points(paths.get(e)||router.path(e.from,e.to,e)));
  assert.equal(new Set(routes.map(r=>JSON.stringify(r.at(-1)))).size,4);
  for(let i=0;i<routes.length;i++)for(let j=i+1;j<routes.length;j++){
   const a=routes[i],b=routes[j];
   for(let p=1;p<a.length;p++)for(let q=1;q<b.length;q++)if(a[p].command==='L'&&b[q].command==='L')assert.ok(common(a[p-1],a[p],b[q-1],b[q])<=0,'overlap: '+toU2[i].from+' / '+toU2[j].from);
  }
 }
});
test('each configured return is lit for its source branch, without opening the rest of the destination branch',()=>{
 const returns=links.filter(e=>e.kind==='return');
 for(const e of returns){
  const branch=C.branchFor(e.from,'',graph,links),m=C.branchMask(branch,graph,links);
  assert.ok(m.visible.has(e.to),JSON.stringify(e));
  assert.ok(m.edge(e.from,e.to,e.kind),JSON.stringify(e));
  for(const unrelated of returns.filter(r=>!m.members.has(r.from)))assert.equal(m.edge(unrelated.from,unrelated.to,unrelated.kind),false);
  if(!m.members.has(e.to)&&!m.ancestors.has(e.to)){
   for(const neighbor of links.filter(r=>r.kind==='parent'&&(r.from===e.to||r.to===e.to)))assert.equal(m.edge(neighbor.from,neighbor.to,neighbor.kind),false);
  }
 }
});
test('custom return chains do not recursively pull back unrelated branches or light duplicate unconfigured links',()=>{
 const nodes=[{id:'root'},{id:'dead',p:'root'},{id:'X',p:'dead'},{id:'Y',p:'dead'},{id:'Z',p:'Y'}];
 const edges=[...nodes.filter(n=>n.p).map(n=>({from:n.p,to:n.id,kind:'parent'})),{from:'X',to:'Y',kind:'return'},{from:'Y',to:'Z',kind:'return'}];
 const m=C.branchMask('X',nodes,edges);
 assert.ok(m.visible.has('Y'));assert.ok(!m.visible.has('Z'));
 assert.ok(m.edge('X','Y','return'));assert.ok(!m.edge('Y','Z','return'));assert.ok(!m.edge('X','Z','return'));
});
