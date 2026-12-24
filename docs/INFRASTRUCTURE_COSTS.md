# Infrastructure costs

Checked 24 December 2026. Prices are in US dollars without tax. We read them as search excerpts of the provider pages, because the build session could not open those sites. Check the linked pages before you buy.

## Result

| Monthly users | Cloudflare | Vercel Pro |
| --- | --- | --- |
| 0 | $0 to $5 | $20 |
| 1,000 | $5 | $20 |
| 50,000 | About $10 | About $620 to $1,420 on older per GB rates |

Use Cloudflare R2 for the tiles and a Cloudflare Worker with D1 for sync. Data transfer sets the cost of this game, and R2 does not charge for it.

## Assumptions

| Item | Value |
| --- | --- |
| World size | 100 MB per version |
| Versions kept | 10, so 1 GB |
| Download per user per month | 100 MB. This is a full download, so it is a high estimate. |
| Files per user per month | 500 |
| Sync calls per user per month | 100 |
| Rows written per sync call | 5 |

These are our guesses. Replace them with real numbers after launch. The browser cache should lower the download value.

| Monthly users | Transfer | File reads | Sync calls | Rows written |
| --- | --- | --- | --- | --- |
| 1,000 | 100 GB | 0.5 million | 0.1 million | 0.5 million |
| 50,000 | 5,000 GB | 25 million | 5 million | 25 million |

## Cloudflare prices

| Item | Included | Then | Source |
| --- | --- | --- | --- |
| R2 storage | 10 GB a month | $0.015 per GB a month | [Plans](https://workers.cloudflare.com/plans) |
| R2 reads, Class B | 10 million a month | $0.36 per million | [Plans](https://workers.cloudflare.com/plans) |
| R2 writes, Class A | Not confirmed | $4.50 per million | [Plans](https://workers.cloudflare.com/plans) |
| R2 transfer out | No charge | No charge | [Plans](https://workers.cloudflare.com/plans) |
| Workers Paid | $5 a month with 10 million requests | $0.30 per million | [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) |
| D1 storage | 5 GB | $0.75 per GB a month | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |
| D1 rows written | 50 million a month | $1.00 per million | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |
| D1 rows read | 25 billion a month | $0.001 per million | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |

### 50,000 users

| Item | Sum | Cost |
| --- | --- | --- |
| Storage | 1 GB, inside the free amount | $0.00 |
| File reads | 25 million less 10 million, at $0.36 | $5.40 |
| Transfer | 5,000 GB | $0.00 |
| Worker and sync calls | 5 million, inside the plan | $5.00 |
| Database | Inside the plan if stored data stays under 5 GB | $0.00 |
| Total | | $10.40 |

If each user downloads five times as much, reads reach 125 million. The read cost becomes $41.40 and the total becomes $46.40.

This assumes that files go straight from R2 to the browser. If every file passes through the Worker, the 50,000 user case adds 20 million paid requests, or $6.00.

At zero users the bill can be $0. We did not confirm the current limits of the free Workers plan, so budget $5.

## Vercel prices

- Hobby includes 100 GB of transfer. [Source](https://vercel.com/docs/pricing). We did not confirm its rule on commercial use. Check it before you charge money.
- Pro is $20 a month. Older Vercel pages show 1 TB included, then $0.15 to $0.35 per GB by region. [Source](https://vercel.com/docs/pricing/regional-pricing)
- At 50,000 users, 4,000 GB is over the included amount. That is $600 to $1,400, plus $20.
- A December 2026 update says new Pro teams get a flat-rate CDN with 1 million requests and 1 TB included. [Source](https://vercel.com/blog/new-pro-pricing-plan). We did not find the price above that amount. Our 50,000 user case needs 25 million requests, so get a quote first.

We found no current Amazon CloudFront prices, so we do not compare it.

## Limits to design for

- Cloudflare Pages allows [20,000 files on the free plan](https://developers.cloudflare.com/pages/platform/limits/) and 100,000 on paid plans. Put tiles in R2 or pack them into fewer files.
- Workers static files are limited to [25 MiB each](https://developers.cloudflare.com/workers/platform/limits/).
- A D1 database is limited to [10 GB on the paid plan](https://developers.cloudflare.com/d1/platform/limits/).

## Costs not included

We did not price a domain, app store accounts, code signing certificates, email, error tracking or legal advice. App stores and signing will likely cost more than hosting until the game has many users.

## How to keep the cost low

1. Put a content hash in each tile name and cache it for a long time.
2. Pack small tiles together to cut reads.
3. Save progress in batches, not after each event.
4. Set a billing alert before launch.
