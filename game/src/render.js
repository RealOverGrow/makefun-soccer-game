// Emberfield Cup — everything you see. One job: draw the stadium, the
// pitch, the players, the ball and the HUD from the match state. No logic
// about who wins or what happens next lives here.

import { MATCH, PITCH, TEAMS } from './config.js';

const PITCH_TOP = PITCH.top;
const PITCH_BOTTOM = PITCH.bottom;
const PITCH_LEFT = PITCH.left;
const PITCH_RIGHT = PITCH.right;
const CENTRE_Y = (PITCH_TOP + PITCH_BOTTOM) / 2;

// The crowd: a fixed crowd of dots around the stands that jumps when the
// home side scores and sways with the match. Seeded once so it never
// flickers between frames.
const CROWD = [];
{
  let seed = 20261207;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 520; i++) {
    const side = Math.floor(rnd() * 4); // 0 top, 1 bottom, 2 left, 3 right
    let x = 0;
    let y = 0;
    if (side === 0) { x = 20 + rnd() * 1240; y = 14 + rnd() * 66; }
    if (side === 1) { x = 20 + rnd() * 1240; y = 716 + rnd() * 66; }
    if (side === 2) { x = 14 + rnd() * 46; y = 110 + rnd() * 580; }
    if (side === 3) { x = 1220 + rnd() * 46; y = 110 + rnd() * 580; }
    CROWD.push({ x, y, hue: rnd(), phase: rnd() * Math.PI * 2, jump: 0 });
  }
}

export function crowdExcite(amount) {
  for (const c of CROWD) c.jump = Math.min(14, c.jump + amount * (0.4 + c.hue));
}

