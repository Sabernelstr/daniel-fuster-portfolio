/* Headless test: editorial portfolio v2. Studio editorial index
   (arch portrait + numbered cards, modals), no cartoon room, no village. */
import http from 'http';
import fs from 'fs';
import path from 'path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const MIME = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.gif':'image/gif','.xml':'application/xml','.txt':'text/plain' };
const server = http.createServer((req,res)=>{
  let f;
  try { f = path.resolve(ROOT, '.' + decodeURIComponent(req.url.split('?')[0])); }
  catch { res.writeHead(400); res.end(); return; }
  if (req.url === '/') f = path.join(ROOT,'index.html');
  try { if (fs.statSync(f).isDirectory()) f = path.join(f,'index.html'); } catch {}
  if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f,(e,d)=>{ if(e){res.writeHead(404);res.end()} else {res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});res.end(d)} });
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port = server.address().port;
const chrome = process.env.CHROME || path.join(process.env.HOME,'workspace/tools/shorts-stack/.cache/puppeteer/chrome-headless-shell/linux-159.0.8154.112/chrome-headless-shell-linux64/chrome-headless-shell');
const puppeteer = await import(path.join(process.env.HOME,'workspace/tools/shorts-stack/node/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'));
const browser = await puppeteer.default.launch({ executablePath: chrome, args:['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
await page.setViewport({ width:1440, height:900 });
await page.goto(`http://localhost:${port}/`, { waitUntil:'networkidle2', timeout:60000 });
await new Promise(r=>setTimeout(r,1400));
const shot = async (name)=>{ await page.screenshot({path:path.join(ROOT,'screenshots',name)}); console.log('shot',name); };
await shot('merged-hero.png');

const checks = await page.evaluate(()=>({
  masthead: document.getElementById('masthead')?.textContent,
  pillnav: !!document.querySelector('.pillnav'),
  pillLinks: [...document.querySelectorAll('.pillnav a')].map(a=>a.textContent),
  orbits: document.querySelectorAll('.orbit').length,
  heroChar: !!document.querySelector('.hero .hero-char'),
  sun: !!document.querySelector('.hero .sun'),
  studio: !!document.querySelector('#studio .studio-arch img.pose'),
  studioCards: document.querySelectorAll('#studio .index-card[data-open]').length,
  studioPoses: document.querySelectorAll('#studio .index-card .mini-pose').length,
  studioPoseSrcs: [...document.querySelectorAll('#studio .index-card .mini-pose')].map(i=>i.getAttribute('src')),
  deptMaterials: (document.body.innerText.match(/Materials Science and Engineering/g)||[]).length,
  deptOld: /Electronics|Electrical Engineering/i.test(document.body.innerText),
  poseTextOverlap: [...document.querySelectorAll('#studio .index-card')].some(card=>{
    const pose=card.querySelector('.mini-pose').getBoundingClientRect();
    return [...card.querySelectorAll('h3,p,.flow')].some(el=>{const r=el.getBoundingClientRect();
      return Math.min(r.right,pose.right)-Math.max(r.left,pose.left)>1 && Math.min(r.bottom,pose.bottom)-Math.max(r.top,pose.top)>1;});
  }),
  cartoonRoom: !!document.querySelector('.room-scene,.rug,.desk,.mug,.shelf'),
  projects: document.querySelectorAll('#work .project').length,
  perch: document.querySelectorAll('#work .project .perch').length,
  perchWraps: document.querySelectorAll('#work .project .perch-wrap').length,
  perchArchFree: document.querySelectorAll('#work .project .perch-badge').length===0
    && [...document.querySelectorAll('#work .project .perch-wrap')].every(w=>{
      const cs=getComputedStyle(w);
      return cs.backgroundColor==='rgba(0, 0, 0, 0)' && cs.borderTopWidth==='0px' && cs.borderTopLeftRadius==='0px';}),
  perchFitted: [...document.querySelectorAll('#work .project')].every(card=>{
    const f=card.querySelector('.frame').getBoundingClientRect();
    const b=card.querySelector('.perch-wrap').getBoundingClientRect();
    return Math.abs(b.bottom-(f.bottom+4))<3 && b.right<f.right && b.top>f.top;}),
  workDesktop: (()=>{const r=document.querySelector('#work .projects'),cs=getComputedStyle(r);return {display:cs.display,overflowX:cs.overflowX,scrollable:r.scrollWidth>r.clientWidth+10,foot:getComputedStyle(document.querySelector('.work-foot')).display}})(),
  skills: document.querySelectorAll('#skills .skill-row').length,
  automations: document.querySelectorAll('#automations .pipe').length,
  about: !!document.querySelector('#about .about-photo img'),
  contact: !!document.querySelector('#contact .contact-char'),
  footSocial: [...document.querySelectorAll('footer .foot-social a')].map(a=>({label:a.getAttribute('aria-label'),href:a.href,svg:!!a.querySelector('svg path'),target:a.target,rel:a.rel})),
  qr: document.querySelector('.qr img')?.getAttribute('src'),
  qrLoaded: (()=>{const i=document.querySelector('.qr img');return !!i&&i.complete&&i.naturalWidth>0})(),
  village: /village|walk through my work|explore mode/i.test(document.body.innerText),
  v3ref: document.documentElement.innerHTML.includes('daniel-fuster-portfolio-v3'),
  order: ['studio','work','skills','automations','about'].map(id=>document.getElementById(id).getBoundingClientRect().top+scrollY),
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
}));
console.log('desktop', JSON.stringify(checks));

// studio card modal still works
await page.evaluate(()=>document.getElementById('studio').scrollIntoView());
await new Promise(r=>setTimeout(r,1100));
await shot('studio-desktop.png');
await page.evaluate(()=>document.querySelector('#studio .index-card').scrollIntoView({block:'center'}));
await new Promise(r=>setTimeout(r,700));
await page.click('#studio .index-card');
await new Promise(r=>setTimeout(r,600));
const modal = await page.evaluate(()=>({
  open: document.getElementById('modalBack').classList.contains('open'),
  title: document.getElementById('mTitle').textContent,
}));
console.log('modal', JSON.stringify(modal));
await shot('studio-modal.png');
await page.keyboard.press('Escape');
await new Promise(r=>setTimeout(r,300));
const modalClosed = await page.evaluate(()=>!document.getElementById('modalBack').classList.contains('open'));

await page.evaluate(()=>document.getElementById('work').scrollIntoView());
await new Promise(r=>setTimeout(r,1100));
await shot('merged-work.png');
const workRail = await page.evaluate(async()=>{
  const rail=document.querySelector('#work .projects');
  const before=rail.querySelector('img.main').style.transform;
  rail.scrollLeft=rail.scrollWidth; rail.dispatchEvent(new Event('scroll'));
  await new Promise(r=>setTimeout(r,500));
  return {scrollLeft:rail.scrollLeft,max:rail.scrollWidth-rail.clientWidth,
    bar:document.getElementById('workBar').style.width,
    count:document.getElementById('workCount').textContent,
    parallaxChanged:before!==rail.querySelector('img.main').style.transform};
});
console.log('work rail desktop',JSON.stringify(workRail));
await shot('work-1440.png');
await page.evaluate(()=>document.getElementById('skills').scrollIntoView());
await new Promise(r=>setTimeout(r,1100));
await shot('merged-skills.png');
await page.evaluate(()=>document.getElementById('contact').scrollIntoView());
await new Promise(r=>setTimeout(r,900));
await shot('merged-contact.png');
await page.evaluate(()=>document.querySelector('footer').scrollIntoView({block:'end'}));
await new Promise(r=>setTimeout(r,700));
await page.hover('footer .foot-social a');
await new Promise(r=>setTimeout(r,450));
await shot('footer-desktop.png');

// nav scroll behaviour (desktop): hide on scroll down, reveal shrunk glass on scroll up
const navState = ()=>page.evaluate(()=>{const t=document.querySelector('.topbar'),cs=getComputedStyle(t);
  return {hidden:t.classList.contains('nav-hidden'),scrolled:t.classList.contains('scrolled'),
    visibility:cs.visibility,transform:cs.transform,
    pillBlur:getComputedStyle(document.querySelector('.pillnav')).backdropFilter,
    innerScale:getComputedStyle(document.querySelector('.topbar-in')).transform};});
await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
await new Promise(r=>setTimeout(r,700));
const navTop = await navState();
await page.evaluate(()=>scrollTo({top:1100,behavior:'instant'}));
await new Promise(r=>setTimeout(r,800));
const navDown = await navState();
await shot('nav-desktop-hidden.png');
await page.evaluate(()=>scrollTo({top:620,behavior:'instant'}));
await new Promise(r=>setTimeout(r,800));
const navUp = await navState();
await shot('nav-desktop-revealed-glass.png');
console.log('nav desktop', JSON.stringify({navTop,navDown,navUp}));

// mobile + menu
await page.setViewport({ width:390, height:780 });
await page.evaluate(()=>scrollTo(0,0));
await new Promise(r=>setTimeout(r,900));
await page.click('#menuBtn');
await new Promise(r=>setTimeout(r,400));
const mob = await page.evaluate(()=>({
  overflow: document.documentElement.scrollWidth > innerWidth + 1,
  menuOpen: document.getElementById('mobileMenu').classList.contains('open'),
  menuLinks: [...document.querySelectorAll('#mobileMenu a')].map(a=>a.textContent),
  heroChar: !!document.querySelector('.hero .hero-char'),
  masthead: document.getElementById('masthead')?.textContent,
}));
console.log('mobile', JSON.stringify(mob));
await page.click('#menuBtn');
await new Promise(r=>setTimeout(r,300));
await shot('merged-mobile.png');

// nav scroll behaviour (mobile): same hide/reveal, menu button focus must not block it
await page.evaluate(()=>scrollTo({top:1100,behavior:'instant'}));
await new Promise(r=>setTimeout(r,800));
const navMobDown = await navState();
await shot('nav-mobile-hidden.png');
await page.evaluate(()=>scrollTo({top:620,behavior:'instant'}));
await new Promise(r=>setTimeout(r,800));
const navMobUp = await navState();
await shot('nav-mobile-revealed-glass.png');
console.log('nav mobile', JSON.stringify({navMobDown,navMobUp}));
await page.evaluate(()=>document.getElementById('studio').scrollIntoView());
await new Promise(r=>setTimeout(r,1100));
await shot('studio-mobile.png');
await page.evaluate(()=>scrollBy(0,560));
await new Promise(r=>setTimeout(r,800));
await shot('studio-mobile-cards.png');
await page.evaluate(()=>document.getElementById('work').scrollIntoView());
await new Promise(r=>setTimeout(r,1100));
await shot('work-390.png');
const workMobile = await page.evaluate(()=>{
  const rail=document.querySelector('#work .projects'),cs=getComputedStyle(rail);
  const cards=[...rail.querySelectorAll('.project')].map(c=>c.getBoundingClientRect());
  const perchTextOverlap=[...rail.querySelectorAll('.project')].some(card=>{
    const b=card.querySelector('.perch-wrap').getBoundingClientRect();
    return [...card.querySelectorAll('.p-meta h3,.p-meta p,.links')].some(el=>{const r=el.getBoundingClientRect();
      return Math.min(r.right,b.right)-Math.max(r.left,b.left)>1 && Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1;});
  });
  return {display:cs.display,overflowX:cs.overflowX,railScrollable:rail.scrollWidth>rail.clientWidth+1,
    foot:getComputedStyle(document.querySelector('.work-foot')).display,
    stacked:cards[1].top>cards[0].bottom-1 && cards[2].top>cards[1].bottom-1,
    sameLeft:Math.abs(cards[0].left-cards[1].left)<2 && Math.abs(cards[1].left-cards[2].left)<2,
    perchTextOverlap};
});
console.log('work mobile',JSON.stringify(workMobile));
const mobOverflow2 = await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth + 1);
const mobPoseOverlap = await page.evaluate(()=>[...document.querySelectorAll('#studio .index-card')].some(card=>{
  const pose=card.querySelector('.mini-pose').getBoundingClientRect();
  return [...card.querySelectorAll('h3,p,.flow')].some(el=>{const r=el.getBoundingClientRect();
    return Math.min(r.right,pose.right)-Math.max(r.left,pose.left)>1 && Math.min(r.bottom,pose.bottom)-Math.max(r.top,pose.top)>1;});
}));
console.log('mobile pose overlap', mobPoseOverlap);
await page.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
await new Promise(r=>setTimeout(r,700));
await (await page.$('footer')).screenshot({path:path.join(ROOT,'screenshots','footer-mobile.png')});
console.log('shot footer-mobile.png');


// SEO: robots, sitemap, schema, subpages
const seoFetch = async (u)=>{ const r=await fetch(`http://localhost:${port}${u}`); return {status:r.status, text:await r.text()}; };
const robots = await seoFetch('/robots.txt');
const sitemap = await seoFetch('/sitemap.xml');
const seoPages = {};
for (const u of ['/about','/projects/open-books-africa','/projects/new-year-goals-wall','/projects/rook-survives']) {
  const r = await seoFetch(u);
  const ld = r.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  let schemaOk=false; try { const j=JSON.parse(ld[1]); schemaOk=JSON.stringify(j).includes('RookSurvivesOfficial') && JSON.stringify(j).includes('Obafemi Awolowo University'); } catch {}
  seoPages[u]={status:r.status, canonical:r.text.includes(`rel="canonical" href="https://danielfuster.cv${u}"`),
    title:/<title>[^<]*Daniel Fuster/.test(r.text), schemaOk,
    homeLink:r.text.includes('href="/"'), words:r.text.replace(/<[^>]+>/g,' ').split(/\s+/).length};
}
await page.setViewport({ width:1440, height:900 });
await page.goto(`http://localhost:${port}/about`, { waitUntil:'networkidle2', timeout:60000 });
await new Promise(r=>setTimeout(r,800));
await shot('seo-about-desktop.png');
const aboutPage = await page.evaluate(()=>({h1:document.querySelector('h1')?.textContent, overflow:document.documentElement.scrollWidth>innerWidth+1}));
await page.setViewport({ width:390, height:780 });
await page.goto(`http://localhost:${port}/projects/open-books-africa`, { waitUntil:'networkidle2', timeout:60000 });
await new Promise(r=>setTimeout(r,800));
await shot('seo-project-mobile.png');
const projMobile = await page.evaluate(()=>({h1:document.querySelector('h1')?.textContent, overflow:document.documentElement.scrollWidth>innerWidth+1}));
const homeSeo = await seoFetch('/');
const homeLd = homeSeo.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
let homeSchema={}; try { homeSchema=JSON.parse(homeLd[1]); } catch {}
const homeSchemaStr=JSON.stringify(homeSchema);
const seo = { robots: robots.status===200 && robots.text.includes('Sitemap: https://danielfuster.cv/sitemap.xml'),
  sitemap: sitemap.status===200 && ['/about','/projects/open-books-africa','/projects/new-year-goals-wall','/projects/rook-survives'].every(u=>sitemap.text.includes('https://danielfuster.cv'+u)),
  pages: seoPages, aboutPage, projMobile,
  homeMeta: homeSeo.text.includes('twitter:site') && homeSeo.text.includes('og:site_name') && homeSeo.text.includes('Nigerian AI automation architect'),
  homeSchema: homeSchemaStr.includes('ProfilePage') && homeSchemaStr.includes('RookSurvivesOfficial') && homeSchemaStr.includes('Sabernelstr') && homeSchemaStr.includes('knowsAbout'),
  internalLinks: homeSeo.text.includes('href="/about"') && homeSeo.text.includes('href="/projects/open-books-africa"') && homeSeo.text.includes('href="/projects/rook-survives"') };
console.log('seo', JSON.stringify(seo));
const seoPass = seo.robots && seo.sitemap && seo.homeMeta && seo.homeSchema && seo.internalLinks
  && Object.values(seoPages).every(pg=>pg.status===200 && pg.canonical && pg.title && pg.schemaOk && pg.homeLink)
  && seoPages['/about'].words>600 && !aboutPage.overflow && !projMobile.overflow;

const sorted = [...checks.order].sort((x,y)=>x-y);
const pass = checks.masthead==='PORTFOLIO' && checks.pillnav && checks.pillLinks.includes('Studio')
  && checks.orbits===3 && checks.heroChar && checks.sun && checks.studio && checks.studioCards===4 && checks.studioPoses===4 && checks.deptMaterials>=2 && !checks.deptOld && !checks.poseTextOverlap && !checks.cartoonRoom
  && checks.projects===3 && checks.perch===3 && checks.perchWraps===3 && checks.perchArchFree && checks.perchFitted && checks.workDesktop.display==='flex' && checks.workDesktop.overflowX==='auto' && checks.workDesktop.scrollable && checks.workDesktop.foot==='flex' && workRail.scrollLeft>=workRail.max-2 && workRail.bar==='100%' && workRail.count==='03 / 03' && workRail.parallaxChanged && checks.skills===5 && checks.automations===3
  && checks.about && checks.contact && checks.footSocial.length===3
  && checks.footSocial.map(x=>x.label).join('|')==='Daniel Fuster on GitHub|Daniel Fuster on LinkedIn|Daniel Fuster on X'
  && checks.footSocial[0].href==='https://github.com/Sabernelstr'
  && checks.footSocial[1].href==='https://www.linkedin.com/in/daniel-fuster-75aa44343/'
  && checks.footSocial[2].href==='https://x.com/Sabernelstr7'
  && checks.footSocial.every(x=>x.svg && x.target==='_blank' && x.rel.includes('noopener'))
  && checks.qrLoaded && !checks.village && !checks.v3ref
  && JSON.stringify(checks.order)===JSON.stringify(sorted) && !checks.overflow
  && modal.open && modal.title==='Products, live' && modalClosed
  && !navTop.hidden && !navTop.scrolled
  && navDown.hidden && navDown.scrolled && navDown.visibility==='hidden'
  && !navUp.hidden && navUp.scrolled && navUp.visibility==='visible' && /blur\(22px\)/.test(navUp.pillBlur)
  && navMobDown.hidden && navMobDown.visibility==='hidden'
  && !navMobUp.hidden && navMobUp.scrolled && navMobUp.visibility==='visible'
  && seoPass && !mob.overflow && !mobPoseOverlap && workMobile.display==='block' && workMobile.overflowX==='visible' && !workMobile.railScrollable && workMobile.foot==='none' && workMobile.stacked && workMobile.sameLeft && !workMobile.perchTextOverlap && mob.menuOpen && mob.heroChar && !mobOverflow2 && errors.length===0;
console.log('errors', JSON.stringify(errors));
console.log(pass ? 'TESTS PASS' : 'TESTS CHECK');
await browser.close(); server.close();
process.exit(pass?0:1);
