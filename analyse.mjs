// Turns the solver's result into the answer a person needs. Every route, circle and change comes from src/solver.mjs. Nothing here guesses.
import {checkRules,circularItems,decide,findRoute,openers,reach,smallestChanges} from './solver.mjs';
/** How many requirements the hypothetical-change search may relax together. */
export const LIMIT=3;
const isPaper=(items,x)=>items[x]?.kind==='paper'||items[x]?.kind==='fact';
const hits=(c,papers)=>!c.items||c.items.some(x=>papers.includes(x));

/** Fills a solver step with labels, sources and conflicts from the rules. */
function step(s,rules){const r=rules.find(x=>x.id===s.procedure);
  const uses=r.requires.map(q=>({requirement:q.id,label:q.label,papers:s.used[q.id],quote:q.quote,source:q.source,also:q.also||[],open:q.open,omits:q.omits,conflicts:(q.conflicts||[]).filter(c=>hits(c,s.used[q.id]))}));
  return {rule:r.id,office:r.office,officeName:r.officeName,label:r.label,gives:s.gives,uses,conflicts:[...(r.conflicts||[]),...uses.flatMap(u=>u.conflicts)]}}

/** The rules without anything official sources disagree about, so a clean route can be preferred. */
const settled=rules=>rules.filter(r=>!r.conflicts?.length).map(r=>({...r,requires:r.requires.map(q=>({...q,anyOf:q.anyOf.filter(l=>!(q.conflicts||[]).some(c=>hits(c,l)))}))})).filter(r=>r.requires.every(q=>q.anyOf.length));

/** Prefers a route with no official conflict and no help needed, then one with no help needed, then one with no conflict, then any. */
function bestRoute(rules,have,goal,items){const papers=have.filter(x=>isPaper(items,x)),clean=settled(rules);
  return findRoute(clean,papers,goal)||findRoute(rules,papers,goal)||findRoute(clean,have,goal)||findRoute(rules,have,goal)}

/** What one office asks for, and which parts are met by what can be reached. The way with the fewest missing parts comes first. */
function checklist(rules,held,items,goal){const out=[],todo=[goal];
  while(todo.length&&out.length<4){const item=todo.shift();if(out.some(c=>c.item===item))continue;
    const ways=rules.filter(r=>r.gives.includes(item)&&r.requires.some(q=>q.anyOf.some(l=>l.every(x=>isPaper(items,x))))).map(r=>({item,rule:r.id,office:r.office,officeName:r.officeName,label:r.label,requires:r.requires.map(q=>({requirement:q.id,label:q.label,met:q.anyOf.some(l=>l.every(x=>held.has(x))),papers:q.anyOf.find(l=>l.every(x=>held.has(x)))||null,accepts:q.accepts||q.anyOf,quote:q.quote,source:q.source,also:q.also||[],open:q.open,omits:q.omits}))}));
    if(!ways.length)continue;const gaps=w=>w.requires.filter(q=>!q.met).length;ways.sort((a,b)=>gaps(a)-gaps(b));out.push(ways[0]);
    for(const q of ways[0].requires)if(!q.met)for(const x of rules.find(r=>r.id===ways[0].rule).requires.find(z=>z.id===q.requirement).anyOf.flat())if(x!==goal&&!held.has(x)&&rules.some(r=>r.gives.includes(x)&&items[x]?.shape!=='booklet'))todo.push(x)}
  return out}

/** The whole answer for one person, for one set of rules. ignore: papers this person cannot have, so they are never suggested.
 *  core: the papers this journey is about. A circle is reported only among them, because a detour through another paper is just a missing paper. */
