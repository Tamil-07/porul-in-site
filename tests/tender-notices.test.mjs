import test from 'node:test';
import assert from 'node:assert/strict';
import { tenderNotices } from '../src/data/tender-notices.mjs';
import { tenderEnquiryText } from '../src/lib/tender-enquiry.mjs';

test('every curated notice has a usable source, deadline and review handoff', () => {
  assert.equal(new Set(tenderNotices.map(n => n.id)).size, tenderNotices.length);
  for (const notice of tenderNotices) {
    for (const key of ['title', 'buyer', 'place', 'source', 'id']) assert.ok(notice[key]?.trim(), key);
    assert.ok(['GeM', 'TN Tenders'].includes(notice.portal));
    assert.ok(['supply', 'service', 'works', 'mixed'].includes(notice.scope));
    assert.ok(notice.terms.length);
    assert.match(notice.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(new URL(notice.source).protocol, 'https:');
    if (notice.buyerCheck) {
      assert.ok(notice.buyerCheck.text.trim());
      assert.equal(new URL(notice.buyerCheck.source).origin, new URL(notice.source).origin);
    }
    const params = new URLSearchParams({service: notice.portal === 'GeM' ? 'bid' : 'tn-tender', notice: notice.id, closes: notice.deadline});
    const brief = tenderEnquiryText(params);
    assert.ok(brief.includes(notice.id) && brief.includes(' IST'), notice.id);
  }
});
