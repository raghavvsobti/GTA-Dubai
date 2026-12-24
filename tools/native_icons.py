"""Writes Android and iOS icons and start screens from public/icons. Needs Pillow."""
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parent.parent; full = Image.open(R / "public/icons/icon-1024.png").convert("RGBA"); flat = Image.open(R / "public/icons/icon-maskable-512.png").convert("RGB")
for p in (R / "android/app/src/main/res").rglob("*.png"):
    s = Image.open(p).size
    if p.stem == "splash": o = Image.new("RGB", s, "#0f1a1c"); k = min(s) // 3; i = full.resize((k, k), Image.LANCZOS); o.paste(i, ((s[0] - k) // 2, (s[1] - k) // 2), i)
    elif p.stem == "ic_launcher_foreground": o = Image.new("RGBA", s); k = int(s[0] * .62); i = full.resize((k, k), Image.LANCZOS); o.paste(i, ((s[0] - k) // 2,) * 2, i)
    else: o = full.resize(s, Image.LANCZOS)
    o.save(p, optimize=True)
for p in (R / "ios/App/App/Assets.xcassets").rglob("*.png"):
    s = Image.open(p).size
    if "AppIcon" in str(p): flat.resize(s, Image.LANCZOS).save(p, optimize=True)
    else: o = Image.new("RGB", s, "#0f1a1c"); k = min(s) // 5; i = full.resize((k, k), Image.LANCZOS); o.paste(i, ((s[0] - k) // 2, (s[1] - k) // 2), i); o.save(p, optimize=True)
