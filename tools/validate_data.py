#!/usr/bin/env python3
"""Validate data/site.json, data/projects.json and data/blogs.json.

Rules are documented in data/SCHEMA.md. Exit code 1 prints every violation.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SLUG = re.compile(r"^[a-z0-9-]{2,60}$")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def fail(errors: list[str], where: str, msg: str) -> None:
    errors.append(f"{where}: {msg}")


def str_field(errors, obj, where, name, lo, hi, required=True):
    val = obj.get(name)
    if val is None:
        if required:
            fail(errors, where, f"missing field '{name}'")
        return None
    if not isinstance(val, str):
        fail(errors, where, f"'{name}' must be a string")
        return None
    if required and not (lo <= len(val.strip()) <= hi):
        fail(errors, where, f"'{name}' length must be {lo}-{hi} (got {len(val.strip())})")
    return val


def safe_url(val: str) -> bool:
    if not val:
        return True
    if val.startswith(("Images/", "./Images/")):
        return (ROOT / val.removeprefix("./")).is_file()
    return val.startswith(("https://", "http://"))


def validate_site(errors: list[str]) -> None:
    path = ROOT / "data" / "site.json"
    site = json.loads(path.read_text(encoding="utf-8"))
    hero = site.get("hero", {})
    stats = site.get("stats", {})
    quote = site.get("quote", {})
    str_field(errors, hero, "site.hero", "status", 3, 80)
    str_field(errors, hero, "site.hero", "lead", 20, 320)
    for key in ("shipped", "active", "reply"):
        str_field(errors, stats, "site.stats", key, 1, 16)
    str_field(errors, quote, "site.quote", "text", 10, 320)
    str_field(errors, quote, "site.quote", "author", 0, 80, required=False)


def validate_projects(errors: list[str]) -> list[dict]:
    path = ROOT / "data" / "projects.json"
    projects = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(projects, list) or not projects:
        fail(errors, "projects", "must be a non-empty array")
        return []
    seen: set[str] = set()
    for i, proj in enumerate(projects):
        where = f"projects[{i}]"
        pid = str_field(errors, proj, where, "id", 2, 60)
        if pid:
            if not SLUG.match(pid):
                fail(errors, where, f"id '{pid}' is not a lowercase slug")
            if pid in seen:
                fail(errors, where, f"duplicate id '{pid}'")
            seen.add(pid)
        str_field(errors, proj, where, "title", 2, 90)
        str_field(errors, proj, where, "description", 20, 400)
        str_field(errors, proj, where, "role", 0, 160, required=False)
        str_field(errors, proj, where, "status", 0, 24, required=False)
        image = str_field(errors, proj, where, "image", 1, 300)
        if image and not safe_url(image):
            fail(errors, where, f"image '{image}' is not a safe URL or existing Images/ path")
        for key in ("github", "demo"):
            url = str_field(errors, proj, where, key, 0, 300, required=False)
            if url and not safe_url(url):
                fail(errors, where, f"{key} '{url}' is not an http(s) URL")
        tags = proj.get("tags", [])
        if not isinstance(tags, list) or len(tags) > 8:
            fail(errors, where, "'tags' must be an array of at most 8 items")
        else:
            for tag in tags:
                if not isinstance(tag, str) or not (1 <= len(tag) <= 24):
                    fail(errors, where, f"tag '{tag}' must be a 1-24 char string")
        highlights = proj.get("highlights", [])
        if not isinstance(highlights, list) or len(highlights) > 5:
            fail(errors, where, "'highlights' must be an array of at most 5 items")
        else:
            for hl in highlights:
                if not isinstance(hl, str) or not (4 <= len(hl) <= 160):
                    fail(errors, where, f"highlight '{hl}' must be a 4-160 char string")
        if not isinstance(proj.get("featured", False), bool):
            fail(errors, where, "'featured' must be a boolean")
    return projects


def validate_blogs(errors: list[str]) -> list[dict]:
    path = ROOT / "data" / "blogs.json"
    blogs = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(blogs, list) or not blogs:
        fail(errors, "blogs", "must be a non-empty array")
        return []
    seen: set[str] = set()
    for i, post in enumerate(blogs):
        where = f"blogs[{i}]"
        pid = str_field(errors, post, where, "id", 2, 60)
        if pid:
            if not SLUG.match(pid):
                fail(errors, where, f"id '{pid}' is not a lowercase slug")
            if pid in seen:
                fail(errors, where, f"duplicate id '{pid}'")
            seen.add(pid)
        str_field(errors, post, where, "category", 2, 48)
        str_field(errors, post, where, "readTime", 2, 24)
        updated = str_field(errors, post, where, "updated", 10, 10, required=False)
        if updated and not DATE.match(updated):
            fail(errors, where, f"'updated' '{updated}' must be YYYY-MM-DD")
        str_field(errors, post, where, "title", 2, 90)
        str_field(errors, post, where, "summary", 20, 200)
        str_field(errors, post, where, "body", 40, 1200)
        str_field(errors, post, where, "codeSnippet", 0, 800, required=False)
        str_field(errors, post, where, "quote", 0, 240, required=False)
    return blogs


def main() -> int:
    errors: list[str] = []
    try:
        validate_site(errors)
        projects = validate_projects(errors)
        blogs = validate_blogs(errors)
    except (OSError, json.JSONDecodeError) as exc:
        print(f"FAIL cannot read data files: {exc}")
        return 1

    bad = bytes((0xEF, 0xBF, 0xBD))  # U+FFFD replacement character
    for rel in ("site.json", "projects.json", "blogs.json"):
        raw = (ROOT / "data" / rel).read_bytes()
        if bad in raw:
            fail(errors, f"data/{rel}", "contains U+FFFD replacement character (encoding damage)")

    if errors:
        print(f"FAIL {len(errors)} violation(s):")
        for err in errors:
            print(f"  - {err}")
        return 1
    print(f"OK site.json, projects.json ({len(projects)} items), blogs.json ({len(blogs)} items)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
