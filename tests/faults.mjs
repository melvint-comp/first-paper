// Shows that the tests can fail. Plants one fault at a time in a copy of the project and expects the tests to notice.
// Usage: node tests/faults.mjs            logic, wording and data faults (no browser)
//        node tests/faults.mjs <official repo>   also accessibility and privacy faults, in Chrome
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const ROOT=path.resolve(import.meta.dirname,'..'),T=path.join(ROOT,'tmp/faults'),repo=process.argv[2];
const A='src/analyse.mjs',R='src/rules.mjs',P='src/present.mjs';
const FAULTS=[
 ['unclear rules counted as routes',A,"published=rules.filter(r=>r.certainty!=='unclear')",'published=rules'],
 ['official conflicts not reported',A,'conflicts:[...(r.conflicts||[]),...uses.flatMap(u=>u.conflicts)]','conflicts:[]'],
 ['help from another person not reported',A,'.filter(x=>!isPaper(items,x)),conflicts:route','.filter(x=>false),conflicts:route'],
 ['impossible papers suggested',A,'isPaper(items,x)&&!ignore.includes(x)','isPaper(items,x)'],
 ['circle reported outside the core papers',A,'core||[...new Set','null||[...new Set'],
 ['other missing papers hidden',A,'alsoMissing:loop?loop.alsoMissing:[]','alsoMissing:[]'],
 ['hypothetical answer not marked',A,'hypothetical:true,edits','hypothetical:false,edits'],
 ['hypothetical change leaks into the published answer',A,'published:analyse({rules,items','published:analyse({rules:applyEdits(rules,edits),items'],
 ['search stops after one requirement',A,'LIMIT=3','LIMIT=1'],
 ['answers although a desk is missing',A,'if(errors.length)return {...base,status:\'unknown\'','if(false)return {...base,status:\'unknown\''],
 ['route that needs help preferred',A,'findRoute(clean,papers,goal)||findRoute(rules,papers,goal)||',''],
 ['a desk may issue any paper',R,'need(issues.includes(g)','need(true||issues.includes(g)'],
 ['unknown papers accepted',R,'for(const y of list)need(known(y)','for(const y of list)need(true'],
 ['source addresses not checked',R,'text(s.url,2000)&&https(s.url)','text(s.url,2000)'],
 ['rules without a quote accepted',R,'need(isObject(c)&&text(c.quote)','need(true'],
 ['"any two" read as "any one"',R,'pick(x.of,x.count)','pick(x.of,1)'],
 ['one desk can replace another desk\'s rule',R,'id:`${id}/${p.id}`','id:p.id'],
 ['claims that nothing is possible',P,'Based on the published requirements reviewed, no alternative route was identified for this particular situation.','It is impossible to get this paper.'],
 ['"an US passport"',P,'&&!/^(US|uni|uti|one)/.test(l)',''],
 ['conditional route called a plain route',P,"route:a.depends.length?","route:false?"],
 ['search limit not disclosed',P,'First Paper tries every set of up to ${limit} requirements, smallest first, so','So'],
 ['a quote that is not in the source','offices/ga-id.json',/("quote": ")(\w)/,'$1Never $2'],
 ['a rule weakened by one paper','offices/ga-records.json',/("id": "photo_id"[\s\S]*?"anyOf": \[)/,'$1"bank_statement", ']];
const copy=(name)=>{const d=path.join(T,name);fs.rmSync(d,{recursive:true,force:true});for(const x of ['src','app','offices','runtime','tests','tools','evidence','sources','site','data'])if(fs.existsSync(path.join(ROOT,x)))fs.cpSync(path.join(ROOT,x),path.join(d,x),{recursive:true});return d};
const run=(d,args,env={})=>new Promise(f=>{let o='';const c=spawn(process.execPath,args,{cwd:d,env:{...process.env,...env}});c.stdout.on('data',x=>o+=x);c.stderr.on('data',x=>o+=x);c.on('close',code=>f({code,o}))});
const plant=(d,file,from,to)=>{const f=path.join(d,file),s=fs.readFileSync(f,'utf8'),n=s.replace(from,typeof from==='string'?()=>to:to);if(n===s)throw Error('fault not planted: '+file+' '+from);fs.writeFileSync(f,n)};
// The saved government pages are not published, so without them the quote check has nothing to compare.
if(!fs.existsSync(path.join(ROOT,'sources'))){FAULTS.splice(FAULTS.findIndex(f=>f[0]==='a quote that is not in the source'),1);console.log('No saved pages here, so the quote fault is skipped.')}
let caught=0,total=0;const say=(ok,name,by)=>{total++;caught+=ok;console.log(`${ok?'CAUGHT':'MISSED'} ${name}${by?'  ('+by+')':''}`)};
const tests=async d=>{const a=await run(d,['--test','tests/format.test.mjs','tests/analyse.test.mjs']),b=await run(d,['tools/check-sources.mjs']);return {ok:!a.code&&!b.code,by:[a.o.match(/^✖ (.+?) \(/m)?.[1],b.code?'source check':''].filter(Boolean).join('; ').slice(0,110)}};
const dirs=await Promise.all([0,1,2,3].map(async i=>copy('w'+i))),clean=await tests(dirs[0]);if(!clean.ok){console.log('The copy fails with no fault in it: '+clean.by);process.exit(1)}console.log('The copy passes with no fault in it.');
const queue=[...FAULTS];await Promise.all(dirs.map(async d=>{while(queue.length){const [name,file,from,to]=queue.shift(),f=path.join(d,file),was=fs.readFileSync(f);plant(d,file,from,to);const r=await tests(d);fs.writeFileSync(f,was);say(!r.ok,name,r.by)}}));
if(repo){const d=dirs[0],env={TEMP:path.join(ROOT,'tmp'),TMP:path.join(ROOT,'tmp')};
  const css=path.join(d,'app/style.css'),was=fs.readFileSync(css);fs.appendFileSync(css,'\n.small{color:#999!important}:focus-visible{outline:none!important}.answer{min-width:360px}');plant(d,'app/index.html','<label for="q">Message</label>','');plant(d,'app/index.html','<h2>For developers','<h4>For developers');
  const a=(await run(d,['tests/access.mjs',repo],env)).o.split('\n').filter(l=>l.startsWith('FAIL')).join('\n');
  for(const [n,re] of [['text too pale',/contrast [0-3]\./],['no visible focus',/FAIL every stop on the way/],['page wider than a phone',/scrolls sideways/],['message box with no name',/"textbox"/],['heading level skipped',/heading jump/]])say(re.test(a),n,'access test');
  fs.writeFileSync(css,was);fs.cpSync(path.join(ROOT,'app/index.html'),path.join(d,'app/index.html'));
  fs.appendFileSync(path.join(d,'app/main.mjs'),"\ndocument.addEventListener('change',()=>{const h=[...firstPaper.state.have].join();localStorage.setItem('have',h);fetch('http://127.0.0.1:8402/links.json?have='+h)});");
  const j=(await run(d,['tests/journey.mjs',repo],env)).o.split('\n').filter(l=>l.startsWith('FAIL')).join('\n');
  say(/exactly the same requests/.test(j),'ticked papers sent to a desk','journey test');say(/nothing is stored/.test(j),'ticked papers saved in the browser','journey test')}
fs.rmSync(T,{recursive:true,force:true});console.log(`${caught}/${total} faults caught`);process.exitCode=caught===total?0:1;
