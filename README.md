# Wildling Tales

A creature-collecting RPG that runs in the browser. Pick one of three starters, catch and raise
Wildlings, earn three badges, take on the Four Wardens and Champion Aurelio, then sail to Starfall
Isle for the post-game.

**Play it:** https://novaimario.github.io/pokelike/

![A wild battle: a Capture Orb flies towards Breezel, with Cindercub on the near side](docs/hero.png)

## What's in it

- **48 Wildlings** across 12 types, with 82 moves, 19 traits and evolutions. Every creature is drawn
  procedurally on the canvas and has its own cry.
- **21 maps**: towns, routes, a forest, a volcanic cave, a snowy peak, Proving Ridge, the League and an
  island, with doors, ledges, tall grass, fishing spots and hidden items.
- **41 trainers** who challenge you when you walk into their line of sight, including three Trial
  Leaders, your rival Rowan (who always picks the starter that beats yours) and a Champion rematch.
- A story from the first morning at home to the Hall of Fame, plus gifts, a trade, a Field Guide,
  shops, a storage box and two legendary Wildlings.
- Day and night follow your clock. It snows on the peak, leaves fall in the forest and the cave is dark.
- A chiptune soundtrack synthesised live with Web Audio: 22 songs and 8 jingles, no audio files.
- Saves in your browser. Saves from the first version upgrade automatically and keep your team.
- On-screen D-pad, A/B and RUN buttons on phones and tablets.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Move |
| Z / Enter / Space | Talk, confirm |
| X / Esc | Menu, back |
| Shift (hold) | Run |

## How it's built

Plain ES modules, Canvas 2D and Web Audio. No framework, no build step and no dependencies.

```
js/core/    the rules, with no DOM: battle engine, creature growth, seeded RNG, map helpers,
            and a headless battle simulator
js/data/    species, moves, types, traits, items and every map
js/game/    the overworld, battles, menus, story scripts and scenes
js/render/  tiles, people, creatures and particle effects
js/audio.js the synthesiser and music
```

The battle engine never touches the screen. Each move returns a list of events (damage, misses,
status changes, faints) that the battle UI plays back with animation and text. The same engine runs
headless in the tests and in the balance simulator.

## Tests

```
npm test
```

46 tests run on every push, and GitHub Actions deploys the game to Pages when they pass.

- **Battle rules:** damage, type matchups, status effects, catching, experience, evolution.
- **Maps:** every exit and door leads somewhere valid, every person and item can be reached, and
  every area can be reached with the badges you would have at that point in the story.
- **Balance:** thousands of seeded battles between a modelled "sensible player" and every boss. They
  check that each boss can be beaten with any starter, that leaders are still a challenge, that
  arriving under-levelled hurts, and that difficulty climbs through the story.
- **Audio and saves:** every song compiles, and old saves migrate and repair correctly.

`node tools/balance.js` prints the win rates behind the balance tests. This table was used to tune
the trainers' teams:

```
boss       cindercub  sproutle   driplet    4 levels under
juniper         100%       56%       41%       1%    0%    0%
marlo            67%       68%       57%       0%    1%    0%
vesta            54%       83%       77%       1%    4%    2%
aurelio          48%       58%       45%       8%    8%    3%
```

The modelled player never uses items or switches, so real players do better.

## Running locally

Browsers won't load ES modules from `file://`, so serve the folder:

```
npx serve .
# or
python -m http.server
```

Add `?seed=42` to the URL for repeatable battles and encounters.
