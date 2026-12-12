// Local rendered-site test. All index calls are intercepted, no forms submitted.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL}: {});
try {
  const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
  const p=await context.newPage();
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const origin=process.argv[2] || 'http://127.0.0.1:8796';
  const sample = {portal:'tntenders',category:'Works', tender_id:'2099_PWD_12345_1',
    title:'Construction of paver block road', status:'live', closing_at:'2099-12-19T12:00:00',
    location:'Madurai',organisation:'Test division',value_inr:200000,corrigendum_count:0};
  let cancelled=false;
  const keywords=[];
  const index = {asOf:new Date(Date.now()-3600000).toISOString(),rows:[
    ['2099_Test_1001_1','Works',sample.closing_at,'Building repairs at school','Example','Test',20000,0]
  ]};
  await p.route('https://raw.githubusercontent.com/**', route=>route.abort());
  await p.route('**/tender-index/tn.json', route=>route.fulfill({json:index}));
  await p.route('https://api.reclaim.city/**', async route=>{
    const url=new URL(route.request().url());
    if (url.pathname.endsWith(sample.tender_id)) return route.fulfill({json:{...sample,
      status:cancelled?'cancelled':'live',emd_raw:'2,000',portal_fields:{'Period Of Work(Days)':'30'}}});
    if (!url.searchParams.has('q')) return route.abort();
    const q=url.searchParams.get('q');
    keywords.push(q);
    if (q==='paver') return route.fulfill({json:{results:[sample]}});
    if (q==='road') {
      await new Promise(resolve=>setTimeout(resolve,550));
      return route.fulfill({json:{results:[sample]}});
    }
    return route.abort();
  });
  await p.goto(origin+'/gem/');
  const first=p.locator('.finder-card').first();
  for (const width of [320,390,768,1024,1440]) {
    await p.setViewportSize({width,height:850});
    await p.locator('#works-form').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'initial overflow '+width);
    const button=await p.locator('#works-form button').boundingBox();
    assert.ok(button.y+button.height<=850,'search below initial viewport '+width);
    if(process.env.PREVIEW_DIR && [390,1440].includes(width))
      await p.screenshot({path:process.env.PREVIEW_DIR+'/contractor-'+width+'.png'});
  }
  await p.selectOption('#kind','road');
  await p.fill('#site','Madurai');
  await p.fill('#ceiling','2');
  await p.click('#works-form button');
  await p.click('#update-search button');
  await first.locator('summary').click();
  await first.getByLabel('Contractor registration and class').selectOption('q');
  await p.waitForFunction(()=>!document.querySelector('#result-status').textContent.includes('Checking'));
  assert.equal(await p.locator('.finder-card').count(),1);
  assert.match(await p.locator('#result-status').innerText(),/unavailable/);
  assert.deepEqual(keywords.sort(),['pavement','paver','road']);
  assert.match(await first.locator('.work-facts').innerText(),/₹2,000/);
  const next=first.locator('.work-next');
  assert.match(await next.innerText(),/Clarify/);
  assert.match(await first.innerText(),/your own assessment/);
  await first.getByLabel('Earnest money deposit').selectOption('n');
  assert.match(await next.innerText(),/Pause/);
  for(const choice of await first.locator('select').all()) await choice.selectOption('y');
  assert.match(await next.innerText(),/cost sheet/);
  await first.getByLabel('Contractor registration and class').selectOption('q');
  await first.locator('[data-shortlist-notice]').click();
  await p.getByRole('button',{name:'Copy shortlist'}).click();
  assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/Which department and class/);
  const review=await first.getByRole('link',{name:'Ask Porul to review'}).getAttribute('href');
  await p.goto(origin+review);
  assert.equal(await p.inputValue('#service'),'tn-tender');
  assert.match(await p.inputValue('#details'),/Which department and class/);
  await p.goto(origin+'/gem/');
  await p.click('#supply-switch');
  assert.equal(await p.inputValue('#scope'),'supply');
  await p.selectOption('#portal','GeM');
  await p.fill('#trade','computer');
  await p.click('#finder-form button');
  assert.match(await p.innerText('#result-status'),/selected GeM/);
  await p.click('#works-mode');
  await p.selectOption('#kind','wall');
  await p.click('#works-form button');
  await p.click('#update-search button');
  await p.waitForFunction(()=>document.querySelector('#result-status').textContent.includes('unavailable'));
  assert.ok(await p.locator('#search-help a').isVisible());
  cancelled=true;
  await p.selectOption('#kind','road');
  await p.fill('#site','Madurai');
  await p.click('#works-form button');
  await p.click('#update-search button');
  await first.locator('summary').click();
  await first.getByText('This notice is no longer open',{exact:false}).waitFor();
  assert.equal(await first.locator('[data-shortlist-notice]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Passed five widths, partial results, fit checks, clipboard, enquiry, goods, outage and cancellation.');
} finally {await browser.close();}
