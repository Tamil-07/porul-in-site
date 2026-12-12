// Read the JSONL from check-search.mjs on stdin and build a human review queue.
import {createInterface} from 'node:readline';

const asOf = process.argv[2] ? Date.parse(process.argv[2]) : Date.now();
if (!Number.isFinite(asOf)) throw Error('Use an ISO timestamp with time zone');
const candidates = new Map();
const counts = {queries:0, failed:0, auctions:0, closed:0, duplicates:0, unresolved:0};
function endTime(value) {
  const m = /^(\d{2})-(\d{2})-(\d{4}) (\d{1,2}):(\d{2}) ([AP]M)$/.exec(value);
  if (!m || +m[4]<1 || +m[4]>12 || +m[5]>59) return NaN;
  const hour = +m[4]%12 + (m[6]==='PM'?12:0);
  const date = m[3]+'-'+m[2]+'-'+m[1];
  const utc = Date.parse(date+'T'+String(hour).padStart(2,'0')+':'+m[5]+':00Z');
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0,10)!==date) return NaN;
  return utc-330*60000;
}
for await (const line of createInterface({input:process.stdin})) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  counts.queries++;
  if (row.status!=='ok' || !Array.isArray(row.firstPage)) {
    counts.failed++;
    console.error('Unverified query', row.query);
    continue;
  }
  for (const b of row.firstPage) {
    if (/^GEM\/\d{4}\/RA?\/\d+$/.test(b.id)) {counts.auctions++; continue;}
    if (!/^GEM\/\d{4}\/B\/\d+$/.test(b.id) ||
        !/^https:\/\/bidplus\.gem\.gov\.in\/showbidDocument\/\d+$/.test(b.source)) {
      counts.unresolved++;
      continue;
    }
    const existing = candidates.get(b.id);
    if (existing) {
      counts.duplicates++;
      existing.terms.add(row.query);
      if (existing.endShown!==b.endShown || existing.source!==b.source) existing.end = NaN;
    } else candidates.set(b.id,{...b, terms:new Set([row.query]),end:endTime(b.endShown)});
  }
}
for (const b of [...candidates.values()].sort((a,b)=>(b.end||0)-(a.end||0))) {
  if (!Number.isFinite(b.end)) {counts.unresolved++; console.error('Check manually', b.id); continue;}
  if (b.end<=asOf) {counts.closed++; continue;}
  console.log(JSON.stringify({id:b.id, endIST:b.endShown, terms:[...b.terms], source:b.source}));
}
console.error(JSON.stringify(counts));
if (counts.failed || counts.unresolved || !counts.queries) process.exitCode = 1;
