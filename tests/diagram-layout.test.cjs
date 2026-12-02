const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const D=require('../diagram-layout.js'),read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const source=read('app.js'),css=read('styles.css');
const rows=vm.runInNewContext(source.match(/const rows=(\[\[.*?\]\]);/s)[1]),base=JSON.parse(read('engine.html').match(/const bridgeBaseline = (.+);\n/)[1]);
const nodes=rows.map(([id,p,t])=>({id,p:base.__par?.[id]||p,t})),pos=D.fullPositions(nodes);
const edges=nodes.flatMap(n=>[...new Set([n.p,...(base[n.id]?.ps||[])].filter(Boolean))].map(from=>({from,to:n.id,kind:'parent'})).concat((base[n.id]?.links||[]).map(from=>({from,to:n.id,kind:'extra'})),(base[n.id]?.rets||[]).map(from=>({from,to:n.id,kind:'return'}))));
const overlaps=(a,b)=>Math.abs(a.x-b.x)<D.CARD_W&&Math.abs(a.y-b.y)<D.CARD_H;
function collision(a,b,p){
 const l=p.x-D.CARD_W/2,r=p.x+D.CARD_W/2,t=p.y,bot=p.y+D.CARD_H;
 return a.x===b.x?a.x>l&&a.x<r&&Math.max(a.y,b.y)>t&&Math.min(a.y,b.y)<bot:a.y===b.y?a.y>t&&a.y<bot&&Math.max(a.x,b.x)>l&&Math.min(a.x,b.x)<r:true;
}
test('all 49 baseline blocks use a spacious fixed hierarchy and independent branch gutters',()=>{
 assert.equal(Object.keys(pos).length,49);assert.deepEqual(D.fullPositions([...nodes].reverse()),pos);
 for(const [id,p] of Object.entries(pos))for(const [other,q] of Object.entries(pos))if(id!==other)assert.ok(!overlaps(p,q),id+' overlaps '+other);
 const w=Math.max(...Object.values(pos).map(p=>p.x))+D.CARD_W/2+D.MARGIN,h=Math.max(...Object.values(pos).map(p=>p.y))+D.CARD_H+D.MARGIN;
 assert.ok(w<4900&&h<2200);
 assert.equal(pos.root.x,pos.dead.x);assert.ok(pos.dead.y-pos.root.y-D.CARD_H>=50);assert.equal(pos.A.y,pos.B.y);assert.equal(pos.B.y,pos.C.y);
 assert.ok(pos.Bm.x-pos.U10.x-D.CARD_W>=150);assert.ok(pos.U14.x-pos.Bc.x-D.CARD_W>=150);
 assert.equal(pos.A2.x,pos.A2s.x);assert.equal(pos.A2s.x,pos.A2c.x);assert.equal(pos.A1.x,pos.A1s.x);
 assert.ok(Math.abs((pos.A2n.x+pos.A2o.x)/2-pos.A2r.x)<1);
});
test('new imported blocks get free cells without relocating existing cards',()=>{
 const next=D.fullPositions([...nodes,{id:'N_custom1',p:'A1'},{id:'N_custom2',p:'N_custom1'}]);
 for(const [id,p] of Object.entries(pos))assert.deepEqual(next[id],p);
 for(const [id,p] of Object.entries(next))for(const [other,q] of Object.entries(next))if(id!==other)assert.ok(!overlaps(p,q),id+' overlaps '+other);
});
test('every real baseline structural link avoids all other cards and has a visible SVG route',()=>{
 const router=D.createRouter(pos);
 assert.ok(edges.length>=49);
 for(const e of edges){
  const line=router.polyline(e.from,e.to,e),path=router.path(e.from,e.to,e);
  assert.ok(line.length>=2,e.from+' -> '+e.to);assert.match(path,/^M/);assert.ok(!path.includes('NaN'));
  for(let i=1;i<line.length;i++)for(const [id,p] of Object.entries(pos))if(id!==e.from&&id!==e.to)assert.ok(!collision(line[i-1],line[i],p),e.from+' -> '+e.to+' crosses '+id);
 }
});
test('top tree links use common downward ports with no side-entry tangle',()=>{
 const r=D.createRouter(pos);
 for(const id of ['A','B','C']){
  const line=r.polyline('dead',id,{kind:'parent'});
  assert.equal(line[0].x,pos.dead.x);assert.ok(line[0].y>=pos.dead.y+D.CARD_H);
  assert.equal(line.at(-1).x,pos[id].x);assert.ok(line.at(-1).y<pos[id].y);
 }
});
test('opposite transition directions use different channel geometry, without changing edges',()=>{
 const r=D.createRouter(pos),a=r.polyline('A1s','A1r',{kind:'transition',reversePair:true}),b=r.polyline('A1r','A1s',{kind:'transition',reversePair:true});
 assert.notDeepEqual(a,b.slice().reverse());
 for(const line of [a,b])for(let i=1;i<line.length;i++)for(const [id,p] of Object.entries(pos))if(!['A1s','A1r'].includes(id))assert.ok(!collision(line[i-1],line[i],p),id);
 assert.match(r.path('A1s','A1r',{reversePair:true}),/Q/);
});
test('presentation CSS independently sizes title and count and matches layout dimensions',()=>{
 const last=css.slice(css.indexOf('/* V4.15.2 — compact presentation layout'));
 assert.ok(last.includes('.node{width:'+D.CARD_W+'px;height:'+D.CARD_H+'px'));
 assert.match(last,/\.zoom-compact \.node \.node-name,\.zoom-compact \.node\[data-card-color\] \.node-name\{font-size:28px/);
 assert.match(last,/\.zoom-compact \.node \.count,\.zoom-compact \.node\[data-card-color\] \.count\{font-size:27px/);
});

test('full scheme branch selector fits the chosen branch without changing the map',()=>{
 const viewPositions=pos,board={clientWidth:1400,clientHeight:720,scrollTo(p){this.scroll=p}},ctx=vm.createContext({nodes,viewPositions,board,CARD_W:D.CARD_W,CARD_H:D.CARD_H,scale:1,canvasOffset:{x:0,y:0},branchOf:id=>id==='C'||id.startsWith('U1')&&['U14','U15','U16'].includes(id)?'C':id==='A'||id.startsWith('A')?'A':'B',setScale(z){ctx.scale=z},fitAll(){},updateMinimapViewport(){},saveViewSoon(){}});
 vm.runInContext(source.slice(source.indexOf('function fitBranch('),source.indexOf('function pauseForManualNavigation(')),ctx);
 ctx.fitBranch('A',false);const a=ctx.scale;
 ctx.fitBranch('C',false);assert.ok(ctx.scale>a);assert.ok(ctx.scale<=1.12);assert.ok(board.scroll.left>0);
 assert.equal(board.scroll.behavior,'auto');assert.deepEqual(viewPositions,pos);
});
