// The words shown to people. It adds no facts: labels, quotes and links come from the office files.
export const article=l=>(/^[aeiou]/i.test(l)&&!/^(US|uni|uti|one)/.test(l)||/^(HS|SSN|MRI)/.test(l)?'an ':'a ')+l;
export const short=(x,items)=>items[x]?.short||items[x]?.label||x;
export const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
/** Lower-cases the first letter inside a sentence, but leaves "US", "ID" and the like alone. */
export const low=s=>/^[A-Z][A-Z0-9]/.test(s)?s:s.charAt(0).toLowerCase()+s.slice(1);
export const list=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
/** A paper inside a sentence: "a Georgia ID card", but "you know your ..." and "a parent ..." stay as they are. */
export const paper=(x,items)=>{const i=items[x];if(!i)return x;return i.kind==='paper'&&!/^(early|prison release)/.test(i.label)?article(i.label):i.label};

export function title(a,items){const g=article(short(a.goal,items));
  if(a.hypothetical)return a.status==='route'?`If this rule changed, there would be a route to ${g}`:a.status==='unknown'?'No answer: some rules are missing':'With this change, there is still no route';
  return {have:`You already have ${g}`,unknown:'No answer yet: some rules are missing',route:a.depends.length?`There is a route to ${g}, but it depends on someone else`:`There is a published route to ${g}`,circle:'No route found with these papers',blocked:'No route found with these papers'}[a.status]}

export function lead(a,items){
  if(a.status==='have')return 'You ticked the paper you want, so there is nothing to work out.';
  if(a.status==='unknown')return 'First Paper needs the rules from every office before it can answer. This does not mean there is no route.';
  if(a.status==='route'){const n=a.route.length,steps=n===1?'One step':`${n} steps`;
    return a.depends.length?`${steps}. It works only if ${list(a.depends.map(x=>items[x].acts||items[x].label))}.`:`${steps}, using what you ticked. The office makes the final decision.`}
  const base='Based on the published requirements reviewed, no alternative route was identified for this particular situation.';
  if(a.status==='circle')return `${base} ${a.loop.items.length===2?'Two offices each ask for a paper that the other one gives.':'Each paper is asked for before the next one can be given, and the last leads back to the first.'}`;
  return `${base} At least one requirement is not met yet.`}

export const stepTitle=(s,items)=>`${cap(s.label)}`;
export const gets=(s,items)=>`You get ${list(s.gives.map(x=>article(short(x,items))))}`;

/** Notes of the offices that appear in the answer, and of no other office. */
export function notesFor(a,offices){const shown=new Set([...(a.route||[]),...(a.loop?.steps||[]),...(a.checklist||[])].map(s=>s.office));
  return [...shown].flatMap(id=>offices[id]?[{office:id,officeName:offices[id].office,scope:offices[id].scope,notes:(offices[id].notes||[]).map(n=>({...n,source:n.source&&{key:n.source,...offices[id].sources[n.source]}}))}]:[])}

export const changeText=(set,items,who='you already have')=>set.map(c=>`${c.officeName} accepted something ${who} in place of “${c.label}”`).join(', and ');
export function searchText(a){const {size,limit}=a.changes;
  return size===null?`This is a hypothetical search, not a way to apply. First Paper tried every set of up to ${limit} requirements, and none opened a route. A larger change might, but it was not searched.`
    :`These are hypothetical changes, not ways to apply. First Paper tries every set of up to ${limit} requirements, smallest first, so no smaller set opens a route in the rules listed here. It only looks at requirements that ask for papers.`}