export function analyse({rules,items,have,goal,missing=[],refused={},ignore=[],core=null}){
  const papersOnly=r=>r.anyOf.some(l=>l.every(x=>items[x]?.kind==='paper')),known=Object.keys(items);
  const base={goal,have:[...have],missing:[...missing],refused,route:null,depends:[],conflicts:[],ways:[],onePaper:[],ask:[],loop:null,alsoMissing:[],checklist:[],changes:{size:null,sets:[],limit:LIMIT}};
  const errors=[...missing.map(o=>'no rules received from '+o),...Object.keys(refused).map(o=>'rules refused from '+o),...checkRules(rules,known),...[...have,goal].filter(x=>!known.includes(x)).map(x=>'unknown item '+x)];
  if(errors.length)return {...base,status:'unknown',errors};
  if(have.includes(goal))return {...base,status:'have'};
  const published=rules.filter(r=>r.certainty!=='unclear'),fill=(route,from=published)=>route.map(s=>step(s,from));
  const about=route=>({route,depends:[...new Set(route.flatMap(s=>s.uses.flatMap(u=>u.papers)))].filter(x=>!isPaper(items,x)),conflicts:route.flatMap(s=>s.conflicts)});
  const best=bestRoute(published,have,goal,items);if(best)return {...base,status:'route',...about(fill(best))};
  const {held}=reach(published,have),ch=smallestChanges(published,have,goal,LIMIT,papersOnly),single=openers(published,have,goal),loop=circle(published,have,goal,core||[...new Set(published.flatMap(r=>r.gives))]);
  return {...base,status:loop?'circle':'blocked',alsoMissing:loop?loop.alsoMissing:[],
    loop:loop&&{items:loop.items,steps:fill(loop.steps,loop.rules)},
    ways:single.filter(x=>!isPaper(items,x)).map(item=>({item,...about(fill(bestRoute(published,[...have,item],goal,items)))})),
    onePaper:single.filter(x=>isPaper(items,x)&&!ignore.includes(x)),
    ask:rules.filter(r=>r.certainty==='unclear'&&reach([...published,r],have).held.has(goal)),
    checklist:checklist(published,held,items,goal),
    changes:{size:ch.size,limit:LIMIT,sets:ch.changes.map(c=>c.map(x=>{const r=published.find(y=>y.id===x.procedure);return {rule:r.id,office:r.office,officeName:r.officeName,requirement:x.requirement,label:r.requires.find(q=>q.id===x.requirement).label}}))}};
}

/** Would this person still go round among the core papers if every unrelated requirement were met? If so, that circle, and the unrelated requirements that are missing too.
 *  Asking it this way needs one solver call. Trying every set of missing papers instead takes seconds on long lists. */
function circle(published,have,goal,core){
  const touches=q=>q.anyOf.some(l=>l.some(x=>core.includes(x))),mine=published.filter(r=>r.gives.every(g=>core.includes(g)));
  const rules=mine.map(r=>r.requires.some(touches)?{...r,requires:r.requires.filter(touches)}:r),{held}=reach(rules,have);if(held.has(goal))return null;
  if(!circularItems(rules,have).some(x=>reach(rules,[...have,x]).held.has(goal)))return null;
  const d=decide(rules,have,goal);if(!d.loop)return null;
  const all=reach(published,have).held,alsoMissing=[...new Set(d.loop.steps.flatMap(s=>mine.find(r=>r.id===s.procedure).requires.filter(q=>!touches(q)&&!q.anyOf.some(l=>l.every(x=>all.has(x)))).map(q=>q.label)))];
  return {items:d.loop.items,steps:d.loop.steps,rules,alsoMissing}}

/** Rules with hypothetical edits. accept: one requirement also takes `item`. waive: the requirement is dropped. The input is not changed. */
export function applyEdits(rules,edits){
  for(const e of edits){const q=rules.find(r=>r.id===e.rule)?.requires.find(x=>x.id===e.requirement);if(!q||!['accept','waive'].includes(e.kind)||e.kind==='accept'&&typeof e.item!=='string')throw Error('unknown change')}
  return rules.map(r=>({...r,requires:r.requires.filter(q=>!edits.some(e=>e.kind==='waive'&&e.rule===r.id&&e.requirement===q.id)).map(q=>{const extra=edits.filter(e=>e.kind==='accept'&&e.rule===r.id&&e.requirement===q.id).map(e=>[e.item]);return extra.length?{...q,anyOf:[...q.anyOf,...extra]}:q})}))}

/** The published answer and the hypothetical one, side by side. */
export const compare=({rules,items,have,goal,edits,ignore,core})=>({published:analyse({rules,items,have,goal,ignore,core}),changed:{...analyse({rules:applyEdits(rules,edits),items,have,goal,ignore,core}),hypothetical:true,edits}});
