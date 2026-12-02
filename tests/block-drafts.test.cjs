const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const code=read('app.js');
const pure=code.slice(code.indexOf('function collectDraftNodes('),code.indexOf('function refreshDraftPositions('))+code.slice(code.indexOf('function overlapsCard('),code.indexOf('function finishCardMove('));
const context=vm.createContext({CARD_W:272,CARD_H:158,BOARD_MARGIN:96});
vm.runInContext(pure,context);
const plain=x=>JSON.parse(JSON.stringify(x));
test('draft preview contains only new IDs and keeps all parent links',()=>{
 const config={__nodes:[{id:'A',p:'dead',t:'Старый'},{id:'N_abc',p:'A',t:'Новый'},{id:'constructor',p:'A',t:'invalid'}],
 A:{c:[]},N_abc:{uname:'Проверка наследников',ps:['B','A'],links:['C'],rets:['D'],c:[]}};
 const active=new Set(['root','dead','A','B']);
 const result=context.collectDraftNodes(config,active);
 assert.equal(result.size,1);
 assert.deepEqual(plain(result.get('N_abc')),{id:'N_abc',t:'Проверка наследников',parents:['A','B'],links:['C'],returns:['D'],configured:false});
 assert.deepEqual([...active],['root','dead','A','B']); // analysis still uses only these IDs
 config.N_abc.c=[{r:{col:'Рабочий статус',op:'eq',val:'Контроль'}}];
 assert.equal(context.collectDraftNodes(config,active).get('N_abc').configured,true);
 active.add('N_abc');assert.equal(context.collectDraftNodes(config,active).size,0);
});
test('auto-placed draft avoids collisions, and confirmed position is retained',()=>{
 const pos={A:{x:600,y:96},B:{x:600,y:292},C:{x:904,y:292}};
 const first=context.draftPosition('N_1',pos,['A'],null);
 assert.equal(context.overlapsCard('N_1',first,pos),false);
 assert.deepEqual(plain(pos),{A:{x:600,y:96},B:{x:600,y:292},C:{x:904,y:292}});
 assert.deepEqual(plain(context.draftPosition('N_1',pos,['A'],{x:1300,y:500})),{x:1300,y:500});
 assert.equal(context.overlapsCard('N_1',context.draftPosition('N_1',pos,['A'],pos.B),pos),false)
});
test('movement is allowed only for a new draft in explicit full-scheme placement mode',()=>{
 const ctx=vm.createContext({viewEdit:true,display:'graph',placementIds:new Set(['N_1','A']),draftNodes:new Map([['N_1',{}]])});
 vm.runInContext(code.slice(code.indexOf('function canMoveCard('),code.indexOf('function startCardMove(')),ctx);
 assert.equal(ctx.canMoveCard('N_1'),true);assert.equal(ctx.canMoveCard('A'),false);
 ctx.display='compare';assert.equal(ctx.canMoveCard('N_1'),false);
 ctx.display='graph';ctx.viewEdit=false;assert.equal(ctx.canMoveCard('N_1'),false);
});
