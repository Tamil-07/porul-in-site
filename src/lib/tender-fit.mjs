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

export function fitNotes(codes) {
  if (typeof codes !== 'string' || codes.length !== fitChecks.length || !/^[0yqn]+$/.test(codes)) return [];
  const notes = [];
  fitChecks.forEach((check, index) => {
    const choice = codes[index];
    if (choice === '0') return;
    const question = choice === 'q' ? check.clarify : choice === 'n' ? check.blocker : '';
    notes.push([check[choice], question].filter(Boolean).join(' '));
  });
  return notes;
}

// No persistence. Replacing search-result nodes within this page keeps answers.
const answers = new Map();
function noticeKey(notice) {
  return JSON.stringify([notice.portal, notice.id]);
}

export function fitCodes(notice) {
  return answers.get(noticeKey(notice)) || '';
}

export function setFitChoice(notice, index, choice) {
  const current = fitCodes(notice);
  if (!Number.isInteger(index) || index < 0 || index >= fitChecks.length || typeof choice !== 'string' || !Object.hasOwn(fitChoices, choice)) return current;
  const next = [...(current || '000')];
  next[index] = choice;
  const key = noticeKey(notice);
  if (next.every(value => value === '0')) {
    answers.delete(key);
    return '';
  }
  const codes = next.join('');
  answers.set(key, codes);
  return codes;
}
