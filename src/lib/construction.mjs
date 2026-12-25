// Small, explicit vocabulary. The portal's "Works" category also contains purchases.
import { matchesPlace } from './tender-discovery.mjs';

export const trades = [
  {id:'all', label:'All civil works', terms:['construction', 'pavement', 'building maintenance']},
  {id:'build', label:'Building construction', terms:['construction building', 'class room', 'anganwadi'],
    match:/\b(?:building construction|construction|constructing|extension|additional|reconstruction)\b.*\b(?:buildings?|class ?rooms?|anganwadi|school block|community hall|toilet|houses?|flats?|hospital block)\b|\bbuilding construction\b/i},
  {id:'repair', label:'Building repairs & maintenance', terms:['building repair', 'renovation', 'annual maintenance'],
    match:/\b(?:repairs?|renovation|maintenance|restoration|refurbishment|painting|waterproofing)\b/i,
    site:/\b(?:buildings?|schools?|flats?|housing|houses?|quarters|office|class ?rooms?|toilets?|hospitals?|hostel|roof|walls?)\b/i},
  {id:'road', label:'Roads & paving', terms:['road', 'pavement', 'paver'],
    match:/\b(?:pavers?|pavements?|paving|resurfacing|black ?topping|(?:cc|bt|cement concrete|bituminous|appro[a]?ch|tar|concrete) roads?|roads? (?:works?|improvements?|repairs?|relaying|construction|widening|maintenance)|(?:laying|relaying|renewal|strengthening|improvements?|formation|upgradation|widening|restoration|repair|construction) (?:of |to |the |existing |village |rural )*roads?)\b/i},
  {id:'drain', label:'Drains & culverts', terms:['drain','culvert','desilting'],
    match:/\b(?:drains?|drainage|culverts?|desilting|sewerage|sewers?|storm ?water|swd)\b/i},
  {id:'wall', label:'Compound & retaining walls', terms:['compound wall','retaining wall','boundary wall'],
    match:/\b(?:compound|retaining|boundary|protection) walls?\b/i},
];

export const inr = value => Number.isFinite(value) && value>0 ? '₹'+value.toLocaleString('en-IN') : 'Check notice';

// Preserve department wording only when the refreshed class still agrees.
export function displayClass(indexed, reviewed) {
  const match = /^([IVX]+) and above$/i.exec(indexed || '');
  if (!match) return indexed || '';
  const label = 'Class '+match[1].toUpperCase()+' or above';
  return reviewed==='PWD '+label ? reviewed : label;
}

function relevant(notice, trade) {
  if (notice.portal!=='TN Tenders' || notice.scope!=='works') return false;
  if (notice.trade) return trade.id==='all' || notice.trade===trade.id;
  const title = notice.title.replace(/[-/.,()]+/g,' ').replace(/\s+/g,' ');
  if (/\b(?:machines?|machinery|pumps?|hiring|vehicles?|printers?|computers?|consultancy|manpower|cctv|air conditioners?|street lights?|electrification|survey|architectural|housekeeping|transformers?)\b/i.test(title)) return false;
  if (/\bsuppl(?:y|ying)\b/i.test(title) && !/\b(?:construction|laying|paving|erection|fixing)\b/i.test(title)) return false;
  const categories = trade.id==='all' ? trades.slice(1) : [trade];
  return categories.some(c=>c.match.test(title) && (!c.site || c.site.test(title)));
}

export function constructionResults(records, {kind, place, ceiling}, now = Date.now()) {
  const trade = trades.find(t=>t.id===kind);
  const matches = [];
  let over = 0, unknown = 0;
  for (const notice of records) {
    const closes = Date.parse(notice.deadline);
    if (!trade || !(closes>now) || !relevant(notice,trade)) continue;
    if (place?.trim() && !matchesPlace(notice.place,place)) continue;
    const known = Number.isFinite(notice.value) && notice.value>0;
    if (ceiling && known && notice.value>Math.round(Number(ceiling)*100000)) {over++; continue;}
    if (ceiling && !known) unknown++;
    const matchedTerms = [trade.label];
    if (place?.trim()) matchedTerms.push(place.trim());
    if (ceiling) matchedTerms.push(known ? 'within your project limit' : 'value unknown, check before pricing');
    matches.push({notice, matchedTerms});
  }
  matches.sort((a,b)=>Number(!a.notice.value)-Number(!b.notice.value) ||
    Number(!!b.notice.trade)-Number(!!a.notice.trade) ||
    Date.parse(a.notice.deadline)-Date.parse(b.notice.deadline));
  return {matches, over, unknown};
}
