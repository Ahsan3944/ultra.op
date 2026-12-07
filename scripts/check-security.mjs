import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
const index=readFileSync('index.html','utf8');
const policy=index.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
assert.ok(policy,'CSP meta missing');
for(const directive of ["default-src 'self'","base-uri 'none'","object-src 'none'","script-src 'self' https://static.cloudflareinsights.com","script-src-attr 'none'","frame-src 'none'","form-action 'self'"])assert.ok(policy.split(';').map(x=>x.trim()).includes(directive),'Missing CSP directive '+directive);
assert.ok(!/script-src[^;]*'unsafe-(inline|eval)'/.test(policy));
const headers=readFileSync('dist/_headers','utf8');
assert.ok(headers.includes('Content-Security-Policy: '+policy+"; frame-ancestors 'none'"),'Cloudflare policy must match GitHub HTML policy');
for(const h of ['X-Frame-Options: DENY','X-Content-Type-Options: nosniff','Referrer-Policy: no-referrer','Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()','Strict-Transport-Security: max-age=31536000'])assert.ok(headers.includes(h),h);
const sitemap=readFileSync('dist/sitemap.xml','utf8');
const routes=[...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname).concat(['/pay/','/support/','/assets/','/fan-art/']))];
for(const route of routes){const file=route==='/'?'index.html':route.endsWith('.html')?route.slice(1):route.slice(1)+'index.html';const html=readFileSync(path.join('dist',file),'utf8');assert.ok(html.includes(policy),'Missing security policy: '+route);}
// Fail closed on configuration, database exports, private keys and backup artifacts.
const sensitiveName=/^(?:\.env(?:\.|$)|\.git$|\.git-credentials$|\.npmrc$|(?:credentials|secrets)(?:\.|$)|.*\.(?:sql|sqlite3?|db|dump|bak|pem|key|p12|pfx|map)(?:\.(?:gz|zip|bz2|xz))?$)/i;
for(const name of ['.env','.env.production','database.sql','backup.sql.gz','private.key','credentials.json','data.sqlite3','bundle.js.map'])assert.ok(sensitiveName.test(name),'Sensitive filename regression: '+name);
for(const name of ['site.webmanifest','index.html','channel-videos.json','github.svg'])assert.ok(!sensitiveName.test(name),'Unexpected false positive: '+name);
function scan(dir){for(const entry of readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);assert.ok(!sensitiveName.test(entry.name),'Sensitive file in deployed output: '+file);assert.ok(!entry.isSymbolicLink(),'Unexpected symlink in deployed output: '+file);if(entry.isDirectory())scan(file);}}scan('dist');
console.log('Security checks passed: '+routes.length+' route policies, Cloudflare headers and sensitive-file exclusions.');

// Scan published text for high-confidence credential signatures; never print matching values.
const signatures=[
 ['private key',/-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
 ['GitHub token',/\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{60,255})\b/],
 ['AWS access key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
 ['Google API key',/\bAIza[A-Za-z0-9_-]{35}\b/],
 ['OpenAI project key',/\bsk-(?:proj|svcacct)-[A-Za-z0-9_-]{30,}\b/],
 ['Stripe secret key',/\bsk_live_[A-Za-z0-9]{20,}\b/],
 ['Slack token',/\bxox[baprs]-[A-Za-z0-9-]{20,}\b/]
];
let scanned=0;
function scanText(dir){
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name);
  if(entry.isDirectory()){scanText(file);continue;}
  if(!/\.(?:html?|m?js|css|json|txt|xml|svg|webmanifest)$/i.test(entry.name))continue;
  const text=readFileSync(file,'utf8');scanned++;
  for(const [label,pattern] of signatures)assert.ok(!pattern.test(text),'Potential '+label+' in deployed file: '+file);
 }
}
scanText('dist');
console.log('Credential signature scan passed: '+scanned+' deployed text files.');
