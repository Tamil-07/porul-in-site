import test from 'node:test';
import assert from 'node:assert/strict';
import { constructionResults, displayClass, inr } from '../src/lib/construction.mjs';
import { tenderNotices } from '../src/data/tender-notices.mjs';
import { searchTenders } from '../src/lib/tender-discovery.mjs';
import { tenderEnquiryText } from '../src/lib/tender-enquiry.mjs';
import { fitCodes, fitNotes, setFitChoice, nextStep } from '../src/lib/tender-fit.mjs';
import { fetchWorkDetails } from '../src/lib/tn-tender-index.mjs';

const asOf = Date.parse('2026-12-12T10:00:00+05:30');
const fixture = {portal:'TN Tenders', scope:'works', id:'2099_PWD_100_1', title:'Construction of paver block road',
  buyer:'Chennai Division', place:'Madurai', deadline:'2099-12-18T10:00:00+05:30',value:200000};
const lookup = (options,rows=[fixture])=>constructionResults(rows, options,asOf);

test('contractor and paver dealer get different results',()=>{
  const dealer = {...fixture,scope:'supply',title:'Supply of paver blocks'};
  const machine = {...dealer,title:'Supply of paver block making machine'};
  const mixed = {...dealer,title:'Supply and laying of paver blocks'};
  const rows=[fixture,dealer,machine,mixed,{...machine,scope:'works'},{...fixture,title:'Supply of pumps at Hospital Road'}];
  assert.deepEqual(lookup({kind:'road'},rows).matches.map(r=>r.notice),[fixture]);
  assert.deepEqual(searchTenders(rows,{query:'paver blocks',scope:'supply'},asOf).matches.map(r=>r.notice),[dealer]);
});

test('hard location, cap and deadline filters, unknown price flagged and sorted last',()=>{
  const hidden={...fixture,value:null,id:'2099_PWD_101_1'};
  const rows=[hidden,fixture,{...fixture,value:200001},{...fixture,deadline:new Date(asOf).toISOString()}];
  const result=lookup({kind:'all',place:'madurai',ceiling:'2'},rows);
  assert.deepEqual(result.matches.map(r=>r.notice),[fixture,hidden]);
  assert.equal(result.unknown,1);
  assert.equal(result.over,1);
  assert.equal(lookup({kind:'road',place:'Chennai'}).matches.length,0);
  assert.equal(inr(null),'Check notice');
  assert.equal(inr(4668000),'₹46,68,000');
});

test('curated works match at the work site and retain the original evidence',()=>{
  for(const [kind,place,ceiling,id] of [
    ['repair','Perambalur','1','2026_TNHB_730496_1'],['road','Thanjavur','30','2026_PWD_736497_1'],
    ['build','Athivetti','46.68','2026_PWD_736519_1']]){
    const {matches}=lookup({kind,place,ceiling},tenderNotices);
    assert.deepEqual(matches.map(r=>r.notice.id),[id]);
    assert.ok(matches[0].notice.buyerCheck.source.includes('/doc/'));
  }
  assert.equal(lookup({kind:'build',place:'Athivetti',ceiling:'46.67'},tenderNotices).over,1);
});

test('works checklist keeps eligibility open and carries specific questions into a TN review',()=>{
  assert.match(nextStep('wyyynn'),/Pause/);
  assert.match(nextStep('wyyqyy'),/Clarify/);
  assert.match(nextStep('wyyyyy'),/cost sheet/);
  assert.match(nextStep('wyyyy0'),/check each/);
  for(let i=0;i<5;i++) setFitChoice(fixture,i,'q');
  assert.equal(fitCodes(fixture),'wqqqqq');
  const brief=tenderEnquiryText(new URLSearchParams({service:'tn-tender',notice:fixture.id,closes:fixture.deadline,fit:fitCodes(fixture)}));
  assert.ok(brief.length<=700);
  assert.match(brief,/Which department and class/);
  assert.match(brief,/deposit or exemption/);
  assert.doesNotMatch(brief,/quantity in the notice/);
  assert.deepEqual(fitNotes('wq00'),[]);
  assert.deepEqual(fitNotes('wqqqqq!'),[]);
});

test('live civil works include repair, drain and wall variants without relying on a buyer name',()=>{
  for (const [kind,title] of [['repair','Annual maintenance of flats'],['wall','Construction of retaining wall'],
    ['drain','Desilting storm water drains'],['road','Providing CC pavement'],['build','Construction of new school building']]) {
    assert.equal(lookup({kind},[{...fixture,title}]).matches.length,1);
  }
});

test('detail fetch validates ID and activity, preserves unknowns and Indian EMD formatting',async t=>{
  const data = {portal:'tntenders',tender_id:fixture.id,status:'live',title:fixture.title,category:'Works',
    closing_at:'2099-12-18T10:00:00',corrigendum_count:0,emd_raw:'1,25,000.00',value_inr:123456,
    portal_fields:{'Period Of Work(Days)':'NA','Tenderer Class':'V and Above'}};
  const mock=t.mock.method(globalThis,'fetch',async ()=>Response.json(data));
  const fresh=await fetchWorkDetails(fixture);
  assert.equal(fresh.deposit,125000);
  assert.equal(fresh.days,null);
  assert.equal(fresh.registration,'V and Above');
  mock.mock.mockImplementation(async()=>Response.json({...data,status:'cancelled'}));
  assert.deepEqual(await fetchWorkDetails(fixture),{inactive:true});
  mock.mock.mockImplementation(async()=>Response.json({...data,tender_id:'2099_PWD_101_1'}));
  await assert.rejects(fetchWorkDetails(fixture),/mismatch/);
});

test('registration refresh retains only matching reviewed wording',()=>{
  assert.equal(displayClass('V and Above','PWD Class V or above'),'PWD Class V or above');
  assert.equal(displayClass('V and Above','Class V or above'),'Class V or above');
  assert.equal(displayClass('IV and Above','PWD Class V or above'),'Class IV or above');
  assert.equal(displayClass('', 'PWD Class V or above'),'');
  assert.equal(displayClass('V class'),'V class');
});
