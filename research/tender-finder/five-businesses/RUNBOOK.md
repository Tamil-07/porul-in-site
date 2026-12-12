# Five-business GeM pilot runbook

## Reproduce offline

From the repository root with Node.js (tested with 26.7.0), run the following. The frozen snapshots are public bid metadata. They are historical evidence and must never be presented as current leads.

```sh
cd research/tender-finder/five-businesses
node check-search.mjs baseline | diff - baseline.jsonl
node score.mjs
node --test queue.test.mjs
node queue.mjs 2026-12-12T08:35:00+05:30 < latest.jsonl
```

The queue should emit 60 distinct ordinary bids in descending order of time left. The summary on stderr counts 38 auction rows and two duplicate bid rows. A nonzero exit signals incomplete results or a broken input. The offline score expects the original nine-item GeM seed. Reproduce from the pilot commit if that list changes.

## On a new call

1. Capture what the caller can actually supply, destination limits, and excluded work. Start with two phrases a buyer might type. Do not enter personal data, phone numbers, business names, financial documents or login credentials.
2. If authorised to query the public form, use a one-off browser run. These experiments use Playwright 1.62.1 and Chrome. Install separately from the site to avoid changing production dependencies. The example uses a POSIX shell and runs from this folder.
3. Inspect the output. A candidate has only an ID, terms, time and source link. Check the scope and delivery address manually. Widen the vocabulary with buyer wording when necessary. Look for complete lots, installation, support, delivery, similar work, turnover, security, licences and exceptions.
4. Look up each remaining reference directly in [All Bids](https://bidplus.gem.gov.in/all-bids). Read all amendments and buyer documents. Reconcile conflicts and ask the buyer for clarification if needed. Confirm with the seller before recommending any further work.

```sh
scratch=$(mktemp -d)
npm install --prefix "$scratch" playwright@1.62.1
export PLAYWRIGHT_MODULE="$scratch/node_modules/playwright"
export CHROME_CHANNEL=chrome
node check-search.mjs caller 'classroom desk' 'cocobroom' > "$scratch/pages.jsonl"
node queue.mjs < "$scratch/pages.jsonl"
node check-search.mjs verify GEM/2026/B/8315802
```

Use one to five terms from **one** caller for a real run. The smoke test combines two trades. Omit the queue timestamp for the current time. The queue removes known auctions, duplicates and closed records. Investigate failed lookups, changed dates and invalid URLs even if some rows succeeded. Browser selectors, sort labels and search semantics may change. An empty form result does not establish a lack of demand. The “hasNoticeLink” field is a UI hint that can include representations. “No details shown” does not certify that no amendments exist.

Use only public, logged-out pages. Stop on a challenge, access denial, rate limit or changed markup. Do not bypass controls. Check [GeM policies](https://gem.gov.in/websitePolicies) and confirm permission, permitted usage, capacity and freshness before any scheduled retrieval or republication. No supported bulk interface was established in this pilot. There is no job, proxy or browser automation in the website runtime.

## Evidence map

| Files | How they were produced |
| --- | --- |
| profiles.json, baseline.jsonl | Simulated offers and negatives fixed before the initial run. The site matcher ran against GeM only at 08:00 IST on 12 Dec. |
| live-search.jsonl, default-dates.jsonl | Two “live” runs of the same default search. The first version stored links and IDs. The repeat also captured end times and notice hints. |
| latest.jsonl | “latest” replay of the initial phrases, sorted by newest start. The two sort runs were minutes apart and inventory may change. |
| refined.jsonl, expanded.jsonl | “refine” tests five Exact Search phrases. “expand” tests five Contains phrases ordered by newest start. Both are follow-ups with changed vocabulary, unsuitable for a blind performance claim. |
| document-audit.jsonl | check-documents.py uses curl and pypdf 6.21.4 on ranks 1 and 3 of each initial page. It checks the first-page ID and original deadline in memory. No amendment extraction or OCR. Sample ranks favour prominent results. |
| decisions.json, README.md | Team-assisted discovery, manual buyer document review, selected IDs and one screening question each. The exploratory search paths were not fully logged, so replay verifies the outcomes only. |
| verification.jsonl, amendments.jsonl | Direct “verify” lookups, repeated with the details panel. The first file also contains an exploratory “broom” query. Two corrigendum links were followed and attachments checked separately. The UI end times are local IST, capture timestamps UTC. |
| caller-replay.jsonl | Public-form smoke test using two phrases after review. Only cocobroom recovered a reviewed ID. |
| score.mjs, queue.mjs, queue.test.mjs | Offline counts, reusable deadline and duplicate filters, and tests for malformed inputs, conflicting times, auctions and IST cutoffs. |

For a fresh comparison redirect each mode into a new scratch file, preserving the originals. Run the PDF audit only on reviewed source URLs. Do not check in PDFs, session state, private seller data or output from live callers.

## GitHub and intern handoff

This source repository was public at the time of testing. Its contents can already be read without a team invitation. A branch or [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) cannot hide folders. [Personal repository permissions](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository) apply at the repository level.

For limited contribution rights later, create a separate private repository with a fresh history and only reviewed files. A first assignment can use queue.mjs, queue.test.mjs and caller-replay.jsonl alone. Ask the intern to add fixture tests and flag unknown closing times. Run the three tests above for the queue, then review a proposed change before importing it here. Keep deployment, tokens, contact records and production access outside that repository. No collaborator access was changed.
