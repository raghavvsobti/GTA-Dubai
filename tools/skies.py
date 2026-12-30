"""Turns 360 degree HDR sky photos into the small files of public/assets/sky. Run: python -I tools/skies.py folder_with_hdr_or_npy out_folder
A sky is two pictures. base: 128 x 32, half floats, the smooth light of the sky. detail: 8 bit WebP, how many stops each place is brighter or darker than the base. Together they hold the range of the photo without bands.
Only the upper half is kept, from the horizon to the zenith. The disc of the sun and the glow round it are pressed down to KNEE times the middle of the sky: the sun itself is a light of its own in the game."""
import sys, os, json, numpy as np
from PIL import Image
SKIES = {'clear': 'kloofendal_43d_clear_puresky', 'late': 'qwantani_late_afternoon_puresky', 'clouds': 'kloofendal_48d_partly_cloudy_puresky', 'sunset': 'belfast_sunset_puresky', 'dusk': 'qwantani_dusk_2_puresky', 'overcast': 'kloofendal_overcast_puresky'}
RANGE, KNEE = 2.0, {'clear': 2.2, 'late': 2.4, 'clouds': 3.2, 'sunset': 5., 'dusk': 5., 'overcast': 4.}
def read(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); s = b[i:j].split(); h, w = int(s[1]), int(s[3]); a = np.frombuffer(b, np.uint8); p = j + 1; out = np.empty((h // 2, 4, w), np.uint8)
    for y in range(h // 2):
        p += 4
        for c in range(4):
            x = 0; row = out[y, c]
            while x < w:
                n = b[p]
                if n > 128: row[x:x + n - 128] = b[p + 1]; x += n - 128; p += 2
                else: row[x:x + n] = a[p + 1:p + 1 + n]; x += n; p += n + 1
    e = np.ldexp(1.0, out[:, 3].astype(np.int32) - 136).astype(np.float32); return np.stack([out[:, c] * e for c in range(3)], -1)
def blur(a, s, wrap):
    r = int(s * 3); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); b = np.pad(a, ((r, r), (0, 0), (0, 0)), 'wrap' if wrap else 'edge'); n = len(b) + 2 * r; f = np.fft.rfft(b, n, axis=0) * np.fft.rfft(k, n)[:, None, None]; return np.fft.irfft(f, n, axis=0)[2 * r:2 * r + len(a)].astype(np.float32)
def smooth(a, s): return blur(blur(a, s, False).swapaxes(0, 1), s, True).swapaxes(0, 1)
def small(a, w, h): return a.reshape(h, a.shape[0] // h, w, a.shape[1] // w, 3).mean((1, 3))
if __name__ == '__main__':
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); info = {}
    for name, file in SKIES.items():
        f = os.path.join(src, file); a = np.load(f + '.npy')[:1024].astype(np.float32) if os.path.exists(f + '.npy') else read(f + '.hdr'); a = np.nan_to_num(a, posinf=6e4); lum = np.array([.3, .59, .11], np.float32); L = a @ lum; y, x = np.unravel_index(smooth(np.minimum(L, 1e4)[..., None], 6)[..., 0].argmax(), L.shape); m = float(np.median(L)); a /= m; L /= m
        k = KNEE[name]; o = np.maximum(L - k * .5, 0); T = np.where(L > k * .5, k * .5 + k * .5 * (1 - np.exp(-o / (k * .5))), L); a *= (T / np.maximum(L, 1e-6))[..., None]; hot = np.clip((L - k * .6) / (k * (.8 if name in ('clear', 'late', 'clouds') else 6)), 0, 1)[..., None] * (1. if name in ('clear', 'late') else .7); white = np.array([.92, 1., 1.16], np.float32); a = a * (1 - hot) + (a @ lum)[..., None] * white / (white @ lum) * hot; a = np.maximum(a, .004); L = a @ lum
        g = np.log2(a); low = small(smooth(g, 30), 128, 32); big = np.stack([np.asarray(Image.fromarray(np.pad(np.pad(low[..., c], ((1, 1), (0, 0)), 'edge'), ((0, 0), (1, 1)), 'wrap')).resize((130 * 32, 34 * 32), Image.BILINEAR))[32:-32, 32:-32] for c in range(3)], -1)
        d = np.clip((g - big) / (2 * RANGE) + .5, 0, 1); q = Image.fromarray((d * 255 + .5).astype(np.uint8)); q.save(f'{dst}/{name}.webp', quality=88, method=6); q.resize((2048, 512), Image.LANCZOS).save(f'{dst}/{name}_m.webp', quality=74, method=6)
        half = np.ones((32, 128, 4), np.float16); half[..., :3] = np.exp2(low); half.tofile(f'{dst}/{name}.bin')
        el = 90 - (np.arange(1024) + .5) / 1024 * 90; far = np.abs((np.arange(4096) - x + 2048) % 4096 - 2048) > 700
        def air(lo, hi): p = a[(el > lo) & (el < hi)][:, far].reshape(-1, 3); l = p @ lum; return [round(float(v), 4) for v in p[l < np.quantile(l, .5)].mean(0)]
        info[name] = {'sun': [round(float(x) / 4096, 4), round(90 - y / 1024 * 90, 1)], 'high': air(35, 80), 'low': air(4, 14)}; print(name, info[name], os.path.getsize(f'{dst}/{name}.webp') // 1024, os.path.getsize(f'{dst}/{name}_m.webp') // 1024, 'clip', float(((d <= 0) | (d >= 1)).mean()))
    json.dump(info, open(f'{dst}/info.json', 'w'))
