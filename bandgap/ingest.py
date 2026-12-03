"""Stage 0 — split the textbook PDF into per-chapter text (+ page images on demand),
so Claude Code can read exactly the pages an episode is built from."""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

from .spec import ROOT

TB = ROOT / "textbook"


def find_pdf() -> Path:
    pdfs = sorted(TB.glob("*.pdf"))
    if not pdfs:
        raise SystemExit("put the textbook PDF in textbook/")
    return pdfs[0]


def run():
    pdf = find_pdf()
    txt = subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True,
                         text=True, check=True).stdout
    pages = txt.split("\f")
    starts = []
    for i, p in enumerate(pages):
        for l in p.splitlines()[:6]:
            m = re.match(r"\s*(Chapter\s+(\d+)|Appendix\s+([A-C]))\s*$", l)
            if m:
                starts.append((i, m.group(2) and f"ch{int(m.group(2)):02d}" or f"app{m.group(3)}"))
    out = TB / "sections"
    out.mkdir(parents=True, exist_ok=True)
    index = ["# Textbook index (pdf page numbers)", ""]
    for n, (i, name) in enumerate(starts):
        j = starts[n + 1][0] if n + 1 < len(starts) else len(pages)
        body = "".join(f"\n\n<!-- pdf page {k + 1} -->\n{pages[k]}" for k in range(i, j))
        (out / f"{name}.md").write_text(body, encoding="utf-8")
        title = next((l.strip() for l in pages[i].splitlines()[3:10] if l.strip()
                      and not l.strip().startswith(("Chapter", "Appendix", "Reading"))), "")
        index.append(f"- {name}: pages {i + 1}–{j} — {title}")
    (TB / "INDEX.md").write_text("\n".join(index) + "\n", encoding="utf-8")
    print(f"ingest: {len(starts)} chapters → {out}")


def pages_png(first: int, last: int, dpi: int = 110) -> Path:
    d = TB / "pages"
    d.mkdir(parents=True, exist_ok=True)
    subprocess.run(["pdftoppm", "-png", "-r", str(dpi), "-f", str(first), "-l", str(last),
                    str(find_pdf()), str(d / "p")], check=True)
    return d
