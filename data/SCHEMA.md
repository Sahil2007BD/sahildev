# Content data schema

These files are the site's content source. `tools/validate_data.py` checks every
rule below before anything ships, and the admin panel enforces the same limits
before committing to GitHub.

## data/site.json

| Field | Type | Rules |
| --- | --- | --- |
| repo.owner | string | GitHub owner login |
| repo.name | string | repository name |
| repo.branch | string | branch name, default `main` |
| hero.status | string | 3–80 chars, shown in the hero pill |
| hero.lead | string | 20–320 chars, hero paragraph |
| stats.shipped / active / reply | string | 1–16 chars each |
| quote.text | string | 10–320 chars |
| quote.author | string | 0–80 chars |

## data/projects.json

Array of project objects:

| Field | Type | Rules |
| --- | --- | --- |
| id | string | slug: `a-z0-9-`, 2–60 chars, unique |
| title | string | 2–90 chars |
| description | string | 20–400 chars |
| role | string | 0–160 chars, exact contribution |
| status | string | 0–24 chars, e.g. `Live demo` |
| highlights | string[] | 0–5 items, each 4–160 chars |
| image | string | `Images/...` path that exists, or `http(s)://` |
| github | string | `https://github.com/...` or empty |
| demo | string | `http(s)://` or empty |
| tags | string[] | 0–8 items, each 1–24 chars |
| featured | boolean | first 3 featured items render on the home page |

## data/blogs.json

Array of post objects:

| Field | Type | Rules |
| --- | --- | --- |
| id | string | slug: `a-z0-9-`, 2–60 chars, unique, used as anchor |
| category | string | 2–48 chars |
| readTime | string | 2–24 chars |
| updated | string | `YYYY-MM-DD`, last content review date |
| title | string | 2–90 chars |
| summary | string | 20–200 chars, home teaser |
| body | string | 40–1200 chars |
| codeSnippet | string | 0–800 chars, optional |
| quote | string | 0–240 chars, optional |

All text renders as plain text (`textContent`), never as HTML, so code and copy
cannot inject markup into pages.
