// Offline audit. No GeM requests. A match means rediscovery of a reviewed ID for the same profile.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tenderNotices} from '../../../src/data/tender-notices.mjs';

const read = file => readFileSync(new URL(file, import.meta.url),'utf8').trim();
const rows = name => read(name + '.jsonl').split('\n').map(line=>JSON.parse(line));
const decisions = JSON.parse(read('decisions.json'));
const profiles = JSON.parse(read('profiles.json'));
const seed = tenderNotices.filter(n=>n.portal === 'GeM');
const baseline = rows('baseline');
const pairs = profiles.flatMap(p=>p.keywords.map(q=>[p.id,q]));
assert.equal(seed.length,9);
assert.equal(decisions.length,5);
assert.deepEqual(decisions.map(d=>d.profile),profiles.map(p=>p.id));
assert.equal(new Set(decisions.map(d=>d.id)).size,5);
assert.deepEqual(baseline.map(r=>[r.profile,r.query]), pairs);
assert.equal(baseline.flatMap(r=>r.ids).length,0);
console.log('Curated GeM results: 0 across', pairs.length, 'queries');
for (const d of decisions) {
  assert(!seed.some(n=>n.id===d.id));
  for (const file of ['verification','amendments']) {
    const r = rows(file).find(r=>r.query===d.id);
    assert.equal(r.status,'ok');
    assert.equal(r.firstPage.length,1);
    assert.equal(r.firstPage[0].id,d.id);
    assert.equal(r.firstPage[0].endShown,d.closeIST);
    assert.match(r.firstPage[0].source,/^https:\/\/bidplus\.gem\.gov\.in\/showbidDocument\/\d+$/);
  }
}
console.log('Confirmed outside seed by ID and timestamp:',decisions.length);
for (const name of ['live-search','default-dates','latest','refined','expanded']) {
  const pages = rows(name);
  if (['live-search','default-dates','latest'].includes(name)) {
    assert.deepEqual(pages.map(r=>[r.profile,r.query]), pairs);
  } else assert.deepEqual(pages.map(r=>r.profile),profiles.map(p=>p.id));
  assert(pages.every(r=>r.status==='ok'));
  const hits = pages.flatMap(r=>r.firstPage);
  const distinct = [...new Map(hits.map(b=>[b.id,b])).values()];
  const bids = distinct.filter(b=>b.id.includes('/B/'));
  const found = decisions.filter(d=>pages.some(r=>r.profile===d.profile && r.firstPage.some(b=>b.id===d.id)));
  const stats = {queries:pages.length, hits:hits.length, distinct:distinct.length, bids:bids.length,
    rediscovered:found.map(d=>d.profile)};
  if (name!=='live-search') {
    assert(bids.every(b=>/^\d\d-\d\d-\d{4} /.test(b.endShown)));
    stats.closeOn12Dec = bids.filter(b=>b.endShown.startsWith('12-12-2026 ')).length;
    stats.closeFrom15Dec = bids.filter(b=>b.endShown.slice(0,10).split('-').reverse().join('') >= '20261215').length;
  }
  console.log(name,JSON.stringify(stats));
}
const sampled = new Set(rows('live-search').flatMap(r=>[r.firstPage[0].id,r.firstPage[2].id]));
const audit = rows('document-audit');
assert.deepEqual(new Set(audit.map(r=>r.id)),sampled);
assert(audit.every(r=>r.idOnFirstPage && r.originalDeadlineIST));
console.log('PDFs with ID and time:',audit.length,'original date before 12 Dec:',audit.filter(r=>{
  const [day,month,year]=r.originalDeadlineIST.split(' ')[0].split('-');
  return year+month+day < '20261212';
}).length);
