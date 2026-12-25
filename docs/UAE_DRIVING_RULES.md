# UAE and Dubai driving rules

Compiled 25 December 2026, version 1.2.0.

This file and the game are for education. They are not legal advice. Laws and fines change. Check Dubai Police, RTA or the UAE Legislation portal before you rely on any rule here.

Legal penalties and game scoring are separate. A fine, black point or impound period in the rules file describes what sources say about real life. The game sets its own score from `severity` and `simulator_params`. A game score is not a fine, and a good score does not prove that a drive was legal.

## Read this first: dates that matter

| Date | Change | Source |
| --- | --- | --- |
| 29 March 2025 | Federal Decree-Law No. 14 of 2024 took effect. | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) |
| 1 November 2025 | Dubai barred delivery motorcycles from the fast lanes. | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=y2tv9dxl0b6k32gu2dnxnlga) |
| 1 June 2026 | Salik tolls include 5% VAT. | [Salik](https://www.salik.ae/en/news/Salik-to-Apply-VAT-on-Toll-Tariffs-Starting-1-June-2026) |
| 1 November 2026 | Five Dubai roads got new speed limits. | [RTA](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/updating-the-maximum-speed-limits-on-5-key-streets-starting-from-1-november-2026) |
| 1 January 2027 | Cabinet Resolution No. 174 of 2026, the executive regulations, takes effect. | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) |
| 1 March 2027 | Dubai removes the radar buffer. School zones get a limit of 30 km/h. | [RTA](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-and-dubai-police-update-the-speed-management-system-to-enhance-road-safety) |

`effective_date` is the day the cited text starts. It is `null` when the duty is already law but we do not know its first day. The law of 2024 says that it starts 180 days after publication. The exact day, 29 March 2025, comes from a search excerpt of u.ae.

Until 31 December 2026 the detailed duties are in [Ministerial Resolution No. 130 of 1997](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf). The new law keeps it in force until the new regulations replace it. That happens on 1 January 2027. Compare the rules that cite it with Cabinet Resolution No. 174 of 2026 after that date.

### Speed limits that map data may have wrong

The five changes from 1 November 2026 apply to parts of each road.

| Road | Old limit | New limit |
| --- | --- | --- |
| Al Asayel Street | 60 | 80 |
| Al Mustaqbal Street | 60 | 70 |
| Latifa bint Hamdan Street | 60 | 70 |
| Al Rebat Street | 100 | 90 |
| Sheikh Sabah Al Ahmad Al Jaber Al Sabah Street | 80 | 70 |

