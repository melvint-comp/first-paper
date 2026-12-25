// Small helpers. Text is always set as text, never as markup, because rules come from other sites.
export const $=s=>document.querySelector(s);
export const el=(t,p={},...c)=>{const e=document.createElement(t);for(const [k,v] of Object.entries(p))if(v!=null)k in e&&!k.includes('-')&&k!=='role'?e[k]=v:e.setAttribute(k,v);e.append(...c.flat(9).filter(x=>x!=null&&x!==false&&x!==0));return e};
export const link=(url,text)=>{let u;try{u=new URL(url)}catch{}return u?.protocol==='https:'?el('a',{href:u.href,rel:'noopener noreferrer',target:'_blank'},text,el('span',{className:'sr'},' (opens a new tab)')):el('span',{},text)};
const NS='http://www.w3.org/2000/svg';
export const svg=(t,a={},...c)=>{const e=document.createElementNS(NS,t);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);e.append(...c.flat(9).filter(Boolean));return e};
export const day=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
