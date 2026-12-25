# Sahil.dev

An interactive portfolio for Mohammed Sahil Hoda. The site uses semantic HTML,
CSS, and JavaScript, with a Three.js scene for its WebGL atmosphere and orbital
sculpture.

## Run locally

The portfolio reads content from JSON files, so serve the folder over HTTP:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. Three.js loads from jsDelivr. Do not open `index.html`
directly as a `file://` URL: browsers block ES module imports from local files, so
the live WebGL sculpture cannot load. The CSS terminal artwork remains as a fallback.

## Pages

- `index.html` — introduction and selected work
- homepage — the 20-second Signal Catch mini-game with a saved personal best
- `projects.html` — project gallery
- `about.html` — background and skills
- `blog.html` — technical notes
- `contact.html` — contact options

Project, blog, and site content lives in `data/`. `tools/` contains the existing
data and site validation scripts.

See `UPGRADE_NOTES.md` for the latest visual and maintenance changes.
