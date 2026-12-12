# Contractor pilot release

## Preflight · 12 December 2026

The production target is the existing Cloudflare Worker serving porul.in. The public /gem/ route returned 404 at preflight. The user requested deployment first, followed by a terminal OpenCode audit from a contractor’s perspective. No production release or audit is recorded by the preflight checks.

The pilot branch carries the scoped tender feature at 959fcc4. The broader November production site is ahead of the GitHub base. Deploy the isolated build from the canonical workspace, preserving the production homepage, website service, example pages and content. Do not deploy the older GitHub base over that site.

- Copy src, public, worker, scripts, tests, Astro and Wrangler configuration, tsconfig and package files into a clean staging directory. Keep local unpublished stories, editor metadata, secrets and research out of the package.
- Preserve the published Stories landing page and RSS template from 623d8b2. The clean build uses the same installed dependencies as the canonical checkout.
- Run npm run build, Wrangler deploy with the dry-run flag, and a local Worker preview. Run scripts/check-endpoints.mjs and the construction browser test against that preview.
- The staged build passed 44 tests, the dry run, 99 endpoint checks and the five-width contractor workflow. All 25 previously published HTML pages were compared with production after normalising the analytics injection. Only the intended /gem-services/ link and /enquire/ handoff differed. The sitemap gains /gem/ only. The RSS feed and llms.txt matched production.
- Confirm the authenticated account owns the existing Worker and record its current deployed version immediately before releasing. Keep the existing domain, variables and security policy. Do not create a replacement Worker in another account.

## Public verification and audit plan

Check both /gem and /gem/, including canonical redirect, mobile layout, notice documents, current deadlines and the path to an editable enquiry. Check the live index and verify failure states with local fixtures only. Preserve the prior Worker version for rollback. Avoid sending enquiries or submitting bids.

Run OpenCode in a separate working directory containing public page text and anonymised observations only. Ask it to consider a first-time contractor with uncertain registration, a paving contractor with a ₹30 lakh ceiling, and a materials-only dealer. For each case, ask which tender they would inspect, what would stop them, and what action they would take. Require a specific screen or public clause for each finding. Distinguish evidence from simulation and verify each significant finding manually. Keep private caller details, auth material and deployment logs out of GitHub.
