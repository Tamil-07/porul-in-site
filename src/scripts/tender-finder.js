import { fitChecklist } from './tender-fit.js';
import { fitCodes } from '../lib/tender-fit.mjs';
import { addWorkDetails } from './work-details.js';
import { trades, constructionResults } from '../lib/construction.mjs';
import { forgetChangedNotice, initShortlist, shortlistButton, invalidateShortlistCopy } from './tender-shortlist.js';
import { tenderNotices } from '../data/tender-notices.mjs';
import { indexSearchTerms, searchTenders } from '../lib/tender-discovery.mjs';
import { fetchTnNotices, mergeNotice, readSnapshot } from '../lib/tn-tender-index.mjs';

const form = document.querySelector('#finder-form');
const worksForm = document.querySelector('#works-form');
const worksMode = document.querySelector('#works-mode');
const tradeMode = document.querySelector('#trade-mode');
const trade = form.elements.query;
const results = document.querySelector('#results');
const heading = document.querySelector('#result-title');
const status = document.querySelector('#result-status');
const list = document.querySelector('#notice-list');
const searchHelp = document.querySelector('#search-help');
const more = document.querySelector('#more-notices');
const portalTerms = document.querySelector('#portal-terms');
const changedIds = new Set();
const scopes = {supply: 'Goods', service: 'Services', works: 'Works', mixed: 'Combined scope'};
const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
});
const dateOnly = new Intl.DateTimeFormat('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric'});

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(text, href) {
  const node = element('a', text);
  node.href = href;
  return node;
}

function noticeCard({notice, matchedTerms}) {
  const card = element('article', '', 'finder-card');
  card.dataset.notice = notice.id;
  const id = element('p', '', 'notice-id');
  id.append(element('b', notice.portal), ' · ' + scopes[notice.scope] + ' · ' + notice.id);
  const title = element('h3', notice.title);
  const buyer = element('p', notice.buyer || 'Buyer details in the notice');
  const place = element('p', 'Listed location: ' + (notice.place || 'Check the notice'));
  const closes = element('p');
  const time = element('time', dateTime.format(new Date(notice.deadline)) + ' IST');
  time.dateTime = notice.deadline;
  closes.append(element('strong', 'Closes '), time);
  card.append(id, title, buyer);
  // Some indexed location fields repeat the first 50 characters of the title.
  if (!notice.index || !notice.place || !notice.title.startsWith(notice.place)) card.append(place);
  card.append(closes);
  if (matchedTerms.length) card.append(element('p', 'Matched on ' + matchedTerms.join(', '), 'notice-evidence'));
  const checked = dateOnly.format(new Date(notice.checked + 'T12:00:00+05:30'));
  const mirror = new URL(notice.source).hostname === 'tenders.reclaimchennai.city';
  const provenance = notice.snapshot ? 'TN index dated ' : notice.index ? 'Index retrieved ' : mirror ? 'Indexed record reviewed ' : 'Buyer notice reviewed ';
  let evidence = provenance + checked + '.';
  if (notice.amendments) evidence += ' ' + notice.amendments + (notice.amendments === 1 ? ' corrigendum listed.' : ' corrigenda listed.');
  card.append(element('p', evidence, 'fine'));
  const service = notice.portal === 'GeM' ? 'bid' : 'tn-tender';
  const enquiry = new URLSearchParams({service, notice: notice.id, closes: notice.deadline});
  if (notice.buyerCheck) {
    const clause = element('p', '', 'buyer-check');
    clause.append(element('strong', notice.trade ? 'Check before quoting' : 'From the bid document '), notice.buyerCheck.text + ' ');
    const citation = link(notice.trade ? 'Read buyer document' : 'Read the clause', notice.buyerCheck.source);
    citation.target = '_blank';
    citation.rel = 'noopener noreferrer';
    clause.append(citation);
    card.append(clause);
  }
  const actions = element('div', '', 'notice-links');
  const source = link(mirror ? 'Read indexed notice' : 'Read buyer notice', notice.source);
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.setAttribute('aria-label', source.textContent + ' (opens a new tab)');
  actions.append(source);
  if (mirror) {
    const official = link('Verify on TN portal', 'https://tntenders.gov.in/');
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    official.setAttribute('aria-label', 'Verify on TN portal (opens a new tab)');
    actions.append(official);
  }
  const review = link('Ask Porul to review', '/enquire/?' + enquiry);
  function setReviewLink(codes) {
    if (codes) enquiry.set('fit', codes);
    else enquiry.delete('fit');
    review.href = '/enquire/?' + enquiry;
  }
  setReviewLink(fitCodes(notice));
  const checklist = fitChecklist(notice, codes => {
    setReviewLink(codes);
    invalidateShortlistCopy();
  });
  const save = shortlistButton(notice);
  actions.append(save, review);
  if (notice.scope==='works') addWorkDetails(card,notice,checklist,()=>{
    changedIds.add(notice.id);
    forgetChangedNotice(notice);
    save.remove();
    review.remove();
    checklist.remove();
    card.querySelector('.buyer-check')?.remove();
    card.querySelector('.work-facts')?.remove();
    closes.remove();
  });
  card.append(checklist, actions);
  return card;
}

