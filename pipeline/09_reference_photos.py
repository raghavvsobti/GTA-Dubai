"""Reference photos of Dubai for look development. Image files stay in the cache, never in the repo.

  python 09_reference_photos.py meta      find every photo and write data/reference/photos.csv
  python 09_reference_photos.py fetch 900 fetch photos for up to 900 seconds
  python 09_reference_photos.py measure   measure colours, write data/reference/palette.json

Sources: Google Landmarks Dataset v2 (Wikimedia Commons photos) and Open Images V4 (Flickr CC BY photos).
"""
import bisect, collections, csv, io, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
import concurrent.futures as cf
from config import CACHE, ROOT

GL, OI = CACHE / "glr", CACHE / "oi"; IMG = CACHE / "photos"; OUT = ROOT / "data" / "reference"
for d in (GL, OI, IMG, OUT): d.mkdir(parents=True, exist_ok=True)
S3 = "https://s3.amazonaws.com/google-landmark/"; OIM = "https://storage.googleapis.com/openimages/2018_04/image_ids_and_rotation.csv"
OIF = "https://s3.amazonaws.com/open-images-dataset/"
csv.field_size_limit(1 << 24)

# Commons categories in the emirate, checked by hand. A name match alone is not enough: "Infinity Bridge" is in England, "Union House" in Illinois.
LABELS = """23 Marina|Al Ahmadiya School|Al Bastakiya|Al Garhoud Bridge|Al Mamzar|Al Nahda, Dubai|Al Quoz|Al Qusais|Al Ras|Al Rigga|Al Warqaa|Almas Tower|
Ahmed Abdul Rahim Al Attar Tower|Atlantis The Palm|Bollywood Parks Dubai|Burj Al Arab|Burj Khalifa|Cayan Tower, Dubai|Downtown Dubai|Dubai Autodrome|Dubai Creek|
Dubai Gold Souq|Dubai International Airport|Dubai International Cricket Stadium|Dubai Internet City|Dubai Marina|Dubai Miracle Garden|Dubai Museum|Dubai Opera|
Dubai Sports City|Dubai Tower|Dubai World Trade Centre|Dubai Zoo|Dubailand|Elite Residence|Emirates Towers|Floating Bridge, Dubai|HHHR Tower|Hatta|Hatta Dam|
Ibn Battuta Mall|Jebel Ali|Jumeirah Beach|Jumeirah Beach Hotel|Jumeirah Beach Residence|Jumeirah Lake Towers|Jumeirah Mosque|Madinat Jumeirah|Mall of the Emirates|
Marina 101|Mirdif City Centre|Motiongate|Muhaisnah|Mushrif Park|Nad Al Sheba Racecourse|Ocean Heights|One Business Bay|Palm Deira|Palm Jumeirah|Palm Jumeirah Monorail|
Park Place (Dubai)|Princess Tower|Salsali Private Museum|Sama Tower|Sheikh Saeed Al Maktoum House|Sheikh Zayed Road|Ski Dubai|Sulafa Tower|The Address Downtown Dubai|
The Dubai Fountain|The Dubai Mall|Wild Wadi Water Park|World Trade Centre Residence""".replace("\n", "").split("|")
TITLE = re.compile(r"\bdubai\b|burj.?khalifa|burj.?al.?arab|sheikh.?zayed.?r(oa)?d|\bjumeirah?\b|\bbur dubai\b|\bdeira\b", re.I)
NOT = re.compile(r"abu.?dhabi|sharjah|madeira|abu dubai|trophy|newmarket|doubay|\bajman\b|jumeirah.*(london|frankfurt|bali|maldives|shanghai|etihad)", re.I)

def download(url, path):
    if path.exists(): return path
    print("get", url); t = path.with_suffix(".part")
    with urllib.request.urlopen(url, timeout=60) as r, open(t, "wb") as f:
        while b := r.read(1 << 20): f.write(b)
    t.rename(path); return path

