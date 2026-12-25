// Compares the solver with the exhaustive checker on random rule sets. Usage: node tests/random.mjs <seed> <cases>
import {Oracle,selfDependent} from './oracle.mjs';
const S=await import(process.env.SOLVER||'../src/solver.mjs');
const seed=+process.argv[2],N=+process.argv[3];let a=seed>>>0;
const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const int=(lo,hi)=>lo+Math.floor(rnd()*(hi-lo+1));
const c={cases:0,match:0,mismatch:0,falseRoute:0,missedRoute:0,badRoute:0,wastefulRoute:0,circular:0,verdict:0,change:0,openers:0,ruleLoops:0};const seen={ROUTE:0,LOOP:0,BLOCKED:0,HAVE:0};const size={};let first=null;
const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
for(let k=0;k<N;k++){
  const n=int(4,8),items=[...Array(n)].map((_,i)=>'i'+i),one=()=>items[int(0,n-1)];
  let reqs=0;const ps=[...Array(int(2,6))].map((_,i)=>({id:'p'+i,gives:[...new Set([...Array(rnd()<.85?1:2)].map(one))],requires:[...Array(int(1,3))].map((_,j)=>(reqs++,{id:'r'+j,anyOf:[...Array(int(1,3))].map(()=>[...new Set([...Array(int(1,2))].map(one))])}))}));
  while(reqs>10){const p=ps.pop();reqs-=p.requires.length}// keeps "try every set" small
  const have=items.filter(()=>rnd()<.18),goal=ps[int(0,ps.length-1)].gives[0],o=new Oracle(ps);let bad=0;const fail=x=>{c[x]++;bad=1};
  const truth=o.can(have,goal),d=S.decide(ps,have,goal,{items});seen[d.verdict]++;const said=d.verdict==='ROUTE'||d.verdict==='HAVE';
  if(said&&!truth)fail('falseRoute');if(!said&&truth)fail('missedRoute');
  if(d.verdict==='ROUTE'){if(!o.valid(d.route,have,goal))fail('badRoute');for(const s of d.route){const less=new Oracle(ps.filter(p=>p.id!==s.procedure&&d.route.some(t=>t.procedure===p.id)));if(less.can(have,goal))fail('wastefulRoute')}}
  const circ=items.filter(x=>o.circular(have,x)).sort();if(!eq(S.circularItems(ps,have),circ))fail('circular');
  if(!truth){
    const given=new Set(ps.flatMap(p=>p.gives)),out=[...new Set(ps.flatMap(p=>p.requires.flatMap(r=>r.anyOf.flat())))].filter(x=>!given.has(x)&&!have.includes(x));
    let loop=false;for(let m=0;m<1<<out.length;m++){const ex=out.filter((_,i)=>m>>i&1);if(ex.length>3)continue;const h=[...have,...ex];if(!o.can(h,goal)&&items.some(x=>o.circular(h,x)&&o.can([...h,x],goal))){loop=true;break}}
    if((d.verdict==='LOOP')!==loop)fail('verdict');
    if(d.verdict==='LOOP'){// the reported loop must really go round: starting with its first item, its steps hand that item out again
      const h=[...have,...d.alsoMissing,d.loop.items[0]],q=new Oracle(ps);if(!q.valid(d.loop.steps,h,d.loop.items[0])||!d.loop.steps.some(s=>ps.find(p=>p.id===s.procedure).gives.includes(d.loop.items[0])))fail('verdict')}
    const mine=S.smallestChanges(ps,have,goal),b=o.smallest(have,goal);size[b.size]=(size[b.size]||0)+1;
    if(mine.size!==b.size||!eq(mine.changes.map(x=>x.map(y=>y.procedure+'\n'+y.requirement).sort().join('|')).sort(),b.sets))fail('change');
    const op=items.filter(x=>x!==goal&&!have.includes(x)&&o.can([...have,x],goal)&&ps.some(p=>p.requires.some(r=>r.anyOf.flat().includes(x)))).sort();if(!eq([...S.openers(ps,have,goal)].sort(),op))fail('openers')}
  if(!eq(S.ruleLoops(ps).flat().sort(),selfDependent(ps)))fail('ruleLoops');
  c.cases++;bad?c.mismatch++:c.match++;if(bad&&!first)first={k,ps,have,goal,d}}
console.log(JSON.stringify({seed,...c,verdicts:seen,smallestChangeSizes:size}));if(first&&!process.env.QUIET)console.log('first mismatch',JSON.stringify(first));process.exit(c.mismatch?1:0);
