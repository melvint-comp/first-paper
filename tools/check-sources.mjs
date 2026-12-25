// Is every quote in the office files really in its source? Exact words, ignoring only spacing and quote-mark style.
// Usage: node tools/check-sources.mjs [folder of pages, default evidence/pages, then sources/] [--live: names are <office>-<source>]
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const dir=process.argv[2]||'evidence/pages',only=process.argv[3]?.split(',');
const norm=s=>s.replace(/&nbsp;|&#160;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&(rsquo|lsquo|#8217|#39|#x27);|[\u2018\u2019]/g,"'").replace(/&(ldquo|rdquo|quot);|[\u201c\u201d]/g,'"').replace(/\s+/g,' ').trim();
const cache={};const read=f=>cache[f]??=(()=>{const b=fs.readFileSync(f);if(b.subarray(0,4).toString()==='%PDF')return norm(execFileSync('pdftotext',['-enc','UTF-8',f,'-'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));
  return norm(b.toString('utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g,' ').replace(/<[^>]+>/g,' ')).replace(/ ([.,;:])/g,'$1')})();
let ok=0,bad=0,skip=0;const seen=new Set();
for(const f of fs.readdirSync('offices').filter(f=>!/^(items|journeys)/.test(f))){const o=JSON.parse(fs.readFileSync('offices/'+f,'utf8'));
  const walk=(x,at)=>{if(Array.isArray(x))return x.forEach((y,i)=>walk(y,at));if(!x||typeof x!=='object')return;
    if(x.quote&&x.source){const s=o.sources[x.source],p=[dir,'sources'].map(d=>path.join(d,s.saved)).find(fs.existsSync)||path.join(dir,s.saved);if(!fs.existsSync(p)){skip++}else if(read(p).includes(norm(x.quote))){ok++;seen.add(o.id+'/'+x.source)}else{bad++;console.log('NOT FOUND',o.id,at,x.source,'|',x.quote)}}
    for(const [k,y] of Object.entries(x))if(typeof y==='object')walk(y,x.id||at)};walk(o.notes,'notes');walk(o.procedures,'')
  for(const k of Object.keys(o.sources))if(!JSON.stringify([o.notes,o.procedures]).includes(`"source":"${k}"`)){bad++;console.log('UNUSED SOURCE',o.id,k)}}
console.log(`quotes found ${ok}, not found ${bad}, page not in this folder ${skip}, sources ${seen.size}`);process.exit(bad?1:0);
