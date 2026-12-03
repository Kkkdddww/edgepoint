"""bandgap CLI

  bandgap ingest                         split textbook PDF into textbook/sections/*.md
  bandgap pages 131 133                  render PDF pages to PNG (for figures)
  bandgap verify  <episode_dir>          run physics checks only
  bandgap notes   <episode_dir>          summary-note PDF only (output/<id>_notes.pdf)
  bandgap narrate <episode_dir>          TTS → build/audio + timings.json
  bandgap build   <episode_dir> [-q draft|final] [--tts edge|espeak|silent] [--only scene ...]
                                         verify → narrate → render → subtitles → assemble → QA → notes
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys

from . import assemble, ingest, narrate, notes, qa, render, spec, subtitles, verify


def _dur(p) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "csv=p=0", str(p)], capture_output=True, text=True)
    return float(r.stdout.strip() or 0)


def main(argv=None):
    ap = argparse.ArgumentParser(prog="bandgap")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("ingest")
    p = sub.add_parser("pages"); p.add_argument("first", type=int); p.add_argument("last", type=int)
    for name in ("verify", "notes", "narrate", "build"):
        p = sub.add_parser(name)
        p.add_argument("episode")
        p.add_argument("--tts", default=None)
        p.add_argument("-q", "--quality", default="draft", choices=list(render.QUALITY))
        p.add_argument("--only", nargs="*")
        p.add_argument("--burn", action="store_true", help="burn subtitles into the picture")
        p.add_argument("--force", action="store_true", help="build even if a physics check fails")
    a = ap.parse_args(argv)

    if a.cmd == "ingest":
        return ingest.run()
    if a.cmd == "pages":
        print(ingest.pages_png(a.first, a.last))
        return
    ep = spec.load(a.episode)
    print(f"== {ep.id}: {ep.title}")
    if a.cmd == "notes":
        notes.build(ep, ep.notes)
        return
    print("[1/6] physics checks")
    checks, ok = verify.run(ep)
    if a.cmd == "verify":
        sys.exit(0 if ok else 1)
    if not ok and not a.force:
        sys.exit("physics check failed — fix the script or pass --force")
    print("[2/6] narration")
    timings = narrate.run(ep, a.tts)
    if a.cmd == "narrate":
        return
    print("[3/6] animation")
    vids = render.run(ep, a.quality, a.only)
    if a.only:
        print("partial render done:", *vids.values(), sep="\n  ")
        return
    print("[4/6] subtitles")
    subtitles.write(ep, timings)
    print("[5/6] assemble")
    final = assemble.run(ep, vids, a.quality, a.burn)
    print("[6/6] QA")
    qa.run(ep, final, checks, {k: _dur(v) for k, v in vids.items()})
    print("[+] summary notes")
    notes.build(ep, ep.notes)
    (ep.output / "build.json").write_text(json.dumps(
        {"video": str(final), "quality": a.quality, "tts": a.tts or ep.voice.get("backend")}, indent=1))


if __name__ == "__main__":
    main()
