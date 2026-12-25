import test from 'node:test';
import assert from 'node:assert/strict';
import { fitChecks, fitChoices, fitCodes, fitNotes, setFitChoice } from '../src/lib/tender-fit.mjs';

test('empty or malformed enquiry parameter cannot supply draft text', () => {
  for (const value of [undefined, null, [], 123, '', '000', 'yq', '0qnn', 'yqz', 'nqn\n', 'constructor', '<img>']) {
    assert.deepEqual(fitNotes(value), []);
  }
});

test('only seller answers appear and unresolved conditions give a specific question', () => {
  const partial = fitNotes('0qn');
  assert.equal(partial.length, 2);
  assert.match(partial[0], /^I need to clarify the delivery site.*Where.*date\?$/);
  assert.match(partial[1], /^I cannot meet an evidence or deposit condition.*exemption\?$/);
  assert.deepEqual(fitNotes('y00'), ['I can meet the full specification and quantity in the notice.']);
  for (const code of ['qqq', 'nnn']) assert.ok(fitNotes(code).every(note => note.startsWith('I ') && note.endsWith('?')));
});

test('choices survive new result objects and stay separate by portal and notice ID', () => {
  const notice = {portal: 'GeM', id: '123'};
  const other = {portal: 'TN Tenders', id: '123'};
  const another = {portal: 'GeM', id: '456'};
  assert.equal(fitCodes(notice), '');
  assert.equal(setFitChoice(notice, 1, 'q'), '0q0');
  assert.equal(setFitChoice({...notice}, 0, 'y'), 'yq0');
  assert.equal(fitCodes(other), '');
  assert.equal(fitCodes(another), '');
  assert.equal(setFitChoice(other, 2, 'n'), '00n');
  assert.equal(setFitChoice(notice, 0, '0'), '0q0');
  assert.equal(setFitChoice(notice, 1, '0'), '');
  assert.equal(fitCodes(other), '00n');
});

test('choices and positions are fixed', () => {
  assert.ok(Object.isFrozen(fitChoices));
  assert.ok(Object.isFrozen(fitChecks) && fitChecks.every(Object.isFrozen));
  assert.equal(fitChecks.length, 3);
  const notice = {portal: 'GeM', id: '789'};
  for (const [index, choice] of [[1, 'free text'], [0, 'constructor'], [3, 'n'], [-1, 'q'], ['2', 'y']]) {
    assert.equal(setFitChoice(notice, index, choice), '');
  }
});
