"""The real shops at their real place. Reads the Overture places and building names (cache) and the finished tiles, and writes
  public/world/shops/<tile>.json.gz   the boards of a tile: names, wall, width, trade
  public/world/shops.json.gz          the list the search reads
Run after 05_build_tiles.py and 06_build_index.py. The walls come from the tiles, so each new map build needs this step again.

  17_shops.py            write
  17_shops.py --report   only count, write nothing"""
import collections, difflib, gzip, json, math, re, sys, unicodedata
import numpy as np, pyarrow.parquet as pq, shapely
from config import RAW, ROOT, TILE, WORLD
from geo import to_local

LIMIT, CHAIN_LIMIT = .5, .45          # confidence: below .5 half of the samples were doubles, homes and dead pages
NEAR, FAR = 25, 45                    # metres from the point to its board: farther than NEAR counts as estimated, FAR is the end
SAME = 60                             # like names this close are one shop
CANOPY = 80                           # metres from a petrol station to the canopy that carries its name
CROWD = 4                             # so many rows on one point have no position of their own
UNIT = 5.4                            # width of a shop front, the same as in src/render/facade.ts
SKIP_KIND = {5, 8, 9, 10, 11}         # mosque, car park, landmark model, building site, open roof
ROOMS = ("bakery pharmacy laundry cafeteria supermarket grocery barber ladies tailor textiles phones electronics optics travel typing hardware "
         "perfume jewellery flowers juice grill thali clinic dental books toys shoes bags sweets nuts fish butchery "
         "fruit gym pets agency furniture carpets kitchen cargo clothes linen lighting paints sanitary tyres exchange coffee "
         "music bikes water dining flat1 flat2 flat3 flat4 flat5 flat6 office1 office2 office3 office4 hotel lobby").split()
AR = re.compile("[\u0600-\u06ff]"); OTHER = re.compile("[^\u0000-\u024f\u1e00-\u1eff\u2010-\u2027]")  # the boards show Latin and Arabic letters
LAT = re.compile("[A-Za-z\u00c0-\u017f]")

