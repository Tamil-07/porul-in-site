// A bounded experiment on the public, logged-out form. No stored session or PDF copies.
// npm exec does not expose playwright to ESM resolution in all environments;
// point PLAYWRIGHT_MODULE at an installed Playwright package when needed.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const profiles = JSON.parse(await readFile(new URL('profiles.json', import.meta.url), 'utf8'));
const mode = process.argv[2] || 'baseline';
if (mode === 'baseline') {
  const {tenderNotices} = await import('../../../src/data/tender-notices.mjs');
  const {searchTenders} = await import('../../../src/lib/tender-discovery.mjs');
  const records = tenderNotices.filter(n => n.portal === 'GeM');
  const asOf = new Date('2026-12-12T08:00:00+05:30');
  for (const profile of profiles) {
    for (const query of profile.keywords) {
      const {matches} = searchTenders(records, {query, scope:'all'}, asOf);
      console.log(JSON.stringify({profile:profile.id, query, ids:matches.map(m=>m.notice.id)}));
    }
  }
} else if (['live', 'verify', 'refine', 'latest', 'expand', 'caller'].includes(mode)) {
  const terms = process.argv.slice(3);
  if (['caller','verify'].includes(mode) && (!terms.length || terms.length>5 || terms.some(t=>!t.trim() || t.length>100))) {
    throw new Error('Supply one to five non-empty public phrases or references (100 characters each at most)');
  }
  const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {});
  const refined = ['attendance registers','classroom desk','monthly basis cab','canteen service','sweeping broom'];
  // Post-hoc vocabulary from reviewing the buyer documents, not a blind test.
  const expanded = {print:'attendance registers', furniture:'two-seater classroom', vehicles:'cab & taxi hiring', catering:'canteen service', cleaning:'cocobroom'};
  const queries = mode === 'caller'
    ? terms.map(query=>({profile:'caller', query}))
    : mode === 'expand'
    ? profiles.map(p=>({profile:p.id, query:expanded[p.id]}))
    : mode === 'refine'
    ? profiles.map((p,i)=>({profile:p.id, query:refined[i]}))
    : ['live','latest'].includes(mode)
    ? profiles.flatMap(p=>p.keywords.map(query=>({profile:p.id, query})))
    : process.argv.slice(3).map(query=>({profile:'bid-id',query}));
  try {
    for (const {profile,query} of queries) {
      const row = {at:new Date().toISOString(), profile, query};
      const page = await browser.newPage();
      try {
        const response = await page.goto('https://bidplus.gem.gov.in/all-bids', {waitUntil:'domcontentloaded',timeout:30000});
        if (!response?.ok()) throw new Error('Portal returned HTTP ' + response?.status());
        const cards = page.locator('a.bid_no_hover');
        await cards.first().waitFor({timeout:18000});
        if (mode === 'refine') {
          await page.locator('#search_concept').click();
          await page.getByText('Exact Search', {exact:true}).first().click();
        }
        const oldFirst = await cards.first().elementHandle();
        await page.locator('#searchBid').fill(query);
        await page.locator('#searchBidRA').click();
        // Wait for the old listing to be replaced before reading the new page.
        await page.waitForFunction(el=>!el.isConnected, oldFirst, {timeout:18000});
        await page.waitForFunction(()=>document.querySelector('a.bid_no_hover') ||
          /no (?:bids?|records?|data|results?) (?:available|found)/i.test(document.body.innerText),null,{timeout:10000});
        if (['latest','expand','refine','caller'].includes(mode) && await cards.count()) {
          const initial = await cards.first().elementHandle();
          await page.locator('#currentSort').click({timeout:5000});
          await page.locator('#Bid-Start-Date-Latest').click({timeout:5000});
          await page.waitForFunction(el=>!el.isConnected, initial, {timeout:15000});
          await cards.first().waitFor({timeout:10000});
        }
        const links = await cards.evaluateAll(nodes => nodes.map(n => {
          const card = n.parentElement.parentElement.parentElement.innerText;
          return {
            id:n.textContent.trim(), source:n.href,
            endShown:card.match(/End Date:\s*([\d-]+\s+\d+:\d+\s*[AP]M)/i)?.[1] || null,
            hasNoticeLink:/Corrigendum|Representation/i.test(card)
          };
        }));
        const bids = links.filter(x=>/^GEM\/\d{4}\/(B|R|RA)\/\d+$/i.test(x.id));
        if (links.length && !bids.length) throw new Error('Unexpected bid link format');
        row.status = 'ok';
        row.firstPage = [...new Map(bids.map(b=>[b.id,b])).values()].slice(0,10);
        if (mode === 'verify' && row.firstPage.length === 1 && row.firstPage[0].id === query) {
          const details = page.locator('.otherDetails').first();
          row.amendmentCheck = 'unknown';
          if (await details.isVisible()) {
            await details.click({timeout:6000});
            if ((await details.innerText()).includes('No details available')) row.amendmentCheck = 'No details shown';
            const view = details.getByText('View Corrigendum',{exact:true});
            if (await view.isVisible()) {
              await view.click({timeout:6000});
              const body = page.locator('#atcBody');
              await body.waitFor({timeout:5000});
              row.amendmentCheck = 'Corrigendum displayed';
              row.dates = (await body.innerText()).match(/\d{2}[-/]\d{2}[-/]\d{4}[^\n]{0,15}/g) || [];
              row.links = await body.locator('a').evaluateAll(anchors=>anchors.map(n=>n.href).filter(s=>s.startsWith('https://')));
            }
          }
        }
      } catch (error) {
        row.status = 'unverified';
        row.error = String(error.message).split('\n')[0];
      } finally {await page.close();}
      console.log(JSON.stringify(row));
      if (row.error?.includes('HTTP 429') || row.error?.includes('HTTP 403')) break;
    }
  } finally { await browser.close(); }
} else {
  throw new Error('Use baseline, live, latest, expand, refine, caller with terms, or verify with bid IDs');
}