def meta():
    for f in ("train_label_to_category.csv", "train.csv", "train_attribution.csv", "index_label_to_category.csv", "index_image_to_landmark.csv"): download(S3 + "metadata/" + f, GL / f)
    names = lambda f: {r[0]: urllib.parse.unquote(r[1].split("Category:")[-1]).replace("_", " ") for r in csv.reader(open(GL / f, encoding="utf8")) if r[0] != "landmark_id"}
    cat = names("train_label_to_category.csv"); want = set(LABELS); keep = {k for k, v in cat.items() if v in want}
    print("labels matched", len(keep), "of", len(want), "missing", sorted(want - {cat[k] for k in keep}))
    ids, lab = [], {}
    for r in csv.reader(open(GL / "train.csv", encoding="utf8")):
        if r[0] == "id": continue
        ids.append(r[0]); lab[r[0]] = r[2]
    ids.sort(); (GL / "ids.txt").write_text("\n".join(ids))
    rows, byl, byt = [], 0, 0
    for r in csv.reader(open(GL / "train_attribution.csv", encoding="utf8")):
        if r[0] == "id" or len(r) < 5: continue
        a = lab.get(r[0]) in keep; t = not a and TITLE.search(r[4]) and not NOT.search(r[4])
        if a or t: rows.append(["gldv2", r[0], r[4].removeprefix("File:"), r[2], r[3], r[1], cat.get(lab.get(r[0]), "")]); byl += bool(a); byt += bool(t)
    ic = names("index_label_to_category.csv"); ik = {k for k, v in ic.items() if v in want}; idx = sum(r[1] in ik for r in csv.reader(open(GL / "index_image_to_landmark.csv")))
    hits = OI / "hits.csv"
    if not hits.exists():
        with urllib.request.urlopen(OIM, timeout=60) as r, open(hits, "wb") as f:
            for i, l in enumerate(r):
                if not i or TITLE.search(l.decode("utf8", "replace")): f.write(l)
    seen = set(); no = 0
    for d in csv.DictReader(open(hits, encoding="utf8", errors="replace")):
        if TITLE.search(d["Title"] or "") and not NOT.search(d["Title"]) and d["ImageID"] not in seen:
            seen.add(d["ImageID"]); rows.append(["openimages", d["ImageID"], d["Title"], d["Author"], d["License"], d["OriginalLandingURL"], d["Subset"]]); no += 1
    write(rows); s = dict(gldv2_by_label=byl, gldv2_by_title=byt, openimages_by_title=no, listed=len(rows), gldv2_index_without_licence_data=idx)
    (OUT / "counts.json").write_text(json.dumps(s, indent=1)); print(s)

def write(rows):
    with open(OUT / "photos.csv", "w", newline="", encoding="utf8") as f:
        w = csv.writer(f); w.writerow(["dataset", "id", "title", "author", "licence", "source_url", "label"]); w.writerows(rows)
def load(): return list(csv.DictReader(open(OUT / "photos.csv", encoding="utf8")))

def ranged(url, a, n):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"Range": f"bytes={a}-{a + n - 1}"}), timeout=30) as r: return r.read(), int(r.headers["Content-Range"].split("/")[1])
        except urllib.error.HTTPError as e:
            if e.code in (403, 404, 416): raise
        except OSError: time.sleep(1 + k)
    raise OSError(url)
def heads(b, base):
    o = 0; out = []
    while o + 512 <= len(b):
        if b[o + 257:o + 262] == b"ustar":
            n = int(b[o + 124:o + 135].strip(b"\0 ") or b"0", 8); out.append((b[o:o + 100].rstrip(b"\0").decode("ascii", "replace").split("/")[-1][:16], base + o, n)); o += 512 + (n + 511) // 512 * 512
        else: o += 512
    return out

