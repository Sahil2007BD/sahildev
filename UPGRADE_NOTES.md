# Sahil.dev — Visual & Code Upgrade

## Immersive 3D portfolio refresh
- Replaced the CSS-only orb and 2D starfield with a Three.js WebGL orbital sculpture and atmospheric scene across the public pages.
- Added pointer-led depth, scroll-linked rotation, pause-on-hidden behavior, and a reduced-motion static mode.
- Set a dark, cobalt visual system as the default while keeping the saved light/dark switch.
- Expanded the homepage hero and refined project cards, surfaces, borders, and type for a more deliberate portfolio presentation.
- Kept the scene procedural and lightweight so it does not require a model download. It uses the existing project screenshots and profile portrait.
- Updated portfolio copy and local run instructions.

The Three.js module loads from jsDelivr. CSS surfaces remain in place as a fallback if WebGL or the CDN is unavailable.

## Game and frame pacing update
- Added Signal Catch, a keyboard- and touch-friendly 20-second mini-game with a locally saved high score.
- Kept the orbital sculpture design unchanged.
- Capped the WebGL loop at 30 FPS, normalized rotation by elapsed frame time, and reduced render resolution plus ambient particles after repeated slow frames.
- The adaptive quality setting helps on slower devices; actual frame rate still depends on the browser, GPU, and system load.

## Preserved interactions
- Kept pointer-driven card depth, responsive navigation, search, theme and accent controls.
- Kept visible keyboard focus, reduced-motion handling, the contact form, admin vault, and GitHub CMS.
- Kept the WhatsApp click-to-chat URL in international format.

## Earlier validation
- `node --check main.js`
- `node --check admin.js`
- `python tools/check_site.py` — passed (6 pages, 169 references)
- `python tools/validate_data.py` — passed (site settings, 5 projects, 3 blog posts)
- HTML audit — no duplicate IDs or missing local links/assets found
- CSS parser — no top-level stylesheet syntax errors

A full interactive browser rendering check could not be completed in this execution environment. The project is still a static HTML/CSS/JS site and should be opened through a local HTTP server (not by double-clicking `index.html`) so the JSON CMS fetches work correctly.