RTA confirms this table. RTA also [confirms](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-and-dubai-police-update-the-speed-management-system-to-enhance-road-safety) that from 1 March 2027 buses and heavy vehicles are limited to 80 km/h and delivery motorcycles to 100 km/h. RTA will name the roads with new limits later. The National [reports](https://www.thenationalnews.com/news/uae/2026/12/17/dubais-20kph-speed-buffer-to-be-removed-from-march-1/) a maximum of 130 km/h on Sheikh Zayed Road, Emirates Road and Sheikh Mohamed bin Zayed Road. The RTA page does not say that.

Dubai Police publish a [list of 62 streets](https://www.dubaipolice.gov.ae/app/home/information/street-speed-limits) with the limit and the radar setting of each. Its page date is 4 January 2026, so it does not have the changes of November 2026.

## How the rules file works

The file is `data/rules/uae-dubai.v1.json`. Run `node scripts/validate-rules.mjs` after every edit. It exits with code 1 if the file is wrong.

- `jurisdiction` is `AE` for federal rules and `AE-DU` for Dubai rules.
- `detector` names the game system that measures the rule. It is `null` when the game cannot measure it.
- `params` holds numbers that come from a source.
- `simulator_params` holds numbers we chose for teaching. They are not law.
- `penalty` is `null` when we found no amount. Inside a penalty, `null` means that part is not known. Zero points means the official table shows a dash or a zero. A dash for impound days stays `null`, because Dubai has separate impound rules.
- `penalty_tiers` appears only on SPD-001. It lists the speeding bands. Each band covers speeds above `over_min_kmh` and up to `over_max_kmh`.
- `evidence` says how we saw the text. `official_page_opened` means that we opened the page. `official_page_search_excerpt` and `press_search_excerpt` mean that we saw only a search result.
- `verification_note` holds the quote, the address, the date, and any conflict.
- `salik.fines` lists the fines of the toll law.

`SPD-001` has two radar tolerance values. Use `radar_tolerance_kmh` before 1 March 2027 and `radar_tolerance_kmh_from_2027_03_01` from that date. The first value fits roads with a limit of 70 km/h or more. Dubai Police list a setting of 91 for roads with a limit of 60. The tolerance only tells you when a radar would trigger. The game should coach at the posted limit on every date.

## What the verification levels mean here

`verified_primary` means that we opened the official page on 25 December 2026 and it states the value. 39 of 41 rules and 30 of 31 penalties have this level. `verified_secondary` means that we saw the value only in the press or in a search excerpt.

The level of a penalty covers its numbers. A sentence in its note can have a weaker source. Notes that name Administrative Resolution No. 1 of 2024 do.

We used these official sources:

- [Dubai Police violations table](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations). It has 143 entries with fine, points and impound days.
- [Federal fines table](https://assets.u.ae/api/public/content/a6279069a68b41e58c266703a7d519c9?v=48de4313), Ministerial Resolution No. 178 of 2017. The u.ae [road safety page](https://u.ae/en/information-and-services/justice-safety-and-the-law/Safety/road-safety), updated on 8 December 2026, still links to it. We found no newer federal table.
- [Dubai Police radar list](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=waem71qfvcjnkqss93q93txz) of 5 March 2025.
- [Federal Decree-Law No. 14 of 2024](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) and [Ministerial Resolution No. 130 of 1997](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf), both from the Ministry of Interior.
- RTA pages on speed, bus lanes and the traffic toll.

These sites did not let us in:

- `uaelegislation.gov.ae` answered 403. We could not read Cabinet Resolution No. 174 of 2026.
- `www.salik.ae` answered 403.
- `dlp.dubai.gov.ae` closed the connection. We could not read Administrative Resolution No. 1 of 2024.

To raise a rule to `verified_primary`, open its source, compare the text and the amounts, then change the level, the note and the date.

## Rules

Primary means `verified_primary`. Secondary means `verified_secondary`. The source is the page for the rule. The penalty has its own `source_url` in the file.

| ID | Title | Rule | Penalty | Penalty level | Source | In effect from |
| --- | --- | --- | --- | --- | --- | --- |
| SPD-001 | Stay within the posted speed limit | Primary | AED 300, 0 points | Primary | [Roads and Transport Authority](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-and-dubai-police-update-the-speed-management-system-to-enhance-road-safety) | Not stated |
| SPD-002 | Do not drive below the minimum speed | Primary | AED 400, 4 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| LAN-001 | Follow lane arrows and stay in the correct lane | Primary | AED 400, 0 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=waem71qfvcjnkqss93q93txz) | Not stated |
| LAN-002 | Let faster traffic pass in the left lane | Primary | AED 400, 0 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| LAN-003 | No sudden swerving | Primary | AED 1,000, 4 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| LAN-004 | Delivery motorcycles keep out of the fast lanes | Primary | AED 500 | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=y2tv9dxl0b6k32gu2dnxnlga) | 2025-11-01 |
| SOL-001 | Do not cross a solid line | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| OVT-001 | Overtake safely | Primary | AED 600, 6 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| SIG-001 | Stop at a red light | Primary | AED 1,000, 12 points, 30 days impound | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=waem71qfvcjnkqss93q93txz) | Not stated |
| SIG-002 | Signals and traffic officers come before other priority rules | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) | 2025-03-29 |
| STP-001 | Come to a complete stop at a STOP sign | Secondary | AED 500, 0 points | Primary | [Gulf News](https://gulfnews.com/living-in-uae/transport/see-a-stop-sign-follow-these-four-rules-to-avoid-a-dh500-fine-1.1653918088685) | Not stated |
| GIV-001 | Give way at junctions with no signals | Primary | AED 400, 0 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) | 2025-03-29 |
| RND-001 | Give way to traffic from the left at a roundabout | Primary | AED 400, 0 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) | 2025-03-29 |
| RND-002 | Choose the correct lane before a roundabout | Secondary | None recorded | None | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| IND-001 | Signal before you turn or change lane | Primary | AED 400, 0 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| IND-002 | Use your lights at night | Primary | AED 500, 4 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| FOL-001 | Keep a safe distance | Primary | AED 400, 4 points | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| PED-001 | Give way to pedestrians at crossings | Primary | AED 500, 6 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=waem71qfvcjnkqss93q93txz) | Not stated |
| PED-002 | Slow down before a crossing | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) | 2025-03-29 |
| SHO-001 | Do not drive or overtake on the hard shoulder | Primary | AED 1,000, 6 points, 30 days impound | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=ypzq2r68yosh9sbmvstl2vru) | Not stated |
| SHO-002 | Stop on the hard shoulder only in an emergency | Primary | 14 days impound | Secondary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=ypzq2r68yosh9sbmvstl2vru) | Not stated |
| PHN-001 | Do not use a phone while driving | Primary | AED 800, 4 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| SBT-001 | Everyone wears a seat belt | Primary | AED 400, 4 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| SBT-002 | Use a child seat for children aged four and under | Primary | AED 400, 0 points | Primary | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) | Not stated |
| PRK-001 | Leave spaces for people of determination free | Primary | AED 1,000, 6 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| PRK-002 | Do not stop on a pedestrian crossing | Primary | AED 500, 0 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| PRK-003 | Do not stop on bridges or in tunnels | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| PRK-004 | Do not stop in a live lane | Primary | AED 1,000, 6 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| SCH-001 | Stop for a school bus with its STOP sign out | Primary | AED 1,000, 10 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=nc10w660vj5oqj1dj9nx4eul) | Not stated |
| SCH-002 | Slow down near schools | Primary | None recorded | None | [Roads and Transport Authority](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-and-dubai-police-update-the-speed-management-system-to-enhance-road-safety) | 2027-03-01 |
| EMG-001 | Give way to emergency vehicles | Primary | AED 3,000, 6 points, 30 days impound | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| BUS-001 | Keep out of bus and taxi lanes | Primary | AED 600 | Primary | [Roads and Transport Authority](https://www.rta.ae/links/promotions/en/bus-lane.html) | Not stated |
| YBX-001 | Keep the yellow box clear | Primary | AED 500, 0 points | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| UTN-001 | Make U-turns only where allowed | Primary | AED 500, 4 points | Primary | [UAE Government portal](https://assets.u.ae/api/public/content/a6279069a68b41e58c266703a7d519c9?v=48de4313) | Not stated |
| UTN-002 | No U-turn, reversing or stopping on expressways | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| RCK-001 | No reckless driving | Primary | AED 2,000, 23 points, 60 days impound | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/information/view-black-points-traffic-violations) | Not stated |
| RCK-002 | Drive with care: collisions can be a crime | Primary | Court decides | Primary | [Ministry of Interior](https://moi.gov.ae/content/media/yanbwwch/legl2e26.pdf) | 2025-03-29 |
| RCK-003 | Do not drive when tired | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) | 2027-01-01 |
| RCK-004 | Do not drive on the pavement | Primary | None recorded | None | [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf) | Not stated |
| WRG-001 | Never drive against traffic | Primary | AED 600, 4 points, 7 days impound | Primary | [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=waem71qfvcjnkqss93q93txz) | Not stated |
| SLK-001 | Salik toll gates charge automatically | Primary | None recorded | None | [Roads and Transport Authority](https://www.rta.ae/wps/wcm/connect/rta/1c8ded81-667d-4df8-832e-9fb8f73113be/Administrative-Resolution-No-361-of-2019.pdf?MOD=AJPERES) | Not stated |

### Speeding bands

| Over the limit | Fine | Points | Impound |
| --- | --- | --- | --- |
| Up to 20 km/h | AED 300 | 0 | None listed |
| 20 to 30 km/h | AED 600 | 0 | None listed |
| 30 to 40 km/h | AED 700 | 0 | None listed |
| 40 to 50 km/h | AED 1,000 | 0 | None listed |
| 50 to 60 km/h | AED 1,500 | 6 | 15 days |
| 60 to 80 km/h | AED 2,000 | 12 | 30 days |
| Over 80 km/h | AED 3,000 | 23 | 60 days |

All seven bands come from the [federal table](https://assets.u.ae/api/public/content/a6279069a68b41e58c266703a7d519c9?v=48de4313).

## Impoundment in Dubai

Dubai has two extra layers on top of the federal table.

- [Administrative Resolution No. 1 of 2024](https://dlp.dubai.gov.ae/Legislation%20Reference/2024/Administrative%20Resolution%20No.%20%281%29%20of%202024%20Administrative%20Impoundment%20of%20Vehicles.pdf) lets Dubai Police impound a vehicle at their discretion. It gives 30 days for sudden swerving, tailgating and phone use. It gives 14 days for dangerous overtaking, poor lane discipline and non-emergency use of the hard shoulder. We know this text only from a search excerpt.
- [Decree No. 30 of 2023](https://dlp.dubai.gov.ae/Legislation%20Reference/2023/Decree%20No.%20%2830%29%20of%202023%20Amending%20Decree%20No.%20%2829%29%20of%202015.html) sets release payments of AED 10,000, 50,000 or 100,000. [Dubai Police](https://www.dubaipolice.gov.ae/app/home/media/news/news-details?id=ukp7a4ljx78luv2wr68xwxy0) place red-light running and reckless driving in the AED 50,000 group. A committee decides each case. This is a payment to release the vehicle. It is not the fine.

We record these in penalty notes because they are discretionary or are not fines.

## Salik

The file lists ten gates and their roads. Peak price is AED 6.30 and off-peak price is AED 4.20, both with VAT. Travel is free from 01:00 to 06:00. Sunday has a flat price of AED 4.20. Ramadan, public holidays and major events use other prices or hours.

RTA publishes [Executive Council Resolution No. 1 of 2025](https://www.rta.ae/wps/wcm/connect/rta/a970d221-9a83-4fc6-aac2-bcca7c25d1ec/Executive-Council-Resolution-No-1-of-2025.pdf?MOD=AJPERES). It confirms the prices without VAT, AED 6 and AED 4. It confirms the free hours and the Sunday price. It has one line for "Weekdays, except Sundays", which puts Saturday with the weekdays.

The peak hours of 06:00 to 10:00 and 16:00 to 20:00, the VAT and the gate list still rest on secondary sources.

A pass without payment costs [AED 100](https://www.rta.ae/wps/wcm/connect/rta/12bf8f7d-37e0-4eb3-9872-6a3ec05a1610/Executive-Council-Resolution-No-19-of-2010-en.pdf?MOD=AJPERES). A pass with too little balance costs AED 50. The [bylaw](https://www.rta.ae/wps/wcm/connect/rta/1c8ded81-667d-4df8-832e-9fb8f73113be/Administrative-Resolution-No-361-of-2019.pdf?MOD=AJPERES) gives 10 days to register a vehicle and 5 days to top up before the fine applies.

## Conflicts between official sources

- Below the minimum speed: Dubai Police list 4 points. The federal table lists none. The file uses 4.
- 60 to 80 km/h over the limit: the federal table and the Dubai Police table list 30 impound days. Dubai Police news of March 2025 lists 20. The file uses 30.
- More than 80 km/h over the limit: the federal table and Dubai Police news of March 2025 list AED 3,000, 23 points and 60 days. The Dubai Police table lists AED 2,000, 12 points and 30 days. The file uses the higher values.
- Lower speeding bands: the news of March 2025 words them differently. Both tables agree with the file.
- Bus lanes: RTA lists AED 600. Both tables list AED 400. The file uses AED 600 for Dubai.
- Hard shoulder: the radar list of March 2025 has 30 impound days. Both tables list none. The file uses 30.
- Emergency vehicles: Dubai Police list AED 3,000, 6 points and 30 days. The federal table still has AED 1,000 and 6 points. The file uses the Dubai Police values.
- School bus: Ministerial Resolution No. 130 of 1997 says vehicles in the same direction stop on two-way roads. A Ministry of Interior campaign, as WAM reports it, asks both directions to stop. The game teaches both directions, which is safer.

## What we could not verify

- The text of Cabinet Resolution No. 174 of 2026. It takes effect on 1 January 2027 and replaces the regulation that many rules cite.
- How to stop at a STOP sign (STP-001) and lane choice at roundabouts (RND-002). These two rules are still secondary.
- The 14 impound days for non-emergency use of the hard shoulder (SHO-002).
- A fine that names a solid line, a bridge, a tunnel, a turn on an expressway, or driving on a pavement.
- Whether a new federal fines table will replace the one of 2017. The new law says the Cabinet will set the fines in a separate resolution.
- Posted minimum speeds on Dubai roads.
- Exact start dates for most fines. These have a null `effective_date`.
- The year of the RTA bus lane page.

No rule uses the `harsh_braking` detector as an offence. Article 50 of Ministerial Resolution No. 130 of 1997 says not to brake suddenly without a reason, but it sets no limit. Use the detector for coaching only.
