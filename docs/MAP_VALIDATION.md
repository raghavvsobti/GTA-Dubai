# Map validation

`pipeline/update.py report` writes this file. Do not edit it by hand.

Map version 2026.12.28b. Automated checks: passed. Sources: Overture Maps 2026-12-16.0, OpenStreetMap planet planet-261221, AWS Terrain Tiles z12.

**No district has had a check on the ground.** Automated checks prove the data is consistent. They do not prove a road looks this way today. The status `unverified` stays until a person reviews a district in the admin tool.

## Whole emirate

| Measure | Value |
|---|---|
| Road length | 25,026 km |
| Connected both ways | 24,416 km (98 %) |
| Main roads | 12,013 km |
| Main roads with a lane count in OpenStreetMap | 6,171 km (51 %). The rest is estimated and the game marks it |
| Main roads with a speed limit from OpenStreetMap or an official page | 4,028 km (34 %). The rest is estimated and the game marks it |
| Tiles | 4,900 of 1 km |
| Districts with roads | 585 |

## Known limits

- Bridge and tunnel heights are estimated from layer order. Five crossings over the canal and the creek follow a published clearance, see `data/bridges.json`.
- Lane counts without an OSM tag are estimated from road class.
- Signal timing is simulated.
- Building heights without a tag are estimated from neighbours.

## Lane counts against dashcam pictures

The AI agent that builds this map counted the lanes by eye in 311 pictures from KartaView (CC BY-SA 4.0). No person has checked the counts. Every picture is older than the map file. Where the map was edited after the picture, the map stays and the difference goes into the open list. `data/overrides/survey.json` holds the corrections with their pictures and official pages.

| Road | Pictures compared | Agree | Corrected | Open |
|---|--:|--:|--:|--:|
| Al Khail Road | 39 | 18 | 4 | 17 |
| Sheikh Mohammed bin Zayed Road | 92 | 61 | 11 | 20 |
| Financial Centre Street | 2 | 1 | 0 | 1 |
| Al Ittihad Road | 8 | 2 | 0 | 6 |
| Sheikh Rashid Road | 13 | 8 | 3 | 2 |
| Sheikh Zayed Road towards Abu Dhabi | 72 | 42 | 22 | 8 |
| Sheikh Zayed Road towards Trade Centre | 85 | 55 | 20 | 10 |

### Corrections with medium confidence

