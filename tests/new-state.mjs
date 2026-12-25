// A third, fictional state is added with JSON only, and the whole site works with it in Chrome. Usage: node tests/new-state.mjs <official repo>
import fs from 'node:fs';process.env.FP_PORT='8600';import {items,journeys,offices} from './load.mjs';
const {build,originsFor}=await import('../app/build.mjs'),{serve}=await import('../app/static.mjs'),{browser,checks}=await import('./page.mjs');
const F=JSON.parse(fs.readFileSync(new URL('./fixtures/example-state.json',import.meta.url),'utf8')),{code:C,...place}=F.place;
const all={...offices(),...Object.fromEntries(F.offices.map(o=>[o.id,o]))},js={...journeys,places:{...journeys.places,[C]:place},issues:{...journeys.issues,...Object.fromEntries(F.offices.map(o=>[o.id,[place.birth.office===o.id?place.birth.item:place.id.item]]))}};
const {ok,end}=checks(),t0=Date.now(),out='tmp/site-new-state',O=originsFor(Object.keys(js.issues));let code=1,b;
try{build(out,{journeys:js,items:{...items,...F.items},offices:all,origins:O});await serve(out,O);b=await browser(process.argv[2],9363);const p=await b.page(O.guide+'/');await p.size(1200,900);
  ok('the page offers the new state and names it',await p.ev(`document.querySelectorAll('input[name=born]').length`)===3&&/Georgia, Illinois or Example State/.test(await p.text('.facts')),await p.text('.facts'));
  await p.setup(C,C,'id',['bank_statement','utility_bill']);ok('with two papers: the circle between the two new offices is found',await p.find()==='circle',await p.text('#result'));
  await p.click('#papers input[value=witness_affidavit]');ok('with the statement as well: the route is found in two steps',await p.find()==='route'&&await p.ev(`document.querySelectorAll('.steps>li').length`)===2,await p.text('#result'));
  await p.click('#reset');await p.setup('GA',C,'id',['parent_with_id']);ok('the new state works together with Georgia',await p.find()==='route'&&/depends on someone else/.test(await p.text('#answer-title')),await p.text('#result'));
  ok('the new desks publish their own networks',await p.ev(`Promise.all(${JSON.stringify([O['ex-records'],O['ex-id']])}.map(u=>fetch(u+'/agent-manifest.json').then(r=>r.json()))).then(m=>{globalThis.nets=m.map(x=>x.networks[0].name).join()});0`)===0&&await p.until('globalThis.nets')&&await p.ev('nets')==='ex_birth_records,ex_id_cards');
  ok('no page errors',!b.errors.length,b.errors);
}catch(e){ok('run finished',false,String(e.stack))}finally{await b?.stop();code=end(t0);process.exit(code)}
