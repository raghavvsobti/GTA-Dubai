# Speed limits from official sources

Checked 25 December 2026. Road data: OpenStreetMap snapshot of 21 December 2026.

## Result

- 18 corrections in `data/overrides/corrections.json` cover 16 roads. They are in the game since map 2026.12.25b.
- 70 km of road get another limit. 26 km of that was an estimate. 44 km was a mapped value that is out of date.
- 30 km of estimates get the same limit from an official source. They stop being estimates.
- Limits that are known, all classes: 4,211 km before and 4,267 km after, of 24,415 km. The map now holds 25,026 km, because 611 km of small streets came in. On motorways to secondary roads: 2,849 km before and 2,904 km after, of 4,363 km.
- `MAP_VALIDATION.md` says 4,027 km. That figure counts main roads only.
- Most roads without a mapped limit are small streets. No official source lists them.

Kilometres count each carriageway. Ramps are not in the road tables.

## How we decided

1. An RTA announcement names a road, two junctions and a date. It replaces estimates, and mapped limits on ways last edited before that date.
2. A mapped limit on a way edited later stays. The table names these cases.
3. Dubai Police list 62 streets with their limits, but no sections. We use the list only where a street has one value and the mapped pieces next to the gap agree. It never replaces a mapped limit by itself.
4. For the changes of 2017 and 2019 we replace a mapped value only where it is still the old limit. The date is 4 January 2026, the page date of the police list, because that list confirms the newer limit.
5. Press reports are listed as information. No correction depends on them.

An edit date says when a mapper last touched the way. It does not prove that the mapper checked the limit.

## Corrections

| Road | Section | Limit | Source and date | Before in our map | After |
|---|---|--:|---|---|---|
| Al Asayel Street | Oud Metha Street to Al Meydan Street | 80 | RTA [1], in force 1 November 2026 | 60 mapped 2.3 km, 60 estimated 3.0 km, 80 estimated 9.4 km | 80 on 14.8 km |
| Al Mustaqbal Street | Sheikh Rashid Street to Al Meydan Street | 70 | RTA [1], in force 1 November 2026 | 60 mapped 3.9 km, 60 estimated 6.9 km, 80 mapped 2.4 km, 80 estimated 2.0 km | 70 on 14.6 km. 80 stays on 0.55 km that was edited in December 2026 |
| Latifa bint Hamdan Street | Sheikh Zayed Road to Al Khail Road | 70 | RTA [1], in force 1 November 2026 | 60 mapped 4.9 km, 40 mapped 1.0 km, 60 estimated 1.0 km | 70 on 7.0 km |
| Al Rebat Street | Marrakech Street to Sheikh Mohammed bin Zayed Road | 90 | RTA [1], in force 1 November 2026 | 100 mapped 11.4 km, 80 mapped 2.3 km, 100 estimated 0.6 km, 90 mapped 0.6 km | 90 on 14.9 km |
| Sheikh Sabah Al Ahmad Al Jaber Al Sabah Street | 2nd December Street to Khalid bin Al Waleed Street | 70 | RTA [1], in force 1 November 2026 | 80 mapped 2.4 km, 60 mapped 1.4 km, 80 estimated 2.6 km, 60 estimated 0.1 km | 70 on 6.5 km |
| Sheikh Zayed bin Hamdan Al Nahyan Street | Academic City Roundabout to Al Khawaneej Street | 90 | RTA [2], in force 30 September 2024 | 80 estimated 2.5 km, the rest is mapped | 90 on the 2.5 km. Mapped 60 and 80 stay on 0.2 km at the Al Khawaneej junction, edited in August 2026 |
| Tripoli Street | Sheikh Mohammed bin Zayed Road to Nouakchott Street | 90 | RTA [3], in force 25 October 2019, and Dubai Police [4] | 80 mapped 3.5 km, 80 estimated 3.9 km | 90 on 7.0 km. 80 stays on 0.35 km that was edited in September 2026 |
| Tripoli Street | Nouakchott Street to Emirates Road | 100 | RTA [3], in force 25 October 2019, and Dubai Police [4] | 80 mapped 7.9 km, 100 mapped 7.3 km, 60 mapped 1.2 km | 100 on 15.2 km. The mapped 60 before the Emirates Road junction stays |
| Sheikh Mohammed bin Zayed Road | Bridge pieces inside Dubai | 110 | RTA [5], in force 15 October 2017, and Dubai Police [4] | 120 mapped 1.6 km | 110. Mapped 120 stays on 1.2 km at the Sharjah border, edited in March 2026 |
| Emirates Road | Bridge pieces inside Dubai | 110 | RTA [5], in force 15 October 2017, and Dubai Police [4] | 120 mapped 0.1 km | 110 |
| Al Quds Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 60 estimated 3.0 km | 80 |
| Tunis Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 5.9 km | 80, no longer an estimate |
| Manama Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 5.1 km | 80, no longer an estimate |
| Nad Al Hamar Road and Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 2.8 km | 80, no longer an estimate |
| Beirut Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 2.3 km | 80, no longer an estimate |
| Al Nahda Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 2.3 km | 80, no longer an estimate |
| Al Mina Street | Gaps in the mapped limit | 80 | Dubai Police [4] | 80 estimated 2.1 km | 80, no longer an estimate |

