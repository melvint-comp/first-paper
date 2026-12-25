// A plain static server on this computer only: GET and HEAD, no program behind it, like a static host.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2'};
/** Serves one folder at one address. delay: milliseconds to wait before each reply, to act like a distant host. */
export async function serveFolder(dir,origin,cache='no-store',delay=0){const root=path.resolve(dir),u=new URL(origin),s=http.createServer(async(q,r)=>{if(delay)await new Promise(f=>setTimeout(f,delay));let f;try{f=path.join(root,decodeURIComponent(new URL(q.url,origin).pathname).replace(/\/$/,'/index.html'))}catch{r.writeHead(400);return r.end()}
    if(!['GET','HEAD'].includes(q.method)){r.writeHead(405);return r.end()}if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}
    r.writeHead(200,{'content-type':(T[path.extname(f)]||'text/plain')+'; charset=utf-8','access-control-allow-origin':'*','cache-control':cache});r.end(q.method==='HEAD'?undefined:fs.readFileSync(f))});
  await new Promise((ok,no)=>s.once('error',no).listen(+u.port,u.hostname,ok));return s}
/** Serves each folder in `out` at its own address. Returns the servers by name. */
export async function serve(out,origins){const servers={};for(const [id,o] of Object.entries(origins))servers[id]=await serveFolder(path.join(out,id),o);return servers}
