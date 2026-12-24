# UAE and Dubai driving rules

Compiled 24 December 2026.

This file and the game are for education. They are not legal advice. Laws and fines change. Check Dubai Police, RTA or the UAE Legislation portal before you rely on any rule here.

Legal penalties and game scoring are separate. A fine, black point or impound period in the rules file describes what sources say about real life. The game sets its own score from `severity` and `simulator_params`. A game score is not a fine, and a good score does not prove that a drive was legal.

## Read this first: dates that matter

| Date | Change | Source |
| --- | --- | --- |
| 29 March 2025 | Federal Decree-Law No. 14 of 2024 took effect. | [u.ae](https://u.ae/en/information-and-services/justice-safety-and-the-law/road-safety) |
| 1 November 2025 | Dubai barred delivery motorcycles from the fast lanes. | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/dp1839?lang=en) |
| 1 June 2026 | Salik tolls include 5% VAT. | [Salik](https://www.salik.ae/en/news/Salik-to-Apply-VAT-on-Toll-Tariffs-Starting-1-June-2026) |
| 1 November 2026 | Five Dubai roads got new speed limits. | [Gulf News](https://gulfnews.com/living-in-uae/transport/dubai-new-speed-limits-radar-grace-limit-speeding-fines-1.500719222) |
| 1 January 2027 | Cabinet Resolution No. 174 of 2026, the executive regulations, takes effect. | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) |
| 1 March 2027 | Dubai removes the 20 km/h radar buffer. Limits change on 20 roads. | [Gulf News](https://gulfnews.com/uae/transport/dubai-to-scrap-20kmph-speed-limit-buffer-from-march-1-1.500787141) |

`effective_date` is the day the cited text starts. Rules dated 1 January 2027 cite the new regulations. Basic duties such as giving way are not new, but we did not confirm the older text. Keep teaching these rules before that date, and do not present the 2027 wording as current law until then.

### Speed limits that map data may have wrong

The five changes from 1 November 2026 apply to parts of each road.

| Road | Old limit | New limit |
| --- | --- | --- |
| Al Asayel Street | 60 | 80 |
| Al Mustaqbal Street | 60 | 70 |
| Latifa bint Hamdan Street | 60 | 70 |
| Al Rebat Street | 100 | 90 |
| Sheikh Sabah Al Ahmad Al Jaber Al Sabah Street | 80 | 70 |

From 1 March 2027 Sheikh Zayed Road, Emirates Road and Sheikh Mohamed bin Zayed Road are [reported](https://www.thenationalnews.com/news/uae/2026/12/17/dubais-20kph-speed-buffer-to-be-removed-from-march-1/) to have a maximum of 130 km/h. All limits close to schools are reported to be 30 km/h. Lorries and buses are limited to 80 km/h and delivery motorcycles to 100 km/h. We did not find the full list of 20 roads.

## How the rules file works

The file is `data/rules/uae-dubai.v1.json`. Run `node scripts/validate-rules.mjs` after every edit. It exits with code 1 if the file is wrong.

- `jurisdiction` is `AE` for federal rules and `AE-DU` for Dubai rules.
- `detector` names the game system that measures the rule. It is `null` when the game cannot measure it.
- `params` holds numbers that come from a source.
- `simulator_params` holds numbers we chose for teaching. They are not law.
- `penalty` is `null` when we found no amount. Inside a penalty, `null` means that part is not known. Zero means a source says zero.
- `penalty_tiers` appears only on SPD-001. It lists the speeding bands. Each band covers speeds above `over_min_kmh` and up to `over_max_kmh`.
- `evidence` says whether the text came from an official page or from the press.
- `verification_note` records conflicts and gaps.

`SPD-001` has two radar tolerance values. Use `radar_tolerance_kmh` before 1 March 2027 and `radar_tolerance_kmh_from_2027_03_01` from that date. The tolerance only tells you when a radar would trigger. The game should coach at the posted limit on every date.

## What the verification levels mean here

No rule is marked `verified_primary`. The network settings of the build session blocked government and news sites, so we could not open any of those pages. We used a search tool that returned text from them. That is weaker than reading the page, so every rule is `verified_secondary`.

24 of 40 rules cite an official page. The other 16 cite the press.

To raise a rule to `verified_primary`, open its source, compare the text and the amounts, then change the level and the date.

## Rules

The verification column covers the rule. Penalties have their own level in the file.

| ID | Title | Verification | Penalty | Source | In effect from |
| --- | --- | --- | --- | --- | --- |
| SPD-001 | Stay within the posted speed limit | verified_secondary | AED 300 | [Gulf News](https://gulfnews.com/living-in-uae/transport/dubai-speed-buffer-removal-motorists-face-dh300-fines-for-exceeding-posted-limits-1.500788770) | Not stated |
| SPD-002 | Do not drive below the minimum speed | verified_secondary | AED 400, 0 points | [UAE Government portal](https://assets.u.ae/api/public/content/a6279069a68b41e58c266703a7d519c9?v=48de4313) | Not stated |
| LAN-001 | Follow lane arrows and stay in the correct lane | verified_secondary | AED 400 | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| LAN-002 | Let faster traffic pass in the left lane | verified_secondary | AED 400 | [Gulf News](https://gulfnews.com/uae/transport/dubai-police-warn-slow-driving-in-fast-lanes-as-dangerous-as-speeding-dh400-fine-imposed-1.500256599) | Not stated |
| LAN-003 | No sudden swerving | verified_secondary | AED 1,000, 4 points | [Gulf News](https://gulfnews.com/uae/dubai/dubai-drivers-face-dh1000-fine-4-black-points-for-sudden-swerving-1.500729742) | Not stated |
| LAN-004 | Delivery motorcycles keep out of the fast lanes | verified_secondary | AED 500 | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/dp1839?lang=en) | 2025-11-01 |
| SOL-001 | Do not cross a solid line | verified_secondary | None recorded | [Gulf News](https://gulfnews.com/living-in-uae/transport/uae-eight-traffic-offences-detected-by-dubai-polices-advanced-ai-radar-system-1.500056465) | Not stated |
| OVT-001 | Overtake safely | verified_secondary | AED 600 | [Khaleej Times](https://www.khaleejtimes.com/uae/dubai-traffic-fines-and-black-points-complete-list) | Not stated |
| SIG-001 | Stop at a red light | verified_secondary | AED 1,000, 12 points, 30 days impound | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| SIG-002 | Signals and traffic officers come before other priority rules | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| STP-001 | Come to a complete stop at a STOP sign | verified_secondary | AED 500 | [Gulf News](https://gulfnews.com/living-in-uae/transport/see-a-stop-sign-follow-these-four-rules-to-avoid-a-dh500-fine-1.1653918088685) | Not stated |
| GIV-001 | Give way at junctions with no signals | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| RND-001 | Give way to traffic from the left at a roundabout | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| RND-002 | Choose the correct lane before a roundabout | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| IND-001 | Signal before you turn or change lane | verified_secondary | AED 400 | [Gulf News](https://gulfnews.com/living-in-uae/transport/uae-5-rules-to-follow-when-changing-lanes-1.1694179683499) | Not stated |
| IND-002 | Use your lights at night | verified_secondary | AED 500, 4 points | [Gulf News](https://gulfnews.com/living-in-uae/transport/uae-traffic-fine-for-driving-without-headlights-at-night-1.500246007) | Not stated |
| FOL-001 | Keep a safe distance | verified_secondary | AED 400, 4 points | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| PED-001 | Give way to pedestrians at crossings | verified_secondary | AED 500, 6 points | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| PED-002 | Slow down before a crossing | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| SHO-001 | Do not drive or overtake on the hard shoulder | verified_secondary | AED 1,000, 6 points, 30 days impound | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| SHO-002 | Stop on the hard shoulder only in an emergency | verified_secondary | 14 days impound | [Dubai Legislation Portal](https://dlp.dubai.gov.ae/Legislation%20Reference/2024/Administrative%20Resolution%20No.%20%281%29%20of%202024%20Administrative%20Impoundment%20of%20Vehicles.pdf) | Not stated |
| PHN-001 | Do not use a phone while driving | verified_secondary | AED 800, 4 points | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| SBT-001 | Everyone wears a seat belt | verified_secondary | AED 400, 4 points | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| SBT-002 | Use a child seat for children aged four and under | verified_secondary | None recorded | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) | 2027-01-01 |
| PRK-001 | Leave spaces for people of determination free | verified_secondary | AED 1,000, 6 points | [Khaleej Times](https://www.khaleejtimes.com/uae/dubai-traffic-fines-and-black-points-complete-list) | Not stated |
| PRK-002 | Do not stop on a pedestrian crossing | verified_secondary | AED 500, 0 points | [Khaleej Times](https://www.khaleejtimes.com/uae/dubai-traffic-fines-and-black-points-complete-list) | Not stated |
| PRK-003 | Do not stop on bridges or in tunnels | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| SCH-001 | Stop for a school bus with its STOP sign out | verified_secondary | AED 1,000, 10 points | [WAM](https://www.wam.ae/en/article/c210gdf-ministry-interior-launches-school-road-safety) | Not stated |
| SCH-002 | Slow down near schools | verified_secondary | None recorded | [The National](https://www.thenationalnews.com/news/uae/2026/12/17/dubais-20kph-speed-buffer-to-be-removed-from-march-1/) | 2027-03-01 |
| EMG-001 | Give way to emergency vehicles | verified_secondary | AED 3,000, 6 points, 30 days impound | [Gulf News, citing the Ministry of Interior](https://gulfnews.com/uae/emergencies/dh3-000-fine-for-not-giving-way-to-emergency-vehicles-in-the-uae-1.500086953) | Not stated |
| BUS-001 | Keep out of bus and taxi lanes | verified_secondary | AED 600 | [Roads and Transport Authority](https://www.rta.ae/links/promotions/en/bus-lane.html) | Not stated |
| YBX-001 | Keep the yellow box clear | verified_secondary | AED 500 | [Gulf News](https://gulfnews.com/living-in-uae/transport/uae-5-cases-when-stopping-your-car-can-lead-to-fines-black-points-1.1666104884581) | Not stated |
| UTN-001 | Make U-turns only where allowed | verified_secondary | AED 500, 4 points | [Gulf News](https://gulfnews.com/living-in-uae/transport/avoid-hefty-fines-and-black-points-35-uae-driving-violations-you-must-know-1.1711632403843) | Not stated |
| UTN-002 | No U-turn, reversing or stopping on expressways | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| RCK-001 | No reckless driving | verified_secondary | AED 2,000, 23 points | [Gulf News](https://gulfnews.com/amp/story/uae/transport/video-dubai-police-fines-motorist-dh2000-23-black-points-for-reckless-driving-1.500266744) | Not stated |
| RCK-002 | Drive with care: collisions can be a crime | verified_secondary | Court decides | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/2598/download) | 2025-03-29 |
| RCK-003 | Do not drive when tired | verified_secondary | None recorded | [Ministry of Interior](https://moi.gov.ae/en/media-center/news/110926n01) | 2027-01-01 |
| RCK-004 | Do not drive on the pavement | verified_secondary | None recorded | [UAE Legislation portal](https://uaelegislation.gov.ae/en/legislations/4658/download) | 2027-01-01 |
| WRG-001 | Never drive against traffic | verified_secondary | AED 600, 4 points, 7 days impound | [Dubai Police](https://www.dubaipolice.gov.ae/wps/portal/home/mediacenter/news/newsdetails/RZ11) | Not stated |
| SLK-001 | Salik toll gates charge automatically | verified_secondary | None recorded | [Salik PJSC](https://www.salik.ae/en/about/how-it-works) | Not stated |

### Speeding bands

| Over the limit | Fine | Points | Impound |
| --- | --- | --- | --- |
| Up to 20 km/h | AED 300 | Not stated | Not stated |
| 20 to 30 km/h | AED 600 | Not stated | Not stated |
| 30 to 40 km/h | AED 700 | Not stated | Not stated |
| 40 to 50 km/h | AED 1,000 | Not stated | Not stated |
| 50 to 60 km/h | AED 1,500 | 6 | 15 days |
| 60 to 80 km/h | AED 2,000 | 12 | 20 days |
| Over 80 km/h | AED 3,000 | 23 | 60 days |

## Impoundment in Dubai

Dubai has two extra layers on top of the federal table.

- [Administrative Resolution No. 1 of 2024](https://dlp.dubai.gov.ae/Legislation%20Reference/2024/Administrative%20Resolution%20No.%20%281%29%20of%202024%20Administrative%20Impoundment%20of%20Vehicles.pdf) lets Dubai Police impound a vehicle at their discretion. It gives 30 days for sudden swerving, tailgating and phone use. It gives 14 days for dangerous overtaking, poor lane discipline and non-emergency use of the hard shoulder.
- [Decree No. 30 of 2023](https://dlp.dubai.gov.ae/Legislation%20Reference/2023/Decree%20No.%20%2830%29%20of%202023%20Amending%20Decree%20No.%20%2829%29%20of%202015.html) sets release payments of AED 10,000, 50,000 or 100,000. Dubai Police place deliberate red-light running in the AED 50,000 group. This is a payment to release the vehicle. It is not the fine.

We record these in penalty notes because they are discretionary or are not fines.

## Salik

The file lists ten gates and their roads. Peak price is AED 6.30 and off-peak price is AED 4.20, both with VAT. Peak hours are 06:00 to 10:00 and 16:00 to 20:00 on weekdays. Travel is free from 01:00 to 06:00. Sunday is reported as a flat AED 4.20. Ramadan, public holidays and major events use other prices or hours.

## Conflicts between sources

- Phone use: Dubai Police list AED 800. The u.ae page lists AED 400. The file uses AED 800.
- More than 60 km/h over the limit: Dubai Police list 20 impound days. Gulf News lists 30. The file uses 20.
- Lower speeding bands: the Dubai Police list of March 2025 words them differently from reports of December 2026. The file uses the newer reports.
- STOP sign: one press list shows no points and another shows 6. The file leaves points empty.
- Overtaking in a prohibited place: press lists show 6 points or none. The file leaves points empty.
- Minimum speed: the federal table shows no points. A press list shows 4. The file uses 0.
- Hard shoulder: older lists show AED 400 and 4 points. Dubai Police list AED 1,000, 6 points and 30 days. The file uses the Dubai Police values.
- School bus: one report says only traffic in the same direction must stop on two-way roads. The Ministry of Interior says both directions. The file uses both directions.

## What we could not verify

- The full text of Cabinet Resolution No. 174 of 2026. It has 131 articles and we saw parts of it.
- Whether a new federal fines table replaces Ministerial Resolution No. 178 of 2017. One source says fines stay in separate resolutions.
- A fine for crossing a solid line.
- Fines for wrong priority at junctions and roundabouts, for a missing child seat, and for driving on a pavement.
- Posted minimum speeds on Dubai roads.
- Exact start dates for most fines. These have a null `effective_date`.
- Salik penalties for a missing tag or low balance, and how Salik charges Saturdays.
- The current level of the RTA bus lane fine. The RTA page says AED 600 but has no year.

No rule uses the `harsh_braking` detector. We found no law that sets a braking limit. Use it for coaching only.