A piece of Latifa bint Hamdan Street north of Sheikh Zayed Road has no mapped limit. The build will estimate it from the corrected piece, so it will change from 60 to 70 and stay marked as an estimate. It is 0.2 km long.

## Roads that already match

| Road | Limit in our map | Official limit | Source |
|---|---|---|---|
| Sheikh Zayed Road | 100 and 120 | 100 and 120 | Dubai Police [4] |
| Al Khail Road | 100 | 100 | Dubai Police [4] |
| Ras Al Khor Road | 100 | 100 | Dubai Police [4] |
| Al Awir Road | 100 | 100 | Dubai Police [4] |
| Expo Road | 100, short pieces of 80 | 100 | Dubai Police [4] |
| Dubai-Al Ain Road | 100 and 120, 0.9 km of 80 | 100 and 120 | Dubai Police [4] |
| Dubai-Hatta Road, desert section | 120 | 120 | Dubai Police [4] |
| Al Ittihad Road, Sharjah to Al Garhoud Bridge | 80 | 80 since 20 November 2023 | RTA [6] |
| Al Amardi Street, Al Khawaneej Street to Emirates Road | 90 on 8.5 km, 100 on 0.3 km | 90 since 30 September 2024 | RTA [2] |
| Sheikh Zayed bin Hamdan Al Nahyan Street, Dubai-Al Ain Road to Academic City Roundabout | 100, one piece of 60 with 0.1 km | 100 since 30 September 2024 | RTA [2] |
| Umm Suqeim Street | 90, short pieces of 60 | 90 | Dubai Police [4] |
| Airport Road, Airport Tunnel, Damascus Street, Saih Shuaib Street | 80 | 80 | Dubai Police [4] |
| Jumeira Street | 70, and 60 estimated on 5.9 km of small roads at Mina Rashid | 70 | Dubai Police [4] |

## Official value and map disagree, not changed

The police list gives no section and no date per street. A newer mapped limit can be right. Someone must look at the signs.

| Road | Official limit | Our map |
|---|---|---|
| King Salman bin Abdulaziz Al Saud Street | 70 [4] | 60 mapped 19.8 km, 40 mapped 0.6 km |
| Al Wasl Road | 70 [4] | 70 mapped 24.2 km, 60 mapped 6.3 km, 40 mapped 0.3 km |
| Baghdad Street | 80 and 70 [4] | 60 mapped 12.4 km, 60 estimated 1.2 km |
| Nad Al Sheba Road | 70 [4] | 60 mapped 11.7 km, 40 mapped 1.0 km |
| Algeria Street | 80 [4] | 60 mapped 13.6 km, 80 mapped 7.1 km |
| Al Asayel Street, other sections | 80 and 70 [4] | 60 mapped 38.8 km, 80 mapped 26.4 km |
| Al Meydan Street | 100 and 80 [4] | 60 mapped 10.0 km, 60 estimated 2.6 km, 80 mapped 4.2 km, 100 mapped 5.9 km |
| Hessa Street | 100 and 80 [4] | 80 mapped 22.1 km, 60 mapped 8.3 km |
| Al Yalayis Street | 120 and 100 [4] | 100 mapped 18.3 km, 80 mapped 12.6 km, 60 mapped 1.9 km, 80 estimated 2.3 km |
| Al Qudra Street, city end | 100 [4] | 90 mapped 9.9 km, 80 mapped 1.1 km, estimated 2.1 km, edited 2026 |
| Al Khawaneej Road, west end | 100 [4] | 80 mapped 5.6 km, 80 estimated 0.7 km |
| Al Khaleej Street | 80 [4] | 80 mapped 11.1 km, 60 mapped 5.9 km, 60 estimated 0.9 km |
| Sheikh Rashid Road | 100 [4] | 100 mapped 7.2 km, 80 mapped 13.3 km, estimated 7.6 km |
| Sheikh Khalifa bin Zayed Street | 70 [4] | 80 mapped 3.5 km, 60 mapped 1.1 km, 40 mapped 1.0 km, estimated 4.2 km |
| Financial Centre Street | 80 [4] | 80 mapped 4.6 km, 60 mapped 5.6 km, most of it on the upper level |
| Al Jamayel Street | 80 [4] | 80 mapped 7.2 km, 60 mapped 3.2 km |
| Al Manara, Al Thanya, Al Hadiqa, Al Athar, Umm Al Sheif and Al Seef streets | 70 [4] | 40, 60 and 80 mapped |
| Casablanca Street | 70 [4] | 60 mapped 2.1 km |
| Muscat Street | 80 [4] | 60 mapped 1.7 km |
| Sheikh Zayed bin Hamdan Al Nahyan Street, Al Yalayis Street to Dubai-Al Ain Road | 100 since 17 March 2019, RTA [7] | 80 mapped from Al Yalayis Street to 55.296 east, edited December 2025 to December 2026, then 100 |
| Sheikh Zayed bin Hamdan Al Nahyan Street, Jebel Ali-Lahbab Road to Al Yalayis Street | 90 since 12 May 2018, RTA [8] | 100 mapped 6.8 km, edited December 2025 |
| Dubai-Hatta Road in Hatta | 80 for about 6 km up to Al Hosn Roundabout since 12 January 2023, RTA [9] | 80 and 100 mapped in turns, edited May 2025. Our map does not name that roundabout, so we cannot place the end of the section |

