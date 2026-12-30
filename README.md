# makefun-curling-entry

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/anran316666/makefun-curling-entry/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/anran316666/makefun-curling-entry/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Frostbutton Curling Club** — a complete top-down curling game in the browser: four ends, eight stones a side, hammer to the team that did not score, and a gold CPU skip that simulates draws, guards, freezes and takeouts before calling its shot. Aim with the mouse, pick the curl with A/D, hold to set the weight on a guard/draw/takeout meter, release to deliver, then scrub to sweep — sweeping stretches the stone and straightens its line, leaving a glossy brush trail on the pebbled ice. Real sliding physics with late curl, elastic takeouts, hog-line rule, end scoring by closest stone, extra end on a tie, synthesised rink sounds, and a scoreboard showing every end, the hammer and stones remaining. No build step and no network: static files only.

## Run it

```sh
# Play: serve game/ (or open game/index.html) in a desktop browser
python3 -m http.server 8080 --directory game
# then open http://localhost:8080

# Hand in: copy game/ + screenshots/ to out/ and write out/dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=s03qwarm&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
