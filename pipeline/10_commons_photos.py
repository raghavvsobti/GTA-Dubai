"""Reference photos of Dubai from Wikimedia Commons. Image files stay in the cache, never in the repo.

  python 10_commons_photos.py crawl 900   walk the Dubai categories, write data/reference/commons.csv
  python 10_commons_photos.py fetch 900   fetch pictures, 960 pixels wide, for up to 900 seconds

One request at a time, with pauses. It waits as long as the server asks and it continues where it stopped.
"""
import collections, csv, html, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from config import CACHE, ROOT

DIR = CACHE / "commons"; IMG = CACHE / "photos"; OUT = ROOT / "data" / "reference"; STATE = DIR / "state.json"
for d in (DIR, IMG, OUT): d.mkdir(parents=True, exist_ok=True)
API = "https://commons.wikimedia.org/w/api.php"; UA = {"User-Agent": "ReferencePhotoCatalogue/1.0 (offline research script) python-urllib/3"}
# Roads first, then the city around them.
ROOTS = ["Roads in Dubai", "Streets in Dubai", "Sheikh Zayed Road", "Road signs in Dubai", "Road signs in the United Arab Emirates", "Traffic in Dubai", "Bridges in Dubai", "Tunnels in Dubai", "Road transport in Dubai",
    "Buses in Dubai", "Taxis in Dubai", "Automobiles in Dubai", "Dubai Metro", "Dubai Tram", "Interchanges in Dubai", "Parking in Dubai", "Petrol stations in Dubai", "Filling stations in the United Arab Emirates", "Al Karama, Dubai",
    "Communities of Dubai", "Neighborhoods of Dubai", "Skylines of Dubai", "Buildings in Dubai", "Mosques in Dubai", "Hatta", "Aerial photographs of Dubai", "Nature of Dubai", "Dubai by night", "Dubai"]
SKIP = re.compile(r"people|person|\bmaps?\b|logo|coats? of arms|flag|video|audio|sport|tennis|football|cricket|golf|racing|event|conference|exhibition|expo 2020|museum collection|food|animal|aircraft|airlines|interior|portrait|stamps|coins|history|18\d\d|19\d\d|births|deaths|companies|organi[sz]ations|politic|sheikh (mohammed|hamdan|rashid)|airbus|boeing|\bships?\b|yacht|fashion|music|concert", re.I)
last = [0.0]

def get(url, pause):
    for k in range(12):
        w = last[0] + pause - time.time()
        if w > 0: time.sleep(w)
        last[0] = time.time()
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504): raise
            time.sleep(min(300, max(float(e.headers.get("Retry-After") or 0) + 1, 3 * (k + 1))))
        except OSError: time.sleep(5)
    raise OSError("no answer after 12 tries")

def ask(**q): return json.loads(get(API + "?" + urllib.parse.urlencode(dict(q, format="json", formatversion=2, maxlag=5)), 4))
def text(m, k): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", (m.get(k) or {}).get("value", "")))).strip()

def crawl(limit):
    st = json.loads(STATE.read_text()) if STATE.exists() else dict(todo=[[r, 0, None] for r in ROOTS], seen=ROOTS[:], files={}); t0 = time.time(); seen = set(st["seen"]); F = st["files"]
    while st["todo"] and time.time() - t0 < limit:
        cat, depth, cont = st["todo"][0]
        q = dict(action="query", generator="categorymembers", gcmtitle="Category:" + cat, gcmtype="file|subcat", gcmlimit=100, prop="imageinfo", iiprop="url|size|mime|extmetadata", iiurlwidth=960, iiextmetadatafilter="Artist|LicenseShortName|DateTimeOriginal|GPSLatitude|GPSLongitude")
        r = ask(**q, **(cont or {}))
        if "error" in r: time.sleep(5); continue
        for p in r.get("query", {}).get("pages", []):
            if p["ns"] == 14:
                n = p["title"].split(":", 1)[1]
                if n not in seen and not SKIP.search(n) and depth < 4: seen.add(n); st["todo"].append([n, depth + 1, None])
            elif p.get("imageinfo") and str(p["pageid"]) not in F:
                i = p["imageinfo"][0]; m = i.get("extmetadata", {})
                if i.get("mime") == "image/jpeg" and min(i["width"], i["height"]) >= 600: F[str(p["pageid"])] = [p["title"].removeprefix("File:"), text(m, "Artist")[:120], text(m, "LicenseShortName"), i["descriptionurl"], cat, i.get("thumburl") or i["url"], text(m, "DateTimeOriginal")[:20], text(m, "GPSLatitude")[:10], text(m, "GPSLongitude")[:10]]
        if "continue" in r: st["todo"][0][2] = r["continue"]
        else: st["todo"].pop(0)
        st["seen"] = sorted(seen); STATE.write_text(json.dumps(st))
    with open(OUT / "commons.csv", "w", newline="", encoding="utf8") as f:
        w = csv.writer(f); w.writerow(["id", "title", "author", "licence", "source_url", "category", "taken", "lat", "lon"])
        for k, v in F.items(): w.writerow([k, *v[:5], *v[6:]])
    print("categories left", len(st["todo"]), "photos", len(F), "licences", collections.Counter(v[2] for v in F.values()).most_common(6))

def fetch(limit):
    F = json.loads(STATE.read_text())["files"]; t0 = time.time(); n = collections.Counter()
    for k, v in F.items():
        p = IMG / f"commons_{k}.jpg"
        if p.exists(): n["have"] += 1; continue
        if time.time() - t0 > limit: n["not_reached"] += 1; continue
        try: b = get(v[5].replace("//thumb.wikimedia.org/", "//upload.wikimedia.org/").split("?")[0], 3)  # both hosts serve the same small versions
        except (urllib.error.HTTPError, OSError) as e: n[f"failed {getattr(e, 'code', '')}"] += 1; continue
        if b[:2] == b"\xff\xd8": p.write_bytes(b); n["new"] += 1
    print(dict(n))

if __name__ == "__main__": {"crawl": crawl, "fetch": fetch}[sys.argv[1]](float(sys.argv[2]) if len(sys.argv) > 2 else 900)
