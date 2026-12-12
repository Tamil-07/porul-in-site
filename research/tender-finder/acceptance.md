# Tender finder · 12 December 2026

The founder reports callers who sell to government but lack a notice ID. The current GeM service page starts a specific-bid enquiry after they have an ID. Three agents examined the existing journey, public data and hypothetical callers.

## Journey to test

A supplier enters what they sell, optionally narrows the type and place of work, inspects a specific notice and its deadline, checks the source and takes the ID into a draft enquiry. If the sources return nothing, the supplier can reuse the search terms on the official portals.

- A Coimbatore pump supplier who delivers statewide should see goods notices with pumps in scope. A pump-house construction job belongs under works.
- A Chennai AC contractor needs local maintenance work. Supplying new AC units alone is a different job.
- A Tiruppur uniform maker needs finished garment orders. A cloth-only notice should not appear simply because it is a textile purchase.
- An uncommon trade must have a meaningful next action even if the index has no coverage.
- Every displayed notice needs a buyer, public reference, source and closing time in IST. Results describe possible relevance. Qualification and submission depend on the current official notice and amendments.
- A slow, unavailable or empty index must be distinguishable. Editing a query must invalidate previous results. Disallow expired records and preserve manual portal access without JavaScript.

These are simulated scenarios. Real-caller usefulness still needs observation.

## What the simulations changed

The product advisor narrowed the feature to finding a notice and deciding whether it deserves a quote. A reviewer handoff follows when the seller has a specific question. The first implementation only carried the ID and deadline. Each notice now has a seller-completed worksheet for specification and quantity, delivery, and evidence or deposit conditions. Its answers travel into the copied shortlist and the editable review enquiry. Five selected GeM notices also cite a particular buyer condition and page.

| Simulated search on 12 December | Observed result | What the team changed or learned |
| --- | --- | --- |
| Pump sets and impellers, goods, any delivery site | 12 possible title matches in the live TN search. One included installation and several other items. | Show the full title, portal classification, source and scope check. A component match alone leaves a decision for the seller. |
| AC servicing, services, Chennai | The TN query produced no local match. A manual GeM check found a two-year HVAC maintenance contract in Kilpauk. | Included the GeM source and the OEM authorisation condition. A caller may reasonably skip this contract. |
| Stitched uniforms, goods, any delivery site | The TN index surfaced a woven belt. A manual GeM check found a finished sportswear order in Surat. | Excluded accessory-only matches from garment searches and linked the buyer's advance sample requirement. |
| Torque wrench calibration, services | No match in the checked notices. | Offer portal keywords and an editable search enquiry that works without a bid ID. Distinguish source failure from an empty search. |

These cases informed implementation. Finding the two manually added GeM notices with the same scenarios proves the curated workflow works. It does not estimate recall for a new trade.

## Coverage and use on the next call

The TN search reads the independent Reclaim Chennai API when the seller submits. The first 100 records per keyword are eligible for local filtering. GeM coverage is editorially selected. Maintain selected records in `src/data/tender-notices.mjs`: check buyer publications and amendments, record the actual location and offset-aware deadline, and cite a precise page for any buyer condition. The first batch contains nine GeM notices and five TN notices. The last published closing time in that batch is 1 January 2027. Searching the official portals remains available after those dates. [TN API documentation](https://api.reclaim.city/docs/#tenders)

The private OpenCode advisor `@gem-product-advisor` holds the five-caller protocol. On each call, observe the seller's own trade, an actual notice they would pursue or skip, the clause that changed the decision and what they did next. Capture missing coverage and coaching separately. An early pilot target is three of five making an uncoached decision using a source and two taking concrete action. No real seller sessions have been run.

## New businesses

See the [five-business follow-up](five-businesses/README.md) for an independent search beyond the nine selected GeM notices. The original buyer examples remain separate from the research results.

## Verification in the original local workspace

The production build, discovery checks and 38 automated tests passed. Browser walkthroughs used 320, 390, 768, 1024 and 1440 CSS pixels. They covered keyboard access, the live TN pump search, GeM-only search, copyable terms, inline buyer evidence, shortlist copying, the fit worksheet, both enquiry handoffs and a simulated source outage. Local Worker endpoint checks covered 102 responses. The build is local.

## GitHub branch verification

On 12 December the finder changes were isolated on top of origin/main at 623d8b2, excluding unrelated local site work. The isolated build and discovery checks passed, with 33 site tests, 96 endpoint checks against a local Worker and three independent queue tests. Chrome checks covered five widths from 320 to 1440 pixels, keyboard use, live TN search, simulated index failure, a GeM clause, shortlist copy, enquiry prefill and no-JavaScript access. The different totals above reflect the broader local site. No production deployment was performed.
