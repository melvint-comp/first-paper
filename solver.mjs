// Deterministic route solver. No model, no network, no dates, no randomness.
//
// Words used here
//   item       a paper, or a fact about the person ("a parent on the certificate will ask for it"), known by its id
//   procedure  one way an office hands out papers: {id, gives:[item], requires:[requirement], certainty?}
//   requirement{id, anyOf:[[item,...],...]}: ONE of the lists is enough (OR), and every item in that list is needed (AND).
//              All requirements of a procedure must be met (AND). This is the CCCEV shape: requirement > evidence type lists.
// Definitions
//   transition a procedure whose every requirement is met by what is held, and which gives something not yet held.
//              Papers are not used up, so holding more never closes a route, and the order of steps cannot change what is reachable.
//   route      transitions from what is held to the goal, none of which can be left out.
//   circular   an item that cannot be reached, but could be reached if the person already had it.
//   LOOP       the goal is unreachable AND a circular item stands between the person and the goal.
//   change     letting one requirement of one procedure be met by what the person can already show.
//              The smallest change is the fewest such requirements that make the goal reachable, found by trying every set in order of size.

const met=(req,held)=>req.anyOf.find(list=>list.every(x=>held.has(x)));
const published=ps=>ps.filter(p=>p.certainty!=='unclear');
const add=(set,xs)=>new Set([...set,...xs]);
const pick=(from,k)=>k===0?[[]]:from.flatMap((x,i)=>pick(from.slice(i+1),k-1).map(rest=>[x,...rest]));// every set of k

/** Problems that make a rule list unusable. An empty list means it is usable. */
export function checkRules(ps,items){
  if(!Array.isArray(ps))return ['rules are not a list'];
  if(!ps.length)return ['rules are empty'];
  const errors=[],seen=new Set(),known=items&&new Set(items);
  const text=x=>typeof x==='string'&&x!=='';
  for(const [i,p] of ps.entries()){
    if(!p||typeof p!=='object'){errors.push(`procedure ${i} is not an object`);continue}
    const at=text(p.id)?p.id:`procedure ${i}`;
    if(!text(p.id))errors.push(`${at} has no id`);
    if(seen.has(p.id))errors.push(`${at} appears twice`);seen.add(p.id);
    if(!Array.isArray(p.gives)||!p.gives.length||!p.gives.every(text))errors.push(`${at} has no valid gives`);
    if(!Array.isArray(p.requires)){errors.push(`${at} has no requires list`);continue}
    const reqs=new Set();
    for(const r of p.requires){
      if(!text(r?.id)){errors.push(`${at} has a requirement with no id`);continue}
      if(reqs.has(r.id))errors.push(`${at} has requirement ${r.id} twice`);reqs.add(r.id);
      if(!Array.isArray(r.anyOf)||!r.anyOf.length){errors.push(`${at}.${r.id} has no accepted papers`);continue}
      if(r.anyOf.some(l=>!Array.isArray(l)||!l.length||!l.every(text)))errors.push(`${at}.${r.id} has an empty alternative or a bad item`);
    }
    if(known)for(const x of [...(p.gives||[]),...p.requires.flatMap(r=>Array.isArray(r?.anyOf)?r.anyOf.flat():[])])if(!known.has(x))errors.push(`${at} names unknown item ${x}`);
  }
  return errors;
}

/** Everything reachable, with the step that first gave each new paper. */
export function reach(ps,have){
  const held=new Set(have),steps=[];
  for(let grew=true;grew;){grew=false;
    for(const p of ps){
      if(p.gives.every(x=>held.has(x)))continue;
      const used={};
      if(!p.requires.every(r=>used[r.id]=met(r,held)))continue;
      p.gives.forEach(x=>held.add(x));steps.push({procedure:p.id,used,gives:p.gives});grew=true}}
  return {held,steps};
}

/** A route to the goal with no unneeded step, or null. [] when it is already held. */
export function findRoute(ps,have,goal){
  const {held,steps}=reach(ps,have);if(!held.has(goal))return null;
  let keep=steps.map(s=>ps.find(p=>p.id===s.procedure));
  for(const p of [...keep].reverse()){const less=keep.filter(q=>q!==p);if(reach(less,have).held.has(goal))keep=less}
  return reach(keep,have).steps;
}

/** Items that cannot be reached, but could be if the person already had them. */
export function circularItems(ps,have){
  const {held}=reach(ps,have);
  return [...new Set(ps.flatMap(p=>p.gives))].filter(x=>!held.has(x)&&loopSteps(ps,have,x)).sort();
}
/** The steps that lead from having x back to being given x, or null. */
function loopSteps(ps,have,x){
  const mark='again:'+x;// a stand-in for "x, handed out a second time"
  const twice=ps.map(p=>p.gives.includes(x)?{...p,gives:[...p.gives,mark]}:p);
  const r=findRoute(twice,[...have,x],mark);return r&&r.map(s=>({...s,gives:s.gives.filter(g=>g!==mark)}));
}

