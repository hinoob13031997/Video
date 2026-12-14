/* Local-only terminal membership and branch highlighting. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FlowContext=api})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
function hierarchy(snapshot,fallback=[]){
 const known=new Set(Object.keys(snapshot.map||{})),meta=new Map((snapshot.nodesMeta||fallback).map(n=>[n.id,n])),cache=new Map();
 function parents(id){try{const sig=JSON.parse(snapshot.sig?.[id]);if(Array.isArray(sig)&&typeof sig[0]==='string')return sig[0].split(';').filter(p=>p!==id&&known.has(p))}catch{}const n=meta.get(id);return (n?.parents||[n?.p]).filter(p=>p!==id&&known.has(p))}
 function ancestors(id){if(cache.has(id))return cache.get(id);const seen=new Set(),pending=parents(id).slice();while(pending.length){const p=pending.pop();if(p===id||seen.has(p))continue;seen.add(p);pending.push(...parents(p))}cache.set(id,seen);return seen}
 const codes=[...known].filter(id=>id==='root'||snapshot.own?.[id]||snapshot.demo);
 codes.forEach(ancestors);
 function terminals(blocks){const superseded=new Set();for(const id of blocks)for(const p of ancestors(id))superseded.add(p);return blocks.filter(id=>!superseded.has(id))}
 const label=id=>(snapshot.labels?.[id]||meta.get(id)?.t||id)+' ['+id+']';
 function at(i,masks){if(i==null||i<0)return[];return terminals(codes.filter(id=>{const mask=id==='root'?masks?.root:masks?.normal,bits=snapshot.bitsets?.[id];return (!mask||mask[i])&&!!(bits&&(bits[i>>3]&(1<<(i&7))))}))}
 return {ancestors,terminals,at,label};
}
function rootsFor(nodes){const known=new Set(nodes.map(n=>n.id)),roots=new Set(['A1','A2','I','C'].filter(id=>known.has(id)));for(const n of nodes)if(n.p==='dead'&&!['A','B'].includes(n.id))roots.add(n.id);return roots}
function branchMask(root,nodes,links){
 const known=new Set(nodes.map(n=>n.id)),parents=new Map(),children=new Map(),returns=new Map();
 function add(m,k,v){if(!m.has(k))m.set(k,[]);m.get(k).push(v)}
 for(const e of links){if(!known.has(e.from)||!known.has(e.to))continue;if(e.kind==='parent'){add(parents,e.to,e.from);add(children,e.from,e.to)}if(e.kind==='return')add(returns,e.to,e.from)}
 function closure(id,map){const found=new Set([id]),pending=[id];while(pending.length){const x=pending.pop();for(const y of map.get(x)||[])if(!found.has(y)){found.add(y);pending.push(y)}}return found}
 const members=closure(root,children),ancestors=closure(root,parents);ancestors.delete(root);
 // A return is a directed reference from this branch, not membership in its destination branch.
 const core=new Set([...members,...ancestors]),returned=new Set(),shared=new Set(),roots=rootsFor(nodes);
 for(const [id,ins] of returns){
  if(!ins.some(x=>members.has(x)))continue;
  returned.add(id);
  if(!core.has(id)&&!roots.has(id)&&ins.some(x=>!members.has(x)))shared.add(id);
 }
 const visible=new Set([...core,...returned]);
 return {members,ancestors,shared,visible,edge:(a,b,kind)=>kind==='return'?members.has(a)&&returns.get(b)?.includes(a)===true:core.has(a)&&core.has(b)};
}
function branchFor(id,active,nodes,links){
 if(!id||id==='root'||id==='dead'||!nodes.some(n=>n.id===id))return '';
 const roots=rootsFor(nodes);if(roots.has(id))return id;
 if(active&&roots.has(active)){const m=branchMask(active,nodes,links);if(m.members.has(id)||m.shared.has(id))return active}
 const parents=new Map();for(const e of links)if(e.kind==='parent'){if(!parents.has(e.to))parents.set(e.to,[]);parents.get(e.to).push(e.from)}
 const queue=[id],seen=new Set();for(let i=0;i<queue.length;i++){const x=queue[i];if(seen.has(x))continue;seen.add(x);if(roots.has(x))return x;queue.push(...(parents.get(x)||[]))}
 return id;
}
return {hierarchy,branchMask,branchFor};
});