class Tars:
    """Members are sorted by id and spread evenly over 500 archives, so rank gives a close first guess."""
    def __init__(self): self.ids = (GL / "ids.txt").read_text().split("\n"); self.first = {}
    def head(self, t):
        if t not in self.first:
            b, size = ranged(f"{S3}train/images_{t:03d}.tar", 0, 512); self.first[t] = (heads(b, 0)[0][0], size)
        return self.first[t]
    def get(self, i):
        r = bisect.bisect_left(self.ids, i); t = min(499, r * 500 // len(self.ids))
        while t and self.head(t)[0] > i: t -= 1
        while t < 499 and self.head(t + 1)[0] <= i: t += 1
        f, size = self.head(t); r0 = bisect.bisect_left(self.ids, f); r1 = bisect.bisect_left(self.ids, self.head(t + 1)[0]) if t < 499 else len(self.ids)
        u = f"{S3}train/images_{t:03d}.tar"; avg = size / max(1, r1 - r0); pos = int((r - r0) * avg); lo, hi = 0, size
        for _ in range(12):
            pos = max(lo, min(hi - 512, pos)) // 512 * 512; b, _s = ranged(u, pos, 460_000); h = heads(b, pos)
            if not h: pos = max(lo, pos - 300_000); continue
            for n, o, z in h:
                if n == i:
                    a = o - pos + 512; return b[a:a + z] if a + z <= len(b) else ranged(u, o + 512, z)[0]
            j = bisect.bisect_left(self.ids, h[0][0])
            if h[0][0] < i: lo = h[0][1]
            else: hi = h[0][1]
            if h[0][0] < i < h[-1][0]: return None
            pos = h[0][1] + int((r - j) * avg) - (120_000 if r < j else 20_000)
        return None

def fetch(limit):
    rows = load(); keep = {f"{d['dataset']}_{d['id']}.jpg" for d in rows}
    for p in IMG.glob("*.jpg"):
        if p.name not in keep: p.unlink()
    tar = Tars(); t0 = time.time(); st = collections.Counter()
    def one(d):
        p = IMG / f"{d['dataset']}_{d['id']}.jpg"
        if p.exists(): return "have"
        if time.time() - t0 > limit: return "not_reached"
        try: b = tar.get(d["id"]) if d["dataset"] == "gldv2" else urllib.request.urlopen(f"{OIF}{d['label']}/{d['id']}.jpg", timeout=30).read()
        except urllib.error.HTTPError as e: return f"http_{e.code}_{d['dataset']}"
        except OSError: return "error"
        if not b or b[:2] != b"\xff\xd8": return "missing"
        p.write_bytes(b); st["bytes"] += len(b); return "new"
    with cf.ThreadPoolExecutor(12) as ex:
        for k in ex.map(one, rows): st[k] += 1
    c = json.loads((OUT / "counts.json").read_text()); c["fetched_gldv2"] = len(list(IMG.glob("gldv2_*.jpg"))); c["fetched_openimages"] = len(list(IMG.glob("openimages_*.jpg"))); c["fetched"] = c["fetched_gldv2"] + c["fetched_openimages"]
    (OUT / "counts.json").write_text(json.dumps(c, indent=1)); print(dict(st), round(time.time() - t0), "s", c)

def measure():
    """Camera pictures are not calibrated, so photos give hues, ratios and clusters. Absolute albedo comes from Sentinel-2."""
    import pickle, numpy as np
    from PIL import Image
    from scipy import ndimage as ndi
    from scipy.cluster.vq import kmeans2
    from config import BUILD
    lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    r3 = lambda a: [round(float(v), 3) for v in np.ravel(a)]
    sky = {k: [] for k in ("day_clear", "day_hazy", "low_sun", "night")}; ratio = []; asph = []; fac = []; haze = []; used = 0
    built = re.compile(r"Marina|Downtown|Rigga|Qusais|Al Ras|Quoz|Nahda|Mamzar|Tower|Zayed|Bastak|Residence|Heights|Creek|Karama|Khalifa|Lake", re.I)
    for d in load():
        p = IMG / f"{d['dataset']}_{d['id']}.jpg"
        if not p.exists(): continue
        try: im = Image.open(p).convert("RGB")
        except OSError: continue
        im.thumbnail((400, 400), Image.BOX); a = np.asarray(im, np.float32) / 255; h, w = a.shape[:2]; mx, mn = a.max(2), a.min(2); sat = (mx - mn) / (mx + 1e-4); g = a.mean(2); used += 1
        ed = np.hypot(ndi.sobel(g, 0), ndi.sobel(g, 1)); smooth = ndi.binary_opening(ed < .12, iterations=2)
        lab, _ = ndi.label(smooth); top = np.bincount(lab[:3].ravel(), minlength=2); top[0] = 0; k = top.argmax(); s = lab == k
        top_ok = top[k] > 1.5 * w and s.mean() > .10; blue = a[..., 2] - a[..., 0]
        if top_ok:
            run = np.cumprod(s, 0).astype(bool); depth = run.sum(0); t = a[:max(4, h // 14)][run[:max(4, h // 14)]]; T = np.median(t, 0)
            cols = depth > h * .18
            if cols.mean() > .25:
                hz = np.array([a[max(0, int(q) - 9):max(1, int(q) - 3), i].mean(0) for i, q in enumerate(depth) if cols[i]]); Z = np.median(hz, 0); L = T.mean()
                if L < .16: sky["night"].append((T, Z))
                elif T[2] - T[0] > .16 and L > .35: sky["day_clear"].append((T, Z)); haze.append(float(np.ptp(Z) / (np.ptp(T) + .01)))
                elif L > .5 and abs(T[2] - T[0]) < .10: sky["day_hazy"].append((T, Z))
                elif Z[0] - Z[2] > .12 and L > .16: sky["low_sun"].append((T, Z))
        # Road pictures: a wide, smooth, grey lower half with thin bright marks
        lo = slice(int(h * .58), int(h * .95)); q = (sat[lo] < .16) & (g[lo] > .15) & (g[lo] < .72)
        if q.mean() > .62 and top_ok:
            m = float(np.median(g[lo][q])); th = ndi.white_tophat(g[lo], size=(9, 9)); pt = (th > .14) & (sat[lo] < .14); pt &= g[lo] > m * 1.25
            if .002 < pt.mean() < .08:
                A = lin(np.median(a[lo][q & ~pt], 0)); P = lin(np.percentile(a[lo][pt], 75, 0)); ratio.append(float(P.mean() / A.mean())); asph.append(A / A.mean())
        if top_ok and built.search(d["label"]) and sky["day_clear"] and g.mean() > .3:
            m = ~s & (mx > .2) & (blue < .25) & (a[..., 1] < np.maximum(a[..., 0], a[..., 2]) + .02); m[int(h * .72):] = False; m[:int(h * .15)] = False; y, x = np.nonzero(m)
            if len(y) > 800: i = np.random.default_rng(len(fac)).choice(len(y), 300); fac.append(a[y[i], x[i]])
    med = lambda k, i: r3(np.median([v[i] for v in sky[k]], 0)) if sky[k] else None
    F = np.concatenate(fac); rng = np.random.default_rng(1); F = F[rng.choice(len(F), min(60000, len(F)), False)]; C, l = kmeans2(F.astype(float), 9, seed=4, minit="++", iter=40); n = np.bincount(l, minlength=9); o = np.argsort(-n)
    pal = dict(units="sRGB 0 to 1 unless a key says linear", photos_measured=used,
        note="The photo files carry no EXIF, so the sun height is not known. Sky groups are sorted by colour, not by clock.",
        sky={k: dict(photos=len(v), top=med(k, 0), horizon=med(k, 1)) for k, v in sky.items()}, horizon_to_top_saturation=round(float(np.median(haze)), 3),
        road=dict(photos=len(ratio), paint_to_asphalt_linear=round(float(np.median(ratio)), 2), quartiles=r3(np.percentile(ratio, [25, 75])), asphalt_tint_linear=r3(np.median(asph, 0))),
        facades=dict(photos=len(fac), clusters=[dict(srgb=r3(C[i]), share=round(float(n[i] / n.sum()), 3)) for i in o]))
    s2 = CACHE / "s2" / "rgb.npy"
    if s2.exists():
        X0, Y1 = -66000, 15000; raw = np.load(s2, mmap_mode="r"); net = pickle.load(open(BUILD / "net.pkl", "rb")); road = []
        for e in net["E"]:
            if e["c"] == 0 and len(e["P"]) > 1:
                P = np.asarray(e["P"], float)
                for a, b in zip(P[:-1], P[1:]):
                    for t in np.arange(0, 1, max(.05, 60 / (np.hypot(*(b - a)) + 1))): q = a + (b - a) * t; road.append(q)
        road = np.array(road); c, r = ((road[:, 0] - X0) / 10).astype(int), ((Y1 - road[:, 1]) / 10).astype(int); v = raw[np.clip(r, 0, raw.shape[0] - 1), np.clip(c, 0, raw.shape[1] - 1)] * 1e-4; v = v[v.min(1) > 0]; lum = v.mean(1); v = v[lum < np.percentile(lum, 35)]
        at = lambda x, y, k=60: np.median(raw[int((Y1 - y) / 10) - k:int((Y1 - y) / 10) + k, int((x - X0) / 10) - k:int((x - X0) / 10) + k].reshape(-1, 3), 0) * 1e-4
        pal["reflectance_linear"] = dict(source="Contains modified Copernicus Sentinel data 2026", asphalt_motorway=r3(np.median(v, 0)), samples=len(v), sand_pale=r3(at(-20000, -40000)), sand_inland=r3(at(10000, -30000)), sand_red=r3(at(42000, -30000)), gravel_hatta=r3(at(80000, -48000)), sea=r3(at(-15000, 3000)))
    (OUT / "palette.json").write_text(json.dumps(pal, indent=1)); print(json.dumps(pal))

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "meta"
    if cmd == "meta": meta()
    elif cmd == "fetch": fetch(float(sys.argv[2]) if len(sys.argv) > 2 else 900)
    elif cmd == "measure":
        measure()
