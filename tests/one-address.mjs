// The way a static host such as GitHub Pages would serve it: all six sites in folders of one address. Usage: node tests/one-address.mjs <official repo>
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import {build,ORIGINS} from '../app/build.mjs';import {FIVE} from './load.mjs';
const {browser,checks}=await import('./page.mjs'),{ok,end}=checks(),t0=Date.now(),out=path.resolve('tmp/one-address'),B='http://127.0.0.1:8510',O=Object.fromEntries(Object.keys(ORIGINS).map(id=>[id,`${B}/${id==='guide'?'first-paper':'fp-'+id}`]));
build(out,{origins:O});for(const id of Object.keys(O))fs.renameSync(path.join(out,id),path.join(out,O[id].slice(B.length+1)));
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css'};
const s=http.createServer((q,r)=>{const f=path.join(out,decodeURIComponent(new URL(q.url,B).pathname).replace(/\/$/,'/index.html'));if(!['GET','HEAD'].includes(q.method)){r.writeHead(405);return r.end()}if(!f.startsWith(out+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'content-type':(T[path.extname(f)]||'text/plain')+'; charset=utf-8','access-control-allow-origin':'*','cache-control':'max-age=600'});r.end(fs.readFileSync(f))});await new Promise(f=>s.listen(8510,'127.0.0.1',f));
const b=await browser(process.argv[2],9391);let code=1;try{const p=await b.page(O.guide+'/');
  await p.setup('GA','GA','id',FIVE);ok('Georgia, five papers: all three desks answer, and the answer is a circle',await p.find()==='circle',await p.text('#result'));
  await p.click('#reset');await p.setup('IL','IL','id',FIVE);ok('Illinois, five papers: a route',await p.find()==='route',await p.text('#result'));
  const m=[...new Set(b.requests.filter(r=>r.method==='POST').map(r=>r.url))];ok('the no-key script answers from the guide\'s own folder',m.length===1&&m[0]===O.guide+'/model/v1/chat/completions',m);
  const d=await b.page(O['il-records']+'/');await d.type('#q','Which papers do you ask for?');await d.click('#send');await d.until('!chat.busy&&chat.last');ok('a desk works alone in its own folder',/unofficial desk/.test(await d.ev('chat.last')),await d.ev('chat.last'));
  ok('nothing outside this computer was contacted, and no page errors',!b.errors.length&&b.requests.filter(r=>/^https?:/.test(r.url)).every(r=>r.url.startsWith(B)),b.errors)
}catch(e){ok('run finished',false,String(e.stack))}finally{await b.stop();s.close();fs.rmSync(out,{recursive:true,force:true});code=end(t0);process.exit(code)}
