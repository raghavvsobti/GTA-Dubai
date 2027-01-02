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

- Progress lies in the browser, under the address. `/play/` and drive-dubai.vercel.app each keep their own. An account joins them.
- Accounts live on the server of drive-dubai.vercel.app. `vercel.json` passes `/api/` on to it, so that address has to stay up.
- The server then sees one network address for all players of this site, and its limits on sign-in tries count them together. To end that, give this project its own `api/` and `DATABASE_URL`.

## Vercel

The project uses this folder as its Root Directory. It builds on a push to `main` that changes this folder or has `[deploy]` in its message, which is also how the game goes live. drive-dubai.vercel.app is another project.
