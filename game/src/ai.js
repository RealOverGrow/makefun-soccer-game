// Emberfield Cup — team brains. One job: decide where every non-controlled
// player runs and when they pass, shoot or tackle. The controlled player is
// driven by input.js instead; everyone else thinks here.

import { FORMATION, MATCH, PITCH, TEAMS } from './config.js';
import { clamp, distance, kickBall, nearestPlayer } from './physics.js';

// Build a squad of six: one goalkeeper, two defenders, two midfielders, one
// striker, each parked on their formation spot at kickoff.
export function buildSquad(teamKey, names) {
  const team = TEAMS[teamKey];
  return FORMATION.map((slot, i) => {
    const fx = team.attackRight ? slot.x : 1 - slot.x;
    return {
      id: `${teamKey}-${i}`,
      team: teamKey,
      name: names[i],
      role: slot.role,
      homeX: PITCH.left + fx * (PITCH.right - PITCH.left),
      homeY: PITCH.top + slot.y * (PITCH.bottom - PITCH.top),
      x: 0, y: 0, // set by resetPositions below
      facing: team.attackRight ? 0 : Math.PI,
      stamina: MATCH.staminaMax,
      freshness: 0.92 + Math.random() * 0.14, // small fitness spread
      hasBall: false,
      tackleCooldown: 0,
      thinkTimer: Math.random() * 0.3,
    };
  });
}

export function resetPositions(squads) {
  for (const squad of Object.values(squads)) {
    for (const p of squad) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.hasBall = false;
      p.tackleCooldown = 0;
    }
  }
}

// Where a player wants to be: their formation spot, shifted up the pitch
// toward the ball when their team has it, or dropped back when defending.
function anchorPoint(player, ball, myTeamHasBall) {
  const team = TEAMS[player.team];
  const dir = team.attackRight ? 1 : -1;
  const shift = myTeamHasBall ? 130 : -70;
  const ax = clamp(player.homeX + dir * shift, PITCH.left + 20, PITCH.right - 20);
  const ballPull = player.role === 'striker' || player.role === 'midfielder' ? 0.22 : 0.08;
  return {
    x: ax + (ball.x - ax) * ballPull,
    y: player.homeY + (ball.y - player.homeY) * ballPull,
  };
}

// Goalkeeper: shuffle along the goal line tracking the ball, rush out only
// when the ball is close and loose in the box.
function keeperMove(player, ball, dt) {
  const team = TEAMS[player.team];
  const goalX = team.attackRight ? PITCH.left + 14 : PITCH.right - 14;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const boxDepth = 120;
  const ballNear = team.attackRight
    ? ball.x < PITCH.left + boxDepth
    : ball.x > PITCH.right - boxDepth;
  let tx = goalX;
  let ty = clamp(cy + (ball.y - cy) * 0.45, cy - 70, cy + 70);
  if (ballNear && !ball.owner) { tx = ball.x; ty = ball.y; }
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return { mx: 0, my: 0 };
  return { mx: dx / len, my: dy / len };
}

// One AI brain tick for a single player. Returns a move vector; may also
// pass or shoot by calling the callbacks the match loop supplies.
export function thinkAI(player, world, dt, actions) {
  const { ball, squads, controlled } = world;
  if (player === controlled) return { mx: 0, my: 0 };
  player.thinkTimer -= dt;
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);

  const mySquad = squads[player.team];
  const oppTeam = player.team === 'home' ? 'away' : 'home';
  const oppSquad = squads[oppTeam];
  const myTeamHasBall = ball.owner && ball.owner.team === player.team;
  const oppHasBall = ball.owner && ball.owner.team === oppTeam;

  if (player.role === 'goalkeeper') return keeperMove(player, ball, dt);

  // I have the ball: dribble upfield, pass if pressed, shoot when in range.
  if (ball.owner === player) {
    const team = TEAMS[player.team];
    const goalX = team.attackRight ? PITCH.right : PITCH.left;
    const cy = (PITCH.top + PITCH.bottom) / 2;
    const distToGoal = distance(player.x, player.y, goalX, cy);
    const nearestOpp = nearestPlayer(oppSquad, player.x, player.y);
    const pressed = nearestOpp && distance(player.x, player.y, nearestOpp.x, nearestOpp.y) < 55;
    // Shoot only from inside 210px, and aim wider than the keeper covers.
    if (distToGoal < 210 && player.thinkTimer <= 0) {
      player.thinkTimer = 0.7 + Math.random() * 0.5;
      actions.shoot(player, goalX, cy + (Math.random() * 130 - 65));
      return { mx: 0, my: 0 };
    }
    if (pressed && player.thinkTimer <= 0) {
      player.thinkTimer = 0.6 + Math.random() * 0.4;
      actions.pass(player);
      return { mx: 0, my: 0 };
    }
    const dx = (team.attackRight ? 1 : -1);
    const dy = clamp((cy - player.y) / 240, -0.6, 0.6);
    return { mx: dx, my: dy };
  }

  // My team has the ball: push up, offer a lane, striker makes a run.
  if (myTeamHasBall) {
    const anchor = anchorPoint(player, ball, true);
    const dx = anchor.x - player.x;
    const dy = anchor.y - player.y;
    const len = Math.hypot(dx, dy);
    if (len < 10) return { mx: 0, my: 0 };
    return { mx: dx / len, my: dy / len };
  }

  // Loose ball: the closest two outfielders chase it, the rest hold shape.
  if (!ball.owner) {
    const chasers = [...mySquad]
      .filter((p) => p.role !== 'goalkeeper')
      .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y))
      .slice(0, 2);
    if (chasers.includes(player)) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { mx: dx / len, my: dy / len };
    }
  }

  // Opponent has the ball: closest player presses, next one cuts the lane.
  if (oppHasBall) {
    const chasers = [...mySquad]
      .filter((p) => p.role !== 'goalkeeper')
      .sort((a, b) => distance(a.x, a.y, ball.owner.x, ball.owner.y) - distance(b.x, b.y, ball.owner.x, ball.owner.y));
    if (chasers[0] === player) {
      const dx = ball.owner.x - player.x;
      const dy = ball.owner.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { mx: dx / len, my: dy / len };
    }
    if (chasers[1] === player) {
      const midX = (ball.owner.x + (PITCH.left + PITCH.right) / 2) / 2;
      const dx = midX - player.x;
      const dy = ball.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { mx: dx / len, my: dy / len };
    }
  }

  // Default: drift back to the anchor point.
  const anchor = anchorPoint(player, ball, false);
  const dx = anchor.x - player.x;
  const dy = anchor.y - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 12) return { mx: 0, my: 0 };
  return { mx: dx / len, my: dy / len };
}

// Tackle: a defender within reach of the ball carrier knocks it loose.
// Returns true when a tackle landed.
export function tryTackle(tackler, ball) {
  if (!ball.owner || ball.owner.team === tackler.team) return false;
  if (tackler.tackleCooldown > 0) return false;
  if (distance(tackler.x, tackler.y, ball.owner.x, ball.owner.y) > 34) return false;
  tackler.tackleCooldown = 1.1;
  const carrier = ball.owner;
  carrier.hasBall = false;
  const dir = carrier.team === 'home' ? 1 : -1;
  kickBall(ball, carrier.x, carrier.y, carrier.x + dir * 60, carrier.y + (Math.random() * 120 - 60), 300, 0);
  ball.lastTouch = tackler;
  return true;
}
