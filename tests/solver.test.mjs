import test from 'node:test';import assert from 'node:assert/strict';
import * as S from '../src/solver.mjs';
// p('id', 'gives', [[...alternatives of requirement 1], [...alternatives of requirement 2]]); an alternative is one item or a list that must all be held.
const p=(id,gives,...groups)=>({id,gives:[gives],requires:groups.map((g,i)=>({id:'r'+(i+1),anyOf:g.map(a=>[].concat(a))}))});
const ids=steps=>steps&&steps.map(s=>s.procedure);
const LOOP=[p('records','birth',['id']),p('idoffice','id',['birth'])];

test('1 a straightforward route is found, in order',()=>{
  const R=[p('card','id',['birth']),p('records','birth',['bill'])];
  assert.deepEqual(ids(S.findRoute(R,['bill'],'id')),['records','card'])});
test('2 a loop with no way in is reported as a loop, with its path',()=>{
  const d=S.decide(LOOP,[],'id');assert.equal(d.verdict,'LOOP');assert.deepEqual([...d.loop.items].sort(),['birth','id']);assert.deepEqual([...ids(d.loop.steps)].sort(),['idoffice','records'])});
test('3 a loop with another way in is a route, and the loop is still listed',()=>{
  const R=[...LOOP,p('records-parent','birth',['parent'])];const d=S.decide(R,['parent'],'id');
  assert.equal(d.verdict,'ROUTE');assert.deepEqual(ids(d.route),['records-parent','idoffice']);assert.deepEqual(S.ruleLoops(R),[['birth','id']])});
test('4 every requirement must be met (AND)',()=>{
  const R=[p('card','id',['birth'],['address'],['ssn'])];
  assert.equal(S.findRoute(R,['birth','address'],'id'),null);assert.deepEqual(ids(S.findRoute(R,['birth','address','ssn'],'id')),['card'])});
test('4b an alternative made of two papers needs both',()=>{
  const R=[p('records','birth',[['bill','payslip']])];
  assert.equal(S.findRoute(R,['bill'],'birth'),null);assert.ok(S.findRoute(R,['bill','payslip'],'birth'))});
test('5 any one alternative is enough (OR)',()=>{
  const R=[p('card','id',['birth','passport','naturalisation'])];
  for(const x of ['birth','passport','naturalisation'])assert.deepEqual(S.findRoute(R,[x],'id')[0].used,{r1:[x]})});
test('6 with several valid routes, one valid route comes back with no unneeded step',()=>{
  const R=[p('a','x',['h']),p('b','y',['h']),p('c','goal',['x','y'])];const r=ids(S.findRoute(R,['h'],'goal'));
  assert.equal(r.length,2);assert.equal(r[1],'c');assert.ok(['a','b'].includes(r[0]))});
test('7 no route and no loop is BLOCKED, not LOOP',()=>{
  const d=S.decide([p('card','id',['birth'])],[],'id');assert.equal(d.verdict,'BLOCKED');assert.equal(d.loop,null)});
test('7b a loop that is not what blocks the goal is not blamed',()=>{
  const R=[...LOOP,p('permit','permit',['photo'])];const d=S.decide(R,[],'permit');assert.equal(d.verdict,'BLOCKED');assert.equal(d.loop,null)});
test('7c a loop plus another missing paper reports both',()=>{
  const R=[p('records','birth',['id']),p('idoffice','id',['birth'],['address'])];const d=S.decide(R,[],'id');
  assert.equal(d.verdict,'LOOP');assert.deepEqual(d.alsoMissing,['address'])});