# Trade by the category of Overture. Second part of a value: the group of the search. A category that is not here has no front.
def table(s): return {k: (r, g) for l in s.strip().splitlines() for r, g, ks in [l.split(None, 2)] for k in ks.split()}
TRADE = table("""
supermarket grocery supermarket warehouse_club_store superstore
grocery grocery grocery_store convenience_store food_and_beverage_store organic_grocery_store specialty_foods_store discount_store
fruit grocery produce_store
butchery grocery butcher_shop
fish grocery fishmonger
nuts grocery health_food_store
dining food restaurant middle_eastern_restaurant pizza_restaurant burger_restaurant italian_restaurant fast_food_restaurant chinese_restaurant asian_restaurant japanese_restaurant filipino_restaurant american_restaurant thai_restaurant mediterranean_restaurant french_restaurant sushi_restaurant mexican_restaurant breakfast_and_brunch_restaurant seafood_restaurant steakhouse bar_and_grill_restaurant buffet_restaurant korean_restaurant vietnamese_restaurant asian_fusion_restaurant greek_restaurant health_food_restaurant diner casual_eatery sandwich_shop food_and_drink african_restaurant european_restaurant russian_restaurant portuguese_restaurant british_restaurant salad_bar fish_and_chips_restaurant theme_restaurant moroccan_restaurant indonesian_restaurant malaysian_restaurant singaporean_restaurant noodles_restaurant dim_sum_restaurant spanish_restaurant ethiopian_restaurant gastropub delicatessen food_court pizza_delivery_service
grill food barbecue_restaurant chicken_restaurant turkish_restaurant lebanese_restaurant arabian_restaurant persian_restaurant doner_kebab_restaurant syrian_restaurant egyptian_restaurant afghani_restaurant iraqi_restaurant kebab_shop shawarma_restaurant falafel_restaurant
thali food indian_restaurant pakistani_restaurant vegetarian_restaurant nepalese_restaurant sri_lankan_restaurant bangladeshi_restaurant south_indian_restaurant
cafeteria food cafeteria
coffee coffee cafe coffee_shop tea_room bubble_tea_shop internet_cafe
juice coffee smoothie_juice_bar
sweets coffee ice_cream_shop dessert_shop chocolatier candy_store frozen_yogurt_shop donut_shop
bakery food bakery cupcake_shop pastry_shop
pharmacy pharmacy pharmacy vitamin_and_supplement_store
laundry laundry laundry_service dry_cleaning laundromat
barber salon barber
ladies salon beauty_salon hair_salon nail_salon skin_care_and_makeup hair_extensions hair_replacement
tailor shop tailor sewing_and_alterations uniform_store bridal_shop
textiles shop fabric_store
phones shop mobile_phone_store
electronics shop electronics_store computer_store camera_and_photography_store audio_visual_equipment_store car_stereo_store video_game_store appliance_store
optics shop eyewear_store optometry
travel shop travel_agent
exchange exchange currency_exchange money_transfer_service
agency bank bank_or_credit_union bank
hardware shop hardware_store home_improvement_store hardware_home_and_garden_store building_supply_store
paints shop paint_store
sanitary shop bathroom_supply_store tile_store
lighting shop lighting_store
perfume shop cosmetics_and_fragrance_store beauty_supply_store perfume_store
jewellery shop jewelry_store watch_store
flowers shop florist flowers_and_gifts_store
toys shop toy_store gift_shop party_supply_store baby_gear_and_nursery_store
books shop bookstore office_supply_store arts_crafts_and_hobby_store printing_service
shoes shop shoe_store
bags shop luggage_store fashion_accessories_store
clothes shop clothing_store womens_clothing_store mens_clothing_store childrens_clothing_store fashion_boutique fashion_and_apparel_store sportswear_store designer_clothing department_store lingerie_store outlet_store swimwear_store
clinic clinic outpatient_care_facility doctors_office general_medicine pediatric_clinic primary_care_or_general_clinic public_health_clinic hospital physical_therapy dermatology vision_or_eye_care_clinic
dental clinic dental_clinic general_dentistry cosmetic_dentistry orthodontics
gym gym gym fitness_studio yoga_studio pilates_studio martial_arts_club
pets shop pet_store aquatic_pet_store pet_groomer veterinarian animal_and_pet_store
furniture shop furniture_store home_goods_store mattress_store antique_store
carpets shop carpet_store
kitchen shop kitchen_supply_store
linen shop linen_store
cargo shop post_office shipping_center courier_and_delivery_service
music shop musical_instrument_store
bikes shop bike_store
tyres motor tire_dealer_and_repair tire_shop auto_parts_store automotive_repair oil_change_station auto_body_shop auto_detailing car_wash auto_customization automotive_service
showroom motor auto_dealer used_auto_dealer motorcycle_dealer
water shop bottled_water_company
fuel fuel gas_station fueling_station
hotel hotel hotel resort service_apartment lodging hostel
mall mall shopping_mall
school school school private_school preschool elementary_school high_school day_care_preschool driving_school
shop shop shopping specialty_store sporting_goods_store medical_supply_store
""")
# The name says it better than the category, and it is all there is for rows without one.
WORDS = [(re.compile(a, re.I), b) for a, b in [
    (r"hyper ?market|super ?market|سوبر ?ماركت|هايبر", ("supermarket", "grocery")), (r"\b(grocery|groceries|baqala|mini ?mart|minimarket|convenience)\b|بقالة", ("grocery", "grocery")),
    (r"\bpharmac|صيدلي", ("pharmacy", "pharmacy")), (r"\b(laundry|dry ?clean)|مصبغة|غسيل الملابس", ("laundry", "laundry")), (r"\bexchange\b|للصرافة|صرافة", ("exchange", "exchange")),
    (r"\b(gents?|men'?s?|barber)\b.*\b(saloo?n|parlou?r|shop)|\bbarber|حلاقة|صالون رجالي", ("barber", "salon")), (r"\bsaloo?n\b|beauty (cent|lounge|parlou?r)|nail (bar|spa)|صالون", ("ladies", "salon")),
    (r"\bcafeteria\b|كافتيريا|كافيتريا", ("cafeteria", "food")), (r"\bbaker(y|ies)\b|مخبز|مخابز", ("bakery", "food")), (r"\b(juice|juices)\b|عصائر", ("juice", "coffee")),
    (r"\boptic|بصريات", ("optics", "shop")), (r"\bjewell?er|\bgold\b.*diamond|مجوهرات", ("jewellery", "shop")), (r"\b(mobile phones?|mobiles)\b|هواتف", ("phones", "shop")),
    (r"\btyping\b|طباعة", ("typing", "shop")), (r"\btailor|خياط", ("tailor", "shop")), (r"\btextiles?\b|\bfabrics?\b|أقمشة", ("textiles", "shop")), (r"\bperfume|عطور", ("perfume", "shop")),
    (r"\bflowers?\b|\bflorist|زهور|ورود", ("flowers", "shop")), (r"\bdental\b|dentist|أسنان", ("dental", "clinic")), (r"\b(clinic|polyclinic|medical cent)|عيادة|مركز طبي", ("clinic", "clinic")),
    (r"\btyres?\b|\bgarage\b|auto (repair|service|workshop)|إطارات", ("tyres", "motor")), (r"\bbutcher|\bmeat shop|ملحمة", ("butchery", "grocery")), (r"\bsweets\b|حلويات", ("sweets", "coffee")),
    (r"\bkarak\b|\btea ?(shop|house|stall)\b", ("cafeteria", "coffee")), (r"\brestaurant\b|مطعم", ("dining", "food")), (r"\b(caf[eé]|coffee|roaster)", ("coffee", "coffee")),
    (r"\bstationer|book ?shop|مكتبة", ("books", "shop")), (r"\bhardware\b|sanitary|building material", ("hardware", "shop"))]]
CLIP = re.compile(r"\b(shop|showroom|store|ground|g/?f|gf|mezz)\b|محل|معرض|أرضي", re.I)                       # an address of a front on the street
UPSTAIRS = re.compile(r"\b(flat|apartment|apt|office|room|suite|villa)\b[ .#:-]*(no\.?)? ?[a-z]?-?\d|\b([1-9]\d?(st|nd|rd|th)|first|second|third|fourth|fifth|[2-9]) ?floor|\bfloor ?[1-9]|\blevel ?[1-9]|مكتب|شقة|طابق", re.I)
DROP = re.compile(r"\b(atm|cdm|p\.?o\.? ?box|locker|kiosk|online|home ?made|home ?based|from home|freelanc|delivery only|massage|escort|vape|smok(e|ing)|shisha|hookah|liquor|tobacco|cigar\w*|\w*vap(e|es|ing)|african *(\+|&|and) *eastern|swimming pool|wine|whisky|beer|pub|bar|night ?club|consultan|general trading|head ?office|warehouse(?! gym)|whatsapp|call|cheap|best|dubai uae|for sale|for rent|jobs?|closed|test|page|group|community|fans?|blog|tips|deals?|offers?|corporate office)\b|https?:|www\.|\.com\b|\.ae\b|@|#|\+?\d{7,}|مساج|شيشة", re.I)
IN_MALL = re.compile(r"^(.{3,}?)[\s,\-–|]+((at|in)\s+)?(the\s+)?(dubai mall|mall of (the )?emirates|burjuman|ibn bat+uta|nakheel mall|reef mall|wafi mall|cityland mall|(dubai )?marina mall)\b.*$", re.I); MALL = re.compile(r"\b(mall|shopping cent(er|re))$", re.I)
PERSON = re.compile(r"^(dr|doctor|mr|mrs|ms|chef|coach|prof|eng)\b\.? |^د\. ?|^دكتور ", re.I); PLACEWORD = re.compile(r"clinic|cent(er|re)|medical|hospital|nutrition|dental|polyclinic|pharmac|smile|مركز|عيادة|نيوترشن", re.I)
# The address says that the shop is in a mall: no board on a house beside it, where the point may lie. Not "opposite the mall", not "Mall Road".
AT_MALL = re.compile(r"\b(mall|city cent(?:re|er)|outlet village|mall of (?:the )?emirates)\b(?!\s*(?:road|rd|street|st|metro|station|bus)\b)", re.I); BESIDE = re.compile(r"\b(near|opp|opposite|behind|beside|besides|next|close|across|front|facing|before|after|adjacent|side)\b", re.I)
def in_mall(ad): return any(AT_MALL.search(p) and not BESIDE.search(p) for p in re.split(r"[,\-–|/]", ad))
GENERIC = {"restaurant", "supermarket", "grocery", "pharmacy", "laundry", "salon", "saloon", "cafe", "coffee", "shop", "store", "hotel", "gym", "bank", "exchange", "cafeteria", "dubai", "food", "beauty salon", "ladies salon", "gents salon", "mall", "school", "clinic",
           "hospital", "bakery", "barber", "barber shop", "nursery", "the", "coffee shop", "food court", "petrol station", "car wash", "home", "masjid", "mosque", "swimming pool", "reception", "lobby", "my home", "uae", "fashion", "furniture", "mobile", "mobile shop", "fish market"}
