// Read-only search benchmark. Never open a fit check, submit an enquiry or query the live API.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL}: {});
const origin = process.argv[2] || 'http://127.0.0.1:8798';
const trials = [
  ['road','Thanjavur','30'], ['drain','Nagercoil',''], ['all','',''], ['goods','paver blocks',''],
  ['wall','NoSuchPlaceExample',''], ['road','Thanjavur','30'], ['drain','Nagercoil','']
];
try {
  for (const mode of ['cold','fallback','slow phone','offline']) {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const issues=[], requests=[], assets=[];
    p.on('pageerror',e=>issues.push(e.message));
    p.on('request',r=>{
      if (r.url().includes('api.reclaim.city')) issues.push('unexpected keyword request');
      if (['xhr','fetch'].includes(r.resourceType())) requests.push(r.url());
    });
    p.on('response',r=>{if(r.url().includes('/tn.json')) assets.push([new URL(r.url()).hostname,r.status()]);});
    if (['fallback','offline'].includes(mode)) await p.route('https://raw.githubusercontent.com/**',r=>r.abort());
    if (mode==='offline') await p.route('**/tender-index/tn.json',r=>r.abort());
    if (mode==='slow phone') {
      const session=await p.context().newCDPSession(p);
      await session.send('Network.enable');
      await session.send('Network.emulateNetworkConditions',{offline:false,latency:120,downloadThroughput:200000,uploadThroughput:90000});
      await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    }
    await p.goto(origin+'/gem/',{waitUntil:'domcontentloaded'});
    await p.locator('#works-form').waitFor({timeout:10000});
    if(mode==='slow phone') await p.waitForTimeout(2000);
    const results=[];
    for(const [kind,place,cap] of trials) {
      const row = await p.evaluate(async ([kind,place,cap])=>{
        const el=id=>document.getElementById(id);
        const works=kind!=='goods';
        el(works?'works-mode':'trade-mode').click();
        if (works) {
          el('kind').value=kind;
          el('site').value=place;
          el('ceiling').value=cap;
        } else el('trade').value=place;
        const form=el(works?'works-form':'finder-form');
        form.dispatchEvent(new Event('input'));
        const start=performance.now();
        form.requestSubmit();
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        while (el('update-search').hidden && performance.now()-start<12000) await frame();
        await frame();
        await frame();
        const ms=Math.round(performance.now()-start);
        const summary=el('result-status').textContent;
        const ids=()=>Array.from(document.querySelectorAll('[data-notice]'),n=>n.dataset.notice);
        const first=ids()[0];
        if (kind==='drain' && !el('more-notices').hidden) el('more-notices').click();
        return {kind,ms,summary,first,ids:ids().slice(0,12),overflow:document.documentElement.scrollWidth>innerWidth};
      },[kind,place,cap]);
      assert.ok(!row.overflow);
      console.log(JSON.stringify({mode,...row}));
      results.push(row);
      if (mode==='offline') break;
    }
    console.log(JSON.stringify({mode,assets,requests,issues}));
    assert.deepEqual(issues,[]);
    if (mode==='offline') assert.match(results[0].summary,/unavailable/);
    if(process.env.VERIFY_PILOT==='1' && mode!=='offline') {
      for (const r of results) assert.match(r.summary,/as of/);
      assert.ok(results[0].ids.includes('2026_PWD_736497_1'));
      assert.ok(results[1].ids.includes('2026_MAWS_730257_1'));
      assert.equal(results[4].ids.length,0);
    }
    await p.close();
  }
} finally {await browser.close();}
