"""Synthetic tests of the final-manifest and bundle preflight."""
import io
import runpy
import sys
import unittest
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("check-play-aab.py")
NS = "http://schemas.android.com/apk/res/android"

class VerifyPlay(unittest.TestCase):
    def check(self, *, sdk=37, package="ae.drivedubai.app", permission="", signed=True,
              native=False, debug=False, options=(), pack=True, install=True, duplicate=False):
        extra = f'<uses-permission android:name="{permission}"/>' if permission else ""
        manifest = (f'<manifest xmlns:android="{NS}" package="{package}" android:versionCode="3" '
                    f'android:versionName="0.11"><uses-sdk android:targetSdkVersion="{sdk}"/>'
                    f'<application android:debuggable="{str(debug).lower()}"/>{extra}</manifest>')
        pack_manifest = ('<manifest xmlns:dist="http://schemas.android.com/apk/distribution">'
                         '<dist:module dist:type="asset-pack"><dist:delivery>'
                         + ('<dist:install-time/>' if install else '<dist:on-demand/>')
                         + '</dist:delivery></dist:module></manifest>')
        buf = io.BytesIO()
        real_zip = zipfile.ZipFile
        with real_zip(buf, "w") as z:
            z.writestr("base/assets/public/index.html", "test")
            if pack:
                z.writestr("ddmedia/assets/public/assets/models/demo", "synthetic")
                z.writestr("ddmedia/assets/public/assets/textures/demo", "synthetic")
            if duplicate:
                z.writestr("base/assets/public/assets/models/demo", "synthetic")
            if signed:
                z.writestr("META-INF/demo.RSA", "synthetic")
            if native:
                z.writestr("base/lib/arm64-v8a/libdemo.so", "synthetic")
        buf.seek(0)
        real_parse = ET.parse
        with patch.object(sys, "argv", [str(SCRIPT), "dummy.aab", "dummy.xml", "--pack-manifest", "pack.xml", *options]), \
             patch.object(ET, "parse", side_effect=lambda path: real_parse(io.StringIO(pack_manifest if str(path) == "pack.xml" else manifest))), \
             patch.object(zipfile, "ZipFile", side_effect=lambda _: real_zip(buf)):
            runpy.run_path(str(SCRIPT), run_name="__main__")

    def test_signed_candidate(self):
        self.check(options=("--expected-version-code", "3", "--expected-version-name", "0.11"))

    def test_unsigned_inspection_only(self):
        with self.assertRaisesRegex(AssertionError, "not signed"):
            self.check(signed=False)
        self.check(signed=False, options=("--unsigned-verification",))

    def test_banned_permission(self):
        with self.assertRaisesRegex(AssertionError, "Unreviewed Android permissions"):
            self.check(permission="android.permission.REQUEST_INSTALL_PACKAGES")

    def test_wrong_target_package_version_or_debug(self):
        for kwargs in (dict(sdk=35), dict(package="wrong"), dict(debug=True),
                       dict(options=("--expected-version-code", "4")), dict(options=("--expected-version-name", "wrong"))):
            with self.subTest(**kwargs), self.assertRaises(AssertionError):
                self.check(**kwargs)

    def test_pack_is_present_install_time_and_nonduplicate(self):
        for kwargs in (dict(pack=False), dict(install=False), dict(duplicate=True)):
            with self.subTest(**kwargs), self.assertRaises(AssertionError):
                self.check(**kwargs)

    def test_native_lib_requires_alignment_review(self):
        with self.assertRaisesRegex(AssertionError, "16 KB"):
            self.check(native=True)

if __name__ == "__main__":
    unittest.main()
