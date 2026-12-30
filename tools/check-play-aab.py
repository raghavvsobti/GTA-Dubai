"""Static checks on bundletool's manifest and Android App Bundle archive."""
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

bundle, manifest = map(Path, sys.argv[1:])
root = ET.parse(manifest).getroot()
android = "{http://schemas.android.com/apk/res/android}"
assert root.attrib["package"] == "ae.drivedubai.app"
assert 0 < int(root.attrib[android + "versionCode"]) <= 2100000000
sdk = root.find("uses-sdk")
assert sdk is not None and int(sdk.attrib[android + "targetSdkVersion"]) >= 36
assert root.find("application").attrib.get(android + "debuggable", "false") == "false"
allowed = {"android.permission.INTERNET", "android.permission.VIBRATE",
           "android.permission.ACCESS_NETWORK_STATE",
           "ae.drivedubai.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
permissions = {x.attrib[android + "name"] for x in root if x.tag.startswith("uses-permission")}
assert permissions <= allowed, f"Unreviewed Android permissions: {permissions - allowed}"
with zipfile.ZipFile(bundle) as z:
    assert any(i.filename.startswith("META-INF/") and i.filename.endswith((".RSA", ".DSA", ".EC")) for i in z.infolist()), "Bundle is not signed"
    libs = [i.filename for i in z.infolist() if i.filename.endswith(".so")]
    compressed = sum(i.compress_size for i in z.infolist() if i.filename.startswith("base/"))
    print(f"Base module archive compressed bytes: {compressed}; Play's calculation differs.")
    assert compressed <= 500_000_000, "Base module exceeds preliminary budget; measure with bundletool / Play"
    assert not libs, f"Native libraries require a separate 16 KB alignment/ABI verification: {libs}"
print("Static Play bundle checks passed. Run actual device and console checks before submission.")
