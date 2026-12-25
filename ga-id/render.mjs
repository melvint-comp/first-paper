// Draws an answer. It shows what src/analyse.mjs returned and works nothing out itself.
import {el,link,day} from './dom.mjs';import {drawLoop,drawRoute,yes,no} from './draw.mjs';
import {title,lead,stepTitle,gets,notesFor,changeText,searchText,short,paper,cap,low,list} from './present.mjs';
export const sourceLine=s=>el('span',{},link(s.url,s.title),` (${s.type}${s.host?', hosted by '+s.host:''}${s.dated?', dated: '+s.dated:''}; checked ${day(s.checked)})`);
export const quotes=(list,label='Where this rule comes from')=>el('details',{className:'source'},el('summary',{},label),list.map(c=>el('blockquote',{},el('p',{},'“'+c.quote+'”'),el('p',{},sourceLine(c.source)))));
export const conflict=c=>el('div',{className:'conflict'},el('p',{},el('strong',{},'Official sources disagree. '),c.text),el('p',{},c.reading),quotes(c.evidence,'What each source says'));
const papers=(xs,items)=>list(xs.map(x=>paper(x,items)));
/** "any two of these", or a plain list, the way the office file wrote it. */
export function accepts(q,items){return el('ul',{},q.accepts.map(x=>typeof x==='string'?el('li',{},cap(items[x].label)):Array.isArray(x)?el('li',{},cap(papers(x,items))):el('li',{},cap(x.words||`any ${x.count} of these`)+':',el('ul',{},x.of.map(y=>el('li',{},cap(items[y].label)))))))}
const limits=q=>[q.open&&el('p',{className:'small'},q.open),q.omits&&el('p',{className:'small'},`Also on the official list, but not in First Paper: ${q.omits}.`)];
export function steps(route,items,level='h3'){return el('ol',{className:'steps'},route.map(s=>el('li',{},el(level,{},stepTitle(s,items)),el('p',{className:'small'},s.officeName+'. '+gets(s,items)+'.'),
  s.uses.map(u=>el('div',{className:'req'},el('p',{},el('strong',{},u.label+'. '),items[u.papers[0]].kind==='paper'?`You can use ${papers(u.papers,items)}.`:items[u.papers[0]].kind==='fact'?`You ticked that ${items[u.papers[0]].label}.`:`This needs ${papers(u.papers,items)}.`),u.conflicts.map(conflict),quotes([{quote:u.quote,source:u.source},...u.also]))),
  s.conflicts.filter(c=>!s.uses.some(u=>u.conflicts.includes(c))).map(conflict))))}
function checklistView(a,items){return el('section',{className:'missing'},el('h3',{},'What you have, and what is still missing'),a.checklist.map(c=>el('div',{className:'proc'},el('h4',{},`${cap(short(c.item,items))}: ${low(c.label)}`),
  el('ul',{className:'check'},c.requires.map(q=>el('li',{},q.met?yes():no(),el('strong',{},(q.met?'Met: ':'Missing: ')+q.label+'.'),q.met&&` ${cap(papers(q.papers,items))}.`,!q.met&&el('details',{},el('summary',{},'What this office accepts'),accepts(q,items),limits(q),quotes([{quote:q.quote,source:q.source},...q.also])))))))) }
function notesView(a,offices){const n=notesFor(a,offices);return n.length&&el('section',{className:'notes'},el('h3',{},'Good to know'),n.map(o=>el('div',{},el('h4',{},o.officeName),el('ul',{},el('li',{},'These rules are for: '+low(o.scope)),o.notes.map(x=>el('li',{},x.text,x.source&&[' ',link(x.source.url,'Source')]))))))}
export function changesView(a,items,{act}={}){return el('section',{className:'whatif'},el('h3',{},'What if a rule changed?'),el('p',{},searchText(a)),a.changes.size&&el('p',{},'A route would open if:'),a.changes.size&&el('ul',{},a.changes.sets.map(set=>el('li',{},cap(changeText(set,items)).replace(/([^.])$/,'$1.')))),act)}
/** The full answer. */
export function answerView(a,{items,offices,extra}){
  const h=el('h2',{tabIndex:-1,id:'answer-title'},title(a,items)),box=(...c)=>el('div',{className:'answer '+a.status,'data-status':a.status},el('div',{className:'verdict'},h,el('p',{className:'big'},lead(a,items))),...c),cols=(main,side)=>el('div',{className:'cols'},el('div',{className:'plan'},main),el('div',{className:'side'},side));
  if(a.status==='have')return box();
  if(a.status==='unknown')return box(el('ul',{className:'problems'},a.missing.map(id=>el('li',{},`No rules received from the ${extra?.names?.[id]||id} desk.`)),Object.keys(a.refused).map(id=>el('li',{},`The ${extra?.names?.[id]||id} desk sent rules that failed our checks, so they were not used.`))),extra?.retry);
  if(a.status==='route')return box(drawRoute(a.route,items),cols(el('section',{},el('h3',{},'What to do, in order'),steps(a.route,items,'h4')),notesView(a,offices)));
  const people=a.ways,loop=new Set(a.loop?.items||[]),one=a.onePaper.filter(x=>!loop.has(x));
  return box(a.loop&&el('div',{className:'split'},drawLoop(a.loop.items,items,a.loop.steps),el('div',{},el('h3',{},'Why you go round'),ruleList(a.loop.steps,items,loop),a.alsoMissing.length?el('p',{},`You are also missing: ${list(a.alsoMissing.map(low))}.`):null)),
    cols([(people.length||one.length)&&el('section',{className:'ways'},el('h3',{},'What could open a route'),
      people.length&&[el('p',{},'A route exists if one of these is true for you:'),people.map(w=>el('details',{className:'way','data-item':w.item},el('summary',{},cap(items[w.item].acts||items[w.item].label)),el('p',{className:'small'},items[w.item].hint+'.'),steps(w.route,items,'h4')))],
      one.length&&[el('p',{},'A route also exists with one more paper:'),el('details',{className:'one'},el('summary',{},one.length===1?'See the paper':`See the ${one.length} papers. Any one of them is enough`),el('ul',{},one.map(x=>el('li',{},cap(items[x].label),items[x].hint&&el('span',{className:'small'},` (${low(items[x].hint)})`)))))]),
    a.ask.length&&el('section',{className:'askabout'},el('h3',{},'Not clear from the rules, so ask the office'),a.ask.map(p=>el('div',{className:'conflict'},el('p',{},el('strong',{},p.label+'. '),p.why),el('p',{},'Ask: '+p.officeName+'.'),quotes(p.evidence,'What each source says')))),
    changesView(a,items,{act:extra?.act})],[checklistView(a,items),notesView(a,offices)]))}
/** The circle's rules, worded as rules and not as steps to take. */
function ruleList(steps,items,loop){return el('ul',{className:'rules'},steps.map(s=>el('li',{},el('p',{},`To give you ${s.gives.map(x=>paper(x,items)).join(', ')}, the ${s.officeName.replace(/^the /i,'')} asks for this: `,s.uses.filter(u=>u.papers.some(x=>loop.has(x))).map(u=>[el('strong',{},low(u.label)),`. That could be ${list(u.papers.map(x=>paper(x,items)))}, which you do not have.`])),s.uses.filter(u=>u.papers.some(x=>loop.has(x))).map(u=>[u.open&&el('p',{className:'small'},u.open),quotes([{quote:u.quote,source:u.source},...u.also])]))))}
