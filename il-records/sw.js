// Answers the model address named in the manifest with the fixed script. No AI model, and nothing leaves this computer.
importScripts('./fixed-script.js');
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method==='POST'&&u.href===new URL('model/v1/chat/completions',self.registration.scope).href)e.respondWith(fixedScript(e.request))});
