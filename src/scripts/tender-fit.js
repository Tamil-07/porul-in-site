import { fitChecks, fitChoices, fitCodes, setFitChoice } from '../lib/tender-fit.mjs';

let hintNumber = 0;

export function fitChecklist(notice, onChange) {
  const details = document.createElement('details');
  details.className = 'tender-fit';
  const summary = document.createElement('summary');
  summary.textContent = 'Check this bid';
  const fields = document.createElement('div');
  fields.className = 'tender-fit-fields';
  details.append(summary, fields);

  const initial = fitCodes(notice);
  fitChecks.forEach((check, index) => {
    const row = document.createElement('div');
    const label = document.createElement('label');
    const title = document.createElement('span');
    title.textContent = check.label;
    const select = document.createElement('select');
    for (const [value, text] of Object.entries(fitChoices)) select.add(new Option(text, value));
    select.value = initial[index] || '0';
    label.append(title, select);
    const hint = document.createElement('p');
    hint.className = 'fine';
    hint.id = 'tender-fit-help-' + ++hintNumber;
    const updateHint = () => {
      hint.textContent = select.value === 'q' ? check.clarify : select.value === 'n' ? check.blocker : '';
      hint.hidden = !hint.textContent;
      if (hint.hidden) select.removeAttribute('aria-describedby');
      else select.setAttribute('aria-describedby', hint.id);
    };
    updateHint();
    select.addEventListener('change', () => {
      updateHint();
      onChange(setFitChoice(notice, index, select.value));
    });
    row.append(label, hint);
    fields.append(row);
  });
  return details;
}
