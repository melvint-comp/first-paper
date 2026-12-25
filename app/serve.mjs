// Builds the site and serves it on this computer only. Usage: node app/serve.mjs [out]
import path from 'node:path';import {ORIGINS,build} from './build.mjs';import {serve} from './static.mjs';
const out=path.resolve(process.argv[2]||'site-build');build(out);
export const servers=await serve(out,ORIGINS);console.log('First Paper is at',ORIGINS.guide+'/');
