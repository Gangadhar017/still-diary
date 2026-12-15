#!/usr/bin/env python3
"""Build offline HTML and optionally compile the Windows x64 launcher."""
from argparse import ArgumentParser
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
BUILD = ROOT / "build"

def standalone(native_ios=False):
    html = (WEB / "index.html").read_text(encoding="utf-8")
    for link in (
        '<link rel="manifest" href="manifest.webmanifest">',
        '<link rel="apple-touch-icon" href="icon-192.png">',
        '<link rel="icon" href="icon-192.png">',
    ):
        html = html.replace(link, "")
    css = (WEB / "style.css").read_text(encoding="utf-8")
    js = (WEB / "app.js").read_text(encoding="utf-8")
    if native_ios:
        js = js.replace("localStorage.", "(window.stillNativeStorage || localStorage).")
    html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "\n</style>")
    html = html.replace('<script src="app.js"></script>', "<script>\n" + js + "\n</script>")
    return html

def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--windows", action="store_true", help="compile the unsigned EXE (requires GNU binutils with i386pep)")
    parser.add_argument("--ios", action="store_true", help="refresh the bundled Xcode HTML resource")
    args = parser.parse_args()
    BUILD.mkdir(exist_ok=True)
    (BUILD / "Still.html").write_text(standalone(), encoding="utf-8")
    print("Created build/Still.html")
    if args.ios:
        resource = ROOT / "iOS" / "Still" / "Still.html"
        resource.write_text(standalone(native_ios=True), encoding="utf-8")
        print("Updated iOS/Still/Still.html")
    if args.windows:
        win = BUILD / "windows"
        win.mkdir(exist_ok=True)
        shutil.copy2(BUILD / "Still.html", win / "Still.html")
        for name in ("launcher.s", "build-windows.py"):
            shutil.copy2(ROOT / "windows" / name, win / name)
        subprocess.run([sys.executable, "build-windows.py"], cwd=win, check=True)
        shutil.copy2(win / "Still-Diary.exe", BUILD / "Still-Diary.exe")
        print("Created build/Still-Diary.exe")

if __name__ == "__main__":
    main()
