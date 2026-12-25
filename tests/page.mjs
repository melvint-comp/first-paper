// Test helper for the new pages: keyboard, screen size, waiting, on top of tests/chrome.mjs. All temporary files stay in this workspace.
import fs from 'node:fs';import path from 'node:path';const tmp=path.resolve('tmp');fs.mkdirSync(tmp,{recursive:true});for(const k of ['TEMP','TMP','TMPDIR'])process.env[k]=tmp;
const {start,checks}=await import('./chrome.mjs');export {checks};
export async function browser(repo,port){const b=await start(repo,port);
  return {...b,async page(url,o={}){const n=b.requests.length,p=await b.open(url,o),s=b.requests.slice(n).find(r=>r.url===url)?.s,send=(m,x={})=>b.c.send(m,x,s);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const until=async(x,ms=9000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.ev(x).catch(()=>0))return true;await b.wait(40)}return false};
    const size=(width,height,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
    const key=async(k,{shift=false}={})=>{const code={Tab:9,Enter:13,' ':32,ArrowDown:40,ArrowRight:39}[k];await send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k===' '?'Space':k,windowsVirtualKeyCode:code,modifiers:shift?8:0,text:k==='Enter'?'\r':k===' '?' ':undefined});await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k===' '?'Space':k,windowsVirtualKeyCode:code})};
    const status=()=>p.ev(`document.querySelector('#result .answer')?.dataset.status||''`);
    const setup=async(born,live,want,have=[])=>{for(const q of [`born][value=${born}`,`live][value=${live}`,`want][value=${want}`]){await p.click(`input[name=${q}]`)}for(const x of have)await p.click(`#papers input[value=${x}]`)};
    const find=async()=>{await p.click('#check');await until(`document.querySelector('#allow,#result .answer')`);if(await p.ev(`!!document.querySelector('#allow')`))await p.click('#allow');await until(`!chat.busy&&document.querySelector('#result .answer')&&document.querySelector('#result .answer').dataset.status!=='loading'`);return status()};
    return {...p,s,send,until,size,key,status,setup,find,text:q=>p.ev(`document.querySelector(${JSON.stringify(q)})?.innerText||''`),shot:async(f,full=true)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from((await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:full})).data,'base64'))}}}}}