- **w1484207490, w1484013689, w1484207487, w1484207488, w1484207489, set to {"lanes": [2, 0]}, confidence medium.** RTA opened a two lane bridge of 1,000 metres from Sheikh Zayed Road to Sheikh Khalifa bin Zayed Street. The five pieces are 1,037 metres long together. The map has the bridge without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/february/27-02/rta-opens , Dubai Media Office, 27 February 2026: 1,000 metres, two lanes, up to 3,000 vehicles per hour. Read as a search result, the page itself could not be opened.
- **w1468447409, w1572430813, w1572430812, w1468447406, set to {"lanes": [2, 0]}, confidence medium.** One of the two bridges for traffic from 2nd December Street, towards Sheikh Rashid Road. Two lanes each after the fork. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2025/december/21-12/rta-opens-two-bridges , Dubai Media Office, 21 December 2025: two bridges, 2,000 metres together, about 6,000 vehicles per hour, two lanes each. Read as a search result, the page itself could not be opened.
- **w1468447408, set to {"lanes": [2, 0]}, confidence medium.** The other bridge for traffic from 2nd December Street, towards Al Majlis Street. Two lanes after the fork. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2025/december/21-12/rta-opens-two-bridges , Dubai Media Office, 21 December 2025: two bridges, 2,000 metres together, about 6,000 vehicles per hour, two lanes each. Read as a search result, the page itself could not be opened.
- **w1549528151, w1549528152, w1549528153, set to {"lanes": [2, 0]}, confidence medium.** RTA opened a two lane bridge of 500 metres from the World Trade Centre and One Central towards Al Mustaqbal Street and Zaa'beel Palace Street. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/august/13-08/rta-to-open-500-metre-bridge-on-friday , Dubai Media Office, 13 August 2026: 500 metres, two lanes, open from 14 August. Read as a search result, the page itself could not be opened.
- **w1517501941, w1517501942, w1517501945, w1517501943, w1577645021, w1577645018, w1517501944, w1577645019, w1577645020, set to {"lanes": [3, 0]}, confidence medium.** RTA opened the Al Khaleej Street tunnel in Deira with three lanes each way. The map has it without a lane count and part of it was estimated at four.  Evidence: https://www.wam.ae/en/article/c35hxku-rta-opens-1650-metre-khaleej-street-tunnel , WAM, 8 November 2026: 1,650 metres, three lanes in each direction, 12,000 vehicles per hour. Read as a search result, the page itself could not be opened.
- **w1414397073, w1414397070, w1476898846, w1414397074, w1414397068, w1414397071, w1479150477, set to {"lanes": [4, 0]}, confidence medium.** RTA opened a bridge of 1,200 metres on Al Qudra Road over the link road between Arabian Ranches and Dubai Studio City, four lanes each way. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/february/08-02/rta-opens-bridge-at-al-qudra-road-intersection , Dubai Media Office, 8 February 2026: four lanes in each direction. Read as a search result, the page itself could not be opened.
- **w1476787221, w1476787222, w1476787223, set to {"lanes": [4, 0]}, confidence medium.** RTA opened two bridges of 700 metres on Al Qudra Road over Sheikh Zayed bin Hamdan Al Nahyan Street, four lanes each. The map has them without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/august/09-08/rta , Dubai Media Office, 9 August 2026: 700 metres, four lanes, 6,000 vehicles per hour, together with the northern bridge of February. Read as a search result, the page itself could not be opened.
- **w1348438758, set to {"lanes": [2, 0]}, confidence medium.** Bridge over Oud Maitha Road from Al Asayel Street to Al Wasl Club Street. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/march/06-03/rta-opens-two-bridges-as-part-of-al-asayel-and-oud-maitha-streets-development-project , Dubai Media Office, 6 March 2026: first bridge, two lanes, about 2,400 vehicles per hour. Read as a search result, the page itself could not be opened.
- **w1348438760, set to {"lanes": [2, 0]}, confidence medium.** Bridge from Al Wasl Club Street over Al Khail Road towards Business Bay Crossing. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/march/06-03/rta-opens-two-bridges-as-part-of-al-asayel-and-oud-maitha-streets-development-project , Dubai Media Office, 6 March 2026: second bridge, two lanes. Read as a search result, the page itself could not be opened.
- **w1348438759, set to {"lanes": [3, 0]}, confidence medium.** Bridge over Oud Maitha Road for traffic from Al Khail Road to Al Asayel Street through Al Wasl Club Street. The map has it without a lane count.  Evidence: https://mediaoffice.ae/en/news/2026/july/26-07/rta , Dubai Media Office, 26 July 2026: three lanes, 3,600 vehicles per hour. Read as a search result, the page itself could not be opened.
- **w1548319403, set to {"lanes": [1, 0]}, confidence medium.** Tunnel from Dubai-Al Ain Road to the service road of Oud Metha Road. The map has it without a lane count.  Evidence: https://gulfnews.com/uae/transport/dubais-rta-opens-new-260-metre-tunnel-to-ease-traffic-on-dubai-al-ain-road-1.500635012 , Gulf News, 9 August 2026: 260 metres, one lane, 1,200 vehicles per hour. Read as a search result, the page itself could not be opened.
- **w1511491125, w1511491126, w1511491124, set to {"lanes": [1, 0]}, confidence medium.** RTA opened a single lane bridge of about 500 metres for traffic out of Al Bada' to 2nd December Street. We take these three pieces for it: they start in Al Bada', join 2nd December Street and are 508 metres long. The name of the bridge is not in the map. Check again when the map carries a lane count. Evidence: https://mediaoffice.ae/en/news/2026/may/09-05/rta-opens-a-new-500-metre-bridge , Dubai Media Office, 9 May 2026: 500 metres, one lane, up to 1,200 vehicles per hour, from Al Bada' towards Sheikh Rashid Road and Al Mustaqbal Street. Read as a search result, the page itself could not be opened.
- **w1492234805, w1492234804, w1491234488, set to {"lanes": [2, 0]}, confidence medium.** The last bridge of the project, open since 30 October 2026, for traffic from Al Majlis Street to 2nd December Street. Reports give this pair two lanes in each direction. No report states the count for the last bridge alone. Check again when the map carries a lane count. Evidence: https://www.khaleejtimes.com/uae/transport/final-bridge-dubai-world-trade-centre-roundabout-project-to-open-october-30 , Khaleej Times, October 2026: Al Majlis Street and 2nd December Street, two bridges, 2,000 metres, two lanes in each direction. Read as a search result, the page itself could not be opened.
- **w1468447407, w1468447409, set to {"lanes": [4, 0]}, confidence medium.** Our derivation. Three lanes from 2nd December Street and the single lane from Al Bada' make four before the fork, where two go to Sheikh Rashid Road and two to Al Majlis Street. Check again when the map carries a lane count. Evidence: https://mediaoffice.ae/en/news/2025/december/21-12/rta-opens-two-bridges , Dubai Media Office, 21 December 2025: two bridges of two lanes each ; https://mediaoffice.ae/en/news/2026/may/09-05/rta-opens-a-new-500-metre-bridge , Dubai Media Office, 9 May 2026: one lane from Al Bada'. Read as a search result, the page itself could not be opened.
- **w1468447407, set to {"lanes": [3, 0]}, confidence medium.** Our derivation. The slip road before the two bridges from 2nd December Street goes on from three mapped lanes. Check again when the map carries a lane count. Evidence: https://mediaoffice.ae/en/news/2025/december/21-12/rta-opens-two-bridges , Dubai Media Office, 21 December 2025: two bridges of two lanes each ; https://mediaoffice.ae/en/news/2026/may/09-05/rta-opens-a-new-500-metre-bridge , Dubai Media Office, 9 May 2026: one lane from Al Bada'. Read as a search result, the page itself could not be opened.
- **w497743993, w10550038, w10550044, set to {"lanes": [2, 0]}, confidence medium.** Our derivation. The map counts the two lanes to Umm Hurair Street twice: once on the motorway and once as a road of their own beside it. With six lanes the opposite carriageways overlap. Four fit between the walls, two on the motorway and two beside it. The map edit of 2026-10-28 is newer than the pictures, check again at the next update. Evidence: https://kartaview.org/details/3432077/397 , KartaView picture 1242687089 of 2021-02-22, CC BY-SA 4.0: two lanes, a solid white line, two lanes, then the wall. Four lanes in the whole tube ; https://kartaview.org/details/3432077/398 , KartaView picture 1242687093 of 2021-02-22, CC BY-SA 4.0: the same count at the end of the tunnel ; https://kartaview.org/details/8094857/708 , KartaView picture 1834525641 of 2023-10-28, CC BY-SA 4.0: the same count before the tunnel, walls on both sides ; https://kartaview.org/details/8094857/713 , KartaView picture 1834525721 of 2023-10-28, CC BY-SA 4.0: the same line and both walls inside the tunnel ; OpenStreetMap way 497743993, destination:lanes: lanes 3 and 4 lead to Umm Hurair Street and Oud Maitha Road, the same targets as the road of two lanes that the map draws beside it
- **w496810776, set to {"lanes": [7, 0]}, confidence medium.** Lanes that join and leave between two ramps were missing. Towards Abu Dhabi seven lanes run from the ramp of 2nd December Street to the Museum of the Future. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/282 , KartaView picture 1695811785 of 2023-02-14, CC BY-SA 4.0: six rows of lane lines between the two yellow edge lines, seven lanes ; https://kartaview.org/details/6758601/291 , KartaView picture 1695811929 of 2023-02-14, CC BY-SA 4.0: the same count ; https://kartaview.org/details/5179017/259 , KartaView picture 1487546905 of 2022-05-08, CC BY-SA 4.0: the same count in 2022
- **w1134679175, set to {"lanes": [8, 0]}, confidence medium.** Before the exit to the Financial Centre two more lanes open on the right. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/300 , KartaView picture 1695812073 of 2023-02-14, CC BY-SA 4.0: eight lanes ; https://kartaview.org/details/5179017/268 , KartaView picture 1487547049 of 2022-05-08, CC BY-SA 4.0: eight lanes, two of them to the exit, signs above
- **w278072330, w1072302886, w457394759, set to {"lanes": [7, 0]}, confidence medium.** The ramp from the Defence interchange joins as a lane of its own and runs on to the exit before Business Bay. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/351 , KartaView picture 1695812889 of 2023-02-14, CC BY-SA 4.0: six rows of lane lines, seven lanes ; https://kartaview.org/details/6758601/360 , KartaView picture 1695813033 of 2023-02-14, CC BY-SA 4.0: the same count ; https://kartaview.org/details/6758601/368 , KartaView picture 1695813161 of 2023-02-14, CC BY-SA 4.0: the same count ; https://kartaview.org/details/6758601/379 , KartaView picture 1695813337 of 2023-02-14, CC BY-SA 4.0: the same count, a solid line before the exit lane
- **w1530674388, w457394758, set to {"lanes": [8, 0]}, confidence medium.** The two lanes of the ramp at Business Bay run on over the bridge to the next exit. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/402 , KartaView picture 1695813705 of 2023-02-14, CC BY-SA 4.0: seven rows of lane lines, eight lanes ; https://kartaview.org/details/6758601/414 , KartaView picture 1695813897 of 2023-02-14, CC BY-SA 4.0: the same width on the bridge ; https://kartaview.org/details/6758601/427 , KartaView picture 1695814105 of 2023-02-14, CC BY-SA 4.0: six arrows straight on, a solid line, two arrows to the right
- **w1559125379, set to {"lanes": [8, 0]}, confidence medium.** The two lanes that join after the Al Safa interchange run on to the next exit. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/465 , KartaView picture 1695814713 of 2023-02-14, CC BY-SA 4.0: seven rows of lane lines, eight lanes ; https://kartaview.org/details/6758601/483 , KartaView picture 1695815001 of 2023-02-14, CC BY-SA 4.0: the same count ; https://kartaview.org/details/6758601/494 , KartaView picture 1695815177 of 2023-02-14, CC BY-SA 4.0: six lanes, a solid line, two lanes to the exit
- **w278072329, set to {"lanes": [7, 0]}, confidence medium.** One of the two lanes that join runs on to the next exit. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/564 , KartaView picture 1695816297 of 2023-02-14, CC BY-SA 4.0: six rows of lane lines, seven lanes
- **w278072329, set to {"lanes": [7, 0]}, confidence medium.** One of the two lanes that join runs on to the next exit. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/660 , KartaView picture 1695817833 of 2023-02-14, CC BY-SA 4.0: six rows of lane lines between the two yellow edge lines, seven lanes ; https://kartaview.org/details/5179017/694 , KartaView picture 1487553865 of 2022-05-08, CC BY-SA 4.0: the same count in 2022
- **w786153391, set to {"lanes": [8, 0]}, confidence medium.** Before the exit to Al Manara Street two lanes run beside the six of the main road, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6757545/438 , KartaView picture 1695706393 of 2023-02-14, CC BY-SA 4.0: the signs above show six lanes ahead and two for the exit ; https://kartaview.org/details/6757545/450 , KartaView picture 1695706585 of 2023-02-14, CC BY-SA 4.0: seven rows of lane lines, eight lanes ; https://kartaview.org/details/6757545/453 , KartaView picture 1695706633 of 2023-02-14, CC BY-SA 4.0: six lanes, a solid line, two lanes to the exit
- **w786153391, set to {"lanes": [8, 0]}, confidence medium.** The two lanes that join run on to the next exit, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6757545/404 , KartaView picture 1695705849 of 2023-02-14, CC BY-SA 4.0: eight lanes, one line lies in the shadow of the metro ; https://kartaview.org/details/6757545/389 , KartaView picture 1695705609 of 2023-02-14, CC BY-SA 4.0: the same
- **w207697328, set to {"lanes": [7, 0]}, confidence medium.** One of the two lanes that join runs on to the next exit, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/8094857/116 , KartaView picture 1834516169 of 2023-10-28, CC BY-SA 4.0: six rows of lane lines, seven lanes, short dashes beside the last one ; https://kartaview.org/details/8094857/124 , KartaView picture 1834516297 of 2023-10-28, CC BY-SA 4.0: the same count
- **w1134794353, set to {"lanes": [8, 0]}, confidence medium.** Before the exit to Al Meydan Street two exit lanes run beside the main road, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/5178793/574 , KartaView picture 1487498281 of 2022-05-08, CC BY-SA 4.0: straight arrows, a solid line, two lanes with arrows to the right ; https://kartaview.org/details/3849785/133 , KartaView picture 1377969573 of 2020-03-03, CC BY-SA 4.0: two exit lanes behind a solid line in 2020
- **w10550037, set to {"lanes": [5, 0]}, confidence medium.** Right of four lanes runs a fifth from the last entry to the next exit. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/5179017/194 , KartaView picture 1487545865 of 2022-05-08, CC BY-SA 4.0: four rows of lane lines between the two yellow edge lines, five lanes ; https://kartaview.org/details/6758601/231 , KartaView picture 1695810969 of 2023-02-14, CC BY-SA 4.0: the same
- **w10550037, set to {"lanes": [6, 0]}, confidence medium.** Two exit lanes begin beside the four lanes of the main road. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/235 , KartaView picture 1695811033 of 2023-02-14, CC BY-SA 4.0: six lanes, the two on the right with arrows to the right ; https://kartaview.org/details/5179017/199 , KartaView picture 1487545945 of 2022-05-08, CC BY-SA 4.0: five rows of lane lines between the yellow edge lines ; https://kartaview.org/details/6758601/245 , KartaView picture 1695811193 of 2023-02-14, CC BY-SA 4.0: four lanes, a double yellow line, two exit lanes
- **w87352892, set to {"lanes": [2, 0]}, confidence medium.** The exit has two lanes where it leaves. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/6758601/245 , KartaView picture 1695811193 of 2023-02-14, CC BY-SA 4.0: two lanes with arrows to the right behind a double yellow line
- **w97819562, set to {"lanes": [2, 0]}, confidence medium.** The exit has two lanes where it leaves. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/5179017/283 , KartaView picture 1487547289 of 2022-05-08, CC BY-SA 4.0: two lanes behind the solid line ; https://kartaview.org/details/6250057/443 , KartaView picture 1635185081 of 2022-10-23, CC BY-SA 4.0: the same
- **w1559125376, set to {"lanes": [7, 0]}, confidence medium.** One of the two lanes that join runs on, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/8094857/427 , KartaView picture 1834521145 of 2023-10-28, CC BY-SA 4.0: five rows of lane lines from the median and the joined lane beside them ; https://kartaview.org/details/3849785/124 , KartaView picture 1377969401 of 2020-03-03, CC BY-SA 4.0: seven lanes in 2020
- **w1134794353, set to {"lanes": [8, 0]}, confidence medium.** Between the entry and the exit to Al Meydan Street, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/3849785/127 , KartaView picture 1377969461 of 2020-03-03, CC BY-SA 4.0: eight lanes in 2020 ; https://kartaview.org/details/5178793/553 , KartaView picture 1487497945 of 2022-05-08, CC BY-SA 4.0: the lane that joins has its own line to the end
- **w786153391, set to {"lanes": [7, 0]}, confidence medium.** Of eight lanes only one leaves for good at the exit before, its neighbour goes on, towards the Trade Centre. The map was edited after the pictures were taken, check again with newer pictures. Evidence: https://kartaview.org/details/8094857/261 , KartaView picture 1834518489 of 2023-10-28, CC BY-SA 4.0: six rows of lane lines, seven lanes ; https://kartaview.org/details/6757545/427 , KartaView picture 1695706217 of 2023-02-14, CC BY-SA 4.0: the same count ; https://kartaview.org/details/6757545/402 , KartaView picture 1695705817 of 2023-02-14, CC BY-SA 4.0: arrows before the exit: right only in the last lane, straight or right beside it

