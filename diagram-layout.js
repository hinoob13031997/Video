/* Presentation geometry only — never changes membership, rules, or transition counts. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FlowDiagram=api})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const CARD_W=300,CARD_H=148,COL_STEP=366,ROW_STEP=204,MARGIN=76;
 // Logical hierarchy: entry spine, three separate branch zones, parallel
 // claimant/debtor spines with centered forks, then terminal outcomes.
 // Additional gaps between zones keep neighboring branches visually independent.
 const GRID={
  root:[5.55,0],dead:[5.55,1],A:[2.5,2],B:[7,2],C:[10,2],
  U4:[0,3],A2:[1.5,3],A1:[3.5,3],U10:[5,3],Bm:[6,3],Ba:[7,3],Bc:[8,3],U14:[9,3],U15:[10,3],U16:[11,3],
  U3:[0,4],A2s:[1.5,4],A1s:[3.5,4],U6:[5,4],I:[7,4],
  U7:[0,5],A2c:[1.5,5],A1c:[3.5,5],U2:[5,5],Is:[7,5],U12:[8,5],
  U8:[0,6],A2r:[1.5,6],A1r:[3.5,6],Ic:[7,6],U11:[8,6],
  U9:[0,7],A2n:[1,7],A2o:[2,7],A1n:[3,7],A1o:[4,7],Ir:[7,7],U13:[8,7],
  U5:[0,8],A2na:[1,8],A2nb:[2,8],A1na:[3,8],A1nb:[4,8],U1:[5,8],Iw:[6,8],In:[7,8],Io:[8,8],
  Ina:[7,9],Inb:[8,9],U17:[4,9],U18:[10,4]
 };
 // The space between the two succession branches is deliberately larger than
 // ordinary card spacing; the three primary branches have an even wider gutter.
 function gridX(c){
  let x=MARGIN+CARD_W/2+c*COL_STEP;
  for(const [boundary,gap] of [[2.5,70],[5.5,104],[8.5,104]])if(c>boundary)x+=gap;
  return x;
 }
 const near=(p,q)=>Math.abs(p.x-q.x)<CARD_W+16&&Math.abs(p.y-q.y)<CARD_H+16;
 function fullPositions(nodes){
  const pos=Object.create(null),byId=new Map(nodes.map(n=>[n.id,n]));
  for(const [id,[c,r]] of Object.entries(GRID))if(byId.has(id))pos[id]={x:gridX(c),y:MARGIN+r*ROW_STEP};
  let pending=nodes.filter(n=>!pos[n.id]);
  // New/imported blocks are placed near their parent in available cells; no
  // predefined card moves just because a user added a new block.
  while(pending.length){
   const ready=pending.filter(n=>pos[n.p]||!pending.some(p=>p.id===n.p)),batch=ready.length?ready:[pending[0]];
   for(const n of batch){
    const p=pos[n.p]||pos.dead||pos.root||{x:MARGIN+CARD_W/2,y:MARGIN};
    let best=null,bestCost=Infinity;
    for(let r=1;r<22;r++)for(let c=0;c<=Math.max(14,Math.ceil(nodes.length/4));c++){
     const v={x:gridX(c),y:MARGIN+r*ROW_STEP};
     if(Object.values(pos).some(q=>near(v,q)))continue;
     const cost=Math.abs(v.x-p.x)+Math.abs(v.y-p.y)*1.15+(v.y<=p.y?400:0)+Math.max(0,c-11)*280+Math.max(0,r-9)*280;
     if(cost<bestCost){best=v;bestCost=cost}
    }
    pos[n.id]=best||{x:p.x,y:Math.max(...Object.values(pos).map(q=>q.y),MARGIN)+ROW_STEP};
   }
   const done=new Set(batch.map(n=>n.id));pending=pending.filter(n=>!done.has(n.id));
  }
  return pos;
 }
 const pt=(x,y)=>({x,y}),dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 const SIDE={t:[0,-1],r:[1,0],b:[0,1],l:[-1,0]};
 const opposite={t:'b',b:'t',r:'l',l:'r'};
 const direction=s=>s==='t'||s==='b'?2:1;
 const number=v=>Number(v.toFixed(2));
 function rounded(points,r=18){
  if(points.length<2)return '';
  const out=[];
  for(const p of points){
   if(out.length&&dist(out.at(-1),p)<.01)continue;
   if(out.length>=2){const a=out.at(-2),b=out.at(-1);if((a.x===b.x&&b.x===p.x)||(a.y===b.y&&b.y===p.y))out.pop()}
   out.push(p);
  }
  const f=p=>number(p.x)+' '+number(p.y);
  let d='M'+f(out[0]);
  for(let i=1;i<out.length-1;i++){
   const a=out[i-1],b=out[i],c=out[i+1],k=Math.min(r,dist(a,b)/2,dist(b,c)/2);
   if(!k){d+=' L'+f(b);continue}
   const inPoint=pt(b.x+(a.x-b.x)*k/dist(a,b),b.y+(a.y-b.y)*k/dist(a,b)),outPoint=pt(b.x+(c.x-b.x)*k/dist(b,c),b.y+(c.y-b.y)*k/dist(b,c));
   d+=' L'+f(inPoint)+' Q'+f(b)+' '+f(outPoint);
  }
  return d+' L'+f(out.at(-1));
 }
 class Heap{
  constructor(){this.a=[]}
  push(v){const a=this.a;a.push(v);for(let i=a.length-1;i>0;){const p=(i-1)>>1;if(a[p][0]<=v[0])break;a[i]=a[p];i=p;a[i]=v}}
  pop(){const a=this.a,first=a[0],last=a.pop();if(a.length){let i=0;a[0]=last;while(true){let c=i*2+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1][0]<a[c][0])c++;if(a[i][0]<=a[c][0])break;[a[i],a[c]]=[a[c],a[i]];i=c}}return first}
  get length(){return this.a.length}
 }
 function createRouter(positions){
  const entries=Object.entries(positions),rects=entries.map(([id,p])=>({id,l:p.x-CARD_W/2-7,r:p.x+CARD_W/2+7,t:p.y-7,b:p.y+CARD_H+7}));
  const ports=new Map(),xs=new Set(),ys=new Set(),esc=11;
  for(const [id,p] of entries){
   const edges={t:pt(p.x,p.y),r:pt(p.x+CARD_W/2,p.y+CARD_H/2),b:pt(p.x,p.y+CARD_H),l:pt(p.x-CARD_W/2,p.y+CARD_H/2)};
   const list=Object.entries(edges).map(([side,b])=>{const [dx,dy]=SIDE[side],start=pt(b.x+dx*2,b.y+dy*2),end=pt(b.x+dx*4,b.y+dy*4),escape=pt(b.x+dx*esc,b.y+dy*esc);xs.add(escape.x);ys.add(escape.y);return{side,start,end,escape,dir:direction(side)}});
   ports.set(id,list);
  }
  if(!entries.length)return {polyline:()=>[],path:()=>'',separateIncoming:()=>new Map()};
  xs.add(Math.min(...rects.map(r=>r.l))-14);xs.add(Math.max(...rects.map(r=>r.r))+14);
  ys.add(Math.min(...rects.map(r=>r.t))-14);ys.add(Math.max(...rects.map(r=>r.b))+14);
  const x=[...xs].sort((a,b)=>a-b),y=[...ys].sort((a,b)=>a-b),nx=x.length,ny=y.length,count=nx*ny;
  const xIdx=new Map(x.map((v,i)=>[v,i])),yIdx=new Map(y.map((v,i)=>[v,i])),node=p=>xIdx.get(p.x)+nx*yIdx.get(p.y),coords=i=>pt(x[i%nx],y[Math.floor(i/nx)]);
  const inside=(p,r)=>p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b;
  const blocked=(a,b)=>rects.some(r=>a.x===b.x?a.x>r.l&&a.x<r.r&&Math.max(a.y,b.y)>r.t&&Math.min(a.y,b.y)<r.b:a.y>r.t&&a.y<r.b&&Math.max(a.x,b.x)>r.l&&Math.min(a.x,b.x)<r.r);
  const valid=new Uint8Array(count),links=new Array(count);
  for(let i=0;i<count;i++){const p=coords(i);valid[i]=!rects.some(r=>inside(p,r))}
  for(let i=0;i<count;i++){
   if(!valid[i])continue;
   const a=coords(i),list=[],ix=i%nx,iy=Math.floor(i/nx);
   for(const [j,dir] of [[ix?i-1:-1,1],[ix+1<nx?i+1:-1,1],[iy?i-nx:-1,2],[iy+1<ny?i+nx:-1,2]]){
    if(j>=0&&valid[j]){const b=coords(j);if(!blocked(a,b))list.push([j,dir,dist(a,b)])}
   }
   links[i]=list;
  }
  function overlap(a,b,c,d){
   if(a.x===b.x&&a.x===c.x&&a.x===d.x)return Math.max(0,Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y))-Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y)));
   if(a.y===b.y&&a.y===c.y&&a.y===d.y)return Math.max(0,Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x))-Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x)));
   return 0;
  }
  function polyline(from,to,{kind='parent',reversePair=false,avoid=[],usedEnds=[]}={}){
   if(from===to||!positions[from]||!positions[to])return [];
   const a=positions[from],b=positions[to],dx=b.x-a.x,dy=b.y-a.y;
   let first=Math.abs(dy)>=CARD_H*.8?(dy>0?'b':'t'):(dx>=0?'r':'l'),last=opposite[first];
   if(kind==='return'||reversePair){
    // Separate opposite-direction lanes instead of drawing two arrows on top of each other.
    const forward=String(from).localeCompare(String(to))<0;
    first=last=Math.abs(dy)>Math.abs(dx)*(CARD_H/CARD_W)?(forward?'r':'l'):(forward?'b':'t');
   }
   const sources=ports.get(from),targets=ports.get(to);
   if(kind==='parent'&&!reversePair&&dy>=CARD_H+20&&dy<=ROW_STEP*1.3){
    const p=sources.find(p=>p.side==='b'),q=targets.find(p=>p.side==='t'),mid=(p.escape.y+q.escape.y)/2;
    const inner=[p.escape,pt(p.escape.x,mid),pt(q.escape.x,mid),q.escape];
    if(inner.every((v,i)=>!i||!blocked(inner[i-1],v)))return [p.start,...inner,q.end];
   }
   const penalty=(side,ideal)=>(side===ideal?0:side===opposite[ideal]?140:70);
   const goals=new Map();
   for(const p of targets){const j=node(p.escape);if(valid[j])goals.set(j,{p,fee:penalty(p.side,last)})}
   const targetFee=p=>penalty(p.side,last)+(usedEnds.some(q=>dist(q,p.end)<1)?2500:0);
   for(const g of goals.values())g.fee=targetFee(g.p);
   const reuse=(a,b)=>avoid.reduce((cost,line)=>{for(let i=1;i<line.length;i++)cost+=overlap(a,b,line[i-1],line[i]);return cost},0);
   const best=new Float64Array(count*3).fill(Infinity),prev=new Int32Array(count*3).fill(-1),orig=new Map(),heap=new Heap();
   const heuristic=i=>{const p=coords(i);return Math.min(...targets.map(t=>dist(p,t.escape)+targetFee(t)))};
   for(const p of sources){const j=node(p.escape);if(!valid[j])continue;const state=j*3+p.dir,cost=penalty(p.side,first);if(cost<best[state]){best[state]=cost;orig.set(state,p);heap.push([cost+heuristic(j),cost,state])}}
   let end=-1,goal=null,finish=Infinity;
   while(heap.length){
    const [est,cost,state]=heap.pop();if(cost!==best[state]||est>finish)continue;
    const i=Math.floor(state/3),dir=state%3,g=goals.get(i);
    if(g){const total=cost+g.fee+(dir!==g.p.dir?28:0);if(total<finish){finish=total;end=state;goal=g.p}}
    for(const [j,nextDir,length] of links[i]||[]){
     const next=j*3+nextDir,cost2=cost+length+(nextDir!==dir?28:0)+(avoid.length?8*reuse(coords(i),coords(j)):0);
     if(cost2>=best[next])continue;best[next]=cost2;prev[next]=state;heap.push([cost2+heuristic(j),cost2,next]);
    }
   }
   if(end<0||!goal){
    // Extremely tight custom placement: retain a visible path instead of losing the link.
    const p=sources.find(p=>p.side===first),q=targets.find(p=>p.side===last);
    return [p.start,p.escape,pt(p.escape.x,q.escape.y),q.escape,q.end];
   }
   const path=[];let s=end;
   while(s>=0){path.push(coords(Math.floor(s/3)));if(prev[s]<0)break;s=prev[s]}
   const start=orig.get(s);
   return [start.start,...path.reverse(),goal.end];
  }
  const paths=new Map();
 // Give the solid path and the dashed returns into a shared card their own rails.
  function separateIncoming(edges,target){
   const incoming=edges.filter(e=>e.to===target),avoid=[],usedEnds=[],result=new Map();
   if(incoming.filter(e=>e.kind==='return').length<2)return result;
   for(const edge of incoming.filter(e=>e.kind!=='return')){
    const line=polyline(edge.from,edge.to,edge);if(line.length){avoid.push(line);usedEnds.push(line.at(-1))}
   }
   for(const edge of incoming.filter(e=>e.kind==='return')){
    const line=polyline(edge.from,edge.to,{...edge,avoid,usedEnds});
    if(line.length){avoid.push(line);usedEnds.push(line.at(-1));result.set(edge,rounded(line))}
   }
   return result;
  }
 return {polyline,separateIncoming,path:(from,to,options={})=>{const key=JSON.stringify([from,to,options.kind||'parent',!!options.reversePair]);if(!paths.has(key))paths.set(key,rounded(polyline(from,to,options)));return paths.get(key)}};
 }
 return {CARD_W,CARD_H,COL_STEP,ROW_STEP,MARGIN,fullPositions,createRouter,rounded};
});
