#!/usr/bin/env python3
"""Rebuild LLN-Offline.zip and both SHA-256 checksum copies.

Uses only the Python standard library. Fixed timestamps and sorted entries make
the build reproducible. Checksum files are never added to the ZIP.
"""

import hashlib
import os
import stat
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VERSION = "v1.0.1"
ZIP_NAME = "LLN-Offline.zip"
CHECKSUM_NAME = "LLN-Offline.zip.sha256"
PREFIX = "LLN-Offline"
# Fixed timestamp for every ZIP entry so rebuilds are byte-identical.
ZIP_DATE = (2026, 12, 20, 0, 0, 0)

HTML_PAGES = [
    "index.html",
    "lln.html",
    "playground.html",
    "questions.html",
    "montecarlo-guide.html",
    "montecarlo.html",
    "privacy.html",
    "terms.html",
    "contact.html",
    "download.html",
]
ROOT_FILES = HTML_PAGES + [
    "_redirects",
    "_headers",
    "README.md",
    "Start_LLN_Offline.bat",
    "Start_LLN_Offline.sh",
]
DIRS = ["", "static", "static/js", "static/js/locales", "static/js/stages", "static/js/vendor"]


def site_assets():
    return sorted(
        path.relative_to(ROOT).as_posix()
        for path in (ROOT / "static").rglob("*")
        if path.is_file()
        and not path.name.lower().endswith(".sha256")
        and path.name != ZIP_NAME
    )


def build_zip(target):
    assets = site_assets()
    missing = [rel for rel in ROOT_FILES + assets if not (ROOT / rel).is_file()]
    if missing:
        raise SystemExit("Missing build inputs: " + ", ".join(missing))
    fd, tmp_name = tempfile.mkstemp(prefix="lln_zip_", suffix=".zip", dir=str(ROOT))
    os.close(fd)
    try:
        with zipfile.ZipFile(tmp_name, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
            for folder in DIRS:
                info = zipfile.ZipInfo(f"{PREFIX}/{folder}/" if folder else f"{PREFIX}/", ZIP_DATE)
                info.external_attr = ((stat.S_IFDIR | 0o755) << 16) | 0x10
                info.compress_type = zipfile.ZIP_STORED
                archive.writestr(info, b"")
            for rel in ROOT_FILES + assets:
                source = ROOT / rel
                info = zipfile.ZipInfo(f"{PREFIX}/{rel}", ZIP_DATE)
                mode = 0o755 if source.suffix == ".sh" else 0o644
                info.external_attr = (stat.S_IFREG | mode) << 16
                info.compress_type = zipfile.ZIP_DEFLATED
                archive.writestr(info, source.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        os.replace(tmp_name, target)
    except BaseException:
        if os.path.exists(tmp_name):
            os.remove(tmp_name)
        raise
    with zipfile.ZipFile(target) as archive:
        bad = archive.testzip()
        if bad is not None:
            raise SystemExit(f"ZIP integrity check failed at {bad}")
        checksum_entries = [name for name in archive.namelist() if name.lower().endswith(".sha256")]
        if checksum_entries:
            raise SystemExit("Checksum file found inside ZIP: " + ", ".join(checksum_entries))
    return len(assets)


def write_checksums(target):
    digest = hashlib.sha256(target.read_bytes()).hexdigest()
    data = (digest + "\n").encode("ascii")
    copies = [ROOT / CHECKSUM_NAME, ROOT / "static" / CHECKSUM_NAME]
    for path in copies:
        path.write_bytes(data)
    if copies[0].read_bytes() != copies[1].read_bytes():
        raise SystemExit("Checksum copies do not match")
    return digest


def main():
    target = ROOT / ZIP_NAME
    asset_count = build_zip(target)
    digest = write_checksums(target)
    print(f"Built {ZIP_NAME} ({target.stat().st_size} bytes, {asset_count} static files)")
    print(f"SHA-256 {digest}")
    print(f"Wrote {CHECKSUM_NAME} and static/{CHECKSUM_NAME}")


if __name__ == "__main__":
    main()
