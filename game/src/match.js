// Emberfield Cup — match state. One job: own the score, the clock, the
// phases (kickoff / play / goal / half time / full time) and the actions
// (shoot, pass) that move the ball. Physics and AI live elsewhere.

import { MATCH, PITCH, SQUADS, TEAMS } from './config.js';
import { buildSquad, resetPositions, thinkAI, tryTackle } from './ai.js';
import { crowdExcite } from './render.js';
import { blockShot, freshBall, kickBall, nearestPlayer, stepBall, stepPlayer } from './physics.js';

export function createMatch(audio) {
  const state = {
    squads: {
      home: buildSquad('home', SQUADS.home),
      away: buildSquad('away', SQUADS.away),
    },
    ball: freshBall(),
    score: { home: 0, away: 0 },
    clockSeconds: 0,
    half: 1,
    halfLabel: '1ST HALF',
    phase: 'kickoff', // kickoff | play | goal | halftime | fulltime
    phaseTimer: MATCH.kickoffPauseSeconds,
    banner: { title: 'EMBERFIELD CUP', sub: 'Rovers vs Harbour City — kick off!', color: '#ffd23f' },
    bannerTimer: MATCH.kickoffPauseSeconds,
    controlled: null, // the player the human drives; null until first input
    lastEvent: 'kickoff',
    lastScorer: null, // 'home' | 'away' | null: who scored the latest goal
  };
  resetPositions(state.squads);
  state.controlled = state.squads.home[4]; // a midfielder, ringed, ready

  function setBanner(title, sub, color, seconds) {
    state.banner = { title, sub, color };
    state.bannerTimer = seconds;
  }

  function kickoff(scoringTeam) {
    resetPositions(state.squads);
    state.ball = freshBall();
    // The team that conceded kicks off: their striker starts with the ball
    // at the centre spot.
    const team = scoringTeam === 'home' ? 'away' : 'home';
    const striker = state.squads[team][5];
    const cx = (PITCH.left + PITCH.right) / 2;
    const cy = (PITCH.top + PITCH.bottom) / 2;
    striker.x = cx;
    striker.y = cy;
    state.ball.owner = striker;
    striker.hasBall = true;
    state.ball.x = striker.x;
    state.ball.y = striker.y;
    state.phase = 'kickoff';
    state.phaseTimer = MATCH.kickoffPauseSeconds;
    state.lastEvent = 'kickoff';
  }

  function doShoot(player, tx, ty) {
    const team = TEAMS[player.team];
    const goalX = team.attackRight ? PITCH.right : PITCH.left;
    const cy = (PITCH.top + PITCH.bottom) / 2;
    const aimX = tx !== undefined ? tx : goalX;
    const aimY = ty !== undefined ? ty : cy + (Math.random() * 100 - 50);
    player.hasBall = false;
    kickBall(state.ball, player.x, player.y, aimX, aimY, MATCH.shotSpeed, 190);
    state.ball.lastTouch = player;
    audio.kick();
  }

  function doPass(player) {
    const mates = state.squads[player.team].filter((p) => p !== player && p.role !== 'goalkeeper');
    const team = TEAMS[player.team];
    const dir = team.attackRight ? 1 : -1;
    // Best mate: furthest upfield, closest to the passing lane.
    const target = mates
      .map((m) => ({ m, score: (m.x - player.x) * dir * 2 - Math.abs(m.y - player.y) * 0.5 }))
      .sort((a, b) => b.score - a.score)[0];
    if (!target) return;
    player.hasBall = false;
    const lead = 26;
    kickBall(state.ball, player.x, player.y, target.m.x + dir * lead, target.m.y, MATCH.passSpeed, 0);
    state.ball.lastTouch = player;
    state.passTarget = target.m;
    audio.pass();
  }

  // A loose ball is claimed by the first player who reaches it; a pass
  // receiver is claimed as soon as the ball arrives near them.
  function claimLooseBall() {
    const ball = state.ball;
    if (ball.owner) return;
    if (Math.hypot(ball.vx, ball.vy) > 620) return; // too hot to trap
    for (const squad of Object.values(state.squads)) {
      for (const p of squad) {
        if (Math.hypot(p.x - ball.x, p.y - ball.y) < MATCH.playerRadius + MATCH.ballRadius + 4) {
          ball.owner = p;
          p.hasBall = true;
          ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
          if (state.passTarget === p) state.passTarget = null;
          return;
        }
      }
    }
  }

  function onGoal(scoringTeamKey) {
    const scorer = TEAMS[scoringTeamKey];
    state.score[scoringTeamKey] += 1;
    state.lastEvent = 'goal';
    state.lastScorer = scoringTeamKey;
    state.phase = 'goal';
    state.phaseTimer = MATCH.goalBannerSeconds;
    setBanner('GOAL!', `${scorer.name} score — ${state.score.home}–${state.score.away}`, scorer.shirt, MATCH.goalBannerSeconds);
    crowdExcite(12);
    audio.goalCheer();
    audio.whistle(1);
  }

  function endHalf() {
    if (state.half === 1) {
      state.half = 2;
      state.halfLabel = '2ND HALF';
      state.phase = 'halftime';
      state.phaseTimer = MATCH.halfTimeSeconds;
      setBanner('HALF TIME', `${TEAMS.home.short} ${state.score.home}–${state.score.away} ${TEAMS.away.short} — second half next`, '#ffd23f', MATCH.halfTimeSeconds);
      audio.whistle(2);
      kickoff(null);
      state.phase = 'halftime';
      state.phaseTimer = MATCH.halfTimeSeconds;
    } else {
      state.phase = 'fulltime';
      state.phaseTimer = Infinity;
      const winner = state.score.home === state.score.away
        ? 'A draw at Emberfield — honours shared'
        : state.score.home > state.score.away
          ? `${TEAMS.home.name} win the Emberfield Cup!`
          : `${TEAMS.away.name} win the Emberfield Cup!`;
      setBanner('FULL TIME', `${TEAMS.home.short} ${state.score.home}–${state.score.away} ${TEAMS.away.short} · ${winner}`, '#ffd23f', Infinity);
      audio.whistle(3);
      state.lastEvent = 'fulltime';
    }
  }

  // One fixed step of the match. `input` is the polled input intent.
  function step(dt, input, time) {
    // Banner expiry.
    if (state.bannerTimer !== undefined && state.bannerTimer !== Infinity) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) state.banner = null;
    }

    if (state.phase === 'fulltime') return; // frozen: the result stands

    if (state.phase === 'kickoff' || state.phase === 'halftime' || state.phase === 'goal') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.phase === 'goal') kickoff(state.lastScorer);
        state.phase = 'play';
      }
      return; // nobody moves during a pause
    }

    // The clock runs only while the ball is in play.
    state.clockSeconds += dt;
    if (state.clockSeconds >= MATCH.halfSeconds * state.half) {
      endHalf();
      return;
    }

    const ball = state.ball;

    // The human takes control on first input; until then the AI drives the
    // ringed midfielder too, so the game auto-starts into real gameplay.
    const humanActive = input.anyInputYet;
    if (!humanActive && state.controlled) state.controlled = null;
    if (humanActive && !state.controlled) {
      state.controlled = nearestPlayer(state.squads.home, ball.x, ball.y) || state.squads.home[4];
    }

    // Auto-switch control to the home player nearest the ball whenever the
    // ball changes hands to the home side.
    if (humanActive && state.controlled) {
      const nearestHome = nearestPlayer(state.squads.home, ball.x, ball.y);
      if (ball.owner && ball.owner.team === 'home' && nearestHome !== state.controlled) {
        state.controlled = nearestHome;
      }
      if (!ball.owner && nearestHome && Math.hypot(nearestHome.x - ball.x, nearestHome.y - ball.y) < 120) {
        state.controlled = nearestHome;
      }
    }

    const actions = {
      shoot: (player, tx, ty) => doShoot(player, tx, ty),
      pass: (player) => doPass(player),
    };

    // Move every player: the human one by input, the rest by their AI.
    for (const squad of Object.values(state.squads)) {
      for (const p of squad) {
        let mv;
        if (p === state.controlled && humanActive) {
          mv = { mx: input.moveX, my: input.moveY };
          // Dribbling is slower than running free, so a defender can catch up.
          stepPlayer(p, mv.mx, mv.my, dt, input.sprint, ball.owner === p ? 0.86 : 1);
        } else {
          const world = { ball, squads: state.squads, controlled: state.controlled };
          mv = thinkAI(p, world, dt, actions);
          stepPlayer(p, mv.mx, mv.my, dt, false, ball.owner === p ? 0.86 : 1);
        }
        // Tackling: any defender close to the carrier can win it.
        if (!ball.owner || ball.owner.team !== p.team) tryTackle(p, ball);
      }
    }

    // Human actions with the ball.
    const me = state.controlled;
    if (humanActive && me && ball.owner === me) {
      if (input.shoot) doShoot(me);
      else if (input.pass) doPass(me);
      else if (input.mouseShoot) doShoot(me, input.mouseX, input.mouseY);
    }

    // The ball follows its owner while dribbled, just ahead of their feet.
    if (ball.owner) {
      const o = ball.owner;
      const fx = Math.cos(o.facing);
      const fy = Math.sin(o.facing);
      ball.x = o.x + fx * (MATCH.playerRadius + 4);
      ball.y = o.y + fy * (MATCH.playerRadius + 4);
      ball.vx = 0; ball.vy = 0;
    } else {
      const goal = stepBall(ball, dt);
      if (goal) { onGoal(goal); return; }
      const allPlayers = [...state.squads.home, ...state.squads.away];
      const blocker = blockShot(ball, allPlayers);
      if (blocker && blocker.role === 'goalkeeper') {
        state.lastEvent = 'save';
        audio.kick();
      }
      claimLooseBall();
    }
  }

  function restart() {
    state.score = { home: 0, away: 0 };
    state.clockSeconds = 0;
    state.half = 1;
    state.halfLabel = '1ST HALF';
    state.lastEvent = 'kickoff';
    kickoff(null);
    setBanner('EMBERFIELD CUP', 'Rovers vs Harbour City — kick off!', '#ffd23f', MATCH.kickoffPauseSeconds);
  }

  return { state, step, restart, doShoot, doPass };
}
