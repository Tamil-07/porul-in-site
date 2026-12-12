# Construction pilot for /gem/

12 December 2026 · [Live pilot](https://porul.in/gem/) for the next two or three inbound construction callers. See the [current search performance and refresh runbook](SPEED.md), [post-deployment audit](AUDIT.md) and [release record](RELEASE.md). The AI product advisor, product reviewer and portal researcher simulated contractors and a material dealer. No customer has been interviewed or qualified by these tests.

## Use it on a call

1. Ask “What was the last job you completed, and where?” Establish whether they execute the contract themselves, supply materials or seek subcontract work. The construction search is for direct works tenders. For a materials dealer choose **Search supply orders**. Subcontract leads are outside this pilot.
2. Pick a trade and one town or district. Ask for the largest whole project they can take on in lakh rupees. Leave blank if unknown. Start with the actual site. A district filter can miss village-only listings.
3. Compare one result with the most similar job. Read the latest official notice, attachments and changes on [Tamil Nadu eProcurement](https://tntenders.gov.in/). Search by tender ID. Check whether they already hold the right registration, can show comparable work, can staff the site on time, can price the full bill of quantities and can meet bid security terms. Leave unknowns open.
4. Ask “What would you do next?” A hard blocker calls for a pause, a question needs clarification, and five positive answers lead to a cost sheet and final document checks. These are self-reported answers. There is no prediction of award, submission or eligibility guarantee.
5. Shortlist and copy the text before leaving, or open the editable review enquiry. No automatic sending. With consent, check back in 48 hours. Count a quote started, an evidence request, or a skip tied to a specific condition. Ask what the search missed.

Use a private call record. Suggested fields are anonymous call number, trade, service area, first useful ID, minutes to first decision, deciding clause, next step and observed follow-up. Keep contact details, credentials, documents and private financial information out of this public repository.

## Examples reviewed on 12 December

All listed times are in IST. Amounts and requirements are from indexed fields and linked buyer documents. Refresh before use.

| Site and scope | Listed value | EMD | Closing | Check first |
| --- | ---: | ---: | --- | --- |
| [Perambalur, maintenance of 306 flats](https://tenders.reclaimchennai.city/tender/2026_TNHB_730496_1) | ₹93,400 | ₹940 | 22 Dec, 11 am | [Buyer notice](https://tenders.reclaimchennai.city/doc/6990785). Class V or above. 30 days. Technical correction removes the site visit requirement. |
| [Peravurani hospital, paving and approach roads](https://tenders.reclaimchennai.city/tender/2026_PWD_736497_1) | ₹29,45,000 | ₹25,000 | 28 Dec, 11 am | [PWD conditions](https://tenders.reclaimchennai.city/doc/7775294). Class V or above. Confirm completion period. |
| [Athivetti school, two classrooms](https://tenders.reclaimchennai.city/tender/2026_PWD_736519_1) | ₹46,68,000 | ₹33,500 | 28 Dec, 11 am | [PWD conditions](https://tenders.reclaimchennai.city/doc/7775141). Class V or above. 150 days. |

Both PWD notices call for turnover evidence for three years, work in hand and staff details. The three portal records indicate no EMD exemption. These examples expire automatically by the saved times. Update checked dates, corrections, trade, location, figures and links in src/data/tender-notices.mjs together after review.

## What was tested

- **Live** · Roads and paving, Thanjavur, ₹30 lakh returned the reviewed hospital project during a partial index timeout. The page reported partial coverage. Drains and culverts, Nagercoil, no cap, returned eight possible matches beyond the curated set. Opening [2026_MAWS_730257_1](https://tenders.reclaimchennai.city/tender/2026_MAWS_730257_1) fetched ₹45,000, ₹450 EMD and V class. Duration was unknown. These counts are observations, not forecasts.
- **Simulated** · The material dealer avoids a laying contract and block manufacturing machine. A Madurai contractor sees a paving job. Test data also covers late responses, expired records, buyer versus site, unknown price, a cancelled tender, index failure, shortlist, enquiry handoff and switching back to GeM.
- **Local results** · Main workspace build, 44 tests, 102 endpoint checks. Isolated GitHub pilot build, 39 tests, 96 endpoint checks. The isolated branch excludes unrelated local site work. Both browser checks passed at 320, 390, 768, 1024 and 1440 CSS pixels. These were the pre-release results. See the release record for the subsequent deployment.

## Search and review implementation

Construction is the default on /gem/. The goods and services view retains selected GeM records and TN search, also accessible at /gem/#goods. No live GeM feed was added. See [the independent GeM experiment](../five-businesses/README.md).

The browser downloads a dated TN index on page load from the public gem-index branch, with a static Porul backup. It filters locally by title, site and project ceiling. Unknown amounts appear last. Coverage is partial. A district search can miss a notice that only names a village. “All civil works” covers the supported trades. Verify incidental title matches and combined scope in the buyer documents.

“Check for newer TN notices” sends up to three keywords and category to the [independent TN Tenders Mirror](https://tenders.reclaimchennai.city/). It can add or revise matches from up to 100 results per keyword. Missing results in this limited lookup cannot prove a withdrawal. Site and ceiling filters stay local. A search enquiry includes the site as editable text.

Opening a works checklist requests that tender's indexed details, including EMD, class and duration. Changed deadlines, amendment counts, known value differences and inactive notices stop the review and remove the stale shortlist entry. Missing information, stale mirrors and offline lookups still need an official check. Session answers and shortlist are in memory. Review URLs carry a tender ID, closing time and compact answer codes. A review request does not commit Porul to execute a TN bid.

Run from repository root with dependencies installed. The browser script accepts PLAYWRIGHT_MODULE and CHROME_CHANNEL if using an external Playwright and Chrome installation. Use a second shell for the last two commands while the preview runs.

```sh
npm run build
node_modules/.bin/wrangler dev --local --ip 127.0.0.1 --port 8796
node scripts/check-endpoints.mjs http://127.0.0.1:8796
node research/tender-finder/construction/check.mjs http://127.0.0.1:8796
```

The browser smoke test mocks all index requests and never submits a form. Intern work can start with the fixture tests in tests/construction.test.mjs and a reviewed subset of matching modules. Follow the [access boundary](../five-businesses/RUNBOOK.md) before assigning work.
