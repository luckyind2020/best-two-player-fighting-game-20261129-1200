# best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/luckyind2020/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/luckyind2020/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Neon Fist Clash — a two-player fighting game on a neon dojo rooftop at dusk. Reka, the ember striker, against Doru, the stone bruiser: health bars, a 60-second timer, round pips, a meter for specials, and best-of-three rounds ending with a winner's banner. Jabs are fast and short, heavies are slow and long, a crouching sweep knocks down and beats a standing block, and a full meter fires a special — Reka's Ember Bolt or Doru's Boulder Orb. Hits freeze for a beat, throw sparks, and shake the screen; a KO slows time down.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and fight. P1: A/D move, W jump, S block, F jab, G heavy, H special. P2: arrow keys, comma jab, period heavy, slash special. Crouch + jab sweeps low. Enter starts a two-player match, C plays against the CPU, H shows how to play, M toggles sound.

## How it is built

Vanilla JavaScript on a canvas, no libraries: the fighter state machine and moves (`game/src/fighters.js`); the match, rounds, timer, projectiles and hit resolution (`game/src/match.js`); the CPU brain and the deterministic shot pilots (`game/src/ai.js`); the procedural stage, fighters, HUD and banners (`game/src/render.js`); synthesised WebAudio sounds and music (`game/src/audio.js`); deterministic screenshot scenes (`game/src/shots.js`); keyboard and mouse input (`game/src/input.js`). `main.ts` hands the game in with the vendored make.fun dossier library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4ha9jy2z&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
