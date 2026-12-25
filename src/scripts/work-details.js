import { displayClass, inr } from '../lib/construction.mjs';
import { fetchWorkDetails } from '../lib/tn-tender-index.mjs';

function facts(record) {
  const list = document.createElement('dl');
  list.className = 'work-facts';
  for (const [label, value] of [
    ['Tender value', inr(record.value)], ['Deposit (EMD)', inr(record.deposit)],
    ['Work period', record.days ? record.days+' days' : 'Check notice'],
    ['Registration',record.registration || 'Check notice'],
  ]) {
    const field = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    field.append(dt,dd);
    list.append(field);
  }
  return list;
}

export function addWorkDetails(card, notice, checklist, onInactive) {
  const initial = facts(notice);
  const state = document.createElement('p');
  state.className='fine';
  state.setAttribute('role','status');
  state.textContent = notice.trade ? 'From the indexed notice. Confirm all terms on TN Tenders.' : 'Open the fit check to look up the deposit, work period and registration.';
  card.querySelector('h3').after(initial,state);
  let pending = false;
  async function check() {
    if (!checklist.open || pending) return;
    pending=true;
    state.textContent = 'Checking the indexed notice…';
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),10000);
    try {
      const fresh = await fetchWorkDetails(notice,controller.signal);
      if (!card.isConnected) return;
      if (fresh.inactive || Date.parse(fresh.deadline)!==Date.parse(notice.deadline) ||
          (fresh.value && notice.value && fresh.value!==notice.value) ||
          fresh.amendments!==(notice.amendments || 0)) {
        state.textContent = fresh.inactive ? 'This notice is no longer open in the index.' :
          'The indexed notice has changed. Check the current terms on TN Tenders before continuing.';
        onInactive();
        return;
      }
      initial.replaceWith(facts({...fresh,registration:displayClass(fresh.registration,notice.registration)}));
      state.textContent = 'Tender details from the TN index. Verify the latest terms on TN Tenders.';
      checklist.removeEventListener('toggle',check);
    } catch {
      state.textContent = 'Could not refresh these details. Open the notice to verify them or reopen the fit check to retry.';
    } finally {
      clearTimeout(timeout);
      pending=false;
    }
  }
  checklist.addEventListener('toggle',check);
}
