# Seasons of Ireland palette

A material palette for a shop interior. Every material is drawn by code, with no image files. Drag swatches onto the board, change the season, and dress shop fittings in the Shop tab.

## Put it online

1. Upload everything in this folder to the repository, with `index.html` at the top level.
2. Go to Settings, then Pages. Choose "Deploy from a branch", then `main` and `/ (root)`.
3. After a minute or two the app is at `https://YOUR-NAME.github.io/REPO-NAME/`.

## Run it on a computer

There is nothing to install or build. Start a small web server in this folder and open http://localhost:8000:

    python3 -m http.server 8000

## Good to know

- Boards are saved in the browser, on the device being used.
- An internet connection is needed: three.js loads from jsDelivr.
- `materials.js` holds the materials, `seasons.js` the season palettes, `weave.js` the real 3D threads and grass, `shop.js` the shop fittings.

Uses [three.js](https://threejs.org) (MIT).
