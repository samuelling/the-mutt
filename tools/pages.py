#!/usr/bin/env python3
"""Writes credits.html from CREDITS.md, and privacy.html and support.html from docs/pages/*.md, in the site's own look.
Run after editing any of them:  python3 -I tools/pages.py"""
import html, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGE = """<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>The Mutt: {title}</title>
<!-- made by tools/pages.py from {src} -->
<link rel="stylesheet" href="css/style.css">
<style>
body {{ padding: 0; }}
main {{ max-width: 44rem; margin: 0 auto; padding: 1.4rem max(1.1rem, env(safe-area-inset-right)) calc(3rem + env(safe-area-inset-bottom)) max(1.1rem, env(safe-area-inset-left)); overflow-wrap: anywhere; }}
h1 {{ font: 500 2.2rem/1.1 var(--head); letter-spacing: -0.02em; margin: 1rem 0 1rem; }}
h2 {{ font: 500 1.3rem/1.2 var(--head); margin: 1.8rem 0 0.4rem; }}
.mega {{ margin-top: 1.6rem; }}
li {{ margin: 0.35rem 0; }}
.back {{ display: inline-block; padding: 0.7rem 0; }}
</style>
<main>
<a class="back" href="index.html">Back to The Mutt</a>
{body}
<p><a class="mega" href="https://megazine.org/" target="_blank" rel="noopener" aria-label="A MEGAzine production"><span>a <img src="css/megazine.svg" alt=""> production</span></a></p>
</main>
</html>
"""

def inline(t):
    keep = []
    def hold(s): keep.append(s); return f"\x00{len(keep) - 1}\x00"
    t = re.sub(r"`([^`]+)`", lambda m: hold(f"<code>{html.escape(m[1])}</code>"), t)
    t = html.escape(t, quote=False)
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", lambda m: hold(f'<a href="{html.escape(m[2])}">{m[1]}</a>'), t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    return re.sub(r"\x00(\d+)\x00", lambda m: keep[int(m[1])], t)

def convert(md):
    out, depth, para = [], 0, []
    def flush():
        if para: out.append("<p>" + inline(" ".join(para)) + "</p>"); para.clear()
    def level(n):
        nonlocal depth
        while depth < n: out.append("<ul>"); depth += 1
        while depth > n: out.append("</ul>"); depth -= 1
    for line in md.splitlines():
        head, item = re.match(r"(#+) (.*)", line), re.match(r"( *)- (.*)", line)
        if head: flush(); level(0); out.append(f"<h{len(head[1])}>{inline(head[2])}</h{len(head[1])}>")
        elif item: flush(); level(1 + (len(item[1]) >= 2)); out.append(f"<li>{inline(item[2])}</li>")
        elif not line.strip(): flush()
        else:
            level(0); para.append(line.strip())
    flush(); level(0)
    return "\n".join(out)

for title, src, dst in [("credits", "CREDITS.md", "credits.html"), ("privacy", "docs/pages/privacy.md", "privacy.html"), ("support", "docs/pages/support.md", "support.html")]:
    body = convert(open(os.path.join(ROOT, src), encoding="utf-8").read())
    open(os.path.join(ROOT, dst), "w", encoding="utf-8").write(PAGE.format(title=title, src=src, body=body))
    print(dst, len(body))
