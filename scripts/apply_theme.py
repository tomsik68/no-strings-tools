#!/usr/bin/env python3
"""Write the shared nostrings.tools theme into every app's index.html.

Each app keeps its styles inline (no shared .css file), so the theme is
duplicated as one <style> line marked /* nst-theme */. Edit THEME here, then:
    python3 scripts/apply_theme.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "frontend"

THEME = " ".join(line.strip() for line in """
:root{--ink:#0e1525;--muted:#465065;--page:#eef1f4;--paper:#fff;--rule:#c3cad5;--edge:#5b6578;--blue:#0a4bc2;--blue-dk:#083a96;--green:#146c2e;--red:#a4161a}
html,body{font-family:"Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:17px;line-height:1.55;color:var(--ink)}
h1,h2,h3,h4,h5,h6{font-family:inherit;color:var(--ink);line-height:1.2}
h1{font-size:2rem;font-weight:800;letter-spacing:-.02em;margin:.6em 0 .3em}
h2{font-size:1.3rem;font-weight:700} h3{font-size:1.1rem;font-weight:700}
body.w3-light-grey,body{background:var(--page)!important;color:var(--ink)!important}
.w3-card,.w3-card-2,.w3-card-4{box-shadow:none!important;border:2px solid var(--ink);border-radius:12px;background:var(--paper)}
[role=main]{margin-top:24px!important;margin-bottom:24px}
[role=main]>a[href="../"]:first-child{display:inline-flex;align-items:center;min-height:44px;font-weight:700}
.w3-small{font-size:.9rem!important} .w3-tiny{font-size:.8rem!important} .w3-medium{font-size:1rem!important}
.w3-text-grey,.w3-text-gray{color:var(--muted)!important}
a,.w3-text-blue{color:var(--blue)!important} a:hover{text-decoration:underline!important;text-underline-offset:3px}
.w3-text-green{color:var(--green)!important} .w3-text-red{color:var(--red)!important}
.w3-blue{background:var(--blue)!important;color:#fff!important} .w3-green{background:var(--green)!important;color:#fff!important} .w3-red{background:var(--red)!important;color:#fff!important}
.w3-button,.w3-btn{border-radius:8px;font-weight:700;min-height:44px;padding:8px 18px}
.w3-button:hover{background:#dde3ea!important;color:var(--ink)!important}
.w3-button.w3-blue:hover{background:var(--blue-dk)!important;color:#fff!important} .w3-button.w3-green,.w3-button.w3-orange{background:var(--blue)!important;color:#fff!important} .w3-button.w3-green:hover,.w3-button.w3-orange:hover{background:var(--blue-dk)!important;color:#fff!important} .w3-button.w3-red:hover{background:#7d0f12!important;color:#fff!important}
input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file]),select,textarea{font:inherit;color:var(--ink);background:var(--paper);border:2px solid var(--edge)!important;border-radius:8px;padding:8px 12px}
input:disabled,select:disabled,textarea:disabled,button:disabled{opacity:.55;cursor:not-allowed}
input[type=checkbox],input[type=radio],input[type=range]{accent-color:var(--blue)}
::placeholder{color:#5f697c;opacity:1}
:focus-visible{outline:3px solid var(--blue)!important;outline-offset:2px}
.w3-border{border-color:var(--rule)!important} hr{border:0;border-top:1px solid var(--rule)}
.w3-table td,.w3-table th,.w3-table-all td,.w3-table-all th{padding:8px 10px} .w3-bordered tr{border-bottom:1px solid var(--rule)!important}
body>section{max-width:min(640px,100% - 32px);margin-inline:auto;border-top-color:var(--rule)!important}
details summary{display:list-item;cursor:pointer;font-weight:700;color:var(--ink);padding:4px 0}
::selection{background:var(--blue);color:#fff}
.w3-button:not(.w3-blue,.w3-green,.w3-orange,.w3-red){border:2px solid var(--ink)!important;background:var(--paper)} .w3-button.w3-red,.w3-button.w3-red:hover{background:var(--paper)!important;color:var(--red)!important;border:2px solid var(--red)!important} .w3-button.w3-red:hover{background:#fbe9ea!important}
.nst-btn.nst-btn,.nst-chip.nst-chip,.nst-icon.nst-icon{font-family:inherit!important;cursor:pointer;box-shadow:none!important;text-decoration:none!important}
.nst-btn.nst-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px!important;padding:8px 18px!important;border:2px solid var(--ink)!important;border-radius:8px!important;background:var(--paper)!important;color:var(--ink)!important;font-weight:700!important}
.nst-btn.nst-btn:hover:not(:disabled){background:#dde3ea!important}
.nst-btn.nst-btn.nst-primary{background:var(--blue)!important;border-color:var(--blue)!important;color:#fff!important} .nst-btn.nst-btn.nst-primary:hover:not(:disabled){background:var(--blue-dk)!important;border-color:var(--blue-dk)!important}
.nst-btn.nst-btn.nst-danger{border-color:var(--red)!important;color:var(--red)!important} .nst-btn.nst-btn.nst-danger:hover:not(:disabled){background:#fbe9ea!important}
.nst-chip.nst-chip{min-height:44px!important;padding:6px 16px!important;border:2px solid var(--rule)!important;border-radius:999px!important;background:var(--paper)!important;color:var(--ink)!important;font-weight:600!important}
.nst-chip.nst-chip:hover{border-color:var(--ink)!important} .nst-chip.nst-chip.active,.nst-chip.nst-chip.selected,.nst-chip.nst-chip[aria-pressed=true],.nst-chip.nst-chip[aria-selected=true]{background:var(--ink)!important;border-color:var(--ink)!important;color:#fff!important}
.nst-icon.nst-icon{display:inline-grid;place-items:center;min-width:44px!important;min-height:44px!important;padding:0!important;border:0!important;border-radius:8px!important;background:none!important;color:var(--edge)!important;font-size:1.25rem!important;line-height:1!important}
.nst-icon.nst-icon:hover{background:#fbe9ea!important;color:var(--red)!important}
@media (max-width:600px){[role=main]{margin-left:10px!important;margin-right:10px!important;padding:12px 16px!important}}
""".strip().splitlines())

LINE = f"<style>/* nst-theme */ {THEME}</style>"
PATTERN = re.compile(r"<style>/\* (?:W3 colours darkened to meet WCAG AA contrast|nst-theme) \*/.*?</style>")


def main():
    changed = 0
    for page in sorted(ROOT.glob("*/index.html")):
        text = page.read_text(encoding="utf-8")
        new, n = PATTERN.subn(lambda _: LINE, text, count=1)
        if n and new != text:
            page.write_text(new, encoding="utf-8")
            changed += 1
    print(f"Themed {changed} page(s)")


if __name__ == "__main__":
    main()
