// The site's no-key model: a fixed script, NOT an LLM. It answers requests for the model address named in the manifest,
// so the agent engine talks to it exactly as it would to a hosted model. It picks tools by simple rules and never writes facts:
// every fact in its answers comes from a tool result.
// A plain script, so that both the service worker (sw.js) and the page itself (agent.mjs) can load it.
const flat=c=>typeof c==='string'?c:(c||[]).map(p=>p.text||'').join('');
const parse=s=>{try{return JSON.parse(s)}catch{return s}};
const words=s=>new Set(String(s).toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2));
const say=r=>typeof r==='string'?r:r?.result?.text||r?.text||(r?.error?'I could not read that: '+r.error:JSON.stringify(r?.result??r));
/** Fill a tool's required inputs from the request: an allowed value the request mentions, else the first allowed value. */
function fill(schema,ask){const said=ask.toLowerCase(),out={};for(const k of schema?.required||[]){const p=schema.properties?.[k]||{};
  out[k]=p.enum?p.enum.find(v=>said.includes(String(v).toLowerCase()))??p.enum[0]:p.type==='number'||p.type==='integer'?0:p.type==='boolean'?false:p.type==='array'?[]:p.type==='object'?{}:ask}return out}
function next({messages:m,tools=[]}){
  const T=tools.map(t=>t.function),has=n=>T.find(t=>t.name===n),u=m.map(x=>x.role).lastIndexOf('user'),ask=flat(m[u]?.content).trim(),after=m.slice(u+1);
  const done=after.flatMap(x=>(x.tool_calls||[]).map(c=>c.function.name)),results=after.filter(x=>x.role==='tool').map(x=>parse(flat(x.content)));
  const direct=ask.match(/^([a-z][a-z0-9_]+):\s*([\s\S]+)/i);
  if(direct&&has(direct[1]))return done.length?{text:say(results[0])}:{call:direct[1],args:{request:direct[2]}};
  if(has('website_get_situation')){
    if(!done.length)return /^(what|who|how|why|help)\b/i.test(ask)&&!/\b(paper|get|need|route)\b/i.test(ask)?{text:'Tick the papers you have, then ask me to check. I ask each office desk for its rules, and exact code looks for a route. I am a fixed script unless you add an AI key. This is unofficial and is not legal advice.'}:{call:'website_get_situation',args:{}};
    const s=results[0]?.result||{},office=(s.desks||[]).find(d=>has(d)&&!done.includes(d));
    if(office)return {call:office,args:{request:s.question}};
    if(!done.includes('route_checker'))return {call:'route_checker',args:{request:'Find a route from the rules the desks gave.'}};
    return {text:say(results.at(-1))}}
  const mine=T.filter(t=>t.name.startsWith('website_'));
  if(!mine.length)return {text:'I have no tool for that.'};
  if(done.length)return {text:say(results.at(-1))};
  const w=words(ask),score=t=>[...words(t.name)].filter(x=>w.has(x)).length*3+[...words(t.description)].filter(x=>w.has(x)).length;
  const best=mine.reduce((a,b)=>score(b)>score(a)?b:a);return {call:best.name,args:fill(best.parameters,ask)}}
let n=0;
const sse=d=>`data: ${JSON.stringify({id:'script',object:'chat.completion.chunk',model:'fixed-script',choices:[{index:0,...d}]})}\n\n`;
async function answer(request){let r;try{r=next(await request.json())}catch(e){return new Response(JSON.stringify({error:{message:String(e.message)}}),{status:400,headers:{'content-type':'application/json'}})}
  const delta=r.call?{role:'assistant',tool_calls:[{index:0,id:'c'+ ++n+Date.now(),type:'function',function:{name:r.call,arguments:JSON.stringify(r.args)}}]}:{role:'assistant',content:r.text};
  return new Response(sse({delta,finish_reason:null})+sse({delta:{},finish_reason:r.call?'tool_calls':'stop'})+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream','cache-control':'no-store'}})}
globalThis.fixedScript=answer;