## General rules

- Internal residential streets: at most 40 km/h. Clear signs must show the limit. Source: Ministerial Resolution No. 130 of 1997, [Ministry of Interior](https://moi.gov.ae/content/media/2tnoajyc/legqw2e.pdf). Cabinet Resolution No. 174 of 2026 keeps 40 from 1 January 2027. We saw that text only in a search excerpt of [uaelegislation.gov.ae](https://uaelegislation.gov.ae/en/legislations/4658).
- Our map uses 40 for residential streets and 25 for service roads and living streets when no limit is mapped. 40 fits the rule. We found no official source for 25. Press guides give 25 to 40.
- School zones: 30 km/h from 1 March 2027, RTA [10]. We found no official single limit for the time before. Follow the sign.
- We found no official default for main roads or service roads. RTA sets each limit by its Speed Management Manual. We found no public copy of that manual.
- Today radars trigger above the posted limit. The police list shows 101 for a road with 80, and 91 for roads with 70 and with 60. That is a radar setting, not a right to drive faster.
- There is no hidden change of this buffer. RTA and Dubai Police announced on 17 December 2026 that it ends on 1 March 2027. Until then nothing changes. From then the posted limit is the radar limit, RTA [10].
- From 1 March 2027 buses and heavy vehicles have a maximum of 80 km/h and delivery motorcycles 100 km/h, RTA [10].

## Minimum speeds

`public/world/manifest.json` lists them under `min_speed`, for example `{"60": [edge ids]}`. The list holds roads with an OpenStreetMap `minspeed` tag only. All of them have 60 today. A road without the tag is not in the list, even if a picture shows a minimum. One such place is Sheikh Zayed Road near Business Bay, in [KartaView picture 1834522793](https://kartaview.org/details/8094857/530) of October 2023.

## Changes that are announced but not in force

Do not put these into the map before their date.

**1 March 2027, Dubai.** RTA says that it will publish the roads and limits later [10]. The press already names 20 roads and attributes them to RTA and Dubai Police. We saw the lists of [Gulf News](https://gulfnews.com/uae/transport/these-20-dubai-roads-are-getting-new-speed-limits-from-march-2027-1.500787166) and [Khaleej Times](https://www.khaleejtimes.com/uae/dubai-new-speed-limits-20-roads-march-1-2027-full-list) only in search excerpts. The sections are not known.

| Road | New limit in the press |
|---|---|
| Sheikh Zayed Road | 130 and 110 |
| Dubai-Al Ain Road | 130 and 110 |
| Emirates Road, Sheikh Mohammed bin Zayed Road, Dubai-Hatta Road | 130 |
| Lahbab Road | 120 and 110 |
| Al Khail Road, Expo Road, Ras Al Khor Road, Al Qudra Road, Al Khawaneej Street | 110 |
| Tripoli Street | 110 and 100 |
| Umm Suqeim Street, Al Rebat Street, Sheikh Zayed bin Hamdan Al Nahyan Street | 100 |
| Airport Road, Oud Metha Road, Al Manama Street, Al Jamayel Street | 90 |
| Al Yalayis Street | 120 and 100, no change |

**29 December 2026, federal roads.** The press reports that the Ministry of Interior and the Ministry of Energy and Infrastructure cut the limit for cars from 120 to 100 on Al Watan Road (E64) and Sheikh Khalifa bin Zayed Road (E84). Both roads are outside Dubai but in our map: 41.8 km and 16.0 km with 120. Source: [Khaleej Times](https://www.khaleejtimes.com/uae/transport/uae-revises-speed-limits-on-several-federal-roads-from-dec-29), search excerpt.

## Open data

| Dataset | Content | Licence | Host |
|---|---|---|---|
| [dp_speed_and_radar_limits-open](https://www.dubaipulse.gov.ae/data/dp-traffic/dp_speed_and_radar_limits-open), Dubai Police | Street name, lane count, speed limit, radar limit. A table without shapes or sections. Last update 2021 or 2022 | The metadata says "notspecified". The portal has a [draft open data licence](https://www.dubaipulse.gov.ae/docs/DDE%20_%20DRAFT_Open_Data%20Licence_LONG_Form_English%203.pdf) that allows commercial use with attribution | `www.dubaipulse.gov.ae` |
| [rta_total_road_length_by_functional_classification_km-open](https://dubaipulse.gov.ae/data/roads-and-cars/rta_total_road_length_by_functional_classification_km-open-api), RTA | Total road length per class and year. No roads | Not confirmed | `www.dubaipulse.gov.ae` |
| [Street speed limits](https://www.dubaipolice.gov.ae/app/home/information/street-speed-limits), Dubai Police | The same kind of list, 62 rows, page date 4 January 2026. We used this one | No licence on the page. We use single facts and name the source | `www.dubaipolice.gov.ae`, open |

We found no open RTA dataset with road shapes, street names or limits per section. The RTA [open data page](https://www.rta.ae/wps/portal/rta/ae/home/open-data?lang=en) has reports only and sends readers to Dubai Pulse, where they can ask for data. We found no open road layer of Dubai Municipality or GeoDubai.

All claims about Dubai Pulse come from search excerpts. The network of this session does not allow that host. To check the lane counts and the licence, allow `www.dubaipulse.gov.ae`, and `data.dubai` for the new portal. The dataset is older than the police page, so do not expect new limits from it.

`uaelegislation.gov.ae` answered our reader with error 403. We did not try to get around it.

## Still unknown

- Jebel Ali-Lahbab Road (E77): 39.5 km have an estimate of 100. The police list does not name the road.
- Baniyas Road, Saih Al Salam Street, Al Marabea Street and Abu Hail Street: no official limit found. Baniyas Road has 2.5 km of estimates. The others are mostly mapped.
- Academic City Road: no official limit found, and our map has no road of that name.
- The sections of every road where the police list has two or three values.
- Al Mafraq, Towers, Al Orouba, Al Mankhoul and Al Soufouh 2 are on the police list. Our map has no road of that name, or the match is not certain.
- Zaabeel Second Street: the list says 80. Our map has several roads named Zaa'beel Street and we do not know which one is meant.
- Limits on ramps and small streets.

## Sources

1. RTA, 21 October 2026: [five streets from 1 November 2026](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/updating-the-maximum-speed-limits-on-5-key-streets-starting-from-1-november-2026)
2. RTA, September 2024: [Al Amardi and Sheikh Zayed bin Hamdan Al Nahyan streets](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/raising-speed-limits-on-al-amardi-and-sheikh-zayed-bin-hamdan-al-nahyan-streets)
3. RTA, October 2019: [Tripoli Street](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/speed-limit-raised-to-100-km-h-of-tripoli-street)
4. Dubai Police, page date 4 January 2026: [street speed limits](https://www.dubaipolice.gov.ae/app/home/information/street-speed-limits)
5. RTA, 13 October 2017: [Sheikh Mohammed bin Zayed Road and Emirates Road](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/ArchivedNews/ArchivedNewsDetails/archived+news+details/reducing-speed-limits-on-sheikh-mohammed-bin-zayed-road-emirates-road-takes-effect-this-sunday)
6. RTA, November 2023: [Al Ittihad Road](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/reducing-speed-limit-on-sector-of-al-ittihad-road)
7. RTA, March 2019: [Sheikh Zayed bin Hamdan Al Nahyan Street, 100](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/speed-limit-on-sh-zayed-bin-hamdan-al-nahyan-st-raised-to-100-kph)
8. RTA, May 2018: [Sheikh Zayed bin Hamdan Al Nahyan Road, 90](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta+and+dubai+police+raise+speed+limit+on+sheikh+zayed+bin+hamdan+al+nahyan+road+to+90+km)
9. RTA, January 2023: [Dubai-Hatta Road](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-reduces-speed-limit-on-a-sector-of-dubai-hatta-road-to-80-km)
10. RTA, 17 December 2026: [new speed management system](https://www.rta.ae/wps/portal/rta/ae/home/news-and-media/all-news/NewsDetails/rta-and-dubai-police-update-the-speed-management-system-to-enhance-road-safety)
