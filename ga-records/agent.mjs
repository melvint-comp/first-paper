// The agent engine and the message box. A visitor's key stays in this page's memory and goes only to the address typed beside it.
import {Engine} from './runtime/engine.js';import {$,el} from './dom.mjs';
const base=new URL('./',import.meta.url).href.replace(/\/$/,'');let engine=null,made='',turn=null;const stopped=()=>Object.assign(Error('Stopped, because something on the page changed.'),{stopped:true});
const SCRIPT=base+'/model/v1/chat/completions';let inPage=false;
/** The service worker answers for the no-key script when it can. After a forced reload, in some private windows, or while another folder's worker is in charge, it cannot. Then the page answers itself, with the same script. */
async function scriptReady(){const mine=()=>navigator.serviceWorker?.controller?.scriptURL===base+'/sw.js';
  try{await navigator.serviceWorker.register('./sw.js');const wait=ms=>new Promise(f=>setTimeout(f,ms));await Promise.race([navigator.serviceWorker.ready,wait(3000)]);for(let i=0;i<10&&!mine();i++)await wait(50)}catch{}
  if(mine()||inPage)return;await import('./fixed-script.js');inPage=true;const real=globalThis.fetch;
  globalThis.fetch=(url,o)=>url===SCRIPT&&o?.method==='POST'?globalThis.fixedScript(new Request(url,o)):real.call(globalThis,url,o)}
function consent(info){// Approved in advance only for the named desks, and only for the exact question the visitor was shown.
  if(info.kind==='network'&&agent.approved.hosts.has(info.peerOrigin)&&info.requestText===agent.approved.question)return Promise.resolve('allow');
  return new Promise(res=>{const done=v=>{card.remove();res(v)};const card=el('div',{className:'consent'},el('p',{},`Ask ${info.peerOrigin}? It will receive only this: "${info.requestText}"`),el('button',{type:'button',textContent:'Allow',onclick:e=>done(e.isTrusted?'allow':'decline')}),el('button',{type:'button',textContent:'No',onclick:()=>done('decline')}));($('#waiting')?.parentElement||$('#answers')).append(card);card.scrollIntoView({block:'nearest'})})}
async function getEngine(mine){const key=$('#key').value.trim(),url=$('#router').value.trim(),model=$('#model').value.trim(),id=[key,url,model].join('\n');if(engine&&made===id)return engine;
  if(key&&!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(url))throw Error('The AI address must start with https://');if(key&&!model)throw Error('Type the name of the model to use.');if(!key)await scriptReady();if(turn!==mine)throw stopped();
  const e=engine=new Engine({originUrl:base,sandboxWorkerUrl:base+'/none.js',byokKey:key,routerOverride:key?url:'',modelOverride:key?model:''});made=id;e.onConsent=info=>engine===e?consent(info):Promise.resolve('decline');
  const run=e.actions.execute.bind(e.actions);// keep each tool's exact result, so facts never depend on how a model retells them
  e.actions.execute=async(plan,...r)=>{if(engine!==e)throw stopped();const got=await run(plan,...r);if(engine!==e)throw stopped();for(const x of got||[])if(x.status==='succeeded')agent.onReceipt?.({ref:x.action,result:x.result});return got};
  await e.loadTop();return e}
export const agent={busy:false,last:'',onReceipt:null,/** what the visitor approved for the current run */approved:{hosts:new Set(),question:''},
  /** Drops the run in progress. The engine cannot be cancelled, so its later results are refused instead. */
  stop(){if(!turn)return;const t=turn;turn=engine=null;this.busy=false;$('#send').disabled=false;this.approved={hosts:new Set(),question:''};t.stop()},
  reset(){this.stop();engine=null;$('#answers').replaceChildren()},
  /** Runs the network once. Throws with a plain message if it cannot, or an error marked `stopped` if it was dropped. */
  async run(text){if(this.busy)throw Error('Still working on the last request.');const mine=turn={},gone=new Promise((_,no)=>mine.stop=()=>no(stopped()));gone.catch(()=>{});this.busy=true;$('#send').disabled=true;
    try{const r=await Promise.race([getEngine(mine).then(e=>e.run(text)),gone]);return this.last=typeof r==='string'?r:r?.text||String(r)}catch(e){if(turn===mine)engine=null;throw e}finally{if(turn===mine){turn=null;this.busy=false;$('#send').disabled=false}}},
  async say(text){if(this.busy||!text.trim())return;$('#answers').append(el('p',{className:'you'},'You: '+text));const out=el('p',{className:'agent'},'Working…');$('#answers').append(out);try{out.textContent=await this.run(text)}catch(e){this.last=out.textContent=e.stopped?e.message:'Something went wrong: '+e.message}}};
// The address and model stay empty until the visitor picks a provider.
$('#provider').onchange=e=>{const o=e.target.value==='openai';$('#router').value=o?'https://api.openai.com/v1':'';$('#model').value=o?'gpt-4.1-mini':''};
$('#send').onclick=()=>{const t=$('#q').value;$('#q').value='';agent.say(t)};$('#q').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#send').click()}};
globalThis.chat=agent;
