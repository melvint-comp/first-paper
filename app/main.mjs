// The page. Ticked papers stay in this page's memory. They are not sent to the desks, not stored, and not put in the address bar.
import {agent} from './agent.mjs';import {$,el,link} from './dom.mjs';import {plan,combine} from './rules.mjs';import {analyse} from './analyse.mjs';import {title,article,short,cap} from './present.mjs';
import {answerView} from './render.mjs';import {drawOffices} from './draw.mjs';import {caseworker} from './caseworker.mjs';
const cfg=await(await fetch('./guide.json')).json(),{items,journeys,desks}=cfg,names=Object.fromEntries(Object.entries(desks).map(([k,d])=>[k,d.name]));
const QUESTION='Which papers do you ask for, and which do you accept instead?';
const S={born:'',live:'',want:'',have:new Set(),received:{},edits:[]};// everything the page knows. "Start again" and closing the tab clear it.
const say=t=>{$('#status').textContent='';setTimeout(()=>$('#status').textContent=t,50)};
const current=()=>S.born&&S.live&&S.want?plan(journeys,S):null;
const missingDesks=p=>p.offices.filter(id=>!S.received[id]);
/** The answer from the rules received so far. */
function answer(){const p=current(),c=combine({plan:p,journeys,items,received:S.received});return {...c,plan:p,a:analyse({rules:c.rules,items,have:[...S.have].filter(x=>askable(p).includes(x)),goal:p.goal,missing:c.missing,refused:c.refused,ignore:p.ignore,core:p.core})}}
const askable=p=>[...new Set(p.offices.flatMap(id=>desks[id].asks))].filter(x=>x!==p.goal&&!p.ignore.includes(x));
// What the agents may read and do. The ticked papers are never part of what they get.
globalThis.firstPaper={state:S,
  situation(){const p=current();if(!p)return {desks:[],question:QUESTION,text:'The visitor has not yet said where they were born, where they live and what they want.'};return {goal:short(p.goal,items),desks:missingDesks(p).map(id=>desks[id].tool),question:QUESTION,text:`Goal: ${short(p.goal,items)}.`}},
  findRoute(){if(!current())return {verdict:'unknown',text:'Answer questions 1 and 2 on the page and tick your papers. Then I can look for a route.'};const r=answer();show(r);return {verdict:r.a.status,text:`${title(r.a,items)}. The full answer, with sources, is on the page. This is unofficial and is not legal advice.`}}};
agent.onReceipt=({ref,result})=>{const [url,action]=ref.split('#');if(action!=='get_rules')return;const id=Object.keys(desks).find(k=>url===`${desks[k].base}/${desks[k].network}`);if(!id||!current()?.offices.includes(id))return;
  S.received[id]=structuredClone(result?.file);const li=document.querySelector(`#waiting [data-desk="${id}"]`);if(li){li.classList.add('got');li.lastChild.textContent='Rules received'}};
let shown=false;
function show(r){shown=true;const bad=[...r.missing,...Object.keys(r.refused)],retry=el('p',{},el('button',{type:'button',className:'button',id:'retry',onclick:()=>{bad.forEach(id=>delete S.received[id]);ask()}},'Ask those desks again'));
  const act=el('p',{},el('a',{href:'#caseworker'},'Try other changes in the caseworker view'));
  $('#result').replaceChildren(answerView(r.a,{items,offices:r.offices,extra:{names,retry,act}}));firstPaper.answer=r.a;$('#answer-title').focus();$('#answer-title').scrollIntoView({block:'start'});say(title(r.a,items));caseworker.draw()}
const clear=()=>{agent.stop();shown=false;delete firstPaper.answer;$('#result').replaceChildren()};
/** After permission: starts loading the approved desks' public files side by side. The engine then finds them in the browser's cache instead of waiting for each in turn. */
const warm=id=>{const d=desks[id];for(const f of ['agent-manifest.json',d.network+'.network.json','bridge/action-bridge.html','bridge/agent-manifest.json','bridge/bridge-actions.js','desk-actions.js'])fetch(`${d.base}/${f}`,{credentials:'omit'}).catch(()=>0)};
/** Asks permission once for the named desks, then runs the agent network. */
function ask(box=$('#result'),then){const p=current(),need=missingDesks(p);if(!need.length)return then?then():show(answer());
  const go=el('button',{type:'button',className:'button',id:'allow'},need.length===1?'Ask this desk':`Ask these ${need.length} desks`),stop=el('button',{type:'button',className:'plain',id:'decline'},'Do not ask');
  const h=el('h2',{tabIndex:-1},'First Paper needs the offices\' rules');
  box.replaceChildren(el('div',{className:'consentbox'},h,el('p',{},`It will ask ${need.length===1?'this rule desk':'these rule desks'}. They are run by this project, not by the offices.`),el('ul',{},need.map(id=>el('li',{},`${desks[id].name}, at ${desks[id].base.replace(/^https?:\/\//,'')}`))),el('p',{},'Each gets only this question: “'+QUESTION+'” Your papers are not sent.'),el('p',{},go,stop)));h.focus();h.scrollIntoView({block:'nearest'});
  stop.onclick=()=>{box.replaceChildren(el('div',{className:'answer unknown','data-status':'declined'},el('div',{className:'verdict'},el('h2',{tabIndex:-1,id:'answer-title'},'No answer, because the desks were not asked')),el('p',{},'First Paper cannot look for a route without their rules. This does not mean there is no route.'),el('p',{},el('button',{type:'button',className:'button',onclick:()=>ask(box,then)},'Choose again'))));$('#answer-title').focus()};
  go.onclick=async()=>{box.replaceChildren(el('div',{className:'answer','data-status':'loading'},el('div',{className:'verdict'},el('h2',{tabIndex:-1},'Asking the rule desks')),el('ul',{id:'waiting',className:'waiting'},need.map(id=>el('li',{'data-desk':id},desks[id].name,el('span',{},'Waiting'))))));box.querySelector('h2').focus();say('Asking the rule desks.');
    shown=false;agent.approved={hosts:new Set(need.map(id=>new URL(desks[id].base).host)),question:QUESTION};need.forEach(warm);let problem='';
    try{await agent.run('Is there a route with the papers I ticked?')}catch(e){if(e.stopped)return;problem=e.message}
    agent.approved={hosts:new Set(),question:''};
    if(then){then();return}
    if(!shown&&current()){if(missingDesks(current()).length===0)show(answer());else if(problem){box.replaceChildren(el('div',{className:'answer unknown','data-status':'error'},el('div',{className:'verdict'},el('h2',{tabIndex:-1,id:'answer-title'},'First Paper could not finish')),el('p',{},problem),el('p',{},'This does not mean there is no route.'),el('p',{},el('button',{type:'button',className:'button',onclick:()=>ask(box,then)},'Try again'))));$('#answer-title').focus()}else show(answer())}}}
