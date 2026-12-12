const endpoint = 'https://api.reclaim.city/tenders/v1/tenders';
const categories = new Map([['supply', 'Goods'], ['service', 'Services'], ['works', 'Works']]);
const scopes = new Map(Array.from(categories, ([scope, category]) => [category, scope]));
const noticeId = /^\d{4}_[a-z0-9][a-z0-9-]{0,39}_\d{1,12}_\d{1,4}$/i;

// The API documents unzoned portal times as India Standard Time.
function portalTime(value) {
  if (typeof value !== 'string' || value !== value.trim()) return '';
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/.exec(value);
  if (!match) return '';
  const day = new Date(match[1] + 'T00:00:00Z');
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== match[1]) return '';
  return match[2] ? value : value + '+05:30';
}

function normalize(row, category, now, checked) {
  if (row?.portal !== 'tntenders' || row.status !== 'live' || row.cancelled_at || row.awarded_at || row.awarded_to) return null;
  if (typeof row.tender_id !== 'string' || row.tender_id !== row.tender_id.trim() || !noticeId.test(row.tender_id)) return null;
  const scope = scopes.get(row.category);
  if (!scope || (category && row.category !== category)) return null;
  const deadline = portalTime(row.closing_at);
  if (!(Date.parse(deadline) > now)) return null;
  const title = typeof row.title === 'string' ? row.title.trim() : '';
  if (!title) return null;
  if (!Number.isSafeInteger(row.corrigendum_count) || row.corrigendum_count < 0) return null;
  return {
    id: row.tender_id, portal: 'TN Tenders', title, terms: [title], scope, deadline,
    place: typeof row.location === 'string' ? row.location.trim() : '',
    buyer: typeof row.organisation === 'string' ? row.organisation.trim() : '',
    source: 'https://tenders.reclaimchennai.city/tender/' + row.tender_id,
    checked, index: true,
    amendments: row.corrigendum_count,
    ...(Number.isFinite(row.value_inr) && row.value_inr > 0 ? {value:row.value_inr} : {}),
  };
}

export async function fetchTnNotices(term, scope, signal) {
  const query = String(term ?? '').trim();
  if (!query) return [];
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ q: query, status: 'live', sort: 'relevance', limit: '100' }).toString();
  const category = categories.get(scope);
  if (category) url.searchParams.set('category', category);
  const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Tamil Nadu index responded with HTTP ${response.status}.`);
  const body = await response.json();
  if (!Array.isArray(body?.results)) throw new Error('Tamil Nadu index response is missing its results list.');
  if (body.results.length && !body.results.some(row => row && typeof row.tender_id === 'string' && typeof row.status === 'string')) {
    throw new Error('Tamil Nadu index returned unrecognised records.');
  }
  const now = Date.now();
  const checked = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  const notices = new Map();
  for (const row of body.results.slice(0, 100)) {
    const notice = normalize(row, category, now, checked);
    if (notice) notices.set(notice.id, notice);
  }
  return [...notices.values()];
}

// Request buyer fields only when a contractor opens a check.
export async function fetchWorkDetails(notice, signal) {
  if (notice.portal!=='TN Tenders' || !noticeId.test(notice.id)) throw Error('Invalid notice');
  const response = await fetch(endpoint+'/'+notice.id, {signal,credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Index unavailable');
  const row = await response.json();
  if (row?.tender_id!==notice.id || row.portal!=='tntenders') throw Error('ID mismatch');
  if (row.cancelled_at || row.awarded_at || row.awarded_to || ['cancelled','awarded','closed'].includes(row.status)) return {inactive:true};
  const current = normalize(row,'Works',0,notice.checked);
  if (!current) throw Error('Missing fields');
  if (Date.parse(current.deadline)<=Date.now()) return {inactive:true};
  const fields = row.portal_fields || {};
  const raw = String(row.emd_raw ?? '').trim();
  const deposit = /^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(raw) ? Number(raw.replaceAll(',','')) : null;
  const days = Number(fields['Period Of Work(Days)']);
  const registration = fields['Tenderer Class'];
  return {...current, deposit, days:Number.isInteger(days) && days>0 ? days : null,
    registration: typeof registration==='string' && !/^(?:na|n\/a|nil|-)$/i.test(registration.trim()) ? registration.trim().slice(0,100) : ''};
}

// Reuse the live adapter so IDs, times, categories and source links obey
// exactly the same rules for a dated copy and an individual lookup.
export function readSnapshot(data, now = Date.now()) {
  const stamp = Date.parse(data?.asOf);
  if (!(stamp <= now && now - stamp < 72*3600000) || !Array.isArray(data.rows)) return null;
  const checked = new Date(stamp + 19800000).toISOString().slice(0,10);
  const notices = [];
  for (const row of data.rows) {
    if (!Array.isArray(row) || row.length !== 8) continue;
    const [tender_id, category, closing_at, title, location, organisation, value_inr, corrigendum_count] = row;
    const notice = normalize({portal:'tntenders', status:'live', tender_id, category, closing_at,
      title, location, organisation, value_inr, corrigendum_count}, null, now, checked);
    if (notice) notices.push({...notice, snapshot:true});
  }
  return notices.length ? {stamp, checked, notices} : null;
}

export function mergeNotice(records, notice) {
  const old = records.get(notice.id);
  // Keep reviewed locations, clauses and open fit controls for the same revision.
  if (old && old.scope === notice.scope &&
      Date.parse(old.deadline) === Date.parse(notice.deadline) &&
      (old.amendments || 0) === notice.amendments && old.value === notice.value) return;
  records.set(notice.id, notice);
}
