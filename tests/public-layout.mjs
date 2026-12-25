// The layout we publish: the guide in one folder, and each rule desk in a folder inside it, all on one address. Also: the no-key script when a service worker cannot help.
// Usage: node tests/public-layout.mjs <official repo>
import fs from 'node:fs';import path from 'node:path';import {buildPublic} from '../app/build.mjs';import {serveFolder} from '../app/static.mjs';import {FIVE} from './load.mjs';
const {browser,checks}=await import('./page.mjs'),{ok,end}=checks(),t0=Date.now(),out=path.resolve('tmp/public-layout'),A='http://127.0.0.1:8520',B=A+'/first-paper';
fs.rmSync(out,{recursive:true,force:true});buildPublic(path.join(out,'first-paper'),B+'/');const s=await serveFolder(out,A,'max-age=600');
const b=await browser(process.argv[2],9395),posts=()=>b.requests.filter(r=>r.method==='POST').map(r=>r.url);let code=1;
const ready=async p=>{await b.wait(300);await p.until(`document.body.dataset.ready==='1'`)},hard=async p=>{await p.send('Page.reload',{ignoreCache:true});await ready(p)};
const askDesk=async d=>{await d.type('#q','Which papers do you ask for?');await d.click('#send');await d.until('!chat.busy&&chat.last');return d.ev('chat.last')};
try{const p=await b.page(B+'/');await p.setup('GA','GA','id',FIVE);
  await p.click('#check');await p.until(`document.querySelector('#allow')`);const box=await p.text('.consentbox');
  ok('before contact: each desk is named with its own folder, and nothing claims separate sites',['ga-records','ga-id','us-passport'].every(x=>box.includes('127.0.0.1:8520/first-paper/'+x))&&!/separate sites/.test(box)&&/not by the offices/.test(box),box);
  ok('Georgia, five papers: all three desks answer, and the answer is a circle',await p.find()==='circle',await p.text('#result'));
  ok('the guide uses its own script',posts().length>4&&posts().every(u=>u===B+'/model/v1/chat/completions'),posts());
  await p.click('#reset');await p.setup('IL','IL','id',FIVE);ok('Illinois, five papers: a route',await p.find()==='route',await p.text('#result'));
  await hard(p);ok('(a forced reload really leaves the page with no service worker)',await p.ev('navigator.serviceWorker.controller===null'));
  await p.setup('GA','GA','id',FIVE);ok('after a forced reload the main button still gives the answer',await p.find()==='circle',await p.text('#result'));
  const d=await b.page(B+'/il-records/');ok('a desk opened after the guide answers for itself',/Illinois Department of Public Health.*unofficial desk/.test(await askDesk(d)),await d.ev('chat.last'));
  await hard(d);ok('a desk answers after a forced reload',/unofficial desk/.test(await askDesk(d)),await d.ev('chat.last'));
  const q=await b.page(B+'/');await q.send('Page.addScriptToEvaluateOnNewDocument',{source:'delete Navigator.prototype.serviceWorker'});await q.send('Page.reload');await ready(q);const n=posts().length;
  ok('(this page has no service worker support)',await q.ev(`!('serviceWorker' in navigator)`));await q.setup('GA','GA','id',FIVE);
  ok('with no service worker support the main button still gives the answer',await q.find()==='circle',await q.text('#result'));ok('and the script\'s messages never leave the page',posts().length===n,posts().slice(n));
  ok('nothing outside this computer was contacted, and no page errors',!b.errors.length&&b.requests.filter(r=>/^https?:/.test(r.url)).every(r=>r.url.startsWith(A)),b.errors);
}catch(e){ok('run finished',false,String(e.stack))}finally{await b.stop();s.close();fs.rmSync(out,{recursive:true,force:true});code=end(t0);process.exit(code)}