### Open differences

| Road | Picture | Taken | Lanes seen | Lanes in the map | Way | Way edited |
|---|---|---|--:|--:|---|---|
| Al Khail Road | [1514734153](https://kartaview.org/details/5331945/795) | 2022-06-11 | 5 | 3 | w499981337 | 2025-06-22 |
| Al Khail Road | [1695103753](https://kartaview.org/details/6753993/195) | 2023-02-12 | 4 | 3 | w50220417 | 2025-02-12 |
| Al Khail Road | [1695105305](https://kartaview.org/details/6753993/292) | 2023-02-12 | 2 | 3 | w500275745 | 2025-02-12 |
| Al Khail Road | [1695105353](https://kartaview.org/details/6753993/295) | 2023-02-12 | 2 | 3 | w500275745 | 2025-02-12 |
| Al Khail Road | [1695106313](https://kartaview.org/details/6753993/353) | 2023-02-12 | 4 | 3 | w500277501 | 2025-02-13 |
| Al Khail Road | [1377971813](https://kartaview.org/details/3849785/256) | 2020-03-03 | 5 | 4 | w456255491 | 2026-03-20 |
| Al Khail Road | [1377971957](https://kartaview.org/details/3849785/267) | 2020-03-03 | 5 | 4 | w456255491 | 2026-03-20 |
| Al Khail Road | [1377972045](https://kartaview.org/details/3849785/273) | 2020-03-03 | 5 | 4 | w456255491 | 2026-03-20 |
| Al Khail Road | [1679138953](https://kartaview.org/details/6581577/394) | 2023-01-14 | 6 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679139353](https://kartaview.org/details/6581577/419) | 2023-01-14 | 4 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679139673](https://kartaview.org/details/6581577/439) | 2023-01-14 | 4 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679139833](https://kartaview.org/details/6581577/449) | 2023-01-14 | 4 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679140105](https://kartaview.org/details/6581577/466) | 2023-01-14 | 4 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679140361](https://kartaview.org/details/6581577/482) | 2023-01-14 | 6 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679140457](https://kartaview.org/details/6581577/488) | 2023-01-14 | 6 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679140729](https://kartaview.org/details/6581577/505) | 2023-01-14 | 7 | 3 | w289639261 | 2026-03-20 |
| Al Khail Road | [1679141097](https://kartaview.org/details/6581577/528) | 2023-01-14 | 4 | 3 | w289639261 | 2026-03-20 |
| Sheikh Mohammed bin Zayed Road | [1740051385](https://kartaview.org/details/7385065/527) | 2023-06-11 | 7 | 6 | w1134950281 | 2026-07-13 |
| Sheikh Mohammed bin Zayed Road | [1740052409](https://kartaview.org/details/7385065/591) | 2023-06-11 | 8 | 6 | w1134950281 | 2026-07-13 |
| Sheikh Mohammed bin Zayed Road | [1740052505](https://kartaview.org/details/7385065/597) | 2023-06-11 | 8 | 6 | w1134950281 | 2026-07-13 |
| Sheikh Mohammed bin Zayed Road | [1740053353](https://kartaview.org/details/7385065/650) | 2023-06-11 | 8 | 6 | w1134950281 | 2026-07-13 |
| Sheikh Mohammed bin Zayed Road | [1740054041](https://kartaview.org/details/7385065/692) | 2023-06-11 | 7 | 6 | w1134950281 | 2026-07-13 |
| Sheikh Mohammed bin Zayed Road | [1740054297](https://kartaview.org/details/7385065/708) | 2023-06-11 | 7 | 6 | w499943582 | 2026-11-09 |
| Sheikh Mohammed bin Zayed Road | [1740054777](https://kartaview.org/details/7385065/738) | 2023-06-11 | 7 | 6 | w499943582 | 2026-11-09 |
| Sheikh Mohammed bin Zayed Road | [1740055369](https://kartaview.org/details/7385065/775) | 2023-06-11 | 7 | 6 | w499943582 | 2026-11-09 |
| Sheikh Mohammed bin Zayed Road | [1740057097](https://kartaview.org/details/7385065/883) | 2023-06-11 | 7 | 6 | w499943582 | 2026-11-09 |
| Sheikh Mohammed bin Zayed Road | [1740057897](https://kartaview.org/details/7385065/933) | 2023-06-11 | 8 | 6 | w499943582 | 2026-11-09 |
| Sheikh Mohammed bin Zayed Road | [1740060921](https://kartaview.org/details/7385065/1118) | 2023-06-11 | 7 | 6 | w4009554 | 2025-12-30 |
| Sheikh Mohammed bin Zayed Road | [1740061113](https://kartaview.org/details/7385065/1130) | 2023-06-11 | 7 | 6 | w4009554 | 2025-12-30 |
| Sheikh Mohammed bin Zayed Road | [1740066585](https://kartaview.org/details/7385065/1471) | 2023-06-11 | 8 | 6 | w499936465 | 2025-07-09 |
| Sheikh Mohammed bin Zayed Road | [1740071001](https://kartaview.org/details/7385065/1747) | 2023-06-11 | 7 | 6 | w553566544 | 2026-03-12 |
| Sheikh Mohammed bin Zayed Road | [1724422873](https://kartaview.org/details/7199289/1070) | 2023-05-07 | 5 | 6 | w496923262 | 2025-01-02 |
| Sheikh Mohammed bin Zayed Road | [1377983881](https://kartaview.org/details/3849837/271) | 2020-03-03 | 7 | 6 | w1134931060 | 2025-11-16 |
| Sheikh Mohammed bin Zayed Road | [1738124441](https://kartaview.org/details/7363257/320) | 2023-06-07 | 6 | 7 | w499943580 | 2025-12-25 |
| Sheikh Mohammed bin Zayed Road | [1738124585](https://kartaview.org/details/7363257/329) | 2023-06-07 | 6 | 7 | w499943580 | 2025-12-25 |
| Sheikh Mohammed bin Zayed Road | [1738124793](https://kartaview.org/details/7363257/342) | 2023-06-07 | 6 | 7 | w499943580 | 2025-12-25 |
| Sheikh Mohammed bin Zayed Road | [1738125257](https://kartaview.org/details/7363257/371) | 2023-06-07 | 6 | 7 | w499943580 | 2025-12-25 |
| Financial Centre Street | [1624446441](https://kartaview.org/details/6189289/131) | 2022-10-07 | 5 | 2 | w95085359 | 2025-07-08 |
| Al Ittihad Road | [1448026073](https://kartaview.org/details/4728457/119) | 2022-03-08 | 4 | 5 | w1088455250 | 2025-06-30 |
| Al Ittihad Road | [1448026569](https://kartaview.org/details/4728457/150) | 2022-03-08 | 4 | 5 | w1088455250 | 2025-06-30 |
| Al Ittihad Road | [1448026857](https://kartaview.org/details/4728457/168) | 2022-03-08 | 4 | 5 | w1088455250 | 2025-06-30 |
| Al Ittihad Road | [1242688649](https://kartaview.org/details/3432077/787) | 2021-02-22 | 6 | 5 | w1088455250 | 2025-06-30 |
| Al Ittihad Road | [1242688709](https://kartaview.org/details/3432077/802) | 2021-02-22 | 6 | 5 | w573612822 | 2025-06-30 |
| Al Ittihad Road | [1242688765](https://kartaview.org/details/3432077/816) | 2021-02-22 | 4 | 5 | w573612822 | 2025-06-30 |
| Sheikh Rashid Road | [1834528025](https://kartaview.org/details/8094857/857) | 2023-10-28 | 4 | 5 | w498660759 | 2026-09-15 |
| Sheikh Rashid Road | [1448024969](https://kartaview.org/details/4728457/50) | 2022-03-08 | 5 | 4 | w1355269181 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1695812697](https://kartaview.org/details/6758601/339) | 2023-02-14 | 5 | 6 | w278072330 | 2026-09-15 |
| Sheikh Zayed Road towards Abu Dhabi | [1832668025](https://kartaview.org/details/8081737/248) | 2023-10-22 | 8 | 6 | w207696981 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738136457](https://kartaview.org/details/7363257/1065) | 2023-06-07 | 5 | 4 | w1135333973 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738140169](https://kartaview.org/details/7363257/1296) | 2023-06-07 | 5 | 4 | w207695184 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738141209](https://kartaview.org/details/7363257/1359) | 2023-06-07 | 5 | 4 | w440074471 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738142153](https://kartaview.org/details/7363257/1416) | 2023-06-07 | 5 | 4 | w440074471 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738142393](https://kartaview.org/details/7363257/1431) | 2023-06-07 | 5 | 4 | w440074471 | 2026-07-02 |
| Sheikh Zayed Road towards Abu Dhabi | [1738142921](https://kartaview.org/details/7363257/1464) | 2023-06-07 | 5 | 4 | w440074471 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1606867241](https://kartaview.org/details/6073993/452) | 2022-09-09 | 4 | 5 | w439405716 | 2025-06-30 |
| Sheikh Zayed Road towards Trade Centre | [1606867561](https://kartaview.org/details/6073993/472) | 2022-09-09 | 6 | 4 | w612349242 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1606868681](https://kartaview.org/details/6073993/542) | 2022-09-09 | 5 | 4 | w612349242 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1606870089](https://kartaview.org/details/6073993/630) | 2022-09-09 | 6 | 4 | w24331953 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1606873609](https://kartaview.org/details/6073993/850) | 2022-09-09 | 5 | 4 | w24331953 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1377967441](https://kartaview.org/details/3849729/483) | 2020-02-20 | 8 | 7 | w207695991 | 2026-09-15 |
| Sheikh Zayed Road towards Trade Centre | [1377967609](https://kartaview.org/details/3849729/497) | 2020-02-20 | 8 | 6 | w1559095488 | 2026-09-15 |
| Sheikh Zayed Road towards Trade Centre | [1832651337](https://kartaview.org/details/8081593/438) | 2023-10-21 | 8 | 6 | w207696972 | 2026-07-02 |
| Sheikh Zayed Road towards Trade Centre | [1834516281](https://kartaview.org/details/8094857/123) | 2023-10-28 | 7 | 6 | w207697328 | 2026-09-15 |
| Sheikh Zayed Road towards Trade Centre | [1695705817](https://kartaview.org/details/6757545/402) | 2023-02-14 | 8 | 6 | w786153391 | 2026-07-02 |

## Districts with 5 km of road or more (490)

Lanes and limits show the share of the main roads.

| District | Road km | Main km | Lanes mapped | Limits mapped | Connected | Status |
|---|--:|--:|--:|--:|--:|---|
| Yaif | 339 | 151 | 89 % | 80 % | 68 % | unverified |
| Jabal Ali Industrial 2 | 327 | 123 | 81 % | 35 % | 100 % | unverified |
| Jebel Ali North Free Zone | 260 | 70 | 83 % | 49 % | 100 % | unverified |
| Al Lisaili | 255 | 158 | 16 % | 15 % | 100 % | unverified |
| Qatah | 241 | 123 | 70 % | 74 % | 86 % | unverified |
| Saih Al Salam | 239 | 52 | 82 % | 87 % | 99 % | unverified |
| Jebel Ali Port | 238 | 26 | 58 % | 41 % | 100 % | unverified |
| Wadi Al Amardi | 217 | 53 | 8 % | 5 % | 100 % | unverified |
| Jabal Ali 3 | 208 | 13 | 48 % | 24 % | 100 % | unverified |
| Al Awir 1 | 206 | 143 | 4 % | 3 % | 100 % | unverified |
| Wadi Al Shabak | 196 | 88 | 50 % | 46 % | 100 % | unverified |
| Madinat Al Mataar | 191 | 26 | 17 % | 6 % | 99 % | unverified |
| Aleyas | 186 | 73 | 43 % | 32 % | 100 % | unverified |
| Mugatrah | 184 | 20 | 80 % | 70 % | 90 % | unverified |
| Al Ttay | 179 | 93 | 44 % | 38 % | 90 % | unverified |
| Saih Al Dahal | 176 | 2 | 0 % | 0 % | 100 % | unverified |
| Al Awir | 174 | 62 | 8 % | 8 % | 100 % | unverified |
| Dubai Investments Park | 172 | 78 | 87 % | 45 % | 100 % | unverified |
| Madinat Hind 3 | 165 | 62 | 17 % | 13 % | 100 % | unverified |
| Urbana I | 162 | 44 | 70 % | 67 % | 98 % | unverified |
| Badrah | 161 | 75 | 77 % | 54 % | 99 % | unverified |
| Dubai Investment Park 2 | 159 | 99 | 24 % | 22 % | 100 % | unverified |
| Ghadeer Barashy | 155 | 33 | 98 % | 46 % | 100 % | unverified |
| Saih Shuaib 4 | 151 | 55 | 68 % | 30 % | 95 % | unverified |
| Al Khawaneej 2 | 148 | 54 | 36 % | 29 % | 100 % | unverified |
| Al Khawaneej 1 | 135 | 73 | 18 % | 27 % | 100 % | unverified |
| Saih Shuaib 2 | 132 | 76 | 40 % | 23 % | 94 % | unverified |
| Jabal Ali Industrial 1 | 132 | 32 | 82 % | 51 % | 100 % | unverified |
| Ras Al Khor Industrial 3 | 130 | 39 | 63 % | 25 % | 100 % | unverified |
| Dubai South | 129 | 25 | 100 % | 80 % | 100 % | unverified |
| Dubai Parks and Resorts | 127 | 33 | 72 % | 66 % | 100 % | unverified |
| Al Wasl Plaza | 126 | 65 | 91 % | 23 % | 100 % | unverified |
| Umm Ramool | 125 | 42 | 83 % | 34 % | 99 % | unverified |
| Al Yufrah 2 | 124 | 78 | 19 % | 0 % | 100 % | unverified |
| Madinat Hind 4 | 122 | 24 | 0 % | 7 % | 100 % | unverified |
| Al Garhoud | 120 | 56 | 68 % | 42 % | 98 % | unverified |
| Earth Plaza | 120 | 31 | 78 % | 17 % | 100 % | unverified |
| Warsan 3 | 119 | 36 | 65 % | 23 % | 100 % | unverified |
| Al Marmoom | 119 | 10 | 14 % | 14 % | 100 % | unverified |
| Sufayri | 119 | 32 | 67 % | 19 % | 95 % | unverified |
| Masfut | 119 | 42 | 65 % | 52 % | 85 % | unverified |
| Remah | 118 | 0 | none | none | 97 % | unverified |
| Port Saeed | 113 | 42 | 97 % | 35 % | 99 % | unverified |
| Damac Hills 2 | 113 | 100 | 1 % | 12 % | 100 % | unverified |
| Al Rashidiya | 112 | 72 | 51 % | 26 % | 100 % | unverified |
| Dubai Investment Park 1 | 111 | 48 | 80 % | 16 % | 100 % | unverified |
| Jabal Ali Industrial 3 | 109 | 42 | 78 % | 48 % | 100 % | unverified |
| Urbana II | 108 | 36 | 33 % | 31 % | 100 % | unverified |
| Al Selal/Madinat Latifa | 105 | 12 | 0 % | 0 % | 100 % | unverified |
| Hessyan 2 | 103 | 46 | 19 % | 9 % | 90 % | unverified |
| Palm Jumeirah | 103 | 68 | 49 % | 44 % | 99 % | unverified |
| Al Awir 2 | 102 | 0 | 0 % | 0 % | 100 % | unverified |
| Lehbab First | 102 | 35 | 0 % | 0 % | 100 % | unverified |
| Green Community East | 102 | 52 | 90 % | 58 % | 99 % | unverified |
| Nadd Al Sheba 4 | 100 | 65 | 19 % | 12 % | 100 % | unverified |
| Jebel Ali Hills | 97 | 78 | 26 % | 21 % | 85 % | unverified |
| Umm Eselay | 94 | 0 | 100 % | 100 % | 100 % | unverified |
| Suhaylah | 92 | 22 | 69 % | 17 % | 88 % | unverified |
| Nadd Al Sheba 1 | 92 | 51 | 22 % | 9 % | 100 % | unverified |
| Qaraytaysah | 92 | 39 | 64 % | 54 % | 100 % | unverified |
| International City | 92 | 57 | 35 % | 28 % | 100 % | unverified |
| Al Yalayis 5 | 91 | 51 | 27 % | 23 % | 99 % | unverified |
| Liwan | 91 | 59 | 68 % | 58 % | 100 % | unverified |
| Mereiyeel | 90 | 14 | 96 % | 80 % | 100 % | unverified |
| Umm Al Mo'meneen | 90 | 18 | 87 % | 80 % | 100 % | unverified |
| Al Barsha 1 | 89 | 64 | 85 % | 52 % | 96 % | unverified |
| Al Furjan | 89 | 64 | 50 % | 10 % | 100 % | unverified |
| Lahbab | 86 | 28 | 56 % | 53 % | 98 % | unverified |
| Al Meryal | 86 | 32 | 38 % | 39 % | 87 % | unverified |
| Mushrif | 86 | 18 | 55 % | 53 % | 99 % | unverified |
| Meydan Gated Community | 84 | 35 | 30 % | 27 % | 100 % | unverified |
| The Gardens | 84 | 39 | 50 % | 11 % | 98 % | unverified |
| Al Warqa 5 | 83 | 43 | 61 % | 33 % | 100 % | unverified |
| Mirdif | 83 | 68 | 34 % | 36 % | 100 % | unverified |
| Dubai Residence Complex | 82 | 49 | 51 % | 27 % | 100 % | unverified |
| Al Thanyah 5 | 82 | 51 | 92 % | 49 % | 98 % | unverified |
| Al Quoz 1 | 81 | 57 | 90 % | 32 % | 100 % | unverified |
| Nadd Al Hamar | 80 | 53 | 33 % | 19 % | 100 % | unverified |
| Al Khawaneej | 80 | 55 | 24 % | 27 % | 98 % | unverified |
| Nadd Al Sheba 3 | 80 | 51 | 27 % | 10 % | 100 % | unverified |
| Al Quoz Industrial Area 3 | 79 | 18 | 90 % | 74 % | 100 % | unverified |
| Al Safa 1 | 79 | 56 | 77 % | 54 % | 100 % | unverified |
| Global Village | 79 | 26 | 44 % | 34 % | 100 % | unverified |
| Al Jaddaf | 77 | 39 | 47 % | 17 % | 100 % | unverified |
| Jebel Ali Industrial Area | 75 | 15 | 83 % | 46 % | 100 % | unverified |
| Golf Links | 75 | 21 | 17 % | 19 % | 99 % | unverified |
| Al Bada'a | 75 | 56 | 32 % | 24 % | 100 % | unverified |
| Al Wasl | 75 | 48 | 82 % | 41 % | 99 % | unverified |
| Saih Shuaib 3 | 74 | 27 | 21 % | 0 % | 100 % | unverified |
| Ras Al Khor Industrial Area | 74 | 31 | 68 % | 47 % | 98 % | unverified |
| Hor Al Anz East | 73 | 34 | 88 % | 48 % | 100 % | unverified |
| Umm Al Sheif | 73 | 51 | 85 % | 63 % | 100 % | unverified |
| Al Barsha 2 | 73 | 57 | 87 % | 37 % | 100 % | unverified |
| Lehbab 2 | 73 | 13 | 78 % | 74 % | 94 % | unverified |
| Dubai Industrial City | 73 | 34 | 46 % | 30 % | 77 % | unverified |
| Margham | 72 | 4 | 0 % | 0 % | 99 % | unverified |
| Nad Shamma | 72 | 58 | 42 % | 24 % | 100 % | unverified |
| Jabal Ali 2 | 72 | 15 | 97 % | 76 % | 100 % | unverified |
| Al Ruwayyah 2 | 71 | 23 | 60 % | 43 % | 99 % | unverified |
| Al Warqa 1 | 71 | 44 | 61 % | 55 % | 99 % | unverified |
| Nadd Al Sheba 2 | 71 | 60 | 13 % | 8 % | 100 % | unverified |
| Bukadra | 71 | 41 | 84 % | 50 % | 100 % | unverified |
| Nazwa | 71 | 23 | 70 % | 56 % | 74 % | unverified |
| Al Barsha South 2 | 70 | 51 | 41 % | 28 % | 99 % | unverified |
| Opera Plaza | 70 | 40 | 87 % | 67 % | 99 % | unverified |
| Al Kifaf | 70 | 46 | 84 % | 52 % | 99 % | unverified |
| Al Ruwayyah 3 | 69 | 31 | 0 % | 0 % | 100 % | unverified |
| Al Mizhar 2 | 69 | 43 | 35 % | 23 % | 100 % | unverified |
| Nad Al Sheba Club Staff Accomodation | 68 | 40 | 54 % | 33 % | 100 % | unverified |
| Madinat Hind 1 | 68 | 24 | 46 % | 28 % | 100 % | unverified |
| Jabal Ali 1 | 68 | 50 | 40 % | 14 % | 100 % | unverified |
| Al Yalayis 3 | 67 | 28 | 86 % | 34 % | 100 % | unverified |
| Margham | 67 | 14 | 44 % | 44 % | 100 % | unverified |
| Za’abeel 1 | 66 | 33 | 66 % | 31 % | 100 % | unverified |
| Al Maha | 66 | 5 | 100 % | 100 % | 93 % | unverified |
| Marqab | 66 | 22 | 61 % | 50 % | 100 % | unverified |
| Margab | 66 | 10 | 97 % | 89 % | 100 % | unverified |
| Jumeirah 1 | 66 | 46 | 29 % | 38 % | 99 % | unverified |
| Ghadeer Al Tair | 66 | 51 | 57 % | 54 % | 100 % | unverified |
| Al Wohoosh | 66 | 3 | 73 % | 88 % | 96 % | unverified |
| Al Quoz Industrial Area 4 | 66 | 19 | 100 % | 59 % | 95 % | unverified |
| Ghoroob Mirdif | 65 | 46 | 46 % | 21 % | 97 % | unverified |
| Al Lesaily | 65 | 21 | 67 % | 67 % | 100 % | unverified |
| Yaraah | 65 | 0 | none | none | 100 % | unverified |
| Umm Suqeim 3 | 65 | 40 | 64 % | 55 % | 99 % | unverified |
| Al Khabisi | 64 | 18 | 95 % | 56 % | 100 % | unverified |
| Jumeirah Park | 64 | 56 | 90 % | 60 % | 100 % | unverified |
| Al Manara | 64 | 46 | 48 % | 23 % | 100 % | unverified |
| Al Barsha South 3 | 64 | 37 | 79 % | 41 % | 98 % | unverified |
| Dubai Islands | 64 | 21 | 27 % | 0 % | 99 % | unverified |
| Al Mamzar | 63 | 35 | 86 % | 74 % | 70 % | unverified |
| Green Community West | 63 | 42 | 72 % | 44 % | 99 % | unverified |
| Al Barsha South 1 | 63 | 58 | 38 % | 27 % | 99 % | unverified |
| Dubai Investment Park 2 | 63 | 38 | 68 % | 28 % | 99 % | unverified |
| Al Qusais | 63 | 20 | 88 % | 32 % | 92 % | unverified |
| Al Mizhar 4 | 62 | 48 | 31 % | 26 % | 100 % | unverified |
| Al Mizhar | 62 | 41 | 36 % | 25 % | 100 % | unverified |
| Al Mizhar 1 | 62 | 37 | 27 % | 20 % | 100 % | unverified |
| Al Jafiliya | 62 | 44 | 49 % | 21 % | 100 % | unverified |
| Al Faqa' | 61 | 21 | 73 % | 63 % | 88 % | unverified |
| Al Warqa 4 | 60 | 47 | 60 % | 12 % | 100 % | unverified |
| Al Mizhar 3 | 60 | 43 | 27 % | 32 % | 98 % | unverified |
| Al Hudaiba | 59 | 42 | 47 % | 33 % | 100 % | unverified |
| Gardenia Townhomes | 59 | 32 | 33 % | 24 % | 100 % | unverified |
| Ras Al Khor Industrial 1 | 59 | 20 | 41 % | 28 % | 100 % | unverified |
| Midtown by Deyaar | 58 | 30 | 49 % | 31 % | 99 % | unverified |
| Dubai Design District | 58 | 37 | 88 % | 63 % | 99 % | unverified |
| Dubai Healthcare City | 58 | 26 | 80 % | 47 % | 96 % | unverified |
| Al Twar 1 | 58 | 11 | 72 % | 48 % | 100 % | unverified |
| Hills Grove | 58 | 30 | 0 % | 0 % | 100 % | unverified |
| Al Hamriya Port | 58 | 33 | 56 % | 34 % | 100 % | unverified |
| Oud Metha | 58 | 32 | 72 % | 36 % | 99 % | unverified |
| Wasl Gate | 58 | 42 | 76 % | 56 % | 99 % | unverified |
| Hefair | 57 | 20 | 59 % | 59 % | 31 % | unverified |
| Al Warqa 2 | 57 | 48 | 30 % | 23 % | 100 % | unverified |
| Wadi Al Safa 4 | 56 | 38 | 17 % | 23 % | 100 % | unverified |
| Warsan 2 | 55 | 14 | 69 % | 48 % | 100 % | unverified |
| Polo Residence | 55 | 20 | 50 % | 19 % | 99 % | unverified |
| Hor Al Anz | 54 | 26 | 72 % | 38 % | 100 % | unverified |
| Al Khail Gate Residential | 54 | 29 | 56 % | 52 % | 100 % | unverified |
| Block 12K | 54 | 39 | 65 % | 52 % | 100 % | unverified |
| Business Bay | 53 | 42 | 70 % | 54 % | 100 % | unverified |
| Nazwah | 53 | 23 | 49 % | 46 % | 95 % | unverified |
| MBR- Al Merkad | 53 | 25 | 29 % | 11 % | 100 % | unverified |
| Abu Hail | 52 | 36 | 70 % | 27 % | 100 % | unverified |
| Dubai Maritime City | 52 | 26 | 54 % | 22 % | 100 % | unverified |
| Muhaisnah 1 | 52 | 33 | 47 % | 20 % | 100 % | unverified |
| Al Yalayis 4 | 52 | 28 | 66 % | 26 % | 100 % | unverified |
| Discovery Gardens | 52 | 24 | 71 % | 7 % | 100 % | unverified |
| Al Sufouh 1 | 52 | 17 | 62 % | 30 % | 100 % | unverified |
| Al Barsha South 4 | 52 | 40 | 42 % | 26 % | 99 % | unverified |
| Warsan 3 | 52 | 10 | 87 % | 48 % | 100 % | unverified |
| Dubai Festival City | 51 | 24 | 84 % | 45 % | 93 % | unverified |
| Al Ruwayyah 1 | 51 | 20 | 48 % | 36 % | 99 % | unverified |
| Al-Khawaneej | 51 | 29 | 32 % | 31 % | 100 % | unverified |
| Dubai Design District | 51 | 33 | 68 % | 41 % | 100 % | unverified |
| Warsan 4 | 51 | 11 | 59 % | 50 % | 100 % | unverified |
| Al Karama | 51 | 33 | 86 % | 59 % | 100 % | unverified |
| Dubai Media City | 51 | 31 | 88 % | 60 % | 99 % | unverified |
| Expo 2020 District | 51 | 12 | 85 % | 13 % | 100 % | unverified |
| Al Mizhar 3 | 50 | 30 | 40 % | 38 % | 93 % | unverified |
| Shorooq | 50 | 41 | 28 % | 34 % | 100 % | unverified |
| Emirates Cluster | 50 | 19 | 57 % | 12 % | 92 % | unverified |
| Al Barsha 3 | 50 | 42 | 93 % | 51 % | 100 % | unverified |
| Jebel Ali Hills | 50 | 39 | 0 % | 0 % | 100 % | unverified |
| Muhaisnah 4 | 50 | 25 | 23 % | 25 % | 99 % | unverified |
| Al Fagaa' | 49 | 6 | 78 % | 78 % | 81 % | unverified |
| Al Ruwayya | 49 | 30 | 25 % | 16 % | 100 % | unverified |
| Al Twar 3 | 49 | 28 | 42 % | 31 % | 99 % | unverified |
| Al Waheda | 49 | 38 | 76 % | 27 % | 100 % | unverified |
| Al Warqa | 49 | 38 | 39 % | 24 % | 100 % | unverified |
| Al Safa 2 | 48 | 32 | 48 % | 43 % | 100 % | unverified |
| Al Quoz Industrial Area 1 | 48 | 11 | 97 % | 77 % | 100 % | unverified |
| Umm Suqeim 1 | 48 | 34 | 65 % | 30 % | 100 % | unverified |
| Downtown Dubai | 48 | 24 | 80 % | 45 % | 95 % | unverified |
| Culture Village | 47 | 21 | 62 % | 40 % | 99 % | unverified |
| Al Quoz 3 | 47 | 20 | 85 % | 41 % | 100 % | unverified |
| Dubai Golf City | 47 | 42 | 6 % | 6 % | 100 % | unverified |
| Al Quoz 4 | 47 | 34 | 75 % | 46 % | 100 % | unverified |
| Marsa Al Khor | 46 | 29 | 89 % | 59 % | 99 % | unverified |
| Al Nahda 1 | 46 | 31 | 75 % | 43 % | 100 % | unverified |
| Majan | 46 | 34 | 25 % | 5 % | 99 % | unverified |
| Saih Shuaib 1 | 46 | 24 | 14 % | 14 % | 92 % | unverified |
| Al Layan 1 | 46 | 4 | 100 % | 93 % | 99 % | unverified |
| Meydan | 46 | 24 | 57 % | 35 % | 100 % | unverified |
| The Palm Jebel Ali Waterhomes - Show Village | 46 | 12 | 44 % | 4 % | 100 % | unverified |
| Al Safa | 45 | 36 | 76 % | 38 % | 100 % | unverified |
| Muhaisnah 2 | 45 | 28 | 36 % | 30 % | 100 % | unverified |
| Urbana III | 45 | 13 | 45 % | 55 % | 100 % | unverified |
| Nadd Hessa | 45 | 24 | 93 % | 89 % | 100 % | unverified |
| Dubai Production City | 44 | 9 | 20 % | 8 % | 100 % | unverified |
| Dubiotech | 44 | 34 | 47 % | 27 % | 99 % | unverified |
| Ponderosa | 44 | 39 | 12 % | 9 % | 100 % | unverified |
| Jumeirah 2 | 44 | 34 | 47 % | 35 % | 100 % | unverified |
| Al Raffa | 44 | 25 | 64 % | 36 % | 100 % | unverified |
| Central Courtyard | 44 | 24 | 85 % | 56 % | 100 % | unverified |
| Nad Al Sheba | 44 | 32 | 32 % | 22 % | 100 % | unverified |
| Dubai Techno Park | 43 | 25 | 31 % | 25 % | 100 % | unverified |
| Jumeirah 3 | 43 | 34 | 63 % | 43 % | 100 % | unverified |
| Al Athbah | 43 | 33 | 28 % | 22 % | 98 % | unverified |
| Al Warqa 3 | 42 | 38 | 36 % | 28 % | 100 % | unverified |
| Al Nassem | 42 | 37 | 29 % | 20 % | 100 % | unverified |
| Trade Centre 2 | 42 | 18 | 79 % | 38 % | 98 % | unverified |
| Saih Shua'Alah | 42 | 15 | 100 % | 100 % | 58 % | unverified |
| France Cluster | 42 | 32 | 46 % | 26 % | 100 % | unverified |
| Oud Al Muteena | 41 | 23 | 43 % | 40 % | 98 % | unverified |
| Dubai International Financial Centre | 41 | 26 | 56 % | 56 % | 98 % | unverified |
| Nima | 41 | 29 | 48 % | 15 % | 100 % | unverified |
| Umm Hurair | 41 | 16 | 87 % | 13 % | 99 % | unverified |
| Dubai Land | 40 | 25 | 28 % | 17 % | 100 % | unverified |
| Al Quoz Industrial Area | 40 | 10 | 95 % | 80 % | 100 % | unverified |
| Muhaisanah 5 | 40 | 22 | 81 % | 55 % | 90 % | unverified |
| China Cluster | 40 | 21 | 30 % | 13 % | 95 % | unverified |
| Al Barsha | 40 | 28 | 89 % | 42 % | 99 % | unverified |
| Corniche Deira | 39 | 16 | 95 % | 12 % | 100 % | unverified |
| Al Qusais Ind 3 | 39 | 18 | 68 % | 51 % | 85 % | unverified |
| Wadi Al Safa 3 | 39 | 16 | 0 % | 0 % | 99 % | unverified |
| The Plantation Equestrian & Polo Club | 39 | 10 | 82 % | 45 % | 100 % | unverified |
| Shariyah | 39 | 12 | 20 % | 20 % | 97 % | unverified |
| Al Mankhool | 39 | 30 | 54 % | 45 % | 100 % | unverified |
| Falcon City of Wonders 2 | 38 | 30 | 21 % | 21 % | 100 % | unverified |
| Al Kheeran | 38 | 18 | 36 % | 31 % | 100 % | unverified |
| Al Muteena | 38 | 28 | 52 % | 43 % | 100 % | unverified |
| Muhaisnah | 38 | 16 | 32 % | 27 % | 100 % | unverified |
| Madinat Hind 2 | 38 | 22 | 43 % | 27 % | 100 % | unverified |
| Al Twar 1 | 38 | 20 | 83 % | 26 % | 99 % | unverified |
| Za'abeel 2 | 37 | 29 | 60 % | 44 % | 100 % | unverified |
| Jumeirah | 37 | 28 | 44 % | 39 % | 100 % | unverified |
| Qimah | 37 | 9 | 37 % | 5 % | 100 % | unverified |
| Hatta | 37 | 16 | 21 % | 6 % | 99 % | unverified |
| Al Quoz | 37 | 26 | 87 % | 28 % | 100 % | unverified |
| Semmer Villas A & C | 36 | 22 | 72 % | 67 % | 99 % | unverified |
| Living Legends, Dubai | 36 | 13 | 0 % | 0 % | 100 % | unverified |
| Al Layan 2 | 36 | 3 | 100 % | 100 % | 15 % | unverified |
| Jabal Ali | 36 | 24 | 30 % | 7 % | 100 % | unverified |
| Riggat Al Buteen | 36 | 20 | 94 % | 25 % | 100 % | unverified |
| Dubai Investment Park 1 | 35 | 15 | 71 % | 24 % | 99 % | unverified |
| JLT cluster Q | 35 | 18 | 94 % | 67 % | 92 % | unverified |
| Emaar Beachfront | 35 | 14 | 46 % | 33 % | 100 % | unverified |
| Fairways 1 | 34 | 19 | 47 % | 39 % | 99 % | unverified |
| Dubai Knowledge Park | 34 | 17 | 65 % | 44 % | 93 % | unverified |
| Business Bay | 34 | 23 | 80 % | 60 % | 99 % | unverified |
| The Centro | 34 | 28 | 13 % | 12 % | 100 % | unverified |
| Umm Suqeim | 34 | 28 | 52 % | 26 % | 100 % | unverified |
| Al Corniche | 34 | 14 | 92 % | 30 % | 100 % | unverified |
| England Cluster | 34 | 29 | 53 % | 26 % | 100 % | unverified |
| Al Yalayis 2 | 34 | 29 | 4 % | 0 % | 100 % | unverified |
| Warsan | 34 | 24 | 79 % | 26 % | 100 % | unverified |
| Ras Al Khor Industrial 2 | 34 | 6 | 32 % | 36 % | 100 % | unverified |
| Al Baraha | 33 | 17 | 89 % | 43 % | 100 % | unverified |
| Springs 14 | 33 | 30 | 95 % | 69 % | 100 % | unverified |
| Muhaisnah 1 | 33 | 21 | 18 % | 14 % | 100 % | unverified |
| Al Quoz Industrial Area 2 | 33 | 8 | 98 % | 86 % | 100 % | unverified |
| Muhaisanah 1 | 32 | 22 | 49 % | 29 % | 100 % | unverified |
| Sufouh Gardens | 32 | 22 | 48 % | 22 % | 98 % | unverified |
| Semmer Villas B & D | 32 | 21 | 65 % | 63 % | 99 % | unverified |
| Al Barsha South | 32 | 19 | 30 % | 20 % | 99 % | unverified |
| Al Hathmah | 32 | 0 | none | none | 100 % | unverified |
| Sidra 3 | 32 | 19 | 41 % | 13 % | 99 % | unverified |
| Al Muraqqabat | 32 | 20 | 57 % | 18 % | 100 % | unverified |
| Al Reem 1 | 32 | 16 | 65 % | 19 % | 100 % | unverified |
| Veneto Residence | 32 | 22 | 48 % | 17 % | 100 % | unverified |
| Al Twar 4 | 31 | 17 | 55 % | 41 % | 98 % | unverified |
| Al Hebiah 3 | 31 | 24 | 6 % | 6 % | 100 % | unverified |
| City of Arabia | 31 | 17 | 20 % | 12 % | 100 % | unverified |
| Russia Cluster | 31 | 22 | 46 % | 29 % | 100 % | unverified |
| Dubai Media City 2 | 31 | 18 | 72 % | 61 % | 92 % | unverified |
| Academic City | 30 | 12 | 92 % | 29 % | 100 % | unverified |
| Al Thanyah 1 | 30 | 18 | 86 % | 54 % | 94 % | unverified |
| Dubai Square | 30 | 14 | 100 % | 29 % | 100 % | unverified |
| Sidra 2 | 30 | 19 | 47 % | 13 % | 93 % | unverified |
| Mira 4 | 29 | 21 | 9 % | 18 % | 100 % | unverified |
| Hessyan 1 | 29 | 7 | 99 % | 69 % | 100 % | unverified |
| The Island District | 29 | 11 | 7 % | 1 % | 97 % | unverified |
| Umm Suqeim 2 | 29 | 23 | 45 % | 18 % | 100 % | unverified |
| Lehbab Palace | 29 | 7 | 100 % | 97 % | 100 % | unverified |
| Al Nahda 2 | 29 | 20 | 83 % | 57 % | 99 % | unverified |
| Esmeralda Village | 28 | 21 | 5 % | 13 % | 100 % | unverified |
| Al Twar 5 | 28 | 11 | 87 % | 46 % | 100 % | unverified |
| Al Fay | 28 | 12 | 16 % | 11 % | 100 % | unverified |
| Umm Hurair 1 | 28 | 14 | 89 % | 52 % | 100 % | unverified |
| Al Qusais Ind 5 | 28 | 12 | 76 % | 62 % | 96 % | unverified |
| Al Yalayis 2 | 28 | 14 | 0 % | 0 % | 100 % | unverified |
| Mira 1 | 28 | 22 | 20 % | 25 % | 100 % | unverified |
| Motor City | 28 | 9 | 82 % | 71 % | 100 % | unverified |
| Al Qusais | 28 | 10 | 82 % | 38 % | 96 % | unverified |
| Al Qusais Ind 4 | 28 | 10 | 84 % | 76 % | 70 % | unverified |
| Jumeirah Village Circle | 28 | 21 | 51 % | 48 % | 100 % | unverified |
| Lake District | 27 | 10 | 93 % | 31 % | 100 % | unverified |
| Al Quoz Community | 27 | 6 | 89 % | 71 % | 100 % | unverified |
| Al O'shoosh | 27 | 9 | 100 % | 100 % | 72 % | unverified |
| Sidra 1 | 27 | 24 | 47 % | 24 % | 100 % | unverified |
| Jumeirah Lakes Towers | 27 | 13 | 93 % | 66 % | 94 % | unverified |
| Al Mizhar 2 | 27 | 18 | 20 % | 17 % | 100 % | unverified |
| Nad Al Sheba 1 | 26 | 8 | 51 % | 4 % | 100 % | unverified |
| Al Barsha South 5 | 26 | 23 | 24 % | 14 % | 100 % | unverified |
| Al Qusais Industrial 1 | 26 | 6 | 91 % | 78 % | 100 % | unverified |
| Green Community Motor City | 26 | 16 | 35 % | 30 % | 100 % | unverified |
| Desert Spring Village | 26 | 18 | 73 % | 41 % | 97 % | unverified |
| Al Sufouh 2 | 26 | 16 | 93 % | 43 % | 99 % | unverified |
| Al Nahda 2 | 26 | 16 | 75 % | 54 % | 98 % | unverified |
| Al Satwa | 26 | 21 | 19 % | 31 % | 100 % | unverified |
| Al Twar 2 | 25 | 13 | 68 % | 55 % | 99 % | unverified |
| Al Rigga | 25 | 12 | 91 % | 59 % | 100 % | unverified |
| Brookfield | 25 | 21 | 40 % | 30 % | 100 % | unverified |
| Al Qusais Industrial 5 | 25 | 10 | 14 % | 14 % | 100 % | unverified |
| Wadi Al Safa 2 | 25 | 15 | 0 % | 0 % | 100 % | unverified |
| Dubai Airport Free Zone | 25 | 10 | 67 % | 26 % | 100 % | unverified |
| Farm Gardens | 25 | 13 | 37 % | 17 % | 97 % | unverified |
| Calida Village | 24 | 21 | 51 % | 31 % | 100 % | unverified |
| Umm Al Daman | 24 | 4 | 0 % | 0 % | 100 % | unverified |
| Dubai Internet City | 24 | 11 | 87 % | 34 % | 98 % | unverified |
| Hayl | 24 | 1 | 0 % | 0 % | 96 % | unverified |
| Dubai Silicon Oasis | 24 | 15 | 68 % | 87 % | 100 % | unverified |
| Remraam 3 | 24 | 14 | 76 % | 57 % | 100 % | unverified |
| Al Twar 3 | 24 | 14 | 43 % | 31 % | 100 % | unverified |
| Muhaisnah 5 | 23 | 14 | 57 % | 39 % | 97 % | unverified |
| Wadi Al Safa | 23 | 22 | 29 % | 16 % | 100 % | unverified |
| Al Mina | 23 | 7 | 30 % | 0 % | 100 % | unverified |
| Fairways 2 | 22 | 4 | 0 % | 0 % | 100 % | unverified |
| Meadows 1 | 22 | 16 | 69 % | 66 % | 98 % | unverified |
| Port Rashid | 22 | 0 | none | none | 83 % | unverified |
| Jumeirah Island 2 | 22 | 7 | 55 % | 48 % | 57 % | unverified |
| Italy Cluster | 22 | 12 | 45 % | 23 % | 100 % | unverified |
| Dubai Studio City 1 | 22 | 14 | 34 % | 12 % | 100 % | unverified |
| Spain Cluster | 22 | 18 | 41 % | 18 % | 100 % | unverified |
| Al Sufouh | 22 | 15 | 56 % | 49 % | 99 % | unverified |
| Morella Village | 22 | 17 | 66 % | 25 % | 99 % | unverified |
| Remraam 2 | 22 | 11 | 55 % | 31 % | 97 % | unverified |
| Dubai Marina | 21 | 12 | 65 % | 75 % | 96 % | unverified |
| Saheel | 21 | 20 | 56 % | 32 % | 100 % | unverified |
| Bluewaters | 21 | 10 | 53 % | 47 % | 93 % | unverified |
| Burj Plaza | 21 | 16 | 80 % | 29 % | 98 % | unverified |
| Al Kheeran 1 | 21 | 2 | 100 % | 89 % | 100 % | unverified |
| Al Twar 4 | 21 | 8 | 26 % | 21 % | 100 % | unverified |
| Al Shindagha | 21 | 8 | 62 % | 55 % | 97 % | unverified |
| Mudon | 20 | 12 | 9 % | 5 % | 100 % | unverified |
| Al Thanyah 2 | 20 | 9 | 95 % | 69 % | 100 % | unverified |
| Al Hamriya | 20 | 14 | 47 % | 35 % | 100 % | unverified |
| Academic City | 20 | 10 | 77 % | 77 % | 100 % | unverified |
| Springs 7 | 20 | 14 | 94 % | 68 % | 99 % | unverified |
| Al Fahidi | 20 | 11 | 66 % | 45 % | 99 % | unverified |
| Enkhali | 20 | 0 | none | none | 100 % | unverified |
| Villa Lantana 1 | 20 | 15 | 8 % | 5 % | 98 % | unverified |
| Maple 1 | 19 | 7 | 18 % | 0 % | 100 % | unverified |
| Up Town Motor City | 19 | 15 | 49 % | 32 % | 96 % | unverified |
| Block 5G | 19 | 15 | 56 % | 39 % | 99 % | unverified |
| Wadi Al Safa 5 | 19 | 9 | 43 % | 30 % | 100 % | unverified |
| Muhaisanah 3 | 18 | 14 | 45 % | 31 % | 100 % | unverified |
| The Aldea | 18 | 18 | 3 % | 4 % | 100 % | unverified |
| Al Nahda | 18 | 8 | 100 % | 81 % | 100 % | unverified |
| Rukan | 18 | 12 | 8 % | 5 % | 100 % | unverified |
| Umm Hurair 2 | 18 | 10 | 66 % | 28 % | 99 % | unverified |
| Al Hebiah 4 | 18 | 13 | 5 % | 2 % | 99 % | unverified |
| Al Murar | 18 | 14 | 97 % | 22 % | 100 % | unverified |
| Lehbab 1 | 18 | 9 | 51 % | 48 % | 100 % | unverified |
| Rivana | 18 | 16 | 70 % | 39 % | 100 % | unverified |
| Jumeirah Islands | 18 | 17 | 66 % | 9 % | 100 % | unverified |
| Zabeel | 18 | 9 | 0 % | 0 % | 100 % | unverified |
| Serena | 18 | 14 | 27 % | 9 % | 100 % | unverified |
| Al Hebiah 5 | 18 | 16 | 0 % | 0 % | 100 % | unverified |
| Springs 15 | 18 | 11 | 47 % | 36 % | 100 % | unverified |
| Me’aisem 1 | 17 | 6 | 95 % | 29 % | 100 % | unverified |
| Living Legends | 17 | 8 | 0 % | 0 % | 100 % | unverified |
| Dubai International Airport | 17 | 3 | 33 % | 20 % | 98 % | unverified |
| The Oasis | 17 | 8 | 70 % | 59 % | 100 % | unverified |
| District 7, Jumeirah Village Triangle | 17 | 14 | 50 % | 42 % | 100 % | unverified |
| Sheikh Zayed Road | 16 | 8 | 67 % | 65 % | 100 % | unverified |
| Sienna Lake | 16 | 13 | 13 % | 13 % | 100 % | unverified |
| Al Mizhar 1 | 16 | 10 | 22 % | 16 % | 100 % | unverified |
| Al Twar | 16 | 8 | 64 % | 36 % | 99 % | unverified |
| Al Barari | 16 | 2 | 0 % | 0 % | 100 % | unverified |
| Burj Khalifa | 16 | 9 | 76 % | 53 % | 99 % | unverified |
| Remraam 1 | 16 | 8 | 29 % | 31 % | 96 % | unverified |
| Hacienda | 16 | 14 | 15 % | 17 % | 100 % | unverified |
| Al Qusais Ind 1 | 16 | 5 | 96 % | 67 % | 100 % | unverified |
| Al Qusais Industrial 2 | 16 | 2 | 85 % | 75 % | 100 % | unverified |
| Muhaisnah 3 | 16 | 10 | 32 % | 37 % | 100 % | unverified |
| Al Qusais Industrial 2 | 15 | 8 | 62 % | 43 % | 100 % | unverified |
| Mira 2 | 15 | 12 | 48 % | 52 % | 100 % | unverified |
| Me'aisem 2 | 15 | 8 | 68 % | 52 % | 99 % | unverified |
| Trade Centre | 15 | 8 | 67 % | 51 % | 99 % | unverified |
| The Valley | 15 | 4 | 97 % | 0 % | 100 % | unverified |
| Al Qusais Industrial 4 | 14 | 7 | 72 % | 53 % | 100 % | unverified |
| Al Sufouh | 14 | 8 | 50 % | 23 % | 100 % | unverified |
| Al Qusais Industrial Area | 14 | 6 | 77 % | 52 % | 100 % | unverified |
| Al Qusais Industrial 3 | 14 | 6 | 97 % | 77 % | 98 % | unverified |
| Estella Village | 14 | 11 | 43 % | 27 % | 99 % | unverified |
| Al Waha Villas | 14 | 9 | 36 % | 22 % | 100 % | unverified |
| Al Dhagaya | 14 | 9 | 95 % | 48 % | 100 % | unverified |
| Falcon City of Wonders 1 | 14 | 9 | 39 % | 34 % | 100 % | unverified |
| Eden | 14 | 6 | 32 % | 27 % | 100 % | unverified |
| Al Hebiah 2 | 14 | 5 | 10 % | 46 % | 100 % | unverified |
| Nakhlat Jabal Ali | 14 | 2 | 100 % | 0 % | 100 % | unverified |
| The Layan Community | 13 | 11 | 30 % | 14 % | 100 % | unverified |
| Al Hebiah 6 | 13 | 11 | 20 % | 15 % | 100 % | unverified |
| Morocco Cluster | 13 | 11 | 17 % | 5 % | 100 % | unverified |
| Motor City | 13 | 9 | 0 % | 12 % | 95 % | unverified |
| City of Arabia | 13 | 12 | 0 % | 0 % | 100 % | unverified |
| Dubai Studio City | 13 | 9 | 38 % | 26 % | 98 % | unverified |
| Mira 3 | 13 | 7 | 4 % | 51 % | 100 % | unverified |
| Deema 4 | 13 | 10 | 61 % | 45 % | 100 % | unverified |
| Ras Al Khor | 13 | 6 | 74 % | 46 % | 100 % | unverified |
| Sanctuary Falls | 13 | 7 | 5 % | 1 % | 100 % | unverified |
| Falcon City of Wonders | 12 | 10 | 7 % | 5 % | 100 % | unverified |
| Remraam 4 | 12 | 5 | 0 % | 0 % | 100 % | unverified |
| Riggat Al Buteen | 12 | 8 | 70 % | 21 % | 100 % | unverified |
| Al Ras | 12 | 6 | 98 % | 58 % | 100 % | unverified |
| Springs 2 | 12 | 10 | 73 % | 23 % | 100 % | unverified |
| Rahat | 11 | 10 | 0 % | 27 % | 100 % | unverified |
| Naif | 11 | 8 | 89 % | 21 % | 99 % | unverified |
| Dubai Sustainable City | 11 | 7 | 0 % | 0 % | 100 % | unverified |
| Azalea | 11 | 7 | 27 % | 32 % | 100 % | unverified |
| Trade Centre 1 | 11 | 7 | 29 % | 24 % | 100 % | unverified |
| Al Yalayis 1 | 11 | 1 | 0 % | 100 % | 100 % | unverified |
| Orange Lake | 10 | 6 | 52 % | 14 % | 100 % | unverified |
| Central District | 10 | 6 | 35 % | 0 % | 94 % | unverified |
| Bur Dubai | 10 | 6 | 38 % | 17 % | 100 % | unverified |
| Greece Cluster | 10 | 10 | 15 % | 2 % | 100 % | unverified |
| Venera | 10 | 8 | 41 % | 0 % | 100 % | unverified |
| Mina Bazaar | 10 | 6 | 40 % | 28 % | 100 % | unverified |
| Alma 1 | 9 | 8 | 27 % | 25 % | 100 % | unverified |
| Block 5D | 9 | 8 | 57 % | 50 % | 100 % | unverified |
| Orange Grove | 9 | 8 | 30 % | 41 % | 99 % | unverified |
| Sienna Views | 9 | 8 | 16 % | 16 % | 100 % | unverified |
| Meadows 2 | 9 | 9 | 49 % | 59 % | 100 % | unverified |
| Carmen Village North | 9 | 8 | 27 % | 18 % | 98 % | unverified |
| Velora 2 | 9 | 3 | 56 % | 0 % | 100 % | unverified |
| Maple 2 | 9 | 8 | 19 % | 0 % | 100 % | unverified |
| Al Twar 2 | 9 | 4 | 61 % | 58 % | 100 % | unverified |
| Al Hebiah 1 | 9 | 6 | 97 % | 93 % | 100 % | unverified |
| Springs 6 | 9 | 9 | 74 % | 80 % | 100 % | unverified |
| Greenwoods | 9 | 8 | 17 % | 22 % | 99 % | unverified |
| Jumeirah Bay | 9 | 6 | 0 % | 13 % | 100 % | unverified |
| Mirador | 8 | 8 | 25 % | 13 % | 100 % | unverified |
| Al Thanyah 3 | 8 | 2 | 27 % | 0 % | 99 % | unverified |
| Downtown Dubai | 8 | 4 | 93 % | 80 % | 98 % | unverified |
| Persia Cluster | 8 | 8 | 26 % | 14 % | 100 % | unverified |
| Nara | 8 | 5 | 33 % | 22 % | 100 % | unverified |
| Mira | 8 | 8 | 4 % | 15 % | 100 % | unverified |
| Maple 3 | 8 | 5 | 0 % | 0 % | 100 % | unverified |
| Al Sabkha | 8 | 5 | 100 % | 26 % | 100 % | unverified |
| Warsan 1 | 8 | 5 | 75 % | 4 % | 97 % | unverified |
| Lime Tree Valley | 8 | 5 | 80 % | 100 % | 100 % | unverified |
| Al Reem 2 | 7 | 6 | 30 % | 26 % | 100 % | unverified |
| Savannah | 7 | 6 | 42 % | 29 % | 100 % | unverified |
| Block 8D | 7 | 5 | 6 % | 0 % | 100 % | unverified |
| Olive Point | 7 | 5 | 34 % | 2 % | 100 % | unverified |
| The Meadows | 7 | 5 | 74 % | 70 % | 100 % | unverified |
| Dubai Lifestyle City | 7 | 5 | 6 % | 6 % | 100 % | unverified |
| Ghadeer | 7 | 5 | 62 % | 64 % | 99 % | unverified |
| Wadi Al Safa 7 | 7 | 5 | 19 % | 0 % | 100 % | unverified |
| Terra Nova | 7 | 5 | 43 % | 30 % | 100 % | unverified |
| Naif | 6 | 5 | 100 % | 8 % | 100 % | unverified |
| Palmera 3 | 6 | 4 | 63 % | 63 % | 100 % | unverified |
| Camelia I | 6 | 6 | 5 % | 0 % | 100 % | unverified |
| Wildflower | 6 | 5 | 28 % | 85 % | 100 % | unverified |
| Samara | 6 | 6 | 15 % | 31 % | 100 % | unverified |
| Talia | 6 | 5 | 33 % | 22 % | 100 % | unverified |
| Hattan 1 | 6 | 6 | 41 % | 36 % | 100 % | unverified |
| Hills View | 6 | 4 | 0 % | 0 % | 100 % | unverified |
| Alma 2 | 6 | 5 | 53 % | 32 % | 100 % | unverified |
| Silver Springs | 6 | 6 | 21 % | 32 % | 100 % | unverified |
| Jebel Ali Show Village | 6 | 0 | 100 % | 0 % | 100 % | unverified |
| Al Mahra | 6 | 5 | 21 % | 6 % | 100 % | unverified |
| Whitefield | 5 | 4 | 30 % | 49 % | 100 % | unverified |
| Al Reem 3 | 5 | 4 | 63 % | 58 % | 100 % | unverified |
| Deira | 5 | 5 | 98 % | 30 % | 100 % | unverified |
| Grayteesah | 5 | 2 | 0 % | 0 % | 100 % | unverified |
| Velora | 5 | 4 | 0 % | 0 % | 100 % | unverified |

## Towers of Sheikh Zayed Road, map against photos

Compared with drive photos of 2022 and 2023 and older photos of single towers.

- City Tower 1 is 363 m in the map. The photos show about 95 m (estimated).
- Marina Plaza is 110 m in the map. Two photos show about 165 m (estimated).
- Business Central Towers: the map has one of the two towers. The second is placed as its mirror image on the same block (estimated).
- Arcades and showrooms near the Business Bay stretch have heights of 16 to 22 m read from photos (estimated).
- Many garages and annexes have no height in the map and got one from their neighbours. Such houses above 45 m are now low in the whole city. The new height is a guess too.
- Ariyana Tower and Bunyan Tower: 135 m and 93 m in the map, 140 m and 104 m measured from a photo. The map is kept.