function drawPitch(ctx, time) {
  // Stands.
  ctx.fillStyle = '#123524';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  // Crowd dots.
  for (const c of CROWD) {
    const sway = Math.sin(time * 2 + c.phase) * 1.5;
    const y = c.y - c.jump + sway * 0.3;
    c.jump *= 0.92;
    ctx.fillStyle = c.hue < 0.33 ? '#e8e3d3' : c.hue < 0.66 ? '#d94f3d' : '#4f7dd9';
    ctx.beginPath();
    ctx.arc(c.x, y, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass with mowing stripes.
  const stripeW = (PITCH_RIGHT - PITCH_LEFT) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f4e' : '#2a8547';
    ctx.fillRect(PITCH_LEFT + i * stripeW, PITCH_TOP, stripeW + 1, PITCH_BOTTOM - PITCH_TOP);
  }
  // Touchlines and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, PITCH_RIGHT - PITCH_LEFT, PITCH_BOTTOM - PITCH_TOP);
  ctx.beginPath();
  ctx.moveTo((PITCH_LEFT + PITCH_RIGHT) / 2, PITCH_TOP);
  ctx.lineTo((PITCH_LEFT + PITCH_RIGHT) / 2, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((PITCH_LEFT + PITCH_RIGHT) / 2, CENTRE_Y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc((PITCH_LEFT + PITCH_RIGHT) / 2, CENTRE_Y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH_LEFT : PITCH_RIGHT;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, CENTRE_Y - 150, dir * 150, 300);
    ctx.strokeRect(x0, CENTRE_Y - 70, dir * 60, 140);
    ctx.beginPath();
    ctx.arc(x0 + dir * 105, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH_LEFT, PITCH_TOP, 0], [PITCH_RIGHT, PITCH_TOP, Math.PI / 2],
    [PITCH_RIGHT, PITCH_BOTTOM, Math.PI], [PITCH_LEFT, PITCH_BOTTOM, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
  // Goals: white posts and a net behind each line.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH_LEFT : PITCH_RIGHT;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0 + (dir < 0 ? -PITCH.goalDepth : 0), CENTRE_Y - PITCH.goalHalfWidth, PITCH.goalDepth, PITCH.goalHalfWidth * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, CENTRE_Y - PITCH.goalHalfWidth);
    ctx.lineTo(x0 + dir * PITCH.goalDepth, CENTRE_Y - PITCH.goalHalfWidth);
    ctx.lineTo(x0 + dir * PITCH.goalDepth, CENTRE_Y + PITCH.goalHalfWidth);
    ctx.lineTo(x0, CENTRE_Y + PITCH.goalHalfWidth);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const gx = x0 + dir * (PITCH.goalDepth * i / 5);
      ctx.beginPath(); ctx.moveTo(gx, CENTRE_Y - PITCH.goalHalfWidth); ctx.lineTo(gx, CENTRE_Y + PITCH.goalHalfWidth); ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const gy = CENTRE_Y - PITCH.goalHalfWidth + (PITCH.goalHalfWidth * 2 * i / 6);
      ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x0 + dir * PITCH.goalDepth, gy); ctx.stroke();
    }
  }
}

function drawPlayer(ctx, player, controlled, time) {
  const team = TEAMS[player.team];
  const r = MATCH.playerRadius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring + arrow so the eye finds its own player.
  if (controlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r + 7 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - r - 16);
    ctx.lineTo(player.x - 7, player.y - r - 26);
    ctx.lineTo(player.x + 7, player.y - r - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, head, kit number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.shirtTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = team.skin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 4, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.id.split('-')[1]), player.x, player.y + 7);
  // Name tag above every player.
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const w = ctx.measureText(player.name).width + 8;
  ctx.fillRect(player.x - w / 2, player.y - r - 34, w, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(player.name, player.x, player.y - r - 27);
  // Stamina bar under the controlled player.
  if (controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(player.x - 20, player.y + r + 8, 40, 6);
    ctx.fillStyle = player.stamina > 30 ? '#7dff8a' : '#ffb02e';
    ctx.fillRect(player.x - 20, player.y + r + 8, 40 * (player.stamina / 100), 6);
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.45;
  const scale = 1 + ball.z / 260;
  // Shadow stays on the grass; the ball rises above it on shots.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, MATCH.ballRadius * 0.9, MATCH.ballRadius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, MATCH.ballRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Motion streak when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y - lift);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const home = TEAMS.home;
  const away = TEAMS.away;
  const x = PITCH.width / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, x - 330, y, 660, 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - 330, y, 660, 62, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = home.shirt;
  ctx.fillRect(x - 318, y + 10, 14, 42);
  ctx.fillStyle = away.shirt;
  ctx.fillRect(x + 304, y + 10, 14, 42);
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(home.short, x - 218, y + 32);
  ctx.fillText(away.short, x + 218, y + 32);
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(`${state.score.home} — ${state.score.away}`, x, y + 32);
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillStyle = '#ffd23f';
  const clock = formatClock(state.clockSeconds);
  ctx.fillText(`${clock}  ·  ${state.halfLabel}`, x, y + 52);
  ctx.font = '12px Verdana, sans-serif';
  ctx.fillStyle = '#cfe8d4';
  ctx.fillText(home.name, x - 218, y + 52);
  ctx.fillText(away.name, x + 218, y + 52);
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBanner(ctx, banner) {
  if (!banner) return;
  const x = PITCH.width / 2;
  const y = 300;
  ctx.fillStyle = 'rgba(8,20,12,0.85)';
  roundRect(ctx, x - 300, y - 52, 600, 104, 14);
  ctx.fill();
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = 3;
  roundRect(ctx, x - 300, y - 52, 600, 104, 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = banner.color;
  ctx.font = 'bold 44px Verdana, sans-serif';
  ctx.fillText(banner.title, x, y - 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px Verdana, sans-serif';
  ctx.fillText(banner.sub, x, y + 28);
}

function drawFooter(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const line = state.phase === 'fulltime'
    ? 'Press R for a rematch — Emberfield Cup, Rovers vs Harbour City'
    : state.controlled
      ? 'You are the ringed Rover — WASD move · Space shoot · K pass · Shift sprint · click to shoot at the mouse'
      : 'Demo mode — press any key or click to take control of the ringed Rover';
  ctx.fillText(line, PITCH.width / 2, PITCH.height - 18);
  // Objective checklist, bottom-left: the match's own to-do list.
  ctx.textAlign = 'left';
  ctx.font = '13px Verdana, sans-serif';
  const items = [
    `Score more than Harbour City before full time — ${state.score.home}–${state.score.away}`,
    state.phase === 'fulltime' ? 'Full time reached — the match has ended' : 'Match ends at full time after two 60-second halves',
  ];
  items.forEach((text, i) => {
    ctx.fillStyle = 'rgba(8,20,12,0.7)';
    const w = ctx.measureText(text).width + 22;
    roundRect(ctx, 12, PITCH.height - 64 + i * 22, w, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText((state.phase === 'fulltime' && i === 1 ? '✓ ' : '• ') + text, 22, PITCH.height - 55 + i * 22);
  });
}

// The one entry point the game loop calls each frame.
export function render(ctx, state, time) {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  drawPitch(ctx, time);
  const allPlayers = [...state.squads.home, ...state.squads.away];
  // Draw the ball under the players when it is being dribbled, above them
  // when it is loose and flying, so it always reads.
  const ballLoose = !state.ball.owner;
  if (!ballLoose) drawBall(ctx, state.ball);
  for (const p of allPlayers) drawPlayer(ctx, p, p === state.controlled, time);
  if (ballLoose) drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  drawBanner(ctx, state.banner);
  drawFooter(ctx, state);
}
