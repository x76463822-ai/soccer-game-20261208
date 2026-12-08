# soccer-game-20261208

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/x76463822-ai/soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/x76463822-ai/soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

ROOFTOP RUMBLE — 5-a-side neon street soccer on a rooftop at dusk. The Neon Foxes take on the Rooftop Ravens under the floodlights, above the city skyline: a 90-second match that reads as a 90-minute derby, first to the final whistle.

- **5v5 with real roles**: goalkeeper, two defenders, two forwards per side. You control the Fox nearest the ball; the game auto-switches as play moves.
- **Charged shots**: hold SPACE to charge, release to shoot at the mouse — power scales speed, trail and screen flash. Click to shoot toward the click.
- **Pass, tackle, sprint**: X passes to the best-placed teammate, C slide-tackles (grass flies, stamina costs), SHIFT sprints on a stamina bar that drains and recovers.
- **AI that plays**: teammates make support runs and meet loose balls, opponents press in pairs, the ball carrier dribbles, shoots in range or passes under pressure; keepers track the line, dive at fast shots, catch what they can reach and distribute upfield.
- **A match that ends**: 90-second clock, throw-ins and goal kicks, GOAL! banners with confetti and a bouncing rooftop crowd, full-time stats (shots, on target, tackles, possession), top scorer, 8 achievements, and a rematch key.
- **2 difficulties**: STREET (relaxed) and PRO (fast AI, ruthless finishing).
- **Feel**: synthesized WebAudio only — kick thump, referee whistle, crowd bed that swells, goal horn. M to mute. No network requests, no libraries; static files under `game/`.

**Controls**: WASD / arrows — move · hold SPACE — charge shot (aim with the mouse) · click — shoot toward the click · X — pass · C — slide tackle · SHIFT — sprint · P — pause · R — restart · M — mute · ENTER — kick off / rematch · 1 / 2 — difficulty.

**Screenshots**: `?shot=start|play|goal|end` stages a demo scene through the same render path the player sees (frozen for a deterministic frame).

**Entry**: `main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

License: MIT.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t37mgx7d&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
