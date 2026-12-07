import assert from 'node:assert/strict';
import {readFile, mkdir, writeFile, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {chromium} from 'playwright';
const dist=path.resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8','.xml':'application/xml'};
const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://localhost');
  let file=path.resolve(dist,'.'+decodeURIComponent(url.pathname));
  if(file!==dist&&!file.startsWith(dist+path.sep))throw Error('Invalid path');
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body);
}catch{res.writeHead(404);res.end('Not found')}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const xml=await readFile(path.join(dist,'sitemap.xml'),'utf8');
const routes=[...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname).concat(['/pay/','/support/','/assets/','/fan-art/','/404.html']))];
const staticPages=new Set(['/404.html']);
const legalPages=['/privacy.html','/terms.html','/cookie-policy.html'];
const snapshots=new Set(['/','/privacy.html','/terms.html','/cookie-policy.html','/work-with-me/']);
const browser=await chromium.launch({headless:true});
await mkdir('browser-checks',{recursive:true});
const result={routes:routes.length,views:0,checks:[],warnings:[]};
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const mobile=viewport.width<500;
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'}:{})});
  // Outside providers are intentionally isolated so the regression test does not depend on YouTube, analytics, or external images.
  await context.route('**/*',route=>{const u=route.request().url();return u.startsWith(origin+'/')||u.startsWith('data:')?route.continue():route.abort()});
  const page=await context.newPage();
  let errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.status()>=400)failed.push(r.status()+' '+r.url())});
  let footerSignature=null;
  for(const route of routes){
   errors=[];failed=[];
   const response=await page.goto(origin+route,{waitUntil:'domcontentloaded'});
   assert.equal(response?.status(),200,'Page HTTP '+route);
   if(!staticPages.has(route))await page.locator('.cx footer[data-footer-version="3"]').waitFor({state:'visible',timeout:15000});
   const header=page.locator(staticPages.has(route)?'header[data-header-version="4"]':'.cx-island[data-header-version="4"]');
   await header.waitFor({state:'visible'});
   const navPaths=await header.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
   for(const link of ['/','/videos/','/live/','/about/','/work/','/community/'])assert.ok(navPaths.includes(link),'Missing header link '+link+' on '+route);
   if(legalPages.includes(route))await page.locator('.cx-legal[data-legal-layout="4"] .cx-legal-document').waitFor({state:'visible'});
   const footer=page.locator('footer[data-footer-version="3"]');
   await footer.waitFor({state:'visible'});
   assert.equal(await page.locator('footer').count(),1,'Exactly one footer '+route);
   const actual=await footer.evaluate(async f=>{
     const icons=[...f.querySelectorAll('.uof-social>a>img')];
     await Promise.all(icons.map(img=>img.decode()));
     return {signature:f.innerHTML,icons:icons.map(img=>({src:img.getAttribute('src'),w:img.getBoundingClientRect().width,h:img.getBoundingClientRect().height,loaded:img.naturalWidth>0})),style:getComputedStyle(f).backgroundImage,overflow:document.documentElement.scrollWidth-window.innerWidth,footerOverflow:f.scrollWidth-f.clientWidth};
   });
   assert.equal(actual.icons.length,6,'Six footer marks '+route);
   for(const icon of actual.icons){assert.equal(icon.w,24,route+' icon width');assert.equal(icon.h,24,route+' icon height');assert.ok(icon.loaded&&icon.src.includes('/outline-v3/'),route+' correct icon asset');}
   const github=footer.locator('.uof-social a[aria-label="GitHub"]');
   assert.equal(await github.getAttribute('href'),'https://github.com/Ahsan3944');
   assert.equal(await github.evaluate(a=>a.previousElementSibling?.getAttribute('aria-label')),'Discord');
   assert.ok((await github.getAttribute('rel')).includes('noopener'));
   assert.ok(actual.style.includes('linear-gradient'),'Shared footer stylesheet loaded '+route);
   assert.ok(actual.footerOverflow<=2,'Footer horizontal overflow '+route);
   if(footerSignature===null)footerSignature=actual.signature;
   assert.equal(actual.signature,footerSignature,'Identical rendered footer '+route);
   if(actual.overflow>2)result.warnings.push({route,viewport:viewport.width,overflow:actual.overflow});
   assert.deepEqual(errors,[],'Uncaught browser errors '+route);assert.deepEqual(failed,[],'Missing local assets '+route);
   if(snapshots.has(route))await header.screenshot({path:'browser-checks/header-'+(route==='/'?'home':route.replace(/[^a-z0-9]+/gi,'-'))+'-'+viewport.width+'.png',animations:'disabled'});
   if(snapshots.has(route))await footer.screenshot({path:'browser-checks/'+(route==='/'?'home':route.replace(/[^a-z0-9]+/gi,'-'))+'-'+viewport.width+'.png',animations:'disabled'});
   result.views++;
  }
  // Verify contextual brand colors separately from the white shared footer.
  for(const route of ['/','/live/','/community/']){
   await page.goto(origin+route,{waitUntil:'domcontentloaded'});
   await page.locator('.cx-social-directory').waitFor({state:'visible'});
   for(const brand of ['kick','discord','rooter']){
    const mark=page.locator('.cx-social-directory img[src$="/'+brand+'-gold.svg"]');
    await mark.waitFor({state:'visible'});
    await mark.evaluate(img=>img.decode());
    const color=await mark.evaluate(async img=>(await (await fetch(img.src)).text()).includes('stroke="#e4b875"'));
    assert.ok(color,'Expected gold '+brand+' '+route);
   }
   if(route!='/community/'){
    const kick=page.locator('.cx-stream.kick .cx-platform');
    await kick.waitFor({state:'visible'});
    assert.ok((await kick.locator('img').getAttribute('src')).endsWith('/kick-green.svg'));
    assert.equal(await kick.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(37, 73, 43)');
    const rooter=page.locator('.cx-stream.rooter img');
    await rooter.waitFor({state:'visible'});
    assert.ok((await rooter.getAttribute('src')).endsWith('/rooter-blue.svg'));
    await rooter.evaluate(img=>img.decode());
    await page.locator('.cx-streams').screenshot({path:'browser-checks/live-'+(route==='/'?'home':'page')+'-'+viewport.width+'.png',animations:'disabled'});
   }
   await page.locator('.cx-social-directory').screenshot({path:'browser-checks/social-'+(route==='/'?'home':route.slice(1,-1))+'-'+viewport.width+'.png',animations:'disabled'});
  }
  // Reproduce the actual visitor journey from Site map, not merely direct URL loads.
  for(const route of legalPages){
   await page.goto(origin+'/site-map/',{waitUntil:'domcontentloaded'});
   await page.locator('.cx-map-grid a[href="'+route+'"]').click();
   await page.locator('.cx-legal[data-legal-layout="4"]').waitFor({state:'visible'});
   assert.equal(new URL(page.url()).pathname,route);
   const header=page.locator('.cx-island[data-header-version="4"]');
   if(mobile){await header.getByRole('button',{name:'Toggle navigation'}).click();await header.locator('nav.open').waitFor({state:'visible'});await page.keyboard.press('Escape');await header.locator('nav.open').waitFor({state:'hidden'});assert.equal(await header.getByRole('button',{name:'Toggle navigation'}).getAttribute('aria-expanded'),'false');}
   else await header.locator('nav a[href="/about/"]').waitFor({state:'visible'});
   await page.locator('footer[data-footer-version="3"] .uof-bottom a[href="/site-map/"]').click();
   await page.locator('.cx-map-grid').waitFor({state:'visible'});
  }
  await page.goto(origin+'/faq/',{waitUntil:'domcontentloaded'});
  await page.getByRole('searchbox').fill('Who is Sk Ahsan Ahmad');
  await page.locator('.cx-faq-list details').first().waitFor();
  assert.equal(await page.locator('.cx-faq-list details').count(),1,'FAQ filtering');
  await page.locator('.cx-faq-list summary').click();
  assert.equal(await page.locator('.cx-faq-list details[open]').count(),1,'FAQ answer opens');
  await page.goto(origin+'/work-with-me/',{waitUntil:'domcontentloaded'});
  await page.locator('.cx-contact-discord').waitFor({state:'visible'});
  assert.ok((await page.locator('.cx-contact-discord').getAttribute('src')).includes('/outline-v3/discord-gold.svg'));
  await page.goto(origin+'/pay/',{waitUntil:'domcontentloaded'});
  await page.getByPlaceholder('Supporter name').fill('Test supporter');
  await page.getByPlaceholder('100',{exact:true}).fill('99');
  await page.getByPlaceholder('Write a message with your payment').fill('Browser regression test');
  await page.getByRole('button',{name:'Generate payment QR'}).click();
  const qr=page.locator('.cx-payment-result img');
  await qr.waitFor({state:'visible'});
  assert.ok((await qr.getAttribute('src')).startsWith('data:image/png;base64,'));
  assert.ok((await page.locator('.cx-payment-result h3').innerText()).includes('99.00'));
  if(mobile){
   assert.ok((await page.getByRole('link',{name:'Pay with PhonePe'}).getAttribute('href')).includes('package=com.phonepe.app'));
   assert.ok((await page.getByRole('link',{name:'Pay with Google Pay'}).getAttribute('href')).includes('package=com.google.android.apps.nbu.paisa.user'));
  }
  result.checks.push({viewport:viewport.width,faq:true,qr:true,discord:true,sharedHeader:true,legalNavigation:true,contextualBrandColors:true});
  await context.close();
 }
 console.log(JSON.stringify(result,null,2));
 console.log('Browser checks passed: '+result.views+' rendered routes, equal 24px icons, identical footers and FAQ/UPI smoke tests. No real payments submitted.');
}finally{await writeFile('browser-checks/report.json',JSON.stringify(result,null,2));await browser.close();server.close()}
