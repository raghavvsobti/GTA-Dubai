# The website

One page that shows the game and sends people to it. It has no packages and no framework.

```
node build.mjs
```

The page lands in `dist/`. Open it with any static server, for example `npx serve dist`.

- `site.json` holds the game's name, the address of the game and the portfolio link. Change the name there only.
- `page.html`, `style.css`, `app.js` are the page.
- `map/` holds the road map and the drive from the Burj Khalifa to each of the 99 places. `tools/landingMap.py` in the main folder writes it from `public/world`.
- `img/` holds pictures from the game. None of them is a drawing or a stock photo.

On Vercel the project uses this folder as its Root Directory. Each push to `main` that changes this folder publishes the page. The game itself has its own Vercel project.
