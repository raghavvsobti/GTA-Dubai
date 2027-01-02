# The website

One page that shows the game, with the game itself at `/play/`. The page has no packages and no framework.

```
node build.mjs
```

The page lands in `dist/`. Open it with any static server, for example `npx serve dist`.

- `site.json` holds the game's name, the address of the game and the portfolio link. Change the name there only.
- `page.html`, `style.css`, `app.js` are the page.
- `map/` holds the road map and the drive from the Burj Khalifa to each of the 99 places. `tools/landingMap.py` in the main folder writes it from `public/world`.
- `img/` holds pictures from the game. None of them is a drawing or a stock photo.

## Downloads

`site.json` holds the address and the size of each app. An app without an address shows "Coming soon".

## The game at /play/

`node build.mjs --game` builds the page and then the game of the same commit into `dist/play/`. It needs the packages of the main folder (`npm ci`). So `/play/` always runs the version on `main`.

- Progress lies in the browser under the address, not under the path. So a player of the game at the root finds it again at `/play/`.
- Until 0.24.0 the game lay at the root. `old-sw.js` becomes `/sw.js` and replaces its worker in the browsers of those players. Keep both for good: nobody knows who comes back after a year.
- `vercel.json` in the main folder sends old links with `?m=` or `?free=`, the start page of a game on a home screen and the map desk at `/admin` to their new places. It also serves `/world/` and `/assets/` from `/play/`, for an old game that is still open.

## Vercel

Page, game and accounts are one project, drive-dubai, built from the main folder by `vercel.json`. It builds only on a commit with `[deploy]` in its message, on any branch. The apps still pack the plain build of the game (`npx vite build`, folder `dist`).
