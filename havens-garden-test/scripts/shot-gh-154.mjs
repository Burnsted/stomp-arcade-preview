#!/usr/bin/env node
import { chromium } from '@playwright/test';
import fs from 'fs'; import http from 'http'; import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8844;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });
function ct(p){if(p.endsWith('.html'))return'text/html';if(p.endsWith('.js'))return'text/javascript';if(p.endsWith('.css'))return'text/css';if(p.endsWith('.json')||p.endsWith('.webmanifest'))return'application/json';if(p.endsWith('.woff2'))return'font/woff2';if(p.endsWith('.webp')||p.endsWith('.png'))return'image/'+p.split('.').pop();return'application/octet-stream';}
const server=http.createServer((req,res)=>{let u=decodeURIComponent((req.url||'/').split('?')[0]);if(u==='/')u='/index.html';const fp=path.join(ROOT,u.replace(/^\//,''));if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404);res.end('missing');return;}res.writeHead(200,{'Content-Type':ct(fp),'Cache-Control':'no-store'});fs.createReadStream(fp).pipe(res);});
await new Promise(r=>server.listen(PORT,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
const page=await ctx.newPage();
await page.addInitScript(()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('havensGarden')).forEach(k=>localStorage.removeItem(k));localStorage.setItem('havensGarden.birthday.v2',JSON.stringify({v:9,schemaVersion:9,step:'ready',nurseryMode:'ready',beds:[],outdoorBeds:[],bouquet:[],album:[],plantReserve:[],gardenBaskets:[0,0,0,0,0],taughtPlant:0,taughtHow:0,cycles:0,extras:{flowerPoints:400,playerName:'Ted',howtoSeen:{menu:1,hive:1,market:1,night:1,greenhouse:1,outdoor:1,color:1,run:1,butterflies:1},bugs:{},owned:{},worlds:{runs:{},wins:{}},journeyDone:{run:1,greenhouse:1,butterflies:1,hive:1,color:1,market:1,night:1},cbnDone:[],cbnFill:{}}}));Object.defineProperty(navigator,'serviceWorker',{get:()=>undefined});}catch(e){}});
await page.goto(`http://127.0.0.1:${PORT}/index.html?t=${Date.now()}`,{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(v=>window.HavensGarden&&HavensGarden.VER===v&&Assets.ready,STAMP,{timeout:180000});
await page.waitForFunction(()=>{const b=document.getElementById('boot');return!b||b.classList.contains('hidden')||getComputedStyle(b).display==='none';},null,{timeout:90000});
const client=await ctx.newCDPSession(page);
async function tap(x,y){await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1,radiusX:8,radiusY:8,force:0.7}]});await new Promise(r=>setTimeout(r,40));await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
for(let i=0;i<5;i++){const st=await page.evaluate(()=>String(HavensGarden.getState()));if(st.includes('MENU'))break;await tap(195,610);await page.waitForTimeout(220);}
await page.evaluate(()=>{HavensGarden.setCoachQuiet(1);HavensGarden.clearTrophyCelebration&&HavensGarden.clearTrophyCelebration();HavensGarden.enterGreenhouse('water');HavensGarden.forceNurseryInside();HavensGarden.debugSeedTedGreenhouseL3();HavensGarden.forceNurseryInside();});
await page.waitForTimeout(400);
await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
// Advance a few frames so the arc paints
for(let i=0;i<8;i++){await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));await page.waitForTimeout(40);}
const info=await page.evaluate(()=>{const hud=HavensGarden.getGhHudHits();const g=gardenGirl?null:null;const haven=HavensGarden.getHits().sceneHaven;return{ver:HavensGarden.VER,guide:hud&&hud.guideArrow,goal:hud&&hud.goalStrip,haven};});
console.log(JSON.stringify(info));
const shot=path.join(OUT,'ted-gh-154-arc-basket.png');
await page.screenshot({path:shot});
console.log('SHOT',shot);
await browser.close();server.close();
