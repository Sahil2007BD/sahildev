# Sahil.dev

An interactive portfolio for Mohammed Sahil Hoda. The site uses semantic HTML,
CSS, and JavaScript, with a Three.js scene for its WebGL atmosphere and orbital
sculpture.

## Run locally

The portfolio reads content from JSON files, so serve the folder over HTTP:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. Three.js loads from jsDelivr. If WebGL or the CDN is
unavailable, the site keeps its CSS surfaces and content.

## Pages

- `index.html` — introduction and selected work
- `projects.html` — project gallery
- `about.html` — background and skills
- `blog.html` — technical notes
- `contact.html` — contact options

Project, blog, and site content lives in `data/`. `tools/` contains the existing
data and site validation scripts.

See `UPGRADE_NOTES.md` for the latest visual and maintenance changes.
