import assert from 'node:assert/strict';
const origins=['https://ultraop.in','https://ultraop.pages.dev'];
const isListing=body=>/<(?:title|h1)\b[^>]*>\s*(?:Index of\s+\/|Directory listing for\b)/i.test(body);
for(const origin of origins){
 const isCloudflare=origin.endsWith('.pages.dev');
 for(const route of ['/','/privacy.html','/terms.html','/cookie-policy.html','/site-map/','/pay/','/assets/']){
  const res=await fetch(origin+route,{signal:AbortSignal.timeout(15000)});
  const body=await res.text();
  assert.equal(new URL(res.url).origin,origin,'Unexpected redirect '+origin+route);
  assert.equal(res.status,200,'Unavailable route '+origin+route);
  assert.ok(!isListing(body),'Directory listing '+origin+route);
  assert.ok(body.includes('data-footer-version="3"'),'Shared footer missing '+origin+route);
  assert.ok(body.includes('https://github.com/Ahsan3944'),'GitHub footer link missing '+origin+route);
  assert.ok(body.includes("script-src-attr 'none'"),'CSP meta missing '+origin+route);
  if(isCloudflare){
   const csp=res.headers.get('content-security-policy')||'';
   assert.ok(csp.includes("frame-ancestors 'none'"),'Cloudflare CSP missing frame protection');
   assert.equal(res.headers.get('x-frame-options'),'DENY');
   assert.equal(res.headers.get('x-content-type-options'),'nosniff');
   assert.equal(res.headers.get('referrer-policy'),'no-referrer');
   assert.ok(res.headers.get('permissions-policy')?.includes('camera=()'));
   assert.ok(res.headers.get('strict-transport-security'));
  }
  console.log('Route PASS '+origin+route+' ('+res.status+')');
 }
 for(const route of ['/.env','/.env.production','/database.sql','/backup.sql','/.git/config']){
  const res=await fetch(origin+route,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  // Never log a response body from a potentially sensitive URL.
  await res.body?.cancel();
  assert.ok([403,404,410].includes(res.status),'Unexpected response for restricted file check: '+origin+route+' ('+res.status+')');
  console.log('Restricted-file PASS '+origin+route+' ('+res.status+')');
 }
}
console.log('Both hosting endpoints passed 24 live route and restricted-file checks.');
