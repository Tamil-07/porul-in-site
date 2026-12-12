# Contractor walkthrough of the live tender finder

[Production](https://porul.in/gem/) · 12 December 2026, IST · [Mobile](mobile.png) · [Desktop](desktop.png) · [Deployment record](RELEASE.md)

**Decision** · Share the pilot with two or three contractors. Watch whether they find one project and can explain their next move. This audit simulates decisions. It does not establish buyer approval, actual demand, conversion or usability with real callers.

## How the team checked the release

Chrome loaded the public URL in a fresh context at widths of 320, 390, 768, 1024 and 1440 CSS pixels. We captured visible text, button bounds, elapsed search time and the draft handoff. We used the actual TN index for these searches. No test submitted a bid or enquiry. Separate local fixtures exercised cancellation, partial failures and delayed arrivals.

OpenCode 1.19.3 ran in the terminal after deployment with plugins disabled and tool calls denied. The default free model reported a usage limit. The existing deepseek/deepseek-flash provider completed the reviews. It received public rendered text, layout measurements and simulated answers only. OpenCode did not drive the browser. Its findings were checked against the live interface. We kept authentication data, raw logs and personal details out of the repository.

## Simulated decisions

| Caller | What appeared | Defensible next action |
| --- | --- | --- |
| First-time Perambalur contractor, unsure of registration and unable to fund the EMD | [306 flats, 2026_TNHB_730496_1](https://tenders.reclaimchennai.city/tender/2026_TNHB_730496_1), ₹93,400, 30 days, Class V or above, ₹940 deposit | Pause. Verify the required class and mandatory deposit. Skip if the condition cannot be met. The review draft carried the ID, time, source, registration question and deposit issue. |
| Thanjavur paving contractor with a ₹30 lakh ceiling | [Peravurani hospital, 2026_PWD_736497_1](https://tenders.reclaimchennai.city/tender/2026_PWD_736497_1), ₹29.45 lakh, ₹25,000 EMD | Shortlist. Confirm PWD class, turnover records, resources, the work period and bill of quantities. The listed ceiling alone does not qualify the bidder. |
| Dealer supplying paver blocks without laying them | The supply shortcut selected goods. No matching goods appeared in the checked records. | Keep the paving contract out of the supply shortlist. Try alternate terms and check the official portals. An empty search says nothing conclusive about demand. |

A separate Nagercoil search returned eight possible drain and culvert projects beyond the curated examples. [2026_MAWS_730257_1](https://tenders.reclaimchennai.city/tender/2026_MAWS_730257_1) showed ₹45,000, ₹450 EMD and V class. The work period remained unknown.

## Findings, fixes and verification

- **Eligibility wording** · “Checked against the TN index” could sound like a decision about the contractor. The release now identifies the source of tender details and introduces the answers as a self-assessment. The buyer determines eligibility. We rejected wording that would declare an applicant ineligible solely because documents were pending.
- **Registration** · The refresh shortened “PWD Class V or above” to “V and Above.” The display now retains the reviewed department wording only when the refreshed class agrees. A changed or unknown class does not inherit the old label. We verified both the PWD and housing examples.
- **Small phones** · At 320 × 844, the original search button ended at 895 px. After shortening the introduction, moving the support link and compacting the form, it ended at 783 px. At 390 × 844 the bottom moved from 811 to 699 px. No horizontal overflow at the five tested widths.
- **Empty results** · Coverage limits now appear beside the zero-result message. The supplier test confirmed the selected supply filter and an explicit partial-coverage warning.
- **Enquiry routing** · OpenCode inferred a wrong default from the list of available options. Direct browser inspection showed the actual selected value was tn-tender and the draft included the contractor’s questions. No routing change was needed. A regression assertion now checks the selected option.
- **Remaining constraint** · The first paving run reached final status in 22.06 seconds and the repeat in 22.05 seconds. Both reported missing keyword responses. The reviewed card can appear sooner. We did not measure time to first result. The Nagercoil queries finished in 13.50 and 12.62 seconds. Show partial results as they arrive and avoid calling any search exhaustive.

## First call

Ask what they last built, which locations they serve, and the maximum project value they can handle. Let them operate the page without giving them the name of a tender. Then ask “Which job would you check first, and what would make you walk away?” Record time to a useful result, the deciding condition and a concrete next action privately. Use the [call guide](README.md) for follow-up.

## OpenCode recheck after publication

The follow-up review found the buyer-confirmation and partial-coverage language clear in the final rendered text. Test one remaining ambiguity with callers. When they see “Prepare a cost sheet,” ask “What do you think has been confirmed so far?” If they believe the buyer has approved them, revise that instruction. All three terminal reviews were simulations, with a combined provider-reported cost of about US$0.0061.
