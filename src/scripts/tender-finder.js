import { fitChecklist } from './tender-fit.js';
import { fitCodes } from '../lib/tender-fit.mjs';
import { initShortlist, shortlistButton, invalidateShortlistCopy } from './tender-shortlist.js';
import { tenderNotices } from '../data/tender-notices.mjs';
import { indexSearchTerms, searchTenders } from '../lib/tender-discovery.mjs';
import { fetchTnNotices } from '../lib/tn-tender-index.mjs';

const form = document.querySelector('#finder-form');
const trade = form.elements.query;
const results = document.querySelector('#results');
const heading = document.querySelector('#result-title');
const status = document.querySelector('#result-status');
const list = document.querySelector('#notice-list');
const searchHelp = document.querySelector('#search-help');
const more = document.querySelector('#more-notices');
const portalTerms = document.querySelector('#portal-terms');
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
  const id = element('p', '', 'notice-id');
  id.append(element('b', notice.portal), ' · ' + scopes[notice.scope] + ' · ' + notice.id);
  const title = element('h3', notice.title);
  const buyer = element('p', notice.buyer || 'Buyer details in the notice');
  const place = element('p', 'Listed location: ' + (notice.place || 'Check the notice'));
  const closes = element('p');
  const time = element('time', dateTime.format(new Date(notice.deadline)) + ' IST');
  time.dateTime = notice.deadline;
  closes.append(element('strong', 'Closes '), time);
  card.append(id, title, buyer, place, closes);
  if (matchedTerms.length) card.append(element('p', 'Matched on ' + matchedTerms.join(', '), 'notice-evidence'));
  const checked = dateOnly.format(new Date(notice.checked + 'T12:00:00+05:30'));
  const mirror = new URL(notice.source).hostname === 'tenders.reclaimchennai.city';
  const provenance = notice.index ? 'Index retrieved ' : mirror ? 'Indexed record reviewed ' : 'Buyer notice reviewed ';
  let evidence = provenance + checked + '.';
  if (notice.amendments) evidence += ' ' + notice.amendments + (notice.amendments === 1 ? ' corrigendum listed.' : ' corrigenda listed.');
  card.append(element('p', evidence, 'fine'));
  const service = notice.portal === 'GeM' ? 'bid' : 'tn-tender';
  const enquiry = new URLSearchParams({service, notice: notice.id, closes: notice.deadline});
  if (notice.buyerCheck) {
    const clause = element('p', '', 'buyer-check');
    clause.append(element('strong', 'From the bid document '), notice.buyerCheck.text + ' ');
    const citation = link('Read the clause', notice.buyerCheck.source);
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
  actions.append(shortlistButton(notice), review);
  card.append(checklist, actions);
  return card;
}

let activeRequest;
let rows = [];
let shown = 0;
function showPage() {
  const page = rows.slice(shown, shown + 6);
  for (const row of page) {
    if (Date.parse(row.notice.deadline) > Date.now()) list.append(noticeCard(row));
  }
  shown += page.length;
  more.hidden = shown >= rows.length;
}
function replaceRows(next) {
  rows = next;
  shown = 0;
  list.replaceChildren();
  showPage();
}

function selectedNotices() {
  const available = tenderNotices.filter(n => Date.parse(n.deadline) > Date.now());
  heading.textContent = 'Selected notices';
  status.textContent = available.length ? 'A starting point from GeM and TN Tenders. Search above for your trade.' : 'Search by product or service to look up TN notices, or visit the official portals.';
  replaceRows(available.map(notice => ({notice, matchedTerms: []})));
}

function cancelSearch() {
  activeRequest?.abort();
  activeRequest = undefined;
}
form.addEventListener('input', () => {
  trade.setCustomValidity('');
  cancelSearch();
  results.hidden = true;
  portalTerms.hidden = true;
});

async function search(event) {
  event.preventDefault();
  cancelSearch();
  const filters = Object.fromEntries(new FormData(form));
  if (!filters.query.trim()) {
    trade.setCustomValidity('Enter a product or service.');
    trade.reportValidity();
    return;
  }
  const selection = tenderNotices.filter(n => filters.portal === 'all' || n.portal === filters.portal);
  const local = searchTenders(selection, filters);
  const keywords = indexSearchTerms(filters.query);
  results.hidden = false;
  searchHelp.hidden = true;
  heading.textContent = 'Results for “' + filters.query.trim() + '”';
  heading.focus();
  replaceRows(local.matches);
  const suggestions = [...new Set([...keywords, ...local.searchTerms])].slice(0, 4);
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
  const request = new AbortController();
  activeRequest = request;
  status.textContent = 'Checking the Tamil Nadu index…';
  const timeout = setTimeout(() => request.abort(), 12000);
  try {
    const lookups = await Promise.allSettled(keywords.map(term => fetchTnNotices(term, filters.scope, request.signal)));
    if (activeRequest !== request) return;
    const records = new Map(selection.map(notice => [notice.id, notice]));
    let failures = 0;
    for (const lookup of lookups) {
      if (lookup.status === 'rejected') failures++;
      else for (const notice of lookup.value) records.set(notice.id, notice);
    }
    const {matches} = searchTenders([...records.values()], filters);
    replaceRows(matches);
    let message = matches.length === 1 ? '1 possible match.' : matches.length + ' possible matches.';
    if (!matches.length) message = 'No matches in the notices checked. Try a broader product name or clear the location.';
    if (failures === lookups.length) {
      message = matches.length ? message + ' The TN index is unavailable. Showing selected notices only.' : 'The TN index is unavailable and no selected notices match. Try again or use the official portals.';
    } else if (failures) message += ' Some TN keyword searches were unavailable.';
    status.textContent = message;
    if (!matches.length) offerSearchHelp();
  } finally {
    clearTimeout(timeout);
    if (activeRequest === request) activeRequest = undefined;
  }
}
more.addEventListener('click', showPage);
form.addEventListener('submit', search);
form.hidden = false;
results.hidden = false;
initShortlist();
selectedNotices();
