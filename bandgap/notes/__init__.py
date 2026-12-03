"""Lecture summary notes (강의요약노트) — `notes:` in lecture.yaml → 16:9 PDF.

Design: dark slate cover/divider cards; content pages with a centered "# topic" pill,
question chips on the left, answer cards on the right, and a dashed "직관 코멘트" box.
Inline markup in cards: **bold**, $inline math$, $$display math$$ (KaTeX).

notes:
  footer: "Ch7. The Semiconductor in Equilibrium"
  pages:
    - cover:   {kicker, title, tags: [..]}
    - divider: {title, tags: [..]}
    - title: "7.3 …"
      topic: "n(E) = g·f"
      groups: [{q: "질문?", cards: ["**키워드** : 설명 $E_F$", ...]}]
      comment: "직관 코멘트 …"
"""
from __future__ import annotations

import html
import re
import subprocess
from pathlib import Path

from ..spec import ROOT, Episode

HERE = Path(__file__).parent


def _inline(s: str) -> str:
    # protect math with placeholders (so **bold** may wrap math), escape, bold, restore
    maths: list[str] = []

    def keep(m):
        maths.append(html.escape(m.group(0), quote=False))
        return f"\x00{len(maths) - 1}\x00"

    t = re.sub(r"\$\$.+?\$\$|\$.+?\$", keep, s, flags=re.S)
    t = html.escape(t, quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t, flags=re.S).replace("\n", "<br>")
    return re.sub(r"\x00(\d+)\x00", lambda m: maths[int(m.group(1))], t)


def _page(p: dict, n: int, footer: str) -> str:
    foot = f'<div class="pno">{n}</div><div class="foot">{html.escape(footer)}</div>'
    if "cover" in p or "divider" in p:
        c = p.get("cover") or p.get("divider")
        kick = f'<div class="kicker">{html.escape(c["kicker"])}</div>' if c.get("kicker") else ""
        tags = "<br>".join("# " + _inline(t) for t in c.get("tags", []))
        return (f'<section class="page cover">{foot}<div class="slate">{kick}'
                f'<h1>{_inline(c["title"])}</h1><div class="tags">{tags}</div></div></section>')
    groups = []
    for g in p.get("groups", []):
        cards = "".join(
            f'<div class="card{" math" if c.strip().startswith("$$") else ""}">{_inline(c)}</div>'
            for c in g["cards"])
        q = f'<div class="q">{_inline(g["q"])}</div>' if g.get("q") else "<div></div>"
        groups.append(f'<div class="group">{q}<div class="cards">{cards}</div></div>')
    cmt = (f'<div class="cmt"><span class="badge">직관 코멘트</span><div>{_inline(p["comment"])}</div></div>'
           if p.get("comment") else "")
    pill = f'<div class="pill"># {_inline(p["topic"])}</div>' if p.get("topic") else ""
    return (f'<section class="page">{foot}<h2 class="ttl">{_inline(p["title"])}</h2>{pill}'
            f'<div class="body">{"".join(groups)}</div>{cmt}</section>')


def build(ep: Episode, notes: dict) -> Path | None:
    if not notes:
        return None
    katex = ROOT / "node_modules" / "katex" / "dist"
    if not katex.exists():
        raise SystemExit("run `npm install` first (KaTeX is needed for notes)")
    work = ep.build / "notes"
    prev = work / "previews"
    prev.mkdir(parents=True, exist_ok=True)
    for old in prev.glob("p*.png"):
        old.unlink()
    footer = notes.get("footer", "")
    pages = "\n".join(_page(p, i + 1, footer) for i, p in enumerate(notes["pages"]))
    doc = f"""<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<link rel="stylesheet" href="{katex.as_uri()}/katex.min.css">
<link rel="stylesheet" href="{(HERE / 'style.css').as_uri()}">
<script src="{katex.as_uri()}/katex.min.js"></script>
<script src="{katex.as_uri()}/contrib/auto-render.min.js"></script>
</head><body>{pages}
<script>
renderMathInElement(document.body, {{delimiters: [
  {{left: "$$", right: "$$", display: true}}, {{left: "$", right: "$", display: false}}],
  throwOnError: false}});
window.__mathDone = true;
</script></body></html>"""
    src = work / "notes.html"
    src.write_text(doc, encoding="utf-8")
    ep.output.mkdir(parents=True, exist_ok=True)
    pdf = ep.output / f"{ep.id}_notes.pdf"
    subprocess.run(["node", str(HERE / "print.cjs"), str(src), str(pdf), str(prev)],
                   check=True, cwd=ROOT)
    print(f"notes: {pdf} ({len(notes['pages'])} pages)")
    return pdf
