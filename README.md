[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/InfoScout-X/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/InfoScout-X/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?ref=wfq0z07m&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>

# Button & Broom — The Lantern Rink

A complete curling match under paper lanterns, seen from above. You skip
**EMBER** against the **FROST** rink rats over four ends, four stones each,
alternating deliveries with the hammer — last stone — going to the team
that lost the previous end. Guards, draws, take-outs and peels are all
worth calling: only the team with the closest stone to the button scores,
one point for every stone beating the other team's best.

- Competition: Make the best curling game
- Slug: `best-curling-game-20261228-2125`
- Prize: $100 shared by the top 50
- Deadline: 2027-01-05 05:25 (Beijing time, UTC+8)
- Bounty: https://make.fun/bounty/best-curling-game-20261228-2125

## The ice

Stones slide on real drag, walk sideways late as the handle's curl bites,
and transfer their line in near-elastic stone-on-stone hits. Sweeping
visibly polishes a brush trail into the ice: it cuts drag so the stone
runs farther and holds its curl straighter — sweeping genuinely bends
the shot. Stones stopping before the far hog line, wide of the sheet or
through the back line are removed. The Frost skip reads the house and
answers with guards, draws around your guard, and take-outs on your shot
stone, with a human amount of error.

The sheet, house, both teams' stones, brush trail, end, hammer and a
per-end scoreboard are on screen at all times, with stones-left pips, a
weight meter marked GUARD / DRAW / HIT / PEEL, a handle dial, and a
dotted preview of the curling line you are about to play.

## Play

Open `game/index.html` in desktop Chrome (no network, no build step), or:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Mouse** aim · **hold + release** mouse or **SPACE** to set weight
- **Q / E** turn the handle (curls up / down) · **←/→** fine aim
- **Hold mouse / SPACE** while your stone slides to sweep
- **1 / 2 / 3** preset guard, draw and hit calls
- **H** help · **P** pause · **N** mute · **R** rematch

Procedural WebAudio granite clacks, brush swishes and score chimes; no
libraries, no assets, no network requests. `physics.js` carries a
`physicsSelfTest()` covering draw weight, curl, take-outs, sweeping
carry and scoring.

## Layout

- `game/` — the playable game (`index.html` + `src/` modules split by
  job: config, physics, ai, audio, render, shots, main)
- `screenshots/` — four real renders (`?shot=1..4` poses: hammer sweep,
  draw around the guard, take-out, end scored)
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — local static server · `shots.json` — screenshot poses

MIT licensed. Original idea, art, sounds and names.
