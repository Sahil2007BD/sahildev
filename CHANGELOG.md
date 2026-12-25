## 2026-12-25 — 3D visual refresh and maintenance fixes

- Added a layered 3D hero scene and ambient 3D page-header elements.
- Extended pointer tilt to project cards, including cards rendered later by the CMS.
- Improved tilt performance with animation-frame scheduling and reduced-motion/touch safeguards.
- Synced the particle field with the active accent hue and guarded unsupported canvas contexts.
- Corrected WhatsApp click-to-chat links.
- Added `UPGRADE_NOTES.md` with implementation and validation details.

# Changelog

## 2026-12-25 — blueprint batch

Built from the Development Blueprint (100 recommendations + 32 interaction
concepts). This release lands the high-priority slice of it.

### Fixed

- `data/site.json` and `data/blogs.json` carried mojibake (U+FFFD) characters in
  the hero lead and blog category badges; both files are clean UTF-8 now.
- Admin edits no longer drop the new project fields (`role`, `status`,
  `highlights`) or a blog post's `updated` date when saving.

### Added

- Project evidence: every project now records an exact role, a status badge, and
  up to five highlight bullets, rendered on the site from `data/projects.json`.
- SEO: canonical URLs on every page, `robots.txt` (admin route disallowed),
  `sitemap.xml` covering the five public pages, and Person JSON-LD on the home
  page.
- Accessibility: skip link, `<nav>` landmark, `aria-current` on the active nav
  link, labeled form validation errors with `aria-invalid` and
  `aria-describedby`, live-region result counts, and reduced-motion handling
  for every new effect.
- Performance: scripts load with `defer`, images carry `width`/`height`,
  `loading="lazy"`, and `decoding="async"`; content fetches time out after 8s.
- Reliability: failed `data/*.json` loads show a visible notice instead of a
  silent fallback; the starfield pauses when the tab is hidden.
- Interactive features from the blueprint: Ctrl/Cmd+K command palette with
  keyboard navigation, `?` shortcut help, live project search plus tag filters,
  blog search, copy buttons on every code block, copy-link buttons on articles,
  accent color picker (persisted), back-to-top footer action, and contact-form
  live validation with a honeypot.
- 3D interactions: the hero canvas is now a depth-projected 3D starfield that
  parallaxes with the pointer, and cards tilt in 3D under the cursor. Both are
  disabled under reduced motion and skipped on touch devices.

### Admin panel

- Content is validated before any GitHub commit: slug ids, duplicate ids,
  field lengths, tag counts, highlight counts, and URL schemes, matching
  `data/SCHEMA.md` and the repository checks below.

### Repository checks

- `tools/validate_data.py` validates all three data files against the schema.
- `tools/check_site.py` checks internal links, anchors, assets, canonical tags,
  sitemap and robots coverage, scans for committed secrets, and smoke-GETs
  every page from a loopback server (`--serve`).
