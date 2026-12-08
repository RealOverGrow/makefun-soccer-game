// Emberfield Cup — entry point. One job: own the frame loop, wire input,
// audio, match and rendering together, and expose a tiny debug hook the
// screenshot script uses (state read-out and clock fast-forward).

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch } from './match.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();
const match = createMatch(audio);
const state = match.state;

let lastTime = performance.now();
let running = true;

function frame(now) {
  if (!running) return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const intent = input.poll();
  intent.anyInputYet = input.anyInputYet;
  match.step(dt, intent, now / 1000);
  render(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}

// First gesture unlocks audio (browser rule) and takes control of the game.
window.addEventListener('keydown', () => audio.unlock(), { once: true });
window.addEventListener('mousedown', () => audio.unlock(), { once: true });

// R restarts after full time; also works mid-match for a fresh kickoff.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyR') match.restart();
});

// Debug hook for the maker's own screenshot/test script only: read the
// match state, or fast-forward the clock to a chosen second so the full-time
// screen can be captured without waiting out a whole match.
window.__emberfield = {
  state,
  skipTo(seconds) {
    state.clockSeconds = seconds;
    if (state.phase === 'kickoff' || state.phase === 'goal' || state.phase === 'halftime') {
      state.phase = 'play';
      state.phaseTimer = 0;
    }
  },
  scoreGoal(team) {
    state.score[team] += 1;
  },
};

requestAnimationFrame(frame);
