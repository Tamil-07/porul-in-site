import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const bid = {id:'GEM/2026/B/8315802',source:'https://bidplus.gem.gov.in/showbidDocument/10214295',endShown:'16-12-2026 6:00 PM'};
const row = (hit,query='broom')=>({query,status:'ok',firstPage:[hit]});
function run(...rows) {
  return spawnSync(process.execPath,[fileURLToPath(new URL('queue.mjs',import.meta.url)),'2026-12-16T06:30:00Z'],
    {input:rows.map(r=>JSON.stringify(r)).join('\n'),encoding:'utf8'});
}
test('joins matching terms and ignores reverse auctions',()=>{
  const r=run(row(bid),row(bid,'cocobroom'),row({...bid,id:'GEM/2026/R/123'}));
  assert.equal(r.status,0);
  assert.deepEqual(JSON.parse(r.stdout).terms,['broom','cocobroom']);
});
test('drops a closed bid at the IST cutoff, distinguishes noon and midnight',()=>{
  for(const time of ['12:00 AM','12:00 PM','12:01 PM']) {
    const r=run(row({...bid,endShown:'16-12-2026 '+time}));
    assert.equal(r.status,0);
    assert.equal(Boolean(r.stdout),time==='12:01 PM');
  }
});
test('failed lookup, unexpected URL, impossible date or conflicting dates need review',()=>{
  for(const rows of [[{status:'unverified'}],[row({...bid,source:'https://example.com'})],
    [row({...bid,endShown:'31-02-2027 6:00 PM'})],[row(bid),row({...bid,endShown:null})],[]]) {
    const r=run(...rows);
    assert.equal(r.status,1);
    assert.equal(r.stdout,'');
  }
});
