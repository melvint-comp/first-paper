// Independent exhaustive checker. It shares no code with the solver and does not assume that order is irrelevant.
// It turns the rules into bit masks, then walks EVERY state that can be reached by ANY order of single steps.
export class Oracle{
  constructor(ps){this.bit=new Map();const b=x=>{if(!this.bit.has(x))this.bit.set(x,1n<<BigInt(this.bit.size));return this.bit.get(x)};
    const mask=xs=>{let m=0n;for(const x of xs)m|=b(x);return m};
    this.ps=ps.map(p=>({id:p.id,give:mask(p.gives),req:p.requires.map(r=>({id:r.id,alts:r.anyOf.map(mask)}))}));this.b=b;this.mask=mask}
  opens(p,state,waived=new Set()){for(const r of p.req){if(waived.has(p.id+'\n'+r.id))continue;let ok=false;for(const a of r.alts)if((a&~state)===0n)ok=true;if(!ok)return false}return true}
  /** Every state reachable from `have`. */
  states(have,waived){const start=this.mask(have),seen=new Set([start]),todo=[start];
    while(todo.length){const s=todo.pop();for(const p of this.ps)if(this.opens(p,s,waived)){const n=s|p.give;if(!seen.has(n)){seen.add(n);todo.push(n)}}}return seen}
  can(have,goal,waived){const g=this.b(goal);for(const s of this.states(have,waived))if(s&g)return true;return false}
  /** Is x circular: out of reach, yet some way of being given x opens once x is held? */
  circular(have,x){if(this.can(have,x))return false;const g=this.b(x);for(const s of this.states([...have,x]))for(const p of this.ps)if(p.give&g&&this.opens(p,s))return true;return false}
  /** Every smallest set of waived requirements that opens the goal, by trying all sets. */
  smallest(have,goal){const all=this.ps.flatMap(p=>p.req.map(r=>p.id+'\n'+r.id));let best=99,out=[];
    const sets=[[]];for(const x of all)for(const s of [...sets])if(s.length<3)sets.push([...s,x]);
    for(const w of sets.sort((x,y)=>x.length-y.length)){if(w.length>best)break;if(this.can(have,goal,new Set(w))){if(w.length<best){best=w.length;out=[]}out.push(w.sort().join('|'))}}
    return {size:best===99?null:best,sets:out.sort()}}
  /** Replays a route step by step. */
  valid(route,have,goal){let s=this.mask(have);for(const st of route){const p=this.ps.find(q=>q.id===st.procedure);if(!p||!this.opens(p,s))return false;for(const r of p.req){const m=this.mask(st.used[r.id]||['?none']);if((m&~s)!==0n||!r.alts.includes(m))return false}s|=p.give}return !!(s&this.b(goal))}
}
/** Items that depend on themselves, by following every path (Warshall). */
export function selfDependent(ps){const xs=[...new Set(ps.flatMap(p=>[...p.gives,...p.requires.flatMap(r=>r.anyOf.flat())]))],R=new Set();
  for(const p of ps)for(const g of p.gives)for(const r of p.requires)for(const l of r.anyOf)for(const x of l)R.add(g+'>'+x);
  for(const k of xs)for(const i of xs)for(const j of xs)if(R.has(i+'>'+k)&&R.has(k+'>'+j))R.add(i+'>'+j);return xs.filter(x=>R.has(x+'>'+x)).sort()}
