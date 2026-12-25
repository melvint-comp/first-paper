// The published layout on a slow connection: how long the first answer takes, and what happens when the visitor changes something while the desks are answering.
// Usage: node tests/slow-network.mjs <official repo>
import fs from 'node:fs';import path from 'node:path';import {buildPublic} from '../app/build.mjs';import {serveFolder} from '../app/static.mjs';import {FIVE} from './load.mjs';
const {browser,checks}=await import('./page.mjs'),{ok,end}=checks(),t0=Date.now(),out=path.resolve('tmp/slow-network'),A='http://127.0.0.1:8540',B=A+'/first-paper',DELAY=150;
fs.rmSync(out,{recursive:true,force:true});buildPublic(path.join(out,'first-paper'),B);const s=await serveFolder(out,A,'max-age=600',DELAY),b=await browser(process.argv[2],9411);let code=1;
const start=async p=>{await p.click('#check');await p.until(`document.querySelector('#allow')`);await p.click('#allow')},done=p=>p.until(`!chat.busy&&document.querySelector('#answer-title')`,40000);
try{const p=await b.page(B+'/');await p.setup('GA','GA','id',FIVE);const n=b.requests.length,t=Date.now();await start(p);await done(p);const took=Date.now()-t,mine=b.requests.slice(n).map(r=>r.url);
  ok(`the first answer comes within 5 seconds when every file takes ${DELAY} ms (${(took/1000).toFixed(1)} s, ${mine.length} requests)`,await p.status()==='circle'&&took<5000);
  const copies=mine.filter(u=>/\/first-paper\/[a-z-]+\/runtime\//.test(u));ok('no desk makes the visitor download the agent engine again',!copies.length,copies.length);
  const q=await b.page(B+'/');await q.setup('GA','GA','id',FIVE);await start(q);await b.wait(400);ok('(the desks are still answering)',await q.status()==='loading'&&await q.ev('chat.busy'));
  await q.click('#reset');await q.setup('IL','IL','id',FIVE);await start(q);await done(q);ok('"Start again" while the desks are answering: the next answer is right',await q.status()==='route',await q.text('#result'));
  await b.wait(2500);ok('and the cleared request does not replace it later',await q.status()==='route'&&!await q.ev(`!!document.querySelector('.consent')`),await q.text('#result'));
  const r=await b.page(B+'/');await r.setup('GA','GA','id',FIVE);await start(r);await b.wait(400);await r.click('input[name=live][value=IL]');await b.wait(6000);
  ok('changing a place while the desks are answering: no answer for a mix of two situations',await r.ev(`!document.querySelector('#result').children.length`),await r.text('#result'));
  await r.click('input[name=want][value=id]');await start(r);await done(r);ok('and asking again gives the answer for the new place',await r.status()==='circle'&&/Illinois ID card/.test(await r.text('#result')),await r.text('#result'));
  ok('no page errors',!b.errors.length,b.errors);
}catch(e){ok('run finished',false,String(e.stack))}finally{await b.stop();s.close();fs.rmSync(out,{recursive:true,force:true});code=end(t0);process.exit(code)}
