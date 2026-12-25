// The papers and the arrows between them. Every drawing has the same content as text.
import {svg,el} from './dom.mjs';import {short,cap,article} from './present.mjs';
const rose=(cx,cy,r,c)=>[...Array(9)].map((_,i)=>svg('ellipse',{cx,cy,rx:r,ry:r*.38,fill:'none',stroke:c,'stroke-width':.8,transform:`rotate(${i*20} ${cx} ${cy})`}));
const lines=(x,y,w,n,gap,c)=>[...Array(n)].map((_,i)=>svg('rect',{x,y:y+i*gap,width:w*(i===n-1?.6:1),height:3,fill:c}));
export function drawPaper(shape,tone='#1c3a63'){const s=(...c)=>svg('svg',{viewBox:'0 0 120 96','aria-hidden':'true',focusable:'false'},...c);
  if(shape==='certificate')return s(svg('rect',{x:24,y:2,width:72,height:92,fill:'#fff',stroke:tone,'stroke-width':2.5}),svg('rect',{x:30,y:8,width:60,height:80,fill:'none',stroke:tone,'stroke-width':1,'stroke-dasharray':'2 1.5'}),rose(60,29,13,tone),lines(39,50,42,4,8,tone),svg('circle',{cx:78,cy:79,r:5.5,fill:tone}));
  if(shape==='card')return s(svg('rect',{x:8,y:16,width:104,height:66,fill:'#fff',stroke:tone,'stroke-width':2.5}),svg('rect',{x:17,y:27,width:30,height:38,fill:'none',stroke:tone,'stroke-width':2}),svg('circle',{cx:32,cy:41,r:6,fill:tone}),svg('path',{d:'M21 63c2-13 20-13 22 0z',fill:tone}),lines(56,31,46,4,10,tone));
  if(shape==='booklet')return s(svg('rect',{x:28,y:3,width:64,height:90,fill:tone}),svg('circle',{cx:60,cy:40,r:15,fill:'none',stroke:'#fff','stroke-width':2}),svg('path',{d:'M45 40h30M60 25c-9 9-9 21 0 30M60 25c9 9 9 21 0 30',fill:'none',stroke:'#fff','stroke-width':1.5}),svg('rect',{x:44,y:70,width:32,height:4,fill:'#fff'}));
  return s(svg('rect',{x:34,y:8,width:62,height:74,fill:'#fff',stroke:tone,'stroke-width':2}),svg('rect',{x:24,y:16,width:62,height:74,fill:'#fff',stroke:tone,'stroke-width':2.5}),lines(33,28,44,5,11,tone))}
const doc=(x,items,tone)=>el('span',{className:'doc'},drawPaper(items[x]?.shape,tone),cap(short(x,items)));
const arrow=()=>svg('svg',{viewBox:'0 0 80 16','aria-hidden':'true'},svg('path',{d:'M2 8h72M66 2l9 6-9 6',fill:'none',stroke:'currentColor','stroke-width':3,'stroke-linecap':'square','stroke-linejoin':'miter'}));
/** Two offices, each giving what the other asks for. The first arrow runs from what one asks for to where it comes from. */
export const drawOffices=(two,words)=>el('div',{className:'offices loop',role:'img','aria-label':words},two.flatMap((o,i)=>[i>0&&el('div',{className:'o-gap'}),el('div',{className:'o-name'},o.name),...['gives','asks'].map(k=>el('div',{className:`o-row ${k} ${'ab'[i]}`},el('span',{},k==='gives'?'Gives':'Asks for'),el('b',{},o[k])))]),el('div',{className:'wire down'}),el('div',{className:'wire up'}));
/** A circle of papers. steps: the rules in it, which name the offices. */
export function drawLoop(xs,items,steps){const T='#9a2a20',words=xs.map((x,i)=>`${cap(short(x,items))} needs ${short(xs[(i+1)%xs.length],items)} first`).join('. ')+'.';
  if(xs.length===2)return drawOffices(xs.map((x,i)=>({name:steps.find(s=>s.gives.includes(x)).officeName,gives:cap(short(x,items)),asks:cap(short(xs[1-i],items))})),words);
  return el('div',{className:'chain loop stamp',role:'img','aria-label':words},xs.flatMap(x=>[doc(x,items,T),el('span',{className:'arrows'},el('span',{},'needs',arrow()))]),doc(xs[0],items,T))}