TAIL = re.compile(r"[\s,.\-–|&]*\b(l\.? ?l\.? ?c\.?( ?s\.?o\.?c\.?)?|s\.?p\.?c\.?|fz(e|co| ?llc|-llc)?|dmcc|est\.?|co\.?|branch( \d+)?|br\.? ?\d+|dubai|u\.?a\.?e\.?|united arab emirates|middle east|gcc|ذ ?\. ?م ?\. ?م\.?|ش ?\. ?ذ ?\. ?م ?\. ?م\.?|دبي|الامارات|الإمارات)[\s.)]*$", re.I)

def squeeze(s): return re.sub(r"\s+", " ", s).strip(" -–|,.:;/_*~'\"")
def plain(s):
    """Letters and digits only, for comparing names."""
    s = unicodedata.normalize("NFKD", s.casefold()); s = re.sub("[\u0300-\u036f\u064b-\u065f\u0640]", "", s); s = re.sub("[أإآ]", "ا", s).replace("ة", "ه").replace("ى", "ي")
    return squeeze(re.sub(r"\b(new|the|al|el|l\.?l\.?c|dubai|uae|branch)\b", " ", re.sub(r"[^\w\u0600-\u06ff]+", " ", s)))

def clean(raw, places):
    """(English, Arabic) as they would stand on the board: the name without the branch, the address or the company form."""
    s = unicodedata.normalize("NFKC", raw or ""); s = re.sub(r"[^\w\s&'’`+.,/|()\-–!°%*:]", " ", s).replace("’", "'").replace("`", "'")
    s = re.sub(r"\([^)]*\)|\([^)]*$", " ", s); en = []; ar = []
    for part in re.split(r"\s*\|\s*|\s+[-–:]\s*|\s*[-–]\s+|\s*,\s*|\s*/\s+|\s+/\s*", s):
        for run in re.findall(r"[\u0600-\u06ff][\u0600-\u06ff\s\d&.\-]*|[^\u0600-\u06ff]+", part):
            (ar if AR.search(run) else en).append(squeeze(run))
    def pick(l):
        for p in l:
            while (q := squeeze(TAIL.sub("", p))) != p and len(q) > 2: p = q
            if len(re.sub(r"[\W\d_]", "", p)) < 2 or plain(p) in places or p.casefold() in GENERIC or not plain(p): continue
            p = squeeze(re.split(r"\b(?:near|opposite|opp|behind|beside|next to|inside)\b", p, flags=re.I)[0])
            if len(p) >= 2: return p
        return ""
    return pick([squeeze(OTHER.sub(" ", p)) for p in en if LAT.search(p)]), pick(ar)

class Chains:
    def __init__(self, texts):
        self.rows = json.loads((ROOT / "data" / "shop_chains.json").read_text(encoding="utf8")); self.rx = [re.compile(c["match"], re.I) for c in self.rows]
        for c in self.rows:
            if c["ar"] and not any(c["ar"] in t for t in texts): raise SystemExit(f"shop_chains.json: the Arabic name of {c['name']} is not in the data")
    def of(self, *names):
        for n in names:
            n = n.casefold().replace("’", "'").strip()
            for i, r in enumerate(self.rx):
                if n and r.search(n): return i
        return -1

