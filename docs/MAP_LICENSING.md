# Map licensing

Checked 24 December 2026. This is an engineering summary. It is not legal advice. Ask a lawyer before you charge money.

## How we checked

The build session could open files on GitHub. It could not open most provider sites, so claims about them come from a search tool that returned text from their pages.

- Opened: we read the source file.
- Excerpt: we read text from the source through search.
- Not confirmed: we found no source. Do not rely on it.

## Decision

We use Overture Maps, OpenStreetMap and AWS Terrain Tiles.

- They let us build, store and ship a 3D world. Commercial use is allowed.
- They work offline because we ship our own files.
- They cost nothing to license.
- OpenStreetMap is the only open source of Dubai lane tags that we use. Overture does not carry lane counts or turn lanes.

We must not copy, trace or measure from Google Maps, Google Earth, Waze, Mapbox, HERE or TomTom. This includes using them to fix one road or one building. That rule protects our data and keeps us free of their terms.

## Providers

### Google Maps Platform

| Question | Finding | Status |
| --- | --- | --- |
| Licence | Proprietary [terms](https://cloud.google.com/maps-platform/terms). | Excerpt |
| Derive a 3D world | No. The terms name creating 3D building models from imagery as a banned example. | Excerpt |
| Own objects on 3D Tiles | Allowed only if the objects are not traced or derived from the tiles. [Policy](https://developers.google.com/maps/documentation/tile/policies) | Excerpt |
| Store or go offline | No bulk download, pre-fetch or storage outside the service. Offline use is barred except where terms allow it. | Excerpt |
| Pricing | 3D Tiles bill per root tileset request. We did not confirm the amount. | Excerpt |
| Dubai 3D coverage | | Not confirmed |

Result: we cannot use it.

### Waze

We did not find Waze terms that allow map export or derived data. Waze map content is proprietary. Status: not confirmed. Result: do not use it.

### OpenStreetMap

| Question | Finding | Status |
| --- | --- | --- |
| Licence | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/odbl-10.txt). We read [this copy](https://raw.githubusercontent.com/spdx/license-list-data/main/text/ODbL-1.0.txt). | Opened |
| Commercial use | Allowed, with the duties below. | Opened |
| Derive, store, offline | Allowed. A derived database that you publish must stay under ODbL. | Opened |
| Attribution | Required. See the [guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines). | Excerpt |
| Lanes in Dubai | Lane tags exist where mappers added them. Coverage is uneven. | Measure in our data |
| Price | Free. | Opened |

### Overture Maps

| Question | Finding | Status |
| --- | --- | --- |
| Licence | The transportation, buildings, base and divisions themes are ODbL. Places uses CDLA Permissive 2.0, Apache 2.0 and CC0 by source. [Source file](https://github.com/OvertureMaps/docs/blob/main/docs/_generated_attribution.mdx) | Opened |
| Commercial use | Allowed by those licences. | Opened |
| Attribution | Overture uses "© OpenStreetMap contributors, Overture Maps Foundation". [Source file](https://github.com/OvertureMaps/docs/blob/main/docs/attribution.mdx) | Opened |
| Lanes | The [segment schema](https://github.com/OvertureMaps/schema/blob/main/schema/transportation/segment.yaml) has width, speed, level and surface fields. It has no lane field. | Opened |
| Updates | [Monthly](https://docs.overturemaps.org/guides/transportation/). | Excerpt |
| Price | Free. | Excerpt |

The transportation theme also lists TomTom as a source, with no separate licence text. The theme as a whole is offered under ODbL.

### Mapbox

| Question | Finding | Status |
| --- | --- | --- |
| Offline | Offline tiles must come from Mapbox servers. They cannot be bundled or redistributed. The default limit is 6,000 tiles per user. [Docs](https://docs.mapbox.com/android/maps/guides/offline/concepts/) | Excerpt |
| Derive a 3D world | We did not see the clause in the general terms. | Not confirmed |
| Pricing | Web maps are free to 50,000 loads a month, then USD 5 per 1,000. [Pricing](https://www.mapbox.com/pricing) Another page says 5,000. | Excerpt, conflict |
| Dubai lanes | | Not confirmed |

Result: do not use it. The offline rule alone breaks our design.

### HERE

The SDK supports [offline regions](https://docs.here.com/here-sdk/docs/android-offline-maps) (excerpt). We did not confirm the terms on derived data, the price, or lane data for Dubai. Result: do not use it without a written contract.

### TomTom

| Question | Finding | Status |
| --- | --- | --- |
| Store | Banned by default, apart from short client caching that follows response headers. [Terms](https://developer.tomtom.com/terms-and-conditions) | Excerpt |
| Derive | The terms bar derivative works and secondary databases. | Excerpt |
| Offline | The iOS SDK offers it on request. [Docs](https://developer.tomtom.com/navigation/ios/guides/offline/offline-map-display) | Excerpt |
| Price and Dubai lanes | | Not confirmed |

Result: do not use it.

### MapLibre, Valhalla, GraphHopper and OpenRouteService

These are software. The map data they load keeps its own licence.

| Project | Licence | Status |
| --- | --- | --- |
| MapLibre GL JS | [BSD style](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt) | Opened |
| Valhalla | [MIT](https://github.com/valhalla/valhalla/blob/master/COPYING) | Opened |
| GraphHopper | [Apache 2.0](https://github.com/graphhopper/graphhopper/blob/master/LICENSE.txt) | Opened |
| OpenRouteService | [GPL 3.0](https://github.com/GIScience/openrouteservice/blob/main/LICENSE) | Opened |

All four allow commercial use. GPL adds source duties if you distribute the software. The public OpenRouteService API is reported to allow 2,000 directions requests a day. That number is from forum and project posts. Our game routes on its own road graph, so we need none of these services at run time.

### Dubai government data and RTA

| Question | Finding | Status |
| --- | --- | --- |
| Dubai Pulse | Terms vary by dataset. Pages we saw list the licence as "notspecified". [Example](https://www.dubaipulse.gov.ae/data/dewa-general/dewa_shams_dubai-open?organisation=dewa&service=dewa-general) | Excerpt |
| RTA road and signal data | We found no licence text. | Not confirmed |
| Makani, Dubai Municipality | Commercial use only where it serves the public interest. It cannot be sold. Credit is required. [Page](https://www.dm.gov.ae/open-data2/open-data-for-makani/) | Excerpt |
| Bayanat, federal portal | CC BY 4.0. [Page](https://bayanat.ae/en/Copyright) | Excerpt |

Result: do not import Dubai Pulse, RTA or Makani data until each owner confirms the licence in writing. Makani terms also conflict with ODbL share-alike, because ODbL does not let us add limits on use.

### KartaView dashcam pictures

| Question | Finding | Status |
| --- | --- | --- |
| Licence | Pictures are CC BY-SA 4.0. Each contributor keeps the credit. | Excerpt |
| Use in this project | The AI agent that builds the map counts lanes and reads signs by eye. The number goes into the map with a link to the picture. | Our practice |
| Pictures in the game or the repository | None. They stay in the local build cache. | Our practice |
| Credits | `data/reference/drives.csv` holds picture, contributor, licence and link. | Our practice |

A lane count is a fact, not a copy of the picture. Ask the lawyer to confirm this reading before we charge money.

RTA news pages work the same way. We take the fact, such as "Exit 55 has three lanes", and link the page. We copy no RTA data set.

### Satellite imagery

- Sentinel-2 is free for commercial use. Credit it as "Contains modified Copernicus Sentinel data [Year]". [Legal notice](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice) (excerpt). We know its best resolution as 10 metres, which is too coarse for lanes. We did not check that number.
- Google imagery cannot be used for models. See above.
- Esri World Imagery terms are not confirmed. Do not bake it into game textures.

### Elevation

| Source | Licence | Notes | Status |
| --- | --- | --- | --- |
| AWS Terrain Tiles | Credit per source. [File](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) | On land in Dubai the source is SRTM. At sea it is ETOPO1. SRTM is about 30 metres, so it does not show bridges, ramps or kerbs. | Opened |
| Copernicus GLO-30 | Free to the public under its own licence. [Registry](https://registry.opendata.aws/copernicus-dem/) | It is a surface model and includes buildings. We did not read the licence, so the commercial terms are not confirmed. | Registry opened |

The attribution file calls SRTM public domain. It also quotes an old notice that asserts copyright on SRTM products distributed outside the United States. Raise this with the lawyer before we charge money.

### Building datasets

| Dataset | Licence | Status |
| --- | --- | --- |
| Overture buildings | ODbL for the theme | Opened |
| Microsoft building footprints | [CDLA Permissive 2.0](https://github.com/microsoft/GlobalMLBuildingFootprints) today. Overture still lists it as ODbL. | Opened |
| Google Open Buildings | CC BY 4.0, as listed by Overture | Opened |

We take buildings from Overture, so we treat all of them as ODbL. We did not confirm how many Dubai buildings come from each source or have heights.

## ODbL duties for this game

The section numbers refer to ODbL 1.0, which we read in full text form.

### Which parts are which

- Our tiles hold roads, lanes, connections, names and buildings from OpenStreetMap. A program can read the data back out. Treat the tiles and the full road graph as a Derivative Database.
- The picture on the screen, screenshots and videos are Produced Works.
- Whether a baked 3D mesh is a Produced Work is less clear. The [OSMF guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline) asks if the result is meant for extracting the data. It does not cover games. Take the safe view and treat meshes with road or building shapes as part of the database.
- Our code, car models, sounds, missions and interface are not from OpenStreetMap. ODbL does not reach them. Keep them in separate files.
- Our rules file has no map data. It stays separate too.

### What we must do

1. Show a credit (4.3). Put "© OpenStreetMap contributors, Overture Maps Foundation" on the map screen and the loading or credits screen, with a link to openstreetmap.org/copyright. Say that the data is available under ODbL.
2. License the tiles under ODbL (4.4). Put the licence name and its link in the tile folder and in the documentation (4.2).
3. Offer the derived database to everyone who gets the game (4.6). Give either the whole database or a file with all our changes. A written method, such as our pipeline code, can also meet this duty if it covers all the changes and any added content. The offer must be free over the internet.
4. Do not block reuse (4.7). Do not add terms that ban copying the tiles. If a store or a platform wraps the tiles in copy protection, also publish an open copy with no protection.
5. Keep all existing notices (4.2).

Edits we make to roads, lanes or buildings are part of the derived database. We must share them. If we mix in another dataset, its licence must allow release under ODbL.

The simplest way to comply is to publish the finished tiles as a plain download and keep the pipeline public.

### Suggested credits text

> Map data © OpenStreetMap contributors, available under the Open Database License (ODbL). Includes data from the Overture Maps Foundation, Microsoft, Google Open Buildings (CC BY 4.0) and Esri Community Maps contributors (CC BY 4.0). Land cover © ESA WorldCover (CC BY 4.0), contains modified Copernicus Sentinel data (2020). SRTM and GMTED2010 terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.

Remove the names of sources that our tiles do not use. The Overture `sources` column shows which apply.

## What changes when we charge money

- The ODbL duties do not change. We may sell the game, items or subscriptions.
- We still cannot lock the map. Anyone may copy our map tiles and use them in another product.
- Our own code, models and missions are what we sell. Keep them apart from the tiles in the package.
- Store copy protection makes the open copy in duty 4 essential.
- Get a lawyer to review the split between database and Produced Work.
- Recheck hosting plans. Free tiers may ban commercial use.
- ODbL covers data only. It gives no right to brand names, logos, building designs or the RTA, Salik and Dubai Police marks. We did not research UAE rules on those. Get advice before release.
- We did not research UAE rules on publishing map data. Get advice on that too.

## Names of shops and houses

The boards show names from Overture places and Overture buildings. A name in a data set under an open licence is still the name of a business.

- The licence covers the data, not the trade mark. All names and trade marks stay with their owners. The game claims no link to any of them.
- The game shows names in plain letters of its own font. A large chain gets one colour field near its known colour (`data/shop_chains.json`). There is no logo, no copied lettering and no mascot.
- Real names on a street are common in films and games, but the rules differ by country, and the UAE protects trade marks by law. **Ask a lawyer before the game earns money, runs adverts or enters a store.**
- An owner who does not want a name in the game can ask for it. Add the name to `DROP` in `pipeline/17_shops.py` and run the step again.
- The sources of the places we read are Meta, Foursquare, Microsoft, AllThePlaces, Uberall, PinMeTo, OpenTravel and DAC. Foursquare data is under Apache 2.0 and asks for its notice. The credits page needs the line "Places: Overture Maps Foundation, Meta, Microsoft, Foursquare".