test('already holding the paper needs no steps',()=>assert.equal(S.decide(LOOP,['id'],'id').verdict,'HAVE'));
test('8 invalid or incomplete rules are refused, never read as "no route"',()=>{
  const bad=[
    [[p('a','x',[])],/no accepted/],[[{id:'a',gives:['x']}],/requires/],[[{id:'a',gives:[],requires:[]}],/gives/],
    [[p('a','x',['h']),p('a','y',['h'])],/twice/],[[p('a','x',['typo'])],/unknown item/],[[p('a','x',[[]])],/empty alternative/],
    [[p('a','x',['h'],['h'])].map(q=>({...q,requires:q.requires.map(r=>({...r,id:'same'}))})),/requirement same twice/],['nonsense',/list/],[[],/empty/],[[null],/not an object/]];
  for(const [R,re] of bad){const e=S.checkRules(R,['x','y','h']);assert.match(e.join('; '),re);assert.equal(S.decide(R,['h'],'x',{items:['x','y','h']}).verdict,'UNKNOWN')}
  assert.deepEqual(S.checkRules(LOOP,['id','birth']),[])});
test('8b a missing office makes the answer UNKNOWN',()=>assert.equal(S.decide(LOOP,[],'id',{missingOffices:['idoffice']}).verdict,'UNKNOWN'));
test('8c an unknown held paper or goal is refused',()=>{
  assert.equal(S.decide(LOOP,['junk'],'id',{items:['id','birth']}).verdict,'UNKNOWN');assert.equal(S.decide(LOOP,[],'junk',{items:['id','birth']}).verdict,'UNKNOWN')});
test('9 the smallest rule changes are found, and each one opens a route',()=>{
  const m=S.smallestChanges(LOOP,[],'id');assert.equal(m.size,1);
  assert.deepEqual(m.changes.map(c=>c.map(x=>x.procedure+'.'+x.requirement)).sort(),[['idoffice.r1'],['records.r1']]);
  for(const c of m.changes)assert.ok(S.findRoute(S.applyChange(LOOP,c),[],'id'))});
test('9b two changes are reported when one is not enough',()=>{
  const m=S.smallestChanges([p('card','id',['a'],['b'])],[],'id');assert.equal(m.size,2);assert.equal(m.changes.length,1)});
test('10 a change that does not open a route is not offered',()=>{
  const R=[p('records','birth',['id']),p('idoffice','id',['birth'],['address'])];
  assert.equal(S.findRoute(S.applyChange(R,[{procedure:'records',requirement:'r1'}]),[],'id'),null);
  const m=S.smallestChanges(R,[],'id');assert.equal(m.size,2);assert.ok(m.changes.every(c=>c.some(x=>x.procedure==='idoffice'&&x.requirement==='r2')))});
test('10b no change is suggested when the goal is already reachable or nobody issues it',()=>{
  assert.equal(S.smallestChanges(LOOP,['id'],'id').size,0);assert.equal(S.smallestChanges(LOOP,[],'zzz').size,null)});
test('single papers that would open the goal',()=>assert.deepEqual(S.openers([...LOOP,p('records-parent','birth',['parent'])],[],'id').sort(),['birth','parent']));
test('unclear procedures never count as a route, but are reported',()=>{
  const R=[...LOOP,{...p('exception','birth',['bill']),certainty:'unclear'}];const d=S.decide(R,['bill'],'id');
  assert.equal(d.verdict,'LOOP');assert.deepEqual(d.askAbout,['exception'])});
test('inputs are not changed',()=>{const R=structuredClone(LOOP),b=JSON.stringify(R);S.decide(R,[],'id');S.applyChange(R,[{procedure:'records',requirement:'r1'}]);assert.equal(JSON.stringify(R),b)});
test('7d a loop is still found when several unrelated papers are missing too',()=>{
  const R=[p('records','birth',['id']),p('idoffice','id',['birth'],['address','letter'],['ssn'])];const d=S.decide(R,[],'id');
  assert.equal(d.verdict,'LOOP');assert.deepEqual(d.alsoMissing,['address','ssn'])});
test('9c a filter keeps out changes that are not about papers',()=>{
  const R=[...LOOP,p('records-parent','birth',['parent'])];const o={changeable:r=>!r.anyOf.flat().includes('parent')};
  assert.equal(S.decide(R,[],'id').change.changes.length,3);assert.deepEqual(S.decide(R,[],'id',o).change.changes.map(c=>c[0].procedure).sort(),['idoffice','records'])});
