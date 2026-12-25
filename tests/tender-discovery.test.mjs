import test from 'node:test';
import assert from 'node:assert/strict';
import { indexSearchTerms, searchTenders } from '../src/lib/tender-discovery.mjs';

// Synthetic notices exercise matching behaviour independently of live portal inventory.
const asOf = new Date('2026-12-12T09:00:00+05:30');
const base = {id: 'P1', portal: 'gem', title: 'Supply of submersible pump sets', buyer: 'Water Board', place: 'Chennai, Tamil Nadu',
  scope: 'supply', deadline: '2026-12-18T17:00:00+05:30', terms: ['submersible pump set'], checked: '2026-12-12', source: 'fixture'};
const works = {...base, id: 'W2', scope: 'works', title: 'Construction of a pump house', terms: ['civil construction']};
const service = {...base, id: 'S3', scope: 'service', title: 'Annual maintenance of pump sets', terms: ['pump maintenance']};
const all = [works, service, base];
const find = (records, filters) => searchTenders(records, filters, asOf);
const ids = result => result.matches.map(match => match.notice.id);

test('a supplier sees relevant procurement and the actual matched terms', () => {
  const result = find(all, {query: 'We supply submersible pumps in Chennai'});
  assert.deepEqual(ids(result), ['P1']);
  assert.deepEqual(result.matches[0].matchedTerms, ['submersible pump']);
  assert.deepEqual(ids(find(all, {query: 'pumps', scope: 'service'})), ['S3']);
  assert.deepEqual(ids(find(all, {query: 'pump', scope: 'works'})), []);
  assert.deepEqual(ids(find(all, {query: 'pump', scope: 'supply'})), ['P1']);
});

test('place uses whole work/delivery locations and their familiar names', () => {
  const ambiguous = {...base, id: 'N4', place: 'Various locations in India', buyer: 'Chennai Office'};
  assert.deepEqual(ids(find([base, ambiguous], {query: 'pump', place: 'madras'})), ['P1']);
  assert.deepEqual(ids(find([base], {query: 'pump', place: 'chen'})), []);
  assert.deepEqual(ids(find([base], {query: 'pump', place: 'Kovai'})), []);
});

test('past, exact deadline, impossible and ambiguous dates cannot appear as open', () => {
  for (const deadline of ['2026-12-12T03:29:59Z', '2026-12-12T03:30:00Z', 'invalid', '2027-02-31T09:00:00Z', '2026-12-18', '2026-12-18T17:00:00']) {
    assert.equal(find([{...base, deadline}], {query: 'pump'}).matches.length, 0, deadline);
  }
  assert.equal(find([{...base, deadline: '2026-12-12T03:30:01Z'}], {query: 'pump'}).matches.length, 1);
});

test('general language and word fragments cannot produce misleading matches', () => {
  for (const query of ['', 'we supply products', 'industrial equipment', 'ump', 'pumpkin', 'vacuum pumps']) {
    assert.deepEqual(ids(find(all, {query})), [], query);
  }
});

test('uncommon business searches and original Tamil terms survive an empty inventory', () => {
  const niche = find([], {query: 'We manufacture tungsten carbide wear plates'});
  assert.deepEqual(niche.matches, []);
  assert.ok(niche.searchTerms.includes('tungsten carbide wear plates'));
  const result = find(all, {query: 'பம்ப்', scope: 'supply'});
  assert.deepEqual(ids(result), ['P1']);
  assert.ok(result.searchTerms.includes('பம்ப்'));
  assert.ok(result.searchTerms.includes('pump'));
});

test('multi-product queries rank more evidence first and break ties by closing time', () => {
  const pumpAndMotor = {...base, id: 'B5', terms: ['pump', 'motor']};
  const laterPump = {...base, id: 'L6', deadline: '2027-01-01T00:00:00Z'};
  assert.deepEqual(ids(find([laterPump, base, pumpAndMotor], {query: 'pumps and motors'})), ['B5', 'P1', 'L6']);
});

test('AC servicing finds maintenance notices without treating AC electrical equipment as cooling', () => {
  const cooling = {...service, id: 'AC1', title: 'Annual maintenance contract for split ACs', terms: []};
  const electrical = {...service, id: 'EL1', title: 'Annual maintenance of AC motors and alternating current drives', terms: []};
  const result = find([cooling, electrical], {query: 'AC servicing'});
  assert.deepEqual(ids(result), ['AC1']);
  assert.ok(result.searchTerms.includes('air conditioner'));
  assert.ok(result.searchTerms.includes('air conditioning'));
  assert.deepEqual(ids(find([cooling, electrical], {query: 'Air-conditioning AMC'})), ['AC1']);
});

test('stitched garments, title-only pump supply and pump-house works remain distinct', () => {
  const textile = {...base, id: 'U1', title: 'Supply of school uniforms for students', terms: []};
  const goods = {...base, title: 'Supply of HEAVY DUTY DEWATERING PUMP / TRAILER PUMP', terms: []};
  assert.deepEqual(ids(find([textile, goods], {query: 'We supply stitched uniforms'})), ['U1']);
  assert.deepEqual(ids(find([{...works, terms: []}, goods], {query: 'pump sets, impellers', scope: 'all'})), ['P1']);
  assert.deepEqual(ids(find([base, service], {query: 'I supply pumps', scope: 'all'})), ['P1', 'S3']);
});

test('portal index queries use focused commodity names and retain niche phrases', () => {
  assert.deepEqual(indexSearchTerms('We supply pumps and impellers in Chennai'), ['pump', 'impeller']);
  assert.deepEqual(indexSearchTerms('AC maintenance'), ['air conditioner', 'air conditioning']);
  assert.deepEqual(indexSearchTerms('stitched uniforms'), ['uniform']);
  assert.deepEqual(indexSearchTerms('tungsten carbide wear plates'), ['tungsten carbide wear plate']);
  assert.deepEqual(indexSearchTerms('general equipment'), []);
  assert.equal(indexSearchTerms('pumps, uniforms, photocopiers and computers').length, 3);
});

test('uniform stitchers see garments while accessory and cloth suppliers can still find their own items', () => {
  const garments = {...base, id: 'G', terms: [], title: 'Supply of school uniform shirts and trousers'};
  const belt = {...base, id: 'B', terms: [], title: 'SUPPLY OF WHITE WOVEN UNIFORM WEB BELT WITH METAL HOOK BUCKLE'};
  const cloth = {...base, id: 'C', terms: [], title: 'Cotton fabric for stitching of school uniforms'};
  const uniformFabric = {...base, id: 'F', terms: [], title: 'Supply of school uniform fabric'};
  const indexedBelt = {...belt, id: 'BA', terms: ['uniform belts', 'uniform accessories']};
  const sources = [garments, belt, cloth, uniformFabric, indexedBelt];
  for (const query of ['stitched uniforms', 'school uniforms']) {
    assert.deepEqual(ids(find(sources, {query, scope: 'all'})), ['G']);
  }
  assert.deepEqual(new Set(ids(find(sources, {query: 'uniform belts', scope: 'supply'}))), new Set(['B','BA']));
  assert.deepEqual(ids(find([cloth], {query: 'cotton fabric'})), ['C']);
  const assorted = {...garments, title: 'Supply of school uniforms and uniform web belts'};
  assert.deepEqual(ids(find([assorted], {query: 'school uniforms'})), ['G']);
});
