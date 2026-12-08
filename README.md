# makefun-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/RealOverGrow/makefun-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/RealOverGrow/makefun-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Emberfield Cup** — a complete original 2D soccer game: the Emberfield Rovers (red) host Harbour City Blues (blue) in a 6-a-side match under the lights, with a named squad on each side, a live crowd, and a match that runs to full time. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## The game

- A real match: two 60-second halves, kickoff, goals, half time, full time, and a named winner. The clock runs only while the ball is in play.
- Two teams of six with distinct kits and named players (Mara Voss, Dario Fontaine, and the rest), each in a formation with a goalkeeper, defenders, midfielders, and a striker.
- Passing, pressing, shooting, and stamina: sprint to beat a man, but your legs give out; pass to the furthest man upfield when pressed; shoot when you are in range and watch the ball rise off the grass.
- The ball is loose, dribbled, tackled, and trapped — defenders win it back, goalkeepers shuffle the line and rush out, and the crowd jumps when the ball crosses it.
- Auto-start: the match kicks off on its own and both teams play themselves until you touch a control, so the game is already alive when it loads.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move the ringed player (control auto-switches to the Rover nearest the ball) |
| Space or J | Shoot at goal |
| K or X | Pass to the furthest teammate upfield |
| Shift | Sprint (drains stamina, shown under your player) |
| Mouse click | Shoot toward the clicked point |
| R | Restart / rematch after full time |

## How the match ends

The clock counts up through the 1st half (00:00–01:00) and the 2nd half (01:00–02:00). At 02:00 the whistle blows three times, the **FULL TIME** banner shows the final score and the winner, and the game waits for **R** to start a rematch. A draw is declared a draw — honours shared.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: `game/` is plain static files (HTML + ES modules + synthesized WebAudio sounds).

## Files

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (pitch, teams, rules), `input.js` (keyboard + mouse), `physics.js` (ball and player movement), `ai.js` (team brains, goalkeeper, tackles), `match.js` (score, clock, phases), `render.js` (stadium, pitch, HUD), `audio.js` (synthesized sounds), `main.js` (frame loop).
- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game running: kickoff, open play, a goal, and full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Playtest notes

- First 60 seconds: you take control of the ringed Rover midfielder as soon as you move; chase the loose ball, pass upfield with K, and shoot with Space inside the box. The Blues press hard, so a pass beats a dribble.
- The challenge: build a move rather than chase the ball — your teammates hold shape, make runs, and offer lanes; sprinting everywhere empties your stamina bar.
- Winning: outscore Harbour City before 02:00. Losing: concede more than you score, and the FULL TIME banner names the Blues as winners.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
