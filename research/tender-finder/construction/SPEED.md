# TN search speed and freshness

12 December 2026 · [Live page](https://porul.in/gem/) · [Original user audit](AUDIT.md) · [Refresh workflow](https://github.com/Tamil-07/porul-in-site/actions/workflows/tn-index.yml)

## Why the search took 22 seconds

The contractor search previously issued three concurrent keyword requests to the independent Reclaim Chennai index. It waited for every response or a 22-second abort. Reviewed results could appear earlier. The audit recorded 22.06 and 22.05 seconds for Thanjavur roads. In isolation, the road keyword timed out before the first byte after 35 seconds. Culvert took about 5 seconds. Changing sort order and narrowing the dates still produced timeouts. These were browser requests directly to the index. The Porul Worker was outside that path.

## Public Chrome tests

A fresh 390 × 844 browser context starts a download on page load. The [benchmark](speed.mjs) times form submission through filtered results and two animation frames. It includes outstanding data transfer after submission and rendering the first page of six cards. The timer excludes initial page navigation, typing, optional update searches and opening a fit check. Slow phone simulates a 4× CPU slowdown, 120 ms latency and 1.6 Mbps down with two seconds on the form before submitting. These are simulated trials. Individual connections and devices will vary.

| Public search | Run 1 | Run 2 | Run 3 |
| --- | ---: | ---: | ---: |
| Immediate Thanjavur roads | 984 ms | 565 ms | 429 ms |
| Next Nagercoil drains | 48 ms | 47 ms | 47 ms |
| Thanjavur with GitHub blocked | 1,751 ms | 707 ms | 633 ms |
| Thanjavur on simulated slow phone | 1,111 ms | 1,171 ms | 1,522 ms |
| Paver blocks on simulated slow phone | 869 ms | 871 ms | 897 ms |

Thanjavur roads up to ₹30 lakh returned three possible matches, including the previously reviewed Peravurani hospital project. The two additional results were MAWS notices 2026_MAWS_732958_1 (₹16 lakh) and 2026_MAWS_733152_1 (₹14.3 lakh). Nagercoil drains returned 12 possible matches, including 2026_MAWS_730257_1, versus eight previously. These are title and site matches. Verify current official requirements before pricing. A nonexistent location returned zero. Blocking both files yielded a clear warning with selected notices only, excluded from benchmark results.

## What happens on a search

- GitHub serves one [public JSON file](https://raw.githubusercontent.com/Tamil-07/porul-in-site/gem-index/tn.json) without search parameters, cookies or referrer. A release copy is requested if GitHub fails or takes more than 1.1 seconds. Both downloads can finish. Subsequent searches use the newest valid copy in memory. A search after an hour restarts loading. Slow networks can exceed three seconds.
- The release snapshot contains 8,393 TN notices as of 11 December 2026 at 2:33 pm IST. GitHub transferred about 347 KB gzip. The browser rejects copies older than 72 hours and filters expired notices at search time. Reviewed GeM notices remain curated. No full GeM feed is implied.
- An optional update sends keywords and category to the mirror. This additional check can still take 22 seconds for works or 12 for goods. Previous results stay available. Opening a fit check rechecks that notice separately. Always verify changes on [TN Tenders](https://tntenders.gov.in/).
- Searches add zero Porul Worker calls. The exact backup path is excluded from Worker-first routing. See [static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) and the [100,000 daily Worker requests on Free](https://developers.cloudflare.com/workers/platform/limits/). Existing page and other asset requests still count. Account-wide remaining quota was not measured. No Worker cron, KV, database, billing or security settings changed.

## Refresh and failure recovery

[Reclaim Chennai](https://tenders.reclaimchennai.city/) publishes the [bulk archive manifest](https://tenders.reclaimchennai.city/bulk/v1/manifest.json). The GitHub schedule runs at 10:37 UTC (16:07 IST) daily, subject to [GitHub scheduling delays](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). It runs from main, writes only tn.json on gem-index and requires no Cloudflare credentials. The first run failed during extraction. A local Python download got a 403. Using the bulk publisher's manifest and an identifying Porul user agent allowed [the next run](https://github.com/Tamil-07/porul-in-site/actions/runs/48938793402) to publish data matching the verified local file byte for byte.

Check the workflow, branch timestamp and source date after a failure. Run the workflow manually on main after the source recovers. A newer file is never replaced by an older one. The [generator](../../../scripts/build-tender-index.py) verifies SHA-256 and row count, filters active TN Works, Goods and Services, drops cancelled and awarded records, and retains only ID, category, deadline, title, location, department, value and amendment count. No bulk archive or contact directory is committed. Refresh the static backup with `python3 scripts/build-tender-index.py` before a site release. Run `node research/tender-finder/construction/speed.mjs https://porul.in` with Playwright available to repeat the benchmark. VERIFY_PILOT=1 additionally asserts two December pilot IDs while they are active.

## Production incident and verification

The workflow-only main pushes triggered Cloudflare's automatic build from the older website on main. The first such version appeared at 11:24:25 IST. The public /gem/ route returned 404 during verification. At 11:27:47 IST the previously verified Worker 25bc2649-de12-4603-8208-169cc0a61683 was restored. All 25 comparison pages matched again. The daily data branch push did not produce a production deployment.

**Release risk** · A future push to main can replace the current site until the older site sources and Cloudflare build integration are reconciled. Keep this as a roadmap decision. The pilot branch contains scoped work and omits unrelated production changes. Neither branch is a full production website release.

The guarded release of Worker 97ef43ca-f533-4b40-b53d-ebee87f57403 at 11:30:39 IST changed four assets. All 47 staging tests, 99 local endpoint checks, the Worker dry run, five-width journeys and 42 pilot tests passed. Production verified both GeM URLs, Markdown, the identical backup, the enquiry path, sitemap and 25 comparison pages. The broader public checker stopped on check 88 at the existing homepage ClaudeBot 403. Access policy was left unchanged.

## Next discussion

Ask the next two or three contractors to choose one job and explain whether they will price it, clarify a condition or skip it. Record the reason privately. If nobody can find a plausible job, discuss coverage. If they find one but cannot decide, discuss the missing requirement. If they can decide but cannot proceed, discuss bid support. No engineering work is scheduled from these hypotheses.
