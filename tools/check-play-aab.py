"""Run on bundletool's final manifest and archive; never authorizes upload."""
import argparse
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("bundle", type=Path)
parser.add_argument("manifest", type=Path)
parser.add_argument("--unsigned-verification", action="store_true",
                    help="Only for the existing CI inspection artifact; does not verify upload signing.")
parser.add_argument("--expected-version-code", type=int)
parser.add_argument("--expected-version-name")
args = parser.parse_args()
root = ET.parse(args.manifest).getroot()
android = "{http://schemas.android.com/apk/res/android}"
assert root.attrib["package"] == "ae.drivedubai.app"
version = int(root.attrib[android + "versionCode"])
assert 0 < version <= 2100000000
if args.expected_version_code is not None:
    assert version == args.expected_version_code, "Unexpected release version code"
if args.expected_version_name is not None:
    assert root.attrib[android + "versionName"] == args.expected_version_name, "Unexpected release version name"
sdk = root.find("uses-sdk")
assert sdk is not None and int(sdk.attrib[android + "targetSdkVersion"]) >= 36
assert root.find("application").attrib.get(android + "debuggable", "false") == "false"
allowed = {"android.permission.INTERNET", "android.permission.VIBRATE",
           "android.permission.ACCESS_NETWORK_STATE",
           "ae.drivedubai.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"}
permissions = {x.attrib[android + "name"] for x in root if x.tag.startswith("uses-permission")}
assert permissions <= allowed, f"Unreviewed Android permissions: {permissions - allowed}"
with zipfile.ZipFile(args.bundle) as z:
    if not args.unsigned_verification:
        assert any(i.filename.startswith("META-INF/") and i.filename.endswith((".RSA", ".DSA", ".EC")) for i in z.infolist()), "Bundle is not signed"
    libs = [i.filename for i in z.infolist() if i.filename.endswith(".so")]
    compressed = sum(i.compress_size for i in z.infolist() if i.filename.startswith("base/"))
    print(f"Base module archive compressed bytes: {compressed}; Play's calculation differs.")
    assert compressed <= 500_000_000, "Base module exceeds preliminary budget; measure with bundletool / Play"
    assert not libs, f"Native libraries require a separate 16 KB alignment/ABI verification: {libs}"
print("No native shared libraries in bundle; native ELF alignment does not apply. Still run on a 16 KB device.")
print("Static Play bundle checks passed" + (" (unsigned CI inspection only)." if args.unsigned_verification else "."))