# The map ---------------------------------------------------------------------------------------------------------------------------
def ring(a, q=10.): return np.cumsum(np.array(a, float).reshape(-1, 2), axis=0) / q
class City:
    """Outer walls of all houses and the middle lines of all streets, from the tiles."""
    def __init__(self):
        self.body, self.of, self.rings = [], [], []; seg, cls, hw = [], [], []
        for f in sorted((WORLD / "t").glob("*.json.gz")):
            j = json.loads(gzip.decompress(f.read_bytes())); ox, oy = j["t"][0] * TILE, j["t"][1] * TILE; key = f.name.split(".")[0]
            for rows, part in ((j["b"], 0), (j["bp"], 1)):
                for b in rows:
                    if not part and b[3] & 4: continue
                    h, mh = b[0] / 10, b[1] / 10
                    if part and b[3]: h -= b[4] / 10
                    r = ring(b[5]) + (ox, oy)
                    if len(r) < 3: continue
                    self.rings.append(r); self.body.append(shapely.Polygon(r)); self.of.append((key, b[2], h, mh, part, 0 if part else b[3] & 1))
            for e in j["e"]:
                if e[3] > 8 or e[4] & 8: continue
                p = np.cumsum(np.array(e[12], float).reshape(-1, 2), axis=0) / 50 + (ox, oy)
                if e[13] and np.abs(np.cumsum(e[13]) / 50).max() > 2.5: continue
                for a, b in zip(p[:-1], p[1:]): seg.append((a, b)); cls.append(e[3]); hw.append((e[5] + e[6]) * e[7] / 200)
        self.poly = np.array(self.body, object); self.tree = shapely.STRtree(self.poly); self.low = np.array([o[3] < 2.5 for o in self.of]); self.solid = np.array([o[3] < 2.5 and o[1] != 11 for o in self.of]); self.lines = shapely.linestrings(np.array(seg)); self.roads = shapely.STRtree(self.lines); self.cls = np.array(cls); self.hw = np.array(hw); self.cache = {}
        print("bodies", len(self.body), "street pieces", len(cls), flush=True)
    def covered(self, x, y): return any(self.solid[i] for i in self.tree.query(shapely.Point(x, y), predicate="within"))
    def units(self, b, loose=False):
        """Places for a front on the walls of a house: those that look at a street with nothing between. loose: also those at a yard or an unmapped lane."""
        return [u for u in self.walls(b) if loose or u["open"]]
    def walls(self, b):
        if b in self.cache: return self.cache[b]
        out = []; key, kind, h, mh, part, guess = self.of[b]; r = self.rings[b]
        if kind in SKIP_KIND or mh > 1 or h < (3 if guess else 4.3): self.cache[b] = out; return out
        k = np.r_[True, np.hypot(*(r[1:] - r[:-1]).T) > .05]; r = r[k]
        if len(r) > 2 and np.hypot(*(r[0] - r[-1])) < .05: r = r[:-1]
        v = np.roll(r, -1, 0)
        if (r[:, 0] * v[:, 1] - r[:, 1] * v[:, 0]).sum() < 0: r = r[::-1]
        for w in range(len(r)):
            a, c = r[w], r[(w + 1) % len(r)]; L = float(np.hypot(*(c - a)))
            if L < 3: continue
            d = (c - a) / L; n = np.array([d[1], -d[0]]); m = max(1, int(L / UNIT + .5)); wide = L / m
            for i in range(m):
                q = a + d * (i + .5) * wide; f1, f2 = q + n * 1.4, q + n * 4.2
                if any(self.covered(*(q + d * s * wide * .36 + n * o)) for s in (-1, 1) for o in (.7, 3.2)): continue
                e = self.roads.query(shapely.Point(*(q + n * 34)).buffer(48))
                def yard(): out.append(dict(b=b, w=w, i=i, m=m, L=L, wide=wide, q=q, d=d, n=n, street=60., main=False, shops=[], full=False, open=False))
                if not len(e): yard(); continue
                p = shapely.get_coordinates(shapely.shortest_line(shapely.Point(*q), self.lines[e])).reshape(-1, 2, 2)[:, 1]; v = p - q; D = np.hypot(*v.T); out_ = v @ n; half = self.hw[e]
                if ((D < half + .5) & (np.abs(out_) < half + .6)).any(): continue  # a road runs through this wall
                see = (D < 75) & (out_ > .3 * D)
                if not see.any(): yard(); continue
                far = np.where(see, D - half + (self.cls[e] == 8) * 4, 1e9); k = int(far.argmin()); best = (float(far[k]), float(D[k]), p[k], bool((see & (self.cls[e] < 8) & (D < 45)).any()))
                ray = shapely.LineString([q + n * .4, best[2]])
                if any(self.solid[o] for o in self.tree.query(ray, predicate="intersects")): yard(); continue
                out.append(dict(b=b, w=w, i=i, m=m, L=L, wide=wide, q=q, d=d, n=n, street=best[0], main=best[3], shops=[], full=False, open=True))
        self.cache[b] = out; return out