/** Papers that depend on each other somewhere in the rules, whether or not they block anyone (Tarjan's components). */
export function ruleLoops(ps){
  const edges=new Map();for(const p of ps)for(const g of p.gives)edges.set(g,add(edges.get(g)||[],p.requires.flatMap(r=>r.anyOf.flat())));
  const idx=new Map(),low=new Map(),stack=[],out=[];let n=0;
  const visit=v=>{idx.set(v,n);low.set(v,n++);stack.push(v);
    for(const w of edges.get(v)||[]){if(!edges.has(w))continue;
      if(!idx.has(w)){visit(w);low.set(v,Math.min(low.get(v),low.get(w)))}else if(stack.includes(w))low.set(v,Math.min(low.get(v),idx.get(w)))}
    if(low.get(v)===idx.get(v)){const c=stack.splice(stack.indexOf(v));if(c.length>1||edges.get(v).has(v))out.push(c.sort())}};
  for(const v of edges.keys())if(!idx.has(v))visit(v);
  return out.sort((a,b)=>a[0]<b[0]?-1:1);
}

/** Single items, not held and not the goal, that would each make the goal reachable. */
export function openers(ps,have,goal){
  if(reach(ps,have).held.has(goal))return [];
  return [...new Set(ps.flatMap(p=>p.requires.flatMap(r=>r.anyOf.flat())))].filter(x=>x!==goal&&!have.includes(x)&&reach(ps,[...have,x]).held.has(goal));
}

/** The rules with some requirements met by what the person can already show. The input is not changed. */
export const applyChange=(ps,change)=>ps.map(p=>({...p,requires:p.requires.filter(r=>!change.some(c=>c.procedure===p.id&&c.requirement===r.id))}));

/** Every smallest set of requirements which, once met, opens the goal. size null: none up to `most`. */
export function smallestChanges(ps,have,goal,most=3,changeable=()=>true){
  const {held}=reach(ps,have);if(held.has(goal))return {size:0,changes:[]};
  const all=ps.flatMap(p=>p.requires.filter(r=>!met(r,held)&&changeable(r)).map(r=>({procedure:p.id,requirement:r.id})));
  for(let k=1;k<=Math.min(most,all.length);k++){const changes=pick(all,k).filter(c=>reach(applyChange(ps,c),have).held.has(goal));if(changes.length)return {size:k,changes}}
  return {size:null,changes:[]};
}

/** The whole answer. Anything missing or malformed gives UNKNOWN, never "no route". */
export function decide(all,have,goal,{items,missingOffices=[],changeable}={}){
  const errors=checkRules(all,items);
  if(items){for(const x of have)if(!items.includes(x))errors.push(`unknown held item ${x}`);if(!items.includes(goal))errors.push(`unknown goal ${goal}`)}
  for(const o of missingOffices)errors.push(`no rules received from ${o}`);
  if(errors.length)return {verdict:'UNKNOWN',errors};
  if(have.includes(goal))return {verdict:'HAVE',route:[]};
  const ps=published(all),route=findRoute(ps,have,goal);
  if(route)return {verdict:'ROUTE',route,ruleLoops:ruleLoops(ps)};
  const unclear=all.filter(p=>p.certainty==='unclear');
  const askAbout=unclear.filter(p=>reach([...ps,p],have).held.has(goal)).map(p=>p.id);
  const base={askAbout,openers:openers(ps,have,goal),change:smallestChanges(ps,have,goal,3,changeable)};
  const given=new Set(ps.flatMap(p=>p.gives)),outside=[...new Set(ps.flatMap(p=>p.requires.flatMap(r=>r.anyOf.flat())))].filter(x=>!given.has(x)&&!have.includes(x));
  // Which loop, if any, stands in the way: first with only what is held, then also supposing the fewest missing outside papers (up to 3).
  for(const extra of [0,1,2,3].flatMap(k=>pick(outside,k))){
    const h=[...have,...extra];if(reach(ps,h).held.has(goal))continue;
    for(const x of circularItems(ps,h)){
      if(!reach(ps,[...h,x]).held.has(goal))continue;
      const steps=loopSteps(ps,h,x),made=steps.flatMap(s=>s.gives);
      return {verdict:'LOOP',loop:{items:[...new Set([x,...made])],steps},alsoMissing:extra,...base}}}
  return {verdict:'BLOCKED',loop:null,alsoMissing:[],...base};
}