/** The papers in the order you get them. */
export function drawRoute(route,items){return el('div',{className:'chain',role:'img','aria-label':'What you have, then '+route.map(s=>s.gives.map(x=>short(x,items)).join(' and ')).join(', then ')+'.'},el('span',{className:'doc'},drawPaper('papers'),'What you have'),route.flatMap(s=>[el('span',{className:'next'},arrow()),doc(s.gives[0],items)]))}
/** Which paper can be asked for before which. Arrow: "needs, or accepts, that paper". */
export function drawGraph(rules,items,loop=[]){
  const nodes=[...new Set(rules.flatMap(r=>r.gives))],at={certificate:[88,80],card:[292,80],booklet:[190,290]},edges=new Set();
  for(const r of rules)for(const q of r.requires)for(const l of q.anyOf)for(const x of l)if(nodes.includes(x))for(const g of r.gives)if(g!==x)edges.add(g+'>'+x);
  const inLoop=e=>{const [a,b]=e.split('>');return loop.includes(a)&&loop.includes(b)},pos=x=>at[items[x].shape];
  const line=e=>{const [a,b]=e.split('>').map(pos),dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy),ux=dx/n,uy=dy/n,off=11,cut=p=>!dy?66:p[1]<200?86:62,x1=a[0]+ux*cut(a)-uy*off,y1=a[1]+uy*cut(a)+ux*off,x2=b[0]-ux*cut(b)-uy*off,y2=b[1]-uy*cut(b)+ux*off,hot=inLoop(e),c=hot?'#9a2a20':'#4c5c73';
    return svg('path',{d:`M${x1} ${y1}L${x2} ${y2}M${x2-ux*10-uy*6} ${y2-uy*10+ux*6}L${x2} ${y2}L${x2-ux*10+uy*6} ${y2-uy*10-ux*6}`,stroke:c,'stroke-width':hot?4:2,fill:'none','stroke-linecap':'round'})};
  const words=nodes.map(g=>{const to=[...edges].filter(e=>e.startsWith(g+'>')).map(e=>article(short(e.split(">")[1],items)));return to.length?`${cap(short(g,items))}: the office can ask for ${to.join(' or ')}`:''}).filter(Boolean);
  return {words,node:svg('svg',{viewBox:'0 0 380 370',class:'graph',role:'img','aria-label':words.join('. ')+'.'},[...edges].sort((a,b)=>inLoop(a)-inLoop(b)).map(line),nodes.map(x=>{const [cx,cy]=pos(x),p=drawPaper(items[x].shape,loop.includes(x)?'#9a2a20':'#1c3a63');for(const [k,v] of Object.entries({x:cx-45,y:cy-48,width:90,height:72}))p.setAttribute(k,v);const t=svg('text',{x:cx,y:cy+42,'text-anchor':'middle'});const w=cap(short(x,items)).split(' ');[w.slice(0,1),w.slice(1)].forEach((q,i)=>{const s=svg('tspan',{x:cx,dy:i?17:0});s.textContent=q.join(' ');t.append(s)});return [p,t]}))}}
const mark=(d,c)=>svg('svg',{viewBox:'0 0 20 20','aria-hidden':'true'},svg('path',{d,fill:'none',stroke:c,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));
export const yes=()=>mark('M3 11l5 5L17 4','#1c3a63'),no=()=>svg('svg',{viewBox:'0 0 20 20','aria-hidden':'true'},svg('rect',{x:2.5,y:2.5,width:15,height:15,fill:'none',stroke:'#9a2a20','stroke-width':2.5,'stroke-dasharray':'3.4 2.4'}));
