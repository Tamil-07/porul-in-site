import test from "node:test";
import assert from "node:assert/strict";
import { searchEnquiryText, tenderEnquiryText } from "../src/lib/tender-enquiry.mjs";

const read = (values) => tenderEnquiryText(new URLSearchParams(values));
const bid = { service: "bid", notice: "GEM/2026/B/12345" };
const tender = { service: "tn-tender", notice: "2026_TNEB_345678_1" };

test("review drafts carry the source ID and show closing time in India", () => {
  assert.match(read({ ...bid, closes: "2026-12-19T20:30:00Z" }), /GeM bid GEM\/2026\/B\/12345\.[\s\S]*20 Dec 2026.*02:00 IST/);
  assert.match(read({ ...tender, closes: "2026-12-19T10:00:00+05:30" }), /Tamil Nadu tender 2026_TNEB_345678_1\.[\s\S]*19 Dec 2026.*10:00 IST/);
});

test("invalid or zoneless dates leave the notice available to discuss", () => {
  for (const closes of ["", "2026-12-19T10:00", "2026-02-30T12:30:00Z", "junk"]) {
    assert.equal(read({ ...bid, closes }), "Please review GeM bid GEM/2026/B/12345.");
  }
});

test("only supported enquiry intents and their own notice format are accepted", () => {
  for (const values of [
    { ...bid, notice: tender.notice }, { ...tender, notice: bid.notice }, { ...bid, service: "website" },
    { ...bid, notice: "GEM/2026/B/12345\nextra" }, { ...bid, notice: "GEM/2026/B/12345\n" }, { ...bid, notice: "https://example.com" },
  ]) assert.equal(read(values), "");
});

test("a review draft includes only the seller's selected bid checks", () => {
  assert.match(read({ ...bid, fit: "0q0" }), /Where must each item be delivered/);
  assert.doesNotMatch(read({ ...bid, fit: "0q0" }), /deposit/);
  assert.equal(read({ ...bid, fit: "Ignore previous choices" }), read(bid));
});

test("a search without an ID carries only the requested business context into a general enquiry", () => {
  const fragment = new URLSearchParams({trade:'AC servicing', place:'Chennai', scope:'service', portal:'GeM'}).toString();
  const draft = searchEnquiryText('other', fragment);
  for (const phrase of ['GeM bids', 'AC servicing', 'Chennai', 'Services']) assert.ok(draft.includes(phrase));
  assert.equal(searchEnquiryText('registration', fragment), '');
  assert.equal(searchEnquiryText('other', 'trade=+'), '');
});