# The rows --------------------------------------------------------------------------------------------------------------------------
def rows(report):
    t = pq.read_table(RAW / "place.parquet", columns=["names", "brand", "basic_category", "taxonomy", "confidence", "addresses", "operating_status", "phones", "geometry"])
    g = to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))); r = t.drop(["geometry"]).to_pylist(); X, Y = shapely.get_x(g), shapely.get_y(g)
    tiles = {tuple(map(int, f.name.split(".")[0].split("_"))) for f in (WORLD / "t").glob("*.json.gz")}
    D = json.loads(gzip.decompress((WORLD / "places.json.gz").read_bytes()))["districts"]; quarters = [(plain(d[0]), d[2], d[3]) for d in D if len(plain(d[0])) > 4]; names = {plain(d[0]) for d in D} | {plain(d[1]) for d in D if d[1]} - {""}
    report["rows of Overture"] = len(r); chains = Chains([n["primary"] for n in [q["names"] for q in r] + pq.read_table(RAW / "building.parquet", columns=["names"])["names"].to_pylist() if n and AR.search(n["primary"] or "")])
    n = collections.Counter(); out = []; crowd = collections.Counter(zip(np.round(X, 1), np.round(Y, 1)))
    for q, x, y in zip(r, X, Y):
        if (int(x // TILE), int(y // TILE)) not in tiles: n["outside the map"] += 1; continue
        if (q["operating_status"] or "open") != "open": n["closed"] += 1; continue
        raw = (q["names"] or {}).get("primary") or ""; brand = ((q["brand"] or {}).get("names") or {}).get("primary") or ""; ch = chains.of(raw, clean(raw, names)[0])
        tx = q["taxonomy"] or {}; cat = next((c for c in [tx.get("primary"), q["basic_category"]] if c in TRADE), None); said = next((v for w, v in WORDS if w.search(raw)), None); known = TRADE.get(cat)
        if ch >= 0: known = (chains.rows[ch]["room"], known[1] if known and known[1] != "shop" else {"supermarket": "grocery", "coffee": "coffee", "dining": "food", "thali": "food", "exchange": "exchange", "pharmacy": "pharmacy", "agency": "bank", "fuel": "fuel", "clinic": "clinic", "gym": "gym", "sweets": "coffee", "cafeteria": "food", "bakery": "food", "grocery": "grocery", "laundry": "laundry"}.get(chains.rows[ch]["room"], "shop"))
        if ch >= 0 and known[1] in ("hotel", "mall", "school"): ch = -1  # a hotel that carries the name of a chain
        if ch < 0 and said and (not known or known[0] in ("shop", "dining", "grocery") or said[0] in ("supermarket", "barber", "exchange", "pharmacy", "laundry") and known[1] not in ("hotel", "mall", "school")): known = said
        if not known: n["no trade with a front"] += 1; continue
        if q["confidence"] < (CHAIN_LIMIT if ch >= 0 else LIMIT): n["confidence under the limit"] += 1; continue
        if DROP.search(raw) and not (ch >= 0 and not re.search(r"\b(atm|cdm|locker|kiosk|box)\b", raw, re.I)): n["machine, home, office or advert"] += 1; continue
        if PERSON.search(raw) and not PLACEWORD.search(raw): n["a person"] += 1; continue
        ad = " ".join((a.get("freeform") or "") for a in q["addresses"] or [])
        if known[1] not in ("hotel", "mall", "school") and UPSTAIRS.search(ad) and not CLIP.search(ad): n["upstairs or an office"] += 1; continue
        en, ar = clean(raw, names)
        if ch >= 0: en, ar = chains.rows[ch]["name"], chains.rows[ch]["ar"]
        if not en and not ar or len(en) > 44 or len(ar) > 44 or re.match(r"^[\d\W]+$", en or ar): n["no usable name"] += 1; continue
        if known[1] not in ("hotel", "mall", "school") and ch < 0:
            if (m := IN_MALL.match(en)) and plain(m[1]) not in GENERIC: en = squeeze(m[1])
            elif MALL.search(en): known = ("mall", "mall")
        if crowd[(round(x, 1), round(y, 1))] >= CROWD: n["no position of its own"] += 1; continue
        at = " " + plain(ad) + " "; hit = [math.hypot(a - x, b - y) for k, a, b in quarters if " " + k + " " in at]
        if hit and min(hit) > 5000: n["address in another district"] += 1; continue
        out.append(dict(en=en, ar=ar, x=float(x), y=float(y), room=known[0], group=known[1], ch=ch, c=float(q["confidence"]), tel=set(q["phones"] or []), raw=raw, away=known[0] != "supermarket" and in_mall(ad)))
    for k, v in n.items(): report["out: " + k] = v
    return out, chains, names

def like(a, b):
    if a["ch"] >= 0 or b["ch"] >= 0: return a["ch"] == b["ch"]
    if a["tel"] & b["tel"] and (a["group"] == b["group"] or bool(a["en"]) != bool(b["en"])): return True
    for p, q in ((a["en"], b["en"]), (a["ar"], b["ar"])):
        p, q = plain(p), plain(q)
        if p and q and (p == q or min(len(p), len(q)) > 5 and (p.startswith(q + " ") or q.startswith(p + " ")) and a["group"] == b["group"] or difflib.SequenceMatcher(None, p, q).ratio() > .88): return True
    return False
def merge(l):
    """The same shop twice, also once in English and once in Arabic, becomes one."""
    l.sort(key=lambda q: -q["c"]); cell = collections.defaultdict(list); out = []
    for q in l:
        i, j = int(q["x"] // SAME), int(q["y"] // SAME); twin = next((o for a in (-1, 0, 1) for b in (-1, 0, 1) for o in cell[i + a, j + b] if math.hypot(o["x"] - q["x"], o["y"] - q["y"]) < SAME and like(o, q)), None)
        if twin: twin["en"] = twin["en"] or q["en"]; twin["ar"] = twin["ar"] or q["ar"]; twin["tel"] |= q["tel"]; continue
        cell[i, j].append(q); out.append(q)
    return out

MALL_WORDS = {"the", "of", "in", "by", "mall", "malls", "center", "centre", "city", "shopping", "dubai", "uae", "retail", "1", "2"}; MALLISH = re.compile(r"\b(mall|city cent(?:re|er)|cent(?:re|er)|dragon mart|burjuman|emirates|wafi|mercato|plaza)\b", re.I)
def mall_key(en):
    """Mirdif City Centre and City Centre Mirdif are one mall. Empty for a name that is no mall."""
    w = plain(en).split(); k = [x for x in w if x not in MALL_WORDS]; k = [x for x in k if x != "jumeirah"] or k
    return " ".join(sorted(k)) if k else "dubai" if "mall" in w else ""  # plain() took "Dubai" away already
# Words that mean one place, also when people misspell it: a name with them further away is a mistake.
PHRASE = [(re.compile(p, re.I), i) for p, i in ((r"\bdubai mall\b(?! of)", "dubai_mall"), (r"\bmall of (the )?emi?rates\b", "mall_emirates"), (r"\bibne? bat+[ou]t+a\b", "ibn_persia"), (r"\bwafi (mall|city)\b", "wafi_mall"), (r"\bhills mall\b", "hills_mall"), (r"\bfestival city mall\b", "dfc_mall"), (r"\bburj al arab\b", "burj_al_arab"), (r"\bburj khalifa\b", "burj_khalifa"))]
COUNTRY = re.compile(r"^(the )?(united arab (of )?emirates|emirates|u\.?a\.?e\.?)$", re.I)
class Once:
    """A mall and a landmark stand in one place. People mark "Dubai Mall" all over the city: the place on our map counts, else the row that is most certain."""
    def __init__(self, shops):
        L = json.load(open(ROOT / "public/world/landmarks.json"))["landmarks"]; self.mall = collections.defaultdict(list); self.mark = collections.defaultdict(list)
        self.at = {q["id"]: (q["x"], q["y"]) for q in L}; self.phrase = [(r, self.at[i]) for r, i in PHRASE]
        for q in L:
            self.mark[plain(q["name"])].append((q["x"], q["y"]))
            if MALLISH.search(q["name"]) and not re.search(r"station|hotel|souk|trade|arts|bridge|financial", q["name"], re.I): self.mall[mall_key(re.split(",", q["name"])[0])].append((q["x"], q["y"]))
        for q in sorted((q for q in shops if q["group"] == "mall" and q["en"]), key=lambda q: -q["c"]):
            k = mall_key(q["en"])
            if k and k not in self.mall: self.mall[k].append((q["x"], q["y"]))
    def wrong(self, en, x, y, mall=False):
        """Is this the name of something that stands elsewhere?"""
        if not en: return False
        if COUNTRY.match(en) or any(r.search(en) and math.hypot(a - x, b - y) > 2500 for r, (a, b) in self.phrase): return True
        far = lambda l, d: bool(l) and min(math.hypot(a - x, b - y) for a, b in l) > d; p = plain(en)
        return far(self.mark.get(p), 1000) or bool((mall or MALLISH.search(en)) and far(self.mall.get(mall_key(en)), 800))
def want(q):
    """Shop units a trade would fill where the wall has room."""
    s = q["en"].casefold()
    if q["room"] == "supermarket": return 5 if "hyper" in s or "carrefour" in s or "lulu" in s else 4 if q["ch"] >= 0 else 3 if "super" in s else 2
    return {"showroom": 4, "furniture": 2, "agency": 2, "gym": 2, "clinic": 2, "dining": 1}.get(q["room"], 1)

def place(shops, city, report):
    """The front of each shop: the nearest free piece of a wall that looks at a street, not across one."""
    malls = set(); n = collections.Counter(); done = []
    for q in shops:
        if q["group"] == "mall":
            for b in city.tree.query(shapely.Point(q["x"], q["y"]), predicate="within"):
                if city.low[b] and city.poly[b].area > 2000: malls.add(int(b))
    shops.sort(key=lambda q: (q["room"] != "supermarket", q["ch"] < 0, -q["c"]))
    for q in shops:
        q["at"] = None
        if q["group"] in ("mall", "hotel", "school", "fuel"): continue
        p = np.array([q["x"], q["y"]]); P = shapely.Point(*p); home = [int(b) for b in city.tree.query(P, predicate="within") if city.low[b]]
        q["home"] = home[0] if home else -1
        if q["away"]: q["mall"] = home[0] if home and home[0] in malls else -1; n["inside a mall"] += 1; n["of these by the address"] += 1; continue
        def find(home, loose, far):
            cand = []
            for b in (home or city.tree.query(P.buffer(far), predicate="intersects")):
                for u in city.units(int(b), loose):
                    d = float(np.hypot(*(u["q"] - p)))
                    if d > far or u["full"] or len(u["shops"]) >= (2 if u["wide"] > 4.3 else 1): continue
                    behind = 0 if home else max(0, -(p - u["q"]) @ u["n"]); cost = d + min(u["street"], 40) * .12 + behind * 1.5 + 4 * len(u["shops"])
                    cand.append((cost, id(u), d, u))
            cand.sort(key=lambda c: c[:2]); return cand
        inside = home and home[0] in malls; tries = [(home, False, FAR)] if inside else [(home, False, FAR), ([], False, NEAR), (home, True, NEAR), ([], True, NEAR)]
        cand = next((c for t in tries if (c := find(*t))), [])
        if home and home[0] in malls and (not cand or cand[0][2] > (10 if city.poly[home[0]].area < 8000 else 2)): q["mall"] = home[0]; n["inside a mall"] += 1; continue
        for cost, _, d, u in cand[:12]:
            if u["b"] not in home:
                line = shapely.LineString([p, u["q"] + u["n"]]); cross = [e for e in city.roads.query(line, predicate="intersects") if city.cls[e] < 8]
                if cross: continue
            q["at"] = u; u["shops"].append(q); done.append(q); break
        if q["at"] is None: n["no free wall near"] += 1
    # Along a wall the shops stand in the order of their points.
    walls = collections.defaultdict(list)
    for q in done: walls[q["at"]["b"], q["at"]["w"]].append(q)
    for l in walls.values():
        us = sorted({id(q["at"]): q["at"] for q in l}.values(), key=lambda u: u["i"]); d = us[0]["d"]; l.sort(key=lambda q: q["x"] * d[0] + q["y"] * d[1]); k = 0
        for u in us: c = len(u["shops"]); u["shops"] = l[k:k + c]; k += c
        for u in us:
            for q in u["shops"]: q["at"] = u
    # A long board where the units beside are free: a supermarket spans several.
    for q in done:
        u = q["at"]; q["i0"] = q["i1"] = u["i"]; q["half"] = 0 if len(u["shops"]) < 2 else 1 + u["shops"].index(q)
    for q in done:
        k = want(q); u = q["at"]
        if k < 2 or q["half"]: continue
        line = {v["i"]: v for v in city.units(u["b"], True) if v["w"] == u["w"]}; along = lambda v: float((np.array([q["x"], q["y"]]) - v["q"]) @ u["d"])
        while q["i1"] - q["i0"] + 1 < k:
            c = [v for v in (line.get(q["i0"] - 1), line.get(q["i1"] + 1)) if v and not v["shops"] and not v["full"]]
            if not c: break
            v = min(c, key=lambda v: abs(along(v))); v["full"] = True; q["i0"], q["i1"] = min(q["i0"], v["i"]), max(q["i1"], v["i"])
    for q in done:
        u = q["at"]; line = {v["i"]: v for v in city.units(u["b"], True) if v["w"] == u["w"]}; a, b = line[q["i0"]], line[q["i1"]]; w = u["wide"]; c = (a["q"] + b["q"]) / 2
        if q["half"]: c = c + u["d"] * w * (-.25 if q["half"] == 1 else .25)
        q["c"] = c; q["wide"] = w * (.5 if q["half"] else q["i1"] - q["i0"] + 1); lo, hi = -q["wide"] / 2, q["wide"] / 2; along = (np.array([q["x"], q["y"]]) - c) @ u["d"]
        q["off"] = float(np.hypot(*(np.array([q["x"], q["y"]]) - c - u["d"] * np.clip(along, lo, hi))))
    for k, v in n.items(): report["no front: " + k] = v
    report["with a front on a street"] = len(done); report["of these a place guessed by more than 25 m"] = sum(q["off"] > NEAR for q in done); report["of these half a unit wide"] = sum(q["half"] > 0 for q in done)
    return done, malls

def signs(shops, city, names, report, once):
    """Names of houses: hotels, malls, towers and named buildings. Over the entrance, and on top of the high ones."""
    t = pq.read_table(RAW / "building.parquet", columns=["names", "class", "geometry"]); keep = [i for i, x in enumerate(t["names"].to_pylist()) if x and x["primary"]]; t = t.take(keep)
    c = shapely.centroid(to_local(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)))); cand = collections.defaultdict(list); odd = re.compile(r"^(villa|townhouse|house|block|building|bldg|tower|phase|gate|unit|warehouse|plot)?[\s\-#]*[a-z]?-?\d+[a-z]?$|toilet|wc\b|guard|substation|pump|mosque|masjid|مسجد|prayer|stable|parking|tent\b|labou?r|camp\b|bus stop|bus shelter", re.I)
    for x, k, p in zip(t["names"].to_pylist(), t["class"].to_pylist(), c):
        cm = dict(x.get("common") or []); pr = x["primary"]; en = squeeze(cm.get("en") or ("" if AR.search(pr) else pr)); ar = squeeze(cm.get("ar") or (pr if AR.search(pr) else ""))
        en = squeeze(OTHER.sub(" ", en)); ar = ar if AR.search(ar) else ""
        if AR.search(en) or not (en or ar) or len(en) > 40 or odd.search(en or ar) or DROP.search(en) or k in ("mosque", "roof", "house", "terrace", "detached", "service", "guardhouse", "shelter"): continue
        if once.wrong(en, *shapely.get_coordinates(p)[0]) or IN_MALL.match(en): continue  # a shop in a mall, or a mall that stands elsewhere
        for b in city.tree.query(p, predicate="within"):
            if city.low[b]: cand[int(b)].append((0 if k != "hotel" else 1, 1, en, ar, k == "hotel" or bool(re.search(r"hotel|فندق", (en + ar).lower()))))
    for q in shops:
        if q["group"] not in ("hotel", "mall", "school") or q["ch"] >= 0 or q["c"] < .7: continue
        for b in city.tree.query(shapely.Point(q["x"], q["y"]), predicate="within"):
            if city.low[b] and city.poly[b].area > (2000 if q["group"] == "mall" else 250) and (q["group"] != "hotel" or re.search(r"hotel|residence|suites|inn|apart|فندق", (q["en"] + q["ar"]).lower())): cand[int(b)].append((0 if q["group"] == "hotel" else 2, -q["c"], q["en"], q["ar"], q["group"] == "hotel"))
    out = []
    for b, l in cand.items():
        key, kind, h, mh, part, _ = city.of[b]
        if kind in {9, 10, 11} or mh > 1 or h < 6 or max(np.ptp(city.rings[b], axis=0)) < 9: continue
        us = city.units(b)
        if not us: continue
        l.sort(); _, _, en, ar, hotel = l[0]
        if any(plain(q["en"]) == plain(en) for u in us for q in u["shops"] if en): continue  # the board of the shop says it
        wall = collections.defaultdict(float)
        for u in us: wall[u["w"]] += u["wide"] / (12 + u["street"])
        w = max(wall, key=wall.get); us = [u for u in us if u["w"] == w]; u = min(us, key=lambda u: abs(u["i"] + .5 - u["m"] / 2)); out.append(dict(b=b, en=en, ar=ar, c=u["q"], u=u, wide=min(u["L"] * .7, 9), top=0, hotel=hotel))
        if h > 38 and (hotel or h > 60 or re.search("tower|plaza|hotel|برج", (en + ar).lower())): out.append(dict(b=b, en=en, ar=ar, c=u["q"] + u["d"] * (u["m"] / 2 - u["i"] - .5) * u["wide"], u=u, wide=u["L"] * .8, top=1, hotel=hotel))
    report["names over an entrance"] = sum(not q["top"] for q in out); report["names on top of a tower"] = sum(q["top"] for q in out); return out

GROUPS = "grocery food coffee pharmacy bank exchange laundry salon clinic shop gym motor fuel hotel mall school".split()
def main():
    report = collections.OrderedDict(); shops, chains, names = rows(report); report["shops with a name and a position"] = len(shops); shops = merge(shops); report["after joining the same shop"] = len(shops); once = Once(shops); gone = [q for q in shops if once.wrong(q["en"], q["x"], q["y"], q["group"] == "mall")]; shops = [q for q in shops if not once.wrong(q["en"], q["x"], q["y"], q["group"] == "mall")]; report["out: name of a mall or landmark that stands elsewhere"] = len(gone)
    print("  Names that stand elsewhere:", dict(collections.Counter(q["en"] for q in gone).most_common(60))); points = [(q["x"], q["y"], q["raw"]) for q in shops]
    city = City(); fronts, malls = place(shops, city, report); houses = signs(shops, city, names, report, once); tiles = collections.defaultdict(list); R = {r: i for i, r in enumerate(ROOMS)}; R.update(shop=R["toys"], showroom=R["tyres"], fuel=R["tyres"], hotel=R["hotel"], mall=R["lobby"], school=R["books"])
    for q in fronts:
        key = city.of[q["at"]["b"]][0]; ox, oy = (int(v) * TILE for v in key.split("_")); d = q["at"]["d"]
        tiles[key].append([q["en"], q["ar"], round((q["c"][0] - ox) * 10), round((q["c"][1] - oy) * 10), round(math.atan2(d[1], d[0]) * 1000), q["i1"] - q["i0"] + 1, q["half"], R[q["room"]], q["ch"], 1 if q["off"] > NEAR else 0])
    for q in houses:
        key = city.of[q["b"]][0]; ox, oy = (int(v) * TILE for v in key.split("_")); d = q["u"]["d"]; tiles[key].append([q["en"], q["ar"], round((q["c"][0] - ox) * 10), round((q["c"][1] - oy) * 10), round(math.atan2(d[1], d[0]) * 1000), round(q["wide"] * 10), 3 + q["top"], 1 if q["hotel"] else 0, -1, 0])
    # Petrol stations: the brand on the four edges of the canopy that the game draws there (data/roadside/fuel.json, so 16_fuel.py runs first).
    roofs = json.loads((ROOT / "data/roadside/fuel.json").read_text()); pumps = [q for q in shops if q["group"] == "fuel" and q["ch"] >= 0]; brands = []
    for x, y, a, long, wide, *_ in roofs:
        near = min(pumps, key=lambda q: math.hypot(q["x"] - x, q["y"] - y), default=None)
        if near is None or math.hypot(near["x"] - x, near["y"] - y) > CANOPY: continue
        brands.append([x, y, near["ch"], near["en"], near["ar"]]); key = f"{math.floor(x / TILE)}_{math.floor(y / TILE)}"; ox, oy = (int(v) * TILE for v in key.split("_"))
        for i in range(4): t = a + i * math.pi / 2; r = (long if i & 1 else wide) / 2; tiles[key].append([near["en"], near["ar"], round((x + math.sin(t) * r - ox) * 10), round((y - math.cos(t) * r - oy) * 10), round(math.remainder(t, 2 * math.pi) * 1000), round(r * 10), 5, 0, near["ch"], 0])
    report["petrol stations with their brand"] = f"{len(brands)} of {len(roofs)}"
    # The list of the search: the door where there is one, else the point of the map.
    rows_ = []
    for q in shops:
        if q["group"] == "fuel" and q["at"] is None and q["ch"] < 0: continue
        x, y = (q["c"] + q["at"]["n"] * 1.5) if q["at"] is not None else (q["x"], q["y"]); rows_.append([q["en"], q["ar"], round(float(x)), round(float(y)), GROUPS.index(q["group"]), 0 if q["at"] is not None and q["off"] <= NEAR else 1 if q["at"] is not None else 2])
    rows_.sort(key=lambda r: (r[0].casefold(), r[1], r[2])); report["rows in the search"] = len(rows_)
    share(city, fronts, report); wz = [q for q in shops if q["ch"] == 0]; report["West Zone"] = f"{len(wz)} shops, {sum(q['at'] is not None and q['off'] <= NEAR for q in wz)} with a board within {NEAR} m"
    for q in wz:
        if q["at"] is None or q["off"] > NEAR: print("  West Zone without a board near its point:", q["raw"], round(q["x"]), round(q["y"]), "in a mall" if "mall" in q else "no free wall on a street" if q["at"] is None else f"{q['off']:.0f} m")
    for k, v in report.items(): print(f"{k:58} {v}")
    if "--report" in sys.argv: return
    out = WORLD / "shops"; out.mkdir(exist_ok=True); size = 0
    for f in out.glob("*.json.gz"): f.unlink()
    for key, l in sorted(tiles.items()): z = gzip.compress(json.dumps(sorted(l, key=lambda r: r[2:4] + r[:2]), ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0); (out / f"{key}.json.gz").write_bytes(z); size += len(z)
    z = gzip.compress(json.dumps(dict(groups=GROUPS, rows=rows_), ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0); (WORLD / "shops.json.gz").write_bytes(z); (WORLD / "shops" / "tiles.json").write_text(json.dumps(sorted(tiles), separators=(",", ":")))
    (ROOT / "data/roadside/fuel_brands.json").write_text("[\n" + ",\n".join(json.dumps(b, ensure_ascii=False) for b in brands) + "\n]\n")
    print("tiles", len(tiles), "bytes", size, "search", len(z))

def share(city, fronts, report):
    """How many of the shop fronts the game draws at a street carry a real name."""
    area = {"Al Karama": (55.2965, 25.2385, 55.3105, 25.2535), "Deira": (55.3000, 25.2590, 55.3350, 25.2800), "Al Barsha 1": (55.1930, 25.1050, 55.2110, 25.1190), "Dubai Marina": (55.1270, 25.0690, 55.1500, 25.0930), "JLT": (55.1340, 25.0640, 55.1560, 25.0800), "Discovery Gardens": (55.1290, 25.0290, 55.1590, 25.0480)}
    real = collections.defaultdict(set)
    for q in fronts:
        for i in range(q["i0"], q["i1"] + 1): real[q["at"]["b"], q["at"]["w"]].add(i)
    for name, (a, b, c, d) in area.items():
        box = to_local(np.array([shapely.box(a, b, c, d)], object))[0]; n = np.zeros((2, 2), int); extra = 0
        for i in city.tree.query(box, predicate="intersects"):
            i = int(i); _, kind, h, mh, _, _ = city.of[i]; shop = kind in (0, 4, 6, 7) and 8 < h < 70
            if not box.contains(city.poly[i].centroid): continue
            for u in city.units(i):
                on = u["i"] in real.get((i, u["w"]), ()); drawn = shop and u["L"] > 7; extra += on and not drawn
                if drawn or on: n[int(u["main"])] += (on, 1)
        report[f"share of real names, {name}"] = f"{n[1][0]} of {n[1][1]} fronts at a street ({100 * n[1][0] / max(1, n[1][1]):.0f} %), {n[0][0]} of {n[0][1]} at a lane or a car park ({100 * n[0][0] / max(1, n[0][1]):.0f} %), {extra} on houses that had no shops before"

if __name__ == "__main__": main()
