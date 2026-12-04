# Second Brain > Space

The Obsidian vault as a solar system: the vault is the sun, each top-level folder a planet
(40+ notes get rings), each note a glowing moon, `[[links]]` threads of light between them.

## How it fits into Nyla OS

- `js/space.jsx` adds the Space tab to Second Brain and shows `space/index.html` in a same-origin
  frame, so the three.js canvas, bloom and key shortcuts stay out of the app.
- The frame reads notes through `window.Vault` in the parent page (`js/vault-bridge.js`), the folder
  already linked on the Second Brain page. Second Brain only shows the tab once that folder is
  linked and allowed. Nothing is copied, stored or synced.

## Files

- `js/graph.js`: notes → planets, regions (subfolders), word counts, dates and resolved wiki links.
  Semester HQ is gathered into one planet from every folder that holds it (`placeOf`).
  Tested by `tests/space-graph.test.mjs`.
- `js/note-md.js`: a note's markdown as safe HTML for the reader (click a note to read it; its
  `[[links]]` fly to that note). Tested by `tests/space-note-md.test.mjs`.
- `js/space.js`: the scene (sun, planets, rings, moons, links, stars, nebulae, camera, picking).
- `js/shaders.js`: GLSL for planets, sun, rings, moons, links and stars.
- `js/main.js`: loads the notes, then the overlay (greeting, search, planet list, note card, dock).
- three.js 0.170 loads from unpkg.

## Privacy

This repo is public. Vault contents never go in it. `scan.mjs` (Mac only, optional) writes
`space/data/vault.js` so the page also runs on its own, and `space/data/` is git-ignored.
