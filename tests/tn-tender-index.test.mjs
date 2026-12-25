import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchTnNotices, readSnapshot, mergeNotice } from '../src/lib/tn-tender-index.mjs';

// Synthetic rows, deliberately dated far ahead of the current feed.
const row = {
  tender_id: '2099_Test_1001_1', portal: 'tntenders', title: 'Supply of test pumps', category: 'Goods',
  location: 'Egmore', organisation: 'Example buyer', status: 'live', closing_at: '2099-06-05T12:00:00',
  corrigendum_count: 2, cancelled_at: null, awarded_at: null, awarded_to: null, page_url: 'https://example.invalid/',
};
const ok = (results) => Response.json({ results });

test('requests the public relevant live slice, passes cancellation and normalises source fields', async t => {
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://api.reclaim.city/tenders/v1/tenders');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      q: 'pump & motor', status: 'live', sort: 'relevance', limit: '100', category: 'Goods',
    });
    assert.equal(options.signal, controller.signal);
    assert.equal(options.credentials, 'omit');
    return ok([row, row]);
  });
  const records = await fetchTnNotices(' pump & motor ', 'supply', controller.signal);
  assert.equal(records.length, 1);
  const [notice] = records;
  assert.match(notice.checked, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual({ ...notice, checked: '' }, {
    id: row.tender_id, portal: 'TN Tenders', title: row.title, scope: 'supply', terms: [row.title],
    place: 'Egmore', buyer: 'Example buyer', source: 'https://tenders.reclaimchennai.city/tender/2099_Test_1001_1',
    deadline: '2099-06-05T12:00:00+05:30', checked: '', index: true, amendments: 2,
  });
});

test('rejects expired, cancelled, awarded, miscategorised, malformed and other-portal rows', async t => {
  const overrides = [
    { closing_at: '2000-12-01T11:00:00Z' }, { closing_at: '2099-02-30T03:30:00' }, { closing_at: '2099-06-05' },
    { cancelled_at: '2026-01-01' }, { awarded_at: '2026-01-01' }, { awarded_to: 'Firm' }, { status: 'upcoming' },
    { category: 'Works' }, { category: 'Unknown' }, { portal: 'cppp' }, { tender_id: '../bad' }, { title: null },
    { corrigendum_count: null },
  ];
  t.mock.method(globalThis, 'fetch', async () => ok(overrides.map(fields => ({ ...row, ...fields }))));
  assert.deepEqual(await fetchTnNotices('pumps', 'supply'), []);
});

test('preserves explicit offsets, keeps buyer separate from missing place and sends only recognised filters', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async url => {
    const category = url.searchParams.get('category');
    return ok([{ ...row, category: category ?? 'Works', closing_at: '2099-06-04T23:40:00Z', location: null }]);
  });
  for (const [scope, category] of [['service', 'Services'], ['works', 'Works'], ['all', null]]) {
    const [notice] = await fetchTnNotices('pumps', scope);
    assert.equal(mock.mock.calls.at(-1).arguments[0].searchParams.get('category'), category);
    assert.equal(notice.deadline, '2099-06-04T23:40:00Z');
    assert.equal(notice.place, '');
  }
});

test('an unavailable or broken index is distinguishable from zero matches', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(fetchTnNotices('pumps'), /503/);
  fetch.mock.mockImplementation(async () => Response.json({}));
  await assert.rejects(fetchTnNotices('pumps'), /missing/);
  fetch.mock.mockImplementation(async () => ok([{}]));
  await assert.rejects(fetchTnNotices('pumps'), /unrecognised/);
  fetch.mock.mockImplementation(async () => ok([]));
  assert.deepEqual(await fetchTnNotices('pumps'), []);
  assert.deepEqual(await fetchTnNotices('   '), []);
  assert.equal(fetch.mock.callCount(), 4);
});

const item = [row.tender_id, row.category, row.closing_at, row.title, row.location, row.organisation, 200, 2];
const data = {asOf:'2099-06-04T20:00:00Z', rows:[item]};
const timestamp = Date.parse(data.asOf);

test('dated copy uses IST and rejects bad IDs, expired notices, future, stale or empty data', () => {
  const copy = readSnapshot({...data,rows:[item, ['../bad',...item.slice(1)],{}]}, timestamp);
  assert.equal(copy.notices.length, 1);
  assert.equal(copy.checked,'2099-06-05');
  assert.equal(copy.notices[0].deadline,'2099-06-05T12:00:00+05:30');
  assert.equal(readSnapshot(data, Date.parse('2099-06-05T06:30:00Z')), null);
  assert.equal(readSnapshot(data,timestamp-1), null);
  assert.equal(readSnapshot({...data,asOf:'2099-06-01T20:00:00Z'},timestamp), null);
  assert.equal(readSnapshot({asOf:data.asOf,rows:[]}, timestamp), null);
});

test('same revision keeps reviewed location and changed terms supersede it', () => {
  const [record] = readSnapshot(data,timestamp).notices;
  const reviewed = {...record,place:'Egmore, Chennai'};
  const records = new Map([[record.id,reviewed]]);
  mergeNotice(records, record);
  assert.equal(records.get(record.id), reviewed);
  mergeNotice(records, {...record,amendments:3});
  assert.equal(records.get(record.id).amendments,3);
  mergeNotice(records, {...record,amendments:3,value:300});
  assert.equal(records.get(record.id).value,300);
});
