// Office files: checking them, and turning them into the plain rule list the solver reads. Runs in the browser and in Node.
// The format is described in docs/adding-an-office.md.
const TYPES=['official page','official form','official flyer','official form, unofficial copy','regulation','regulation, unofficial copy','law, unofficial copy'];
const text=(x,max=600)=>typeof x==='string'&&x.trim()!==''&&x.length<=max;
const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const https=u=>{try{const x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password}catch{return false}};
const pick=(from,k)=>k===0?[[]]:from.flatMap((x,i)=>pick(from.slice(i+1),k-1).map(r=>[x,...r]));

/** Accepted papers, written short: "a" is one paper, ["a","b"] is both, {count:2,of:[...]} is any two. Returns the solver's list of lists. */
export const expand=anyOf=>anyOf.flatMap(x=>typeof x==='string'?[[x]]:Array.isArray(x)?[x]:pick(x.of,x.count));

/** Problems with one office file. An empty list means it can be used. Never throws. */
export function validateOffice(o,{items,id,issues}){
  if(!isObject(o))return ['the answer is not an office file'];
  const e=[],need=(ok,m)=>{if(!ok)e.push(m)},known=x=>typeof x==='string'&&Object.hasOwn(items,x);
  need(o.format==='first-paper-office/1','unknown format');need(o.id===id,`id is not ${id}`);
  for(const k of ['name','office','jurisdiction','network','scope'])need(text(o[k]),`${k} is missing`);
  if(!isObject(o.sources)||!Object.keys(o.sources).length)return [...e,'sources are missing'];
  for(const [k,s] of Object.entries(o.sources)){if(!isObject(s)){e.push(`source ${k} is not an object`);continue}
    need(text(s.title),`source ${k} has no title`);need(text(s.url,2000)&&https(s.url),`source ${k} is not an https address`);need(TYPES.includes(s.type),`source ${k} has no known type`);
    need(/^\d{4}-\d\d-\d\d$/.test(s.checked),`source ${k} has no checked date`);need(s.dated==null||text(s.dated),`source ${k} has a bad date`);if(/unofficial copy$/.test(s.type))need(text(s.host),`source ${k} does not name its host`)}
  const cite=(c,at)=>{need(isObject(c)&&text(c.quote),`${at} has no quote`);need(isObject(c)&&Object.hasOwn(o.sources,c.source),`${at} has no known source`)};
  const conflicts=(list,at)=>{if(list===undefined)return;if(!Array.isArray(list)){e.push(`${at} has a bad conflict list`);return}
    for(const c of list){need(isObject(c)&&text(c.id)&&text(c.text)&&text(c.reading)&&Array.isArray(c.evidence)&&c.evidence.length&&(c.items===undefined||Array.isArray(c.items)&&c.items.every(known)),`${at} has an incomplete conflict`);if(Array.isArray(c?.evidence))c.evidence.forEach(x=>cite(x,at+' conflict'))}};
  if(o.notes!==undefined&&!Array.isArray(o.notes))e.push('notes is not a list');else for(const n of o.notes||[]){need(text(n?.text),'notes has an empty entry');if(n?.source!==undefined)cite(n,'a note')}
  if(!Array.isArray(o.procedures)||!o.procedures.length||o.procedures.length>40)return [...e,'procedures is not a usable list'];
  const seen=new Set();
  for(const [i,p] of o.procedures.entries()){if(!isObject(p)){e.push(`procedures entry ${i} is not an object`);continue}
    const at=text(p.id,60)?p.id:`procedure ${i}`;need(text(p.id,60),`${at} has no id`);need(!seen.has(p.id),`${at} appears twice`);seen.add(p.id);need(text(p.label),`${at} has no usable label`);
    if(!Array.isArray(p.gives)||!p.gives.length)e.push(`${at} gives nothing`);else for(const g of p.gives){need(known(g),`${at} gives unknown item ${g}`);need(issues.includes(g),`${at}: this office may not issue ${g}`)}
    need(p.certainty===undefined||p.certainty==='unclear',`${at} has an unknown certainty`);const unclear=p.certainty==='unclear';
    if(unclear){need(text(p.why),`${at} is unclear but has no why`);if(!Array.isArray(p.evidence)||!p.evidence.length)e.push(`${at} is unclear but has no evidence`);else p.evidence.forEach(x=>cite(x,at))}
    conflicts(p.conflicts,at);
    if(!Array.isArray(p.requires)){e.push(`${at} has no requires list`);continue}need(unclear||p.requires.length,`${at} asks for nothing`);
    const rs=new Set();for(const r of p.requires){if(!isObject(r)){e.push(`${at} has a bad requirement`);continue}
      const ra=`${at}.${r.id}`;need(text(r.id,60)&&!rs.has(r.id),`${ra} has no id of its own`);rs.add(r.id);need(text(r.label),`${ra} has no usable label`);cite(r,ra);
      if(r.also!==undefined&&!Array.isArray(r.also))e.push(`${ra} has a bad also list`);else (r.also||[]).forEach(x=>cite(x,ra));for(const k of ['open','omits'])need(r[k]===undefined||text(r[k]),`${ra} has a bad ${k}`);conflicts(r.conflicts,ra);
      if(!Array.isArray(r.anyOf)||!r.anyOf.length||r.anyOf.length>60){e.push(`${ra} has no accepted papers`);continue}
      for(const x of r.anyOf){const many=isObject(x),list=typeof x==='string'?[x]:many?x.of:x;
        if(!Array.isArray(list)||!list.length||list.length>30){e.push(`${ra} has an empty alternative`);continue}
        if(many)need(Number.isInteger(x.count)&&x.count>1&&x.count<=3&&x.count<=list.length,`${ra} has a bad count`);
        for(const y of list)need(known(y),`${ra} names unknown item ${String(y).slice(0,40)}`)}}}
  return e;
}

/** Which offices matter for one journey, and which paper is wanted. want: 'id' or 'birth'. */
export function plan(journeys,{born,live,want}){const b=journeys.places[born].birth,i=journeys.places[live].id;return {goal:want==='id'?i.item:b.item,offices:[b.office,i.office,...journeys.always],core:[b.item,i.item],ignore:journeys.notFor?.[born]||[],born,live,want}}

/** Checks what the desks sent and joins it. Each rule keeps its office in its id, so one desk can never replace another desk's rule. */
export function combine({plan,journeys,items,received}){
  const rules=[],missing=[],refused={},used={};
  for(const id of plan.offices){const o=received[id];if(o===undefined){missing.push(id);continue}
    const errors=validateOffice(o,{items,id,issues:journeys.issues[id]||[]});if(errors.length){refused[id]=errors;continue}
    used[id]=o;const src=k=>({key:k,...o.sources[k]}),cite=c=>({quote:c.quote,source:src(c.source)}),conf=(list=[])=>list.map(c=>({...c,office:id,evidence:c.evidence.map(cite)}));
    for(const p of o.procedures)rules.push({id:`${id}/${p.id}`,office:id,officeName:o.office,label:p.label,gives:p.gives,certainty:p.certainty,why:p.why,evidence:(p.evidence||[]).map(cite),conflicts:conf(p.conflicts),
      requires:p.requires.map(r=>({id:r.id,label:r.label,...cite(r),also:(r.also||[]).map(cite),open:r.open,omits:r.omits,conflicts:conf(r.conflicts),accepts:r.anyOf,anyOf:expand(r.anyOf)}))})}
  return {rules,missing,refused,offices:used};
}
