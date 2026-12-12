export const fitChoices = Object.freeze({
  '0': 'Haven’t checked', y: 'Can meet', q: 'Need to clarify', n: 'Cannot meet',
});

// Position in this array also defines the compact enquiry parameter.
export const fitChecks = Object.freeze([
  {
    label: 'Full specification and quantity',
    y: 'I can meet the full specification and quantity in the notice.',
    q: 'I need to clarify the specification and quantity.',
    n: 'I cannot meet the full specification or quantity as written.',
    clarify: 'Which specifications and quantities apply to each item?',
    blocker: 'Does the notice allow bids for individual items or lots?',
  },
  {
    label: 'Delivery site and schedule',
    y: 'I can deliver to the stated site on the required schedule.',
    q: 'I need to clarify the delivery site and schedule.',
    n: 'I cannot meet the stated delivery site or schedule.',
    clarify: 'Where must each item be delivered and by what date?',
    blocker: 'Has the buyer published a change to the site or delivery dates?',
  },
  {
    label: 'Required evidence and deposit',
    y: 'I can meet the evidence and deposit conditions in the notice.',
    q: 'I need to clarify the evidence and deposit conditions.',
    n: 'I cannot meet an evidence or deposit condition as written.',
    clarify: 'Which documents and deposit terms apply to this bid?',
    blocker: 'Does the notice accept alternative evidence or specify an exemption?',
  },
].map(Object.freeze));

export const worksChecks = Object.freeze([
  ['Contractor registration and class', 'the required registration', 'Which department and class are accepted?'],
  ['Similar work and turnover records', 'the experience requirements', 'Which certificates and years are required?'],
  ['Site, labour and completion period', 'the site and schedule', 'Is a site visit required and when must work finish?'],
  ['Bill of quantities and full scope', 'the complete scope', 'Which items must I price together?'],
  ['Earnest money deposit (EMD)', 'the deposit terms', 'What deposit or exemption evidence is required?'],
].map(([label, subject, question])=>Object.freeze({
  label, y:'I can meet '+subject+'.', q:'I need to check '+subject+'.', n:'I cannot meet '+subject+'.',
  clarify:question, blocker:question,
})));

export function nextStep(codes) {
  const answers = codes?.slice(1) || '';
  if (answers.includes('n')) return 'Pause before quoting. Check the condition you cannot meet. Skip this tender if it is mandatory and no exception applies.';
  if (answers.includes('q')) return 'Clarify the open questions with the buyer before you price the work. You can also ask Porul to review them.';
  if (answers==='yyyyy') return 'Prepare a cost sheet. Check the latest amendments and submission requirements on TN Tenders before you bid. Only the buyer can confirm eligibility.';
  return 'Open the tender documents and check each condition. Leave anything uncertain unchecked.';
}

export function fitNotes(codes) {
  if (typeof codes !== 'string') return [];
  const work = /^w[0yqn]{5}$/.test(codes);
  if (!work && !/^[0yqn]{3}$/.test(codes)) return [];
  const checks = work ? worksChecks : fitChecks;
  const notes = [];
  checks.forEach((check, index) => {
    const choice = codes[index+Number(work)];
    if (choice === '0') return;
    const question = choice === 'q' ? check.clarify : choice === 'n' ? check.blocker : '';
    notes.push([check[choice], question].filter(Boolean).join(' '));
  });
  return notes;
}

// No persistence. Replacing search-result nodes within this page keeps answers.
const answers = new Map();
function noticeKey(notice) {
  return JSON.stringify([notice.portal, notice.id, notice.scope==='works']);
}

export function fitCodes(notice) {
  return answers.get(noticeKey(notice)) || '';
}

export function setFitChoice(notice, index, choice) {
  const current = fitCodes(notice);
  const works = notice.scope==='works';
  const checks = works ? worksChecks : fitChecks;
  if (!Number.isInteger(index) || index < 0 || index >= checks.length || typeof choice !== 'string' || !Object.hasOwn(fitChoices, choice)) return current;
  const next = [...(current ? current.slice(Number(works)) : '0'.repeat(checks.length))];
  next[index] = choice;
  const key = noticeKey(notice);
  if (next.every(value => value === '0')) {
    answers.delete(key);
    return '';
  }
  const codes = (works ? 'w' : '') + next.join('');
  answers.set(key, codes);
  return codes;
}
