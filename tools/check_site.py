#!/usr/bin/env python3
"""Static site checks: internal links, anchors, assets, SEO basics, smoke GETs.

Usage:
    python tools/check_site.py            # static checks only
    python tools/check_site.py --serve    # also serve the repo and GET every page
"""

from __future__ import annotations

import http.server
import re
import socketserver
import sys
import threading
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parent.parent
PAGES = ["index.html", "about.html", "projects.html", "blog.html", "contact.html", "admin.html"]
BASE = "https://sahil2007bd.github.io/sahildev/"

ATTRS = ("href", "src", "action")


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []
        self.ids: set[str] = set()
        self.titles: list[str] = []
        self.descriptions: list[str] = []
        self.canonicals: list[str] = []
        self._in_title = False
        self._in_desc = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "main" and "id" not in a:
            self.ids.add("__main_missing_id__")
        if "id" in a:
            self.ids.add(a["id"])
        for attr in ATTRS:
            if attr in a:
                self.links.append(a[attr])
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href", ""))
        if tag == "title":
            self._in_title = True
        if tag == "meta" and a.get("name") == "description":
            self._in_desc = True

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        if tag == "meta":
            self._in_desc = False

    def handle_data(self, data):
        if self._in_title:
            self.titles.append(data.strip())
        if self._in_desc:
            self.descriptions.append(data.strip())


def parse_page(path: Path) -> PageParser:
    parser = PageParser()
    parser.feed(path.read_text(encoding="utf-8"))
    parser.close()
    return parser


def external(url: str) -> bool:
    return url.startswith(("http://", "https://", "//"))


def mail_or_tel_or_anchor(url: str) -> bool:
    return url.startswith(("mailto:", "tel:", "#", "javascript:", "data:"))


def static_checks(errors: list[str], notes: list[str]) -> dict[str, PageParser]:
    parsed = {}
    for name in PAGES:
        path = ROOT / name
        if not path.is_file():
            fail(errors, name, "page file missing")
            continue
        p = parse_page(path)
        parsed[name] = p
        if not p.titles or not p.titles[0]:
            fail(errors, name, "missing <title>")
        if not p.descriptions:
            fail(errors, name, "missing meta description")
        expected_canonical = BASE if name == "index.html" else urljoin(BASE, name)
        if not p.canonicals:
            fail(errors, name, "missing canonical link")
        elif p.canonicals[0] != expected_canonical:
            fail(errors, name, f"canonical '{p.canonicals[0]}' does not match {expected_canonical}")
        if "__main_missing_id__" in p.ids:
            fail(errors, name, "<main> has no id= for the skip link target")

    # robots + sitemap must exist and cover public pages
    robots = ROOT / "robots.txt"
    if not robots.is_file() or "Disallow: /admin.html" not in robots.read_text(encoding="utf-8"):
        fail(errors, "robots.txt", "missing or does not disallow admin.html")
    sitemap = ROOT / "sitemap.xml"
    if not sitemap.is_file():
        fail(errors, "sitemap.xml", "missing")
    else:
        sm = sitemap.read_text(encoding="utf-8")
        for name in PAGES:
            if name == "admin.html":
                if urljoin(BASE, name) in sm:
                    fail(errors, "sitemap.xml", "lists admin.html (must stay out of search)")
            elif urljoin(BASE, name) not in sm:
                fail(errors, "sitemap.xml", f"missing {name}")

    for name, p in parsed.items():
        for url in p.links:
            if not url or mail_or_tel_or_anchor(url) or url.startswith("whatsapp:") or url.startswith("#"):
                continue
            if external(url):
                continue
            clean = url.split("#")[0].split("?")[0]
            if not clean:
                continue
            target = ROOT / clean.lstrip("/")
            if not target.is_file():
                fail(errors, name, f"broken local reference '{url}'")
        for url in p.links:
            if url.startswith("#") and len(url) > 1:
                anchor = url[1:]
                if anchor not in p.ids and anchor not in parsed.get("blog.html", p).ids:
                    fail(errors, name, f"broken same-page anchor '{url}'")

    # cross-page anchors like blog.html#why-i-choose-css
    blog_ids = parsed["blog.html"].ids if "blog.html" in parsed else set()
    for name, p in parsed.items():
        for url in p.links:
            if external(url) or mail_or_tel_or_anchor(url) or "#" not in url:
                continue
            page_part, anchor = url.split("#", 1)
            if page_part not in PAGES:
                continue
            target_ids = parsed[page_part].ids if page_part in parsed else set()
            if anchor not in target_ids and anchor not in blog_ids and page_part != "blog.html":
                fail(errors, name, f"broken cross-page anchor '{url}'")

    notes.append(f"checked {len(parsed)} pages, {sum(len(p.links) for p in parsed.values())} references")
    return parsed


def smoke_serve(errors: list[str], notes: list[str]) -> None:
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT), **kwargs)

        def log_message(self, *args):
            pass

    with socketserver.TCPServer(("127.0.0.1", 0), Handler) as httpd:
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        import urllib.request

        for name in PAGES + ["style.css", "main.js", "admin.js", "robots.txt", "sitemap.xml",
                             "data/site.json", "data/projects.json", "data/blogs.json"]:
            url = f"http://127.0.0.1:{port}/{name}"
            try:
                with urllib.request.urlopen(url, timeout=5) as res:
                    code = res.status
                    body = res.read()
            except Exception as exc:  # noqa: BLE001
                fail(errors, name, f"smoke GET failed: {exc}")
                continue
            if code != 200:
                fail(errors, name, f"smoke GET returned {code}")
            if name.endswith(".html") and b"\xef\xbf\xbd" in body:
                fail(errors, name, "served HTML contains U+FFFD replacement character")
            if name.endswith(".json") and b"\xef\xbf\xbd" in body:
                fail(errors, name, "served JSON contains U+FFFD replacement character")
        httpd.shutdown()
    notes.append("smoke GETs served on 127.0.0.1 passed")


def fail(errors: list[str], where: str, msg: str) -> None:
    errors.append(f"{where}: {msg}")


def main() -> int:
    errors: list[str] = []
    notes: list[str] = []
    static_checks(errors, notes)
    if "--serve" in sys.argv:
        smoke_serve(errors, notes)
    for note in notes:
        print(f"note: {note}")
    secret_scan(errors)
    if errors:
        print(f"FAIL {len(errors)} problem(s):")
        for err in errors:
            print(f"  - {err}")
        return 1
    print("OK all site checks passed")
    return 0


SECRET_PATTERNS = (
    re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"gh[pousr]_[A-Za-z0-9]{30,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    re.compile(r"AIza[0-9A-Za-z\-_]{30,}"),
)


def secret_scan(errors: list[str]) -> None:
    for path in ROOT.rglob("*"):
        if not path.is_file() or any(part in {".git", "node_modules"} for part in path.parts):
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for pattern in SECRET_PATTERNS:
            match = pattern.search(text)
            if match:
                fail(errors, str(path.relative_to(ROOT)), f"possible secret matches {pattern.pattern[:24]}…")


if __name__ == "__main__":
    sys.exit(main())