function drawWants(){const w=$('#wants');if(!S.born||!S.live){w.replaceChildren();$('#papers').replaceChildren();$('#step2').hidden=true;$('#step3').hidden=true;return}$('#step2').hidden=false;
  const goal=want=>short(plan(journeys,{...S,want}).goal,items);w.replaceChildren(...['id','birth'].map(v=>el('label',{className:'pick'},el('input',{type:'radio',name:'want',value:v,checked:S.want===v,onchange:()=>{S.want=v;S.edits=[];clear();drawPapers();caseworker.draw()}}),' '+cap(article(goal(v))))));drawPapers()}
function drawPapers(){const p=current();$('#step3').hidden=!p;if(!p)return;const can=askable(p);
  $('#papers').replaceChildren(...Object.entries(journeys.groups).map(([g,t])=>[t,can.filter(x=>items[x].group===g)]).filter(([,xs])=>xs.length).map(([t,xs])=>el('fieldset',{},el('legend',{},t),el('div',{className:'ticks'},xs.map(x=>el('label',{className:'tick'},el('input',{type:'checkbox',value:x,checked:S.have.has(x),onchange:e=>{e.target.checked?S.have.add(x):S.have.delete(x);clear();count();caseworker.draw()}}),el('span',{},cap(items[x].label),items[x].hint&&el('small',{},items[x].hint))))))));count()}
function count(){const n=$('#papers').querySelectorAll('input:checked').length;$('#count').textContent=n?`${n} ticked`:'Nothing ticked'}
document.querySelectorAll('input[name=born],input[name=live]').forEach(r=>r.onchange=()=>{S[r.name]=r.value;S.edits=[];clear();drawWants();caseworker.draw()});
/** Fills the page from a scenario, or from nothing. */
function load(x={}){Object.assign(S,{born:x.born||'',live:x.live||'',want:x.want||'',have:new Set(x.have||[]),edits:[]});document.querySelectorAll('input[name=born],input[name=live]').forEach(r=>r.checked=S[r.name]===r.value);clear();drawWants()}
$('#reset').onclick=()=>{load();S.received={};agent.reset();caseworker.draw();$('#step1').scrollIntoView();$('input[name=born]').focus();say('Everything is cleared.')};
$('#check').onclick=()=>ask();$('#journey').onsubmit=e=>e.preventDefault();
addEventListener('pageshow',e=>{if(e.persisted){load();S.received={};agent.reset();caseworker.draw()}});// a shared computer: "Back" must not bring the last person's papers back
function view(){const v=location.hash==='#caseworker'?'caseworker':'start';$('#view-start').hidden=v!=='start';$('#view-caseworker').hidden=v!=='caseworker';document.querySelectorAll('nav a').forEach(a=>a.dataset.view===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));document.title=v==='start'?'First Paper: find a way through ID and birth certificate rules':'Caseworker view, First Paper';if(v==='caseworker'){caseworker.draw();$('#view-caseworker h1').focus();scrollTo(0,0)}else if(location.hash==='#start')scrollTo(0,0)}
addEventListener('hashchange',view);
caseworker.start({S,items,journeys,desks,current,load,ask,askable,names,say});
$('#hero-loop').append(drawOffices([{name:'Birth records office',gives:'Birth certificate',asks:'Photo ID'},{name:'ID card office',gives:'ID card with your photo',asks:'Birth certificate'}],'The birth records office gives birth certificates and asks for photo ID. The ID card office gives a photo ID card and asks for a birth certificate.'),el('p',{className:'caption'},'Each rule looks reasonable alone. Read together, they can go round in a circle.'));
$('#desks').append(...Object.values(desks).map(d=>el('li',{},el('a',{href:d.base+'/'},d.name+' rule desk'))));
load();view();document.body.dataset.ready='1';
