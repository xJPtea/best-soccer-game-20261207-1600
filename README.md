# Senja Cup: 5v5 Soccer — Passing Triangles, Stamina Sprints, Momentum & a Roaring Crowd

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xJPtea/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xJPtea/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5v5 soccer game that starts playing itself the moment the page opens — no title screen, no press-enter gate. Senja FC (sunset orange) meets Ombak FC (ocean blue) for a two-minute match under the sunset lights: kick-off, passing triangles, stamina sprints, a momentum bar that rewards clean tackles and goals, corners and throw-ins, half-time substitutions for tired legs, and a full-time result with match stats.

The opposing keeper is the boss: **Tembok Senja** (the Sunset Wall) grows a level — and a longer reach — every time his team concedes, so the third goal is harder than the first.

Play it: serve `game/` with any static server (`node serve.ts`, then http://localhost:8080) and open it in desktop Chrome. The game runs in demo mode until you touch a key or the mouse; then you take Senja FC's nearest outfielder. WASD/arrows move, X passes to the best triangle teammate, Space shoots (the ball rises), Shift sprints on stamina, click the pitch to pass toward a spot, R restarts after full time, M mutes.

The game is plain canvas JavaScript with no library and no network request. `main.ts` hands it in: it copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
