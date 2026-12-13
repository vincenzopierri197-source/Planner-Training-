'use strict';
const CACHE_PREFIX='planner-training-shell-';
const CACHE_NAME='planner-training-shell-v2';
const APP_FILES=['./','./index.html','./workout.html','./exercises.js','./backup.js','./anatomia-muscolare.webp','./manifest.webmanifest','./icon.svg','./pwa-register.js'];
self.addEventListener('install',event=>{event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(APP_FILES);await self.skipWaiting();})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{const names=await caches.keys();await Promise.all(names.filter(n=>n.startsWith(CACHE_PREFIX)&&n!==CACHE_NAME).map(n=>caches.delete(n)));await self.clients.claim();})());});
self.addEventListener('fetch',event=>{const request=event.request;if(request.method!=='GET')return;const url=new URL(request.url);if(url.origin!==self.location.origin)return;
if(request.mode==='navigate'){event.respondWith((async()=>{try{const response=await fetch(request);if(response&&response.ok){const cache=await caches.open(CACHE_NAME);cache.put(request,response.clone());}return response;}catch{const cache=await caches.open(CACHE_NAME);return(await cache.match(request))||(await cache.match('./index.html'))||Response.error();}})());return;}
event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME);const cached=await cache.match(request);if(cached)return cached;try{const response=await fetch(request);if(response&&response.ok)cache.put(request,response.clone());return response;}catch{return Response.error();}})());});