# Wildling Tales: notes for Claude

A creature-collecting role-playing game in the browser. Live: https://novaimario.github.io/pokelike/

## Commands
| Do | Command |
|---|---|
| run it locally | `python -m http.server 8000` |
| test | `npm test` |
| win rates | `node tools/balance.js` |

## Where to start reading
- `README.md`, "How it's built".

## Going live
Push to `main`: GitHub Actions runs the tests, then publishes the site to GitHub Pages.

## Watch out
- Plain ES modules with no build step and no dependencies. They don't load from `file://`: use a local server, and
  reload without the cache (Ctrl+Shift+R) after an edit.
- All creatures, items, signs and texts are original: keep them unlike any existing game.
- After changing creatures or moves run the balance table.
- Keep the numbers in `README.md` true: measure again when you change what they describe.
- Never commit keys, passwords or `.env` files.
