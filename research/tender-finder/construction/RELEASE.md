# Contractor pilot release

[Live page](https://porul.in/gem/) · [OpenCode audit and retest](AUDIT.md)

## Published on 12 December 2026

The existing porul-in-site Worker was updated without changing domains, access rules, or WAF policy. The release retained the previous production stories, feed and homepage.

| Version | Purpose |
| --- | --- |
| d3527f50-7cc0-42be-8cf1-e7a48cf6c837 | November version available for rollback before the pilot |
| 463d915c-739c-4b16-8c52-aec873524337 | First publication, 10:27 IST |
| 25bc2649-de12-4603-8208-169cc0a61683 | Audit improvements, 10:35 IST, verified at 100% traffic |

The bare /gem path redirects to /gem/ with HTTP 307. The canonical page, Markdown, service page, enquiry page and sitemap returned 200. The live finder HTML matched the release build. All 25 earlier pages matched the intended production build after normalising the Cloudflare analytics injection. The follow-up upload changed only the finder HTML, Markdown, CSS and JavaScript.

The final scoped build passed 45 tests and 99 local endpoint checks. The GitHub pilot branch passed 40 tests and the five-width browser check. Each public endpoint suite passed 87 requests before the existing Cloudflare rule returned 403 for ClaudeBot on the homepage at check 88. Five ordinary content negotiation and HEAD checks passed separately on the initial release. No attempt was made to bypass bot controls. The public contractor journeys passed again after the changes.

Production is built from the isolated canonical package. The GitHub pilot branch scopes the tender changes to the older base and should not replace the broader production site.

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
