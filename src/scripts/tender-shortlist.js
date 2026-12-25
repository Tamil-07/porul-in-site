import { fitNotes, fitCodes } from '../lib/tender-fit.mjs';

const saved = new Map();
const indianTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
let section, heading, list, fallback, feedback, expiryTimer;

function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function makeButton(text) {
  const button = make('button', text, 'button button--ghost');
  button.type = 'button';
  return button;
}

function keyOf(notice) {
  return notice.portal + ':' + notice.id;
}

function closes(notice) {
  return indianTime.format(new Date(notice.deadline)) + ' IST';
}

function syncButton(button) {
  const selected = saved.has(button.dataset.shortlistNotice);
  button.disabled = !(Date.parse(button.dataset.deadline) > Date.now());
  button.setAttribute('aria-pressed', String(selected));
  button.textContent = button.disabled ? 'Closed' : selected ? 'Shortlisted' : 'Shortlist';
}

function removeClosed() {
  let count = 0;
  for (const [key, notice] of saved) {
    if (!(Date.parse(notice.deadline) > Date.now())) {
      saved.delete(key);
      count++;
    }
  }
  return count;
}

function refreshExpired() {
  const count = removeClosed();
  if (count) {
    render();
    feedback.textContent = count === 1 ? 'One shortlisted notice has closed and was removed.' : count + ' shortlisted notices have closed and were removed.';
  }
}

function removeNotice(key, returnFocus) {
  const notice = saved.get(key);
  if (!notice) return;
  const position = [...saved.keys()].indexOf(key);
  saved.delete(key);
  render();
  feedback.textContent = notice.id + ' removed from your shortlist.';
  if (returnFocus) {
    const remaining = list.querySelectorAll('button');
    const sourceButton = [...document.querySelectorAll('[data-shortlist-notice]')].find(button =>
      button.dataset.shortlistNotice === key && !button.disabled && !button.closest('[hidden]'));
    const target = remaining[Math.min(position, remaining.length - 1)] || sourceButton || document.querySelector('#finder-form [name="query"]');
    target?.focus();
  }
}

function render() {
  removeClosed();
  list.replaceChildren();
  fallback.hidden = true;
  fallback.value = '';
  section.hidden = saved.size === 0;
  heading.textContent = 'Your shortlist (' + saved.size + ')';
  clearTimeout(expiryTimer);
  let firstDeadline = Infinity;
  for (const [key, notice] of saved) {
    const row = make('li');
    const name = make('strong', notice.title);
    const detail = make('p', notice.portal + ' · ' + notice.id + ' · Closes ' + closes(notice), 'fine');
    const remove = makeButton('Remove');
    remove.setAttribute('aria-label', 'Remove ' + notice.id + ' from shortlist');
    remove.addEventListener('click', () => removeNotice(key, true));
    row.append(name, detail, remove);
    list.append(row);
    firstDeadline = Math.min(firstDeadline, Date.parse(notice.deadline));
  }
  for (const button of document.querySelectorAll('[data-shortlist-notice]')) syncButton(button);
  if (saved.size) {
    // Browser timers cannot represent a delay beyond ~24 days. Reschedule till due.
    expiryTimer = setTimeout(() => {
      if (Date.now() < firstDeadline) render();
      else refreshExpired();
    }, Math.min(2147483647, Math.max(1, firstDeadline - Date.now())));
  }
}

export function shortlistButton(notice) {
  const key = keyOf(notice);
  const button = makeButton('Shortlist');
  button.dataset.shortlistNotice = key;
  button.dataset.deadline = notice.deadline;
  button.setAttribute('aria-label', 'Shortlist ' + notice.id);
  // An updated search can return an amended deadline for a saved notice.
  if (saved.has(key) && notice.checked >= saved.get(key).checked && section) {
    saved.set(key, notice);
    render();
  }
  syncButton(button);
  button.addEventListener('click', () => {
    refreshExpired();
    if (saved.has(key)) return removeNotice(key, false);
    if (!(Date.parse(notice.deadline) > Date.now())) {
      syncButton(button);
      feedback.textContent = notice.id + ' has closed.';
      return;
    }
    saved.set(key, notice);
    render();
    feedback.textContent = notice.id + ' added to your shortlist.';
  });
  return button;
}

export function invalidateShortlistCopy() {
  if (!fallback) return;
  fallback.hidden = true;
  fallback.value = '';
  feedback.textContent = '';
}

function copyText() {
  return [...saved.values()].map(notice => [
    notice.portal + ' · ' + notice.id, notice.title, 'Buyer: ' + (notice.buyer || 'Check the notice'),
    'Closes: ' + closes(notice), 'Source: ' + notice.source, ...fitNotes(fitCodes(notice)),
  ].join('\n')).join('\n\n');
}

async function copyShortlist() {
  refreshExpired();
  if (!saved.size) return;
  const text = copyText();
  try {
    await navigator.clipboard.writeText(text);
    if (text === copyText()) {
      fallback.hidden = true;
      fallback.value = '';
      feedback.textContent = 'Shortlist copied.';
    }
  } catch {
    refreshExpired();
    if (!saved.size) return;
    fallback.value = copyText();
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    feedback.textContent = 'The shortlist text is selected. Copy it now.';
  }
}

export function initShortlist() {
  if (section) return;
  section = document.querySelector('#finder-shortlist');
  if (!section) return;
  heading = make('h2', 'Your shortlist');
  heading.id = 'shortlist-title';
  section.setAttribute('aria-labelledby', heading.id);
  list = make('ul');
  const copy = makeButton('Copy shortlist');
  copy.addEventListener('click', copyShortlist);
  fallback = make('textarea');
  fallback.readOnly = true;
  fallback.rows = 6;
  fallback.setAttribute('aria-label', 'Shortlist text to copy');
  feedback = make('div', '', 'fine');
  feedback.setAttribute('role', 'status');
  // Keep the announcement live when removing the last item hides the section.
  section.after(feedback);
  section.replaceChildren(heading, make('p', 'Kept on this page until you leave or reload.', 'fine'), list, copy, fallback);
  render();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshExpired();
  });
}

export function forgetChangedNotice(notice) {
  const key = keyOf(notice);
  if (saved.delete(key)) {
    render();
    feedback.textContent = notice.id + ' removed because its status or terms changed.';
  }
}
