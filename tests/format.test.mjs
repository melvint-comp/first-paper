// The office file format: good files load, bad or hostile files are refused.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {validateOffice,expand,plan,combine} from '../src/rules.mjs';import {items,journeys,office,offices,FIVE} from './load.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));const bad=(change,re)=>{const o=copy(office('ga-id'));change(o);const e=validateOffice(o,{items,id:'ga-id',issues:journeys.issues['ga-id']});assert.ok(e.some(x=>re.test(x)),JSON.stringify(e))};
test('every office file is valid',()=>{for(const [id,o] of Object.entries(offices()))assert.deepEqual(validateOffice(o,{items,id,issues:journeys.issues[id]}),[],id)});
test('"any two of" becomes every pair',()=>{assert.deepEqual(expand(['a',{count:2,of:['b','c','d']}]),[['a'],['b','c'],['b','d'],['c','d']]);assert.deepEqual(expand([['a','b'],'c']),[['a','b'],['c']])});
test('a desk may not issue another office\'s paper',()=>bad(o=>o.procedures[0].gives=['ga_birth_certificate'],/may not issue/));
test('a desk may not answer as another office',()=>bad(o=>o.id='ga-records',/id/));
test('a source must be a plain https address',()=>{bad(o=>o.sources.web.url='javascript:alert(1)',/https/);bad(o=>o.sources.web.url='http://example.com',/https/);bad(o=>o.sources.web.url='https://user:pw@example.com/',/https/)});
test('every requirement needs a quote and a known source',()=>{bad(o=>delete o.procedures[0].requires[0].quote,/quote/);bad(o=>o.procedures[0].requires[0].source='nope',/source/)});
test('every source needs a type and a checked date',()=>{bad(o=>delete o.sources.web.type,/type/);bad(o=>o.sources.web.checked='soon',/checked/)});
test('an unofficial copy must name its host',()=>bad(o=>o.sources.web.type='regulation, unofficial copy',/host/));
test('unknown papers, empty lists and wrong types are refused',()=>{bad(o=>o.procedures[0].requires[0].anyOf=['magic'],/unknown item/);bad(o=>o.procedures[0].requires[0].anyOf=[],/accepted/);bad(o=>o.procedures='all',/procedures/);bad(o=>o.procedures[0].label={},/label/);bad(o=>o.notes='x',/notes/);bad(o=>o.procedures[0].requires[2].anyOf[1].count=50,/count/)});
test('things that are not objects are refused, without throwing',()=>{for(const x of [null,undefined,1,'x',[],{}])assert.ok(validateOffice(x,{items,id:'ga-id',issues:['ga_id_card']}).length)});
test('over-long text is refused',()=>bad(o=>o.procedures[0].label='x'.repeat(5000),/label/));
test('an unclear procedure needs a reason and evidence',()=>bad(o=>{o.procedures[0].certainty='unclear'},/why/));
test('a published procedure may not ask for nothing',()=>bad(o=>o.procedures[0].requires=[],/asks for nothing/));
test('a conflict needs its text, the reading used, and evidence',()=>bad(o=>o.procedures[0].conflicts=[{id:'x',text:'y'}],/conflict/));
test('plan lists the offices and the goal for each journey',()=>{assert.deepEqual(plan(journeys,{born:'GA',live:'GA',want:'id'}).offices,['ga-records','ga-id','us-passport']);assert.equal(plan(journeys,{born:'IL',live:'GA',want:'id'}).goal,'ga_id_card');assert.equal(plan(journeys,{born:'IL',live:'GA',want:'birth'}).goal,'il_birth_certificate')});
test('combine keeps each office\'s rules apart and marks missing or bad ones',()=>{const p=plan(journeys,{born:'GA',live:'GA',want:'id'}),all=offices(),bad=copy(all['ga-id']);bad.procedures[0].requires[0].anyOf=[];
  const r=combine({plan:p,journeys,items,received:{'ga-records':all['ga-records'],'ga-id':bad}});assert.ok(r.rules.every(x=>x.id.startsWith('ga-records/')));assert.deepEqual(r.missing,['us-passport']);assert.deepEqual(Object.keys(r.refused),['ga-id'])});
test('two desks using the same procedure names cannot overwrite each other',()=>{const p=plan(journeys,{born:'GA',live:'GA',want:'id'}),r=combine({plan:p,journeys,items,received:offices()});assert.equal(new Set(r.rules.map(x=>x.id)).size,r.rules.length)});
test('a new office needs only data: the fictional library card',async()=>{
  const before=fs.readFileSync(new URL('../src/solver.mjs',import.meta.url),'utf8');const {analyse}=await import('../src/analyse.mjs');
  const F=JSON.parse(fs.readFileSync(new URL('./fixtures/example-library.json',import.meta.url),'utf8'));
  const it={...items,...F.items},js={...journeys,issues:{...journeys.issues,[F.office.id]:['example_library_card']}},p={goal:'example_library_card',offices:['ga-records','ga-id',F.office.id]};
  assert.deepEqual(validateOffice(F.office,{items:it,id:F.office.id,issues:['example_library_card']}),[]);
  const r=combine({plan:p,journeys:js,items:it,received:{...offices(),[F.office.id]:F.office}}),a=analyse({rules:r.rules,items:it,have:[...FIVE,'parent_with_id'],goal:p.goal});
  assert.equal(a.status,'route');assert.deepEqual(a.route.map(s=>s.gives[0]),['ga_birth_certificate','ga_id_card','example_library_card']);
  assert.equal(fs.readFileSync(new URL('../src/solver.mjs',import.meta.url),'utf8'),before)});
test('the AI key panel is open on every page: the official checker skips a closed one and then reports that nothing ran',()=>{for(const f of ['index','desk']){const h=fs.readFileSync(new URL(`../app/${f}.html`,import.meta.url),'utf8');assert.match(h,/<details( id="keys")? open><summary>Use your own AI key/,f)}});
test('the AI key panel names no provider, address or model until the visitor picks one',()=>{for(const f of ['index','desk']){const h=fs.readFileSync(new URL(`../app/${f}.html`,import.meta.url),'utf8');assert.doesNotMatch(h,/api\.openai\.com|gpt-/,f);assert.match(h,/<select id="provider"><option value="">Choose one<\/option>/,f);for(const id of ['router','model'])assert.match(h,new RegExp(`<input id="${id}" autocomplete="off">`),f);assert.match(h,/may charge you/,f)}
  assert.doesNotMatch(fs.readFileSync(new URL('../app/build.mjs',import.meta.url),'utf8'),/byok_router|api\.openai\.com/)});
test('the guide knows each desk by the name the agent engine gives it, also when the sites share one address',async()=>{const {build,ORIGINS}=await import('../app/build.mjs'),{safeName}=await import('../runtime/runner.js'),out=new URL('../tmp/names',import.meta.url),{fileURLToPath}=await import('node:url');
  for(const at of [id=>ORIGINS[id],id=>`https://example.org/fp-${id}`]){const origins=Object.fromEntries(Object.keys(ORIGINS).map(id=>[id,at(id)]));build(fileURLToPath(out),{origins});const g=JSON.parse(fs.readFileSync(fileURLToPath(out)+'/guide/guide.json','utf8'));
    for(const d of Object.values(g.desks))assert.equal(d.tool,safeName(new URL(`${d.base}/${d.network}`).pathname.slice(1)))}
  fs.rmSync(out,{recursive:true,force:true})});
