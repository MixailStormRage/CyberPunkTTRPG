"""Bundle d:/Gemini/Cyberpunk/sheet into a single self-contained HTML file."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHEET_DIR = ROOT / "sheet"
INDEX_PATH = SHEET_DIR / "index.html"
OUT_PATH = ROOT / "cyberpunk2020-single.html"

LINK_RE = re.compile(r'<link\s+rel="stylesheet"\s+href="([^"]+)"\s*/?>')
SCRIPT_RE = re.compile(r'<script(?:\s+defer)?\s+src="([^"]+)"></script>')


def escape_closing_tag(content: str, tag: str) -> str:
    return re.sub(rf"</{tag}", rf"<\/{tag}", content, flags=re.IGNORECASE)


def bundle() -> Path:
    html = INDEX_PATH.read_text(encoding="utf-8")

    def replace_css(match: re.Match[str]) -> str:
        rel_path = match.group(1)
        css_path = (SHEET_DIR / rel_path).resolve()
        css_text = escape_closing_tag(css_path.read_text(encoding="utf-8"), "style")
        return f"<style data-src=\"{rel_path}\">\n{css_text}\n  </style>"

    def replace_js(match: re.Match[str]) -> str:
        rel_path = match.group(1)
        js_path = (SHEET_DIR / rel_path).resolve()
        js_text = escape_closing_tag(js_path.read_text(encoding="utf-8"), "script")
        return f"<script data-src=\"{rel_path}\">\n{js_text}\n  </script>"

    bundled = LINK_RE.sub(replace_css, html)
    bundled = SCRIPT_RE.sub(replace_js, bundled)

    # Sanity check: no external local <link> or <script src=...> references left
    leftover_css = LINK_RE.findall(bundled)
    leftover_js = SCRIPT_RE.findall(bundled)
    if leftover_css or leftover_js:
        raise RuntimeError(f"Unbundled assets remain: css={leftover_css}, js={leftover_js}")

    OUT_PATH.write_text(bundled, encoding="utf-8")
    return OUT_PATH


if __name__ == "__main__":
    out = bundle()
    size_kb = out.stat().st_size / 1024
    print(f"Generated {out} ({size_kb:.1f} KB)")
