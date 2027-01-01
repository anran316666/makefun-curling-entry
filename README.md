# makefun-curling-entry

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/anran316666/makefun-curling-entry/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/anran316666/makefun-curling-entry/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Frostbutton Curling Club — Championship Edition** 🥌 A complete curling match in one static page: title screen with three CPU difficulties (Club / Pro / Champion), illustrated tutorial, four ends plus an extra end on a tie, eight stones a side, hammer, hog-line rule, free guards, and scoring by closest stone. Real sliding physics — late curl that bends harder as the stone dies, elastic takeouts with screen shake and ice spray, and sweeping that stretches the stone and straightens its line behind a glossy brush trail. Aim with a dotted trajectory preview and ghost stone, pick the curl with A/D, charge the weight on a guard/draw/takeout meter, then scrub to sweep. The gold skip simulates up to 130 candidate draws, guards, freezes and takeouts before calling its shot. Synthesised rink audio (M to mute), slow-motion replay of the last shot (R), confetti end cards, full scoreboard with hammer and stones remaining, and touch controls for phones. No build step, no network: open `game/index.html` and play.

## Run it

```sh
python3 -m http.server 8080 --directory game   # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in bundle + dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=s03qwarm&utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