const updates = document.querySelector('#update-search');
const checkNew = updates.querySelector('button');
// Load once per page. Only the public file name goes to GitHub, never filters.
const dailyUrl = 'https://raw.githubusercontent.com/Tamil-07/porul-in-site/gem-index/tn.json';
const releaseUrl = '/tender-index/tn.json';
const maxAge = 72 * 3600000;
let latest;
let loading;
let started = 0;

async function loadIndex(url) {
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(), 8000);
  try {
    const response = await fetch(url, {signal:controller.signal, credentials:'omit', referrerPolicy:'no-referrer'});
    if (!response.ok) return null;
    const copy = readSnapshot(await response.json());
    if (copy && (!latest || latest.stamp < copy.stamp)) latest = copy;
    return copy;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function warmIndex() {
  started = Date.now();
  const daily = loadIndex(dailyUrl);
  // Give slow networks a head start on the on-site backup.
  const backup = Promise.race([daily, new Promise(resolve => setTimeout(resolve, 1100))])
    .then(copy => copy || loadIndex(releaseUrl));
  loading = Promise.race([daily.then(copy => copy || backup), backup.then(copy => copy || daily)]);
}
warmIndex();

async function currentIndex() {
  if (Date.now()-started > 3600000) warmIndex();
  const usable = () => latest && Date.now()-latest.stamp < maxAge ? latest : null;
  if (usable()) return latest;
  await loading;
  return usable();
}

let activeRequest;
let rows = [];
let shown = 0;
function showPage() {
  const page = rows.slice(shown, shown + 6);
  for (const row of page) {
    if (!changedIds.has(row.notice.id) && Date.parse(row.notice.deadline) > Date.now()) list.append(noticeCard(row));
  }
  shown += page.length;
  more.hidden = shown >= rows.length;
}
// Keep the actual controls mounted while delayed index results arrive.
function refreshProjects(next) {
  const previous = new Map(rows.map(r=>[r.notice.id,r.notice]));
  const limit = Math.max(6,shown);
  rows=next;
  const visible = rows.slice(0,limit);
  const byId = new Map(visible.map(r=>[r.notice.id,r.notice]));
  for (const card of [...list.children]) {
    const id=card.dataset.notice;
    if (!byId.has(id) || byId.get(id)!==previous.get(id)) card.remove();
  }
  visible.forEach((row,index)=>{
    const current=list.children[index];
    if (current?.dataset.notice===row.notice.id) return;
    const existing = [...list.children].find(card=>card.dataset.notice===row.notice.id);
    list.insertBefore(existing || noticeCard(row),current || null);
  });
  shown=visible.length;
  more.hidden=shown>=rows.length;
}
function replaceRows(next) {
  rows = next;
  shown = 0;
  list.replaceChildren();
  showPage();
}

function selectedNotices() {
  if (!worksForm.hidden) {
    const {matches} = constructionResults(tenderNotices.filter(n=>!changedIds.has(n.id)),{kind:'all'});
    heading.textContent = matches.length ? 'Selected construction projects' : 'Search TN Tenders';
    status.textContent = matches.length ? 'Reviewed examples from TN Tenders. Search above for more projects.' : 'Use the search above to check the Tamil Nadu index.';
    replaceRows(matches.map(({notice})=>({notice,matchedTerms:[]})));
    return;
  }
  const available = tenderNotices.filter(n => !changedIds.has(n.id) && Date.parse(n.deadline) > Date.now());
  heading.textContent = 'Selected notices';
  status.textContent = available.length ? 'A starting point from GeM and TN Tenders. Search above for your trade.' : 'Search by product or service to look up TN notices, or visit the official portals.';
  replaceRows(available.map(notice => ({notice, matchedTerms: []})));
}

function cancelSearch() {
  activeRequest?.abort();
  activeRequest = undefined;
  updates.hidden = true;
  checkNew.onclick = null;
}
for (const target of [form,worksForm]) target.addEventListener('input', () => {
  trade.setCustomValidity('');
  cancelSearch();
  results.hidden = true;
  portalTerms.hidden = true;
});

async function search(event) {
  event.preventDefault();
  cancelSearch();
  const construction = event.currentTarget===worksForm;
  const filters = Object.fromEntries(new FormData(event.currentTarget));
  const category = construction && trades.find(t=>t.id===filters.kind);
  if (construction) Object.assign(filters,{portal:'TN Tenders',scope:'works',query:category.label});
  if (!filters.query.trim()) {
    trade.setCustomValidity('Enter a product or service.');
    trade.reportValidity();
    return;
  }
  const selection = tenderNotices.filter(n => !changedIds.has(n.id) && (filters.portal === 'all' || n.portal === filters.portal));
  const filter = records=>construction ? constructionResults(records,filters) : searchTenders(records,filters);
  const local = filter(selection);
  const keywords = construction ? category.terms : indexSearchTerms(filters.query);
  results.hidden = false;
  searchHelp.hidden = true;
  heading.textContent = 'Results for “' + filters.query.trim() + '”';
  if (construction) heading.textContent = category.label+(filters.place.trim()?' in '+filters.place.trim():'');
  heading.focus();
  replaceRows(local.matches);
  const suggestions = [...new Set([...keywords, ...(local.searchTerms || [])])].slice(0, 4);
  portalTerms.hidden = !suggestions.length;
  const buttons = document.querySelector('#keyword-buttons');
  const copied = document.querySelector('#keyword-status');
  copied.textContent = '';
  buttons.replaceChildren();
  for (const suggestion of suggestions) {
    const button = element('button', suggestion);
    button.type = 'button';
    button.setAttribute('aria-label', 'Copy keyword ' + suggestion);
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(suggestion);
        copied.textContent = 'Copied “' + suggestion + '”.';
      } catch {
        copied.textContent = 'Select and copy this keyword: ' + suggestion;
      }
    });
    buttons.append(button);
  }

  if (!keywords.length) {
    status.textContent = 'Enter a specific product or service, such as a pump, uniform or computer maintenance.';
    return;
  }

  function offerSearchHelp() {
    const brief = new URLSearchParams({trade: filters.query, scope: filters.scope, place: filters.place, portal: filters.portal});
    searchHelp.querySelector('a').href = '/enquire/?service=other#' + brief;
    searchHelp.hidden = false;
  }
  if (filters.portal === 'GeM') {
    const count = local.matches.length;
    status.textContent = count
      ? count + (count === 1 ? ' possible match' : ' possible matches') + ' in selected GeM notices.'
      : 'No match in the selected GeM notices. Use the keywords below on GeM for wider coverage.';
    if (!count) offerSearchHelp();
    return;
  }
  if (construction) offerSearchHelp();
  const request = new AbortController();
  activeRequest = request;
  status.textContent = 'Loading the TN index…';
  const copy = await currentIndex();
  if (activeRequest !== request) return;
  const records = new Map(selection.map(notice => [notice.id, notice]));
  if (copy) {
    const copyIds = new Set(copy.notices.map(n=>n.id));
    for (const notice of copy.notices) {
      const reviewed = records.get(notice.id);
      if (reviewed && reviewed.checked > copy.checked) continue;
      mergeNotice(records,notice);
    }
    // A newer archive can omit a withdrawn notice. Avoid reviving it from a review.
    for (const notice of selection) {
      if (notice.portal === 'TN Tenders' && notice.checked < copy.checked &&
          records.get(notice.id) === notice && !copyIds.has(notice.id)) records.delete(notice.id);
    }
  }
  const filtered = () => filter([...records.values()].filter(n=>!changedIds.has(n.id)));
  const source = copy ? ' TN index as of '+dateTime.format(copy.stamp)+' IST. Coverage is partial.'
    : ' The dated TN index is unavailable.';

  function render(failures = null) {
    const {matches, over, unknown} = filtered();
    refreshProjects(matches);
    let message = matches.length === 1 ? '1 possible match.' : matches.length + ' possible matches.';
    if (!matches.length) message = construction
      ? 'No matches in the notices checked. Try a nearby town or another type of work.'
      : 'No matches in the notices checked. Try a broader term or the official portals.';
    if (!copy && (failures === null || failures === keywords.length)) {
      message = 'Only selected notices checked. '+message;
    }
    message += source;
    if (failures === keywords.length) message += ' Updates unavailable. Try again or verify on TN Tenders.';
    else if (failures) message += ' Some TN keyword searches were unavailable.';
    else if (failures === 0) message += ' Also checked the latest keyword results.';
    if (construction) {
      if (over) message += ' Excluded '+over+' above your limit.';
      if (unknown) message += ' '+unknown+' with no listed value shown last.';
      if (filters.place.trim()) message += ' Some notices list only a town or neighbourhood.';
    }
    status.textContent = message;
    if (!construction && !matches.length) offerSearchHelp();
  }
  render();
  updates.hidden = false;
  checkNew.disabled = false;
  checkNew.onclick = async () => {
    checkNew.disabled = true;
    status.textContent = 'Checking for updates… You can still review the results below.' + source;
    const refresh = new AbortController();
    const stop = () => refresh.abort();
    request.signal.addEventListener('abort', stop, {once:true});
    const timeout = setTimeout(stop, construction ? 22000 : 12000);
    try {
      const lookups = await Promise.allSettled(keywords.map(async term => {
        const notices = await fetchTnNotices(term, filters.scope, refresh.signal);
        if (activeRequest !== request) return;
        for (const notice of notices) mergeNotice(records,notice);
        if (construction) refreshProjects(filtered().matches);
      }));
      if (activeRequest !== request) return;
      render(lookups.filter(result=>result.status==='rejected').length);
      checkNew.disabled = false;
    } finally {
      clearTimeout(timeout);
      request.signal.removeEventListener('abort', stop);
    }
  };
}
more.addEventListener('click', showPage);
form.addEventListener('submit', search);
worksForm.addEventListener('submit',search);
const purpose = document.querySelector('#finder-purpose');
const constructionIntro = purpose.textContent;
function setMode(works) {
  cancelSearch();
  worksForm.hidden = !works;
  form.hidden = works;
  worksMode.setAttribute('aria-pressed',String(works));
  tradeMode.setAttribute('aria-pressed',String(!works));
  purpose.textContent = works ? constructionIntro : 'Search selected GeM bids and TN Tenders by product, service or work location.';
  document.querySelector('.site-elevation').hidden = !works;
  document.querySelector('#goods-guide').hidden = works;
  document.querySelector('#works-guide').hidden = !works;
  searchHelp.hidden = portalTerms.hidden = true;
  results.hidden = false;
  selectedNotices();
}
worksMode.addEventListener('click',()=>{ if (worksForm.hidden) setMode(true); });
tradeMode.addEventListener('click',()=>{ if (form.hidden) setMode(false); });
document.querySelector('#supply-switch').addEventListener('click',()=>{
  setMode(false);
  results.hidden=true;
  form.querySelector('details').open=true;
  form.elements.scope.value='supply';
  trade.focus();
});
document.querySelector('.finder-panel').hidden = false;
initShortlist();
setMode(location.hash!=='#goods');
