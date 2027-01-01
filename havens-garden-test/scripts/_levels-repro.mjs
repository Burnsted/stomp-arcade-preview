import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
const ROOT = process.cwd();
const STAMP = fs.readFileSync('STAMP','utf8').trim();
const ART = '/opt/cursor/artifacts';
const PROGRESS = {
  v:9,schemaVersion:9,step:'ready',nurseryMode:'ready',
  beds:[null,null,null,null],outdoorBeds:[],bouquet:[],album:[],plantReserve:[],
  gardenBaskets:[0,0,0,0,0],taughtPlant:1,taughtHow:1,cycles:2,
  extras:{flowerPoints:40,seeds:0,packKinds:{daisy:1},packs:{daisy:2},
    howtoSeen:{menu:1,run:1,greenhouse:1},bugs:{},owned:{},
    worlds:{runs:{meadow:1},wins:{}},journeyDone:{run:1},cbnDone:[],cbnFill:{},
    levelsE:{v:1,done:{run:0},runs:{},seen:{run:1,menu:1},at:null}}
};
const server=http.createServer((req,res)=>{
  let u=decodeURIComponent((req.url||'/').split('?')[0]); if(u==='/') u='/index.html';
  const fp=path.join(ROOT,u.replace(/^\//,''));
  if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404);res.end('');return;}
  const ext=path.extname(fp);
  const ct=ext==='.js'?'text/javascript':ext==='.html'?'text/html':/\.svg$/.test(ext)?'image/svg+xml':/\.webp$/.test(ext)?'image/webp':'application/octet-stream';
  res.writeHead(200,{'Content-Type':ct,'Cache-Control':'no-store'}); fs.createReadStream(fp).pipe(res);
});
await new Promise(r=>server.listen(8995,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});

async function probe(name,w,h){
  const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:w<500,deviceScaleFactor:2});
  const page=await ctx.newPage();
  await page.addInitScript(s=>{localStorage.clear();localStorage.setItem('havensGarden.birthday.v2',JSON.stringify(s));sessionStorage.setItem('hg.skipSplash','1');Object.defineProperty(navigator,'serviceWorker',{get:()=>undefined});},PROGRESS);
  await page.goto('http://127.0.0.1:8995/index.html?nosplash=1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(v=>window.HavensGarden&&HavensGarden.VER===v&&Assets.ready,STAMP,{timeout:180000});
  await page.evaluate(()=>{ try{HGCoach.dismiss();}catch(e){} HavensGarden.goTitleHome(); });
  for(let i=0;i<40;i++) await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));

  // Touch Flower Run tile from Home (real hit)
  const menu = await page.evaluate(()=>{
    const places = HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces();
    const hits = HavensGarden.hitTestSnapshot && HavensGarden.hitTestSnapshot();
    return { places, hits: hits && (hits.menuPlaces || hits.places || null), home: hits && hits.navHome };
  });
  console.log(name,'menuKeys', Object.keys(menu.places||{}), 'home', menu.home);

  // Tap Flower Run via activateHomePlace / choosePlace
  await page.evaluate(()=>{
    if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('run');
    else if (HavensGarden.choosePlace) HavensGarden.choosePlace('run');
    else HavensGarden.startRunner(false,{}); // fallback may skip levels
  });
  for(let i=0;i<45;i++) await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));

  const info = await page.evaluate(()=>{
    const peek = HGLevelsE && HGLevelsE.peek && HGLevelsE.peek();
    const hits = HavensGarden.hitTestSnapshot();
    const levelHits = (peek && peek.hits) || [];
    const home = hits && hits.navHome;
    // Card rectangles from peek
    const cards = levelHits.filter(h => h.level || h.id === 'levels' || (h.w>100 && h.h>60));
    return {
      state: HavensGarden.getState(),
      phase: peek && peek.phase,
      holds: HGLevelsE && HGLevelsE.holds && HGLevelsE.holds(),
      playing: HGLevelsE && HGLevelsE.playing && HGLevelsE.playing('run'),
      home,
      levelHits: levelHits.map(h=>({x:h.x,y:h.y,w:h.w,h:h.h,level:h.level,id:h.id,label:h.label})),
      padT: null,
      chromeBannerBottom: null,
      W: innerWidth, H: innerHeight
    };
  });
  // Also get pad via layout
  const layout = await page.evaluate(()=>{
    const peek = HGLevelsE.peek();
    return { peek, view: HGLevelsE.view && HGLevelsE.view() };
  });
  console.log(name, JSON.stringify({info, view: layout.view, peekPhase: layout.peek && layout.peek.phase}, null, 2));
  await page.screenshot({path:`${ART}/ted-189-levels-${name}.png`});
  await ctx.close();
  return info;
}
await probe('phone',390,844);
await probe('tablet',820,1180);
await browser.close(); server.close();
