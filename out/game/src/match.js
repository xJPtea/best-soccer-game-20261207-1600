// Senja Cup — the match: clock, score, goals, set-pieces, half-time subs,
// full-time, momentum and the event feed. The state machine is small on
// purpose: play, goal, setpiece, halftime, fulltime.
import {
  PITCH, GOAL_H, MATCH_SECONDS, HALF_SECONDS, HALFTIME_PAUSE,
  MOMENTUM_START, MOMENTUM_GOAL, MOMENTUM_SHOT_ON_TARGET,
} from './config.js';
import { clamp } from './random.js';
import { createBall, kickBall, updateBall } from './ball.js';
import { buildTeams, placeKickoff, updatePlayerAI, tryPickup, wallSaveChance } from './teams.js';

export function createMatch(seed) {
  const { teams, rng } = buildTeams(seed);
  const ball = createBall();
  placeKickoff(teams, ball);
  return {
    seed,
    rng,
    teams,
    ball,
    clock: 0, // match seconds elapsed
    half: 1,
    state: 'play', // play | goal | setpiece | halftime | fulltime
    stateT: 0, // seconds spent in this state
    score: [0, 0],
    events: [],
    banner: null, // { text, sub, t } big centre message
    goalFlash: 0, // crowd excitement 0..1
    setpiece: null, // { kind: 'corner'|'throwin', team, x, y }
    subNote: '',
    stats: { goals: 0, corners: 0, throwins: 0, subs: 0 },
    humanTookOver: false,
  };
}

export function logEvent(match, text) {
  match.events.unshift(text);
  if (match.events.length > 6) match.events.pop();
}

export function showBanner(match, text, sub, dur) {
  match.banner = { text, sub: sub || '', t: dur || 2.2 };
}

function otherTeam(match, teamId) {
  return match.teams[1 - teamId];
}

function resetKickoff(match, concedingTeamId) {
  // After a goal, the conceding team restarts from the centre spot.
  placeKickoff(match.teams, match.ball);
  match.ball.owner = match.teams[concedingTeamId].players[4];
  match.ball.lastTouch = concedingTeamId;
  match.state = 'play';
  match.stateT = 0;
}

function awardGoal(match, scoringTeamId, scorerName) {
  const scorer = match.teams[scoringTeamId];
  const conceder = otherTeam(match, scoringTeamId);
  match.score[scoringTeamId] += 1;
  match.stats.goals += 1;
  scorer.momentum = clamp(scorer.momentum + MOMENTUM_GOAL, 0, 100);
  conceder.momentum = clamp(conceder.momentum - MOMENTUM_GOAL, 0, 100);
  // The wall hardens: every goal against him raises the boss keeper a level.
  conceder.wallLevel = Math.min(5, conceder.wallLevel + 1);
  match.goalFlash = 1;
  match.lastScorer = scoringTeamId;
  logEvent(match, `GOOOL! ${scorerName} (${scorer.short}) ${match.score[0]}-${match.score[1]}`);
  if (conceder.wallLevel >= 1) {
    logEvent(match, `Tembok Senja naik ke LV ${conceder.wallLevel} — makin sulit ditembus!`);
  }
  showBanner(match, 'GOOOL!', `${scorerName} scores for ${scorer.name} — ${match.score[0]} : ${match.score[1]}`, 2.6);
  match.state = 'goal';
  match.stateT = 0;
}

function goalLineCrossed(match) {
  const b = match.ball;
  const midY = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(b.y - midY) < GOAL_H / 2;
  // Right goal: Senja (team 0) attacks right.
  if (b.x > PITCH.x + PITCH.w + 10) {
    if (inMouth && b.z < 44) return { goal: true, team: 0 };
    return { goal: false, side: 'right' };
  }
  if (b.x < PITCH.x - 10) {
    if (inMouth && b.z < 44) return { goal: true, team: 1 };
    return { goal: false, side: 'left' };
  }
  return null;
}

function startSetpiece(match, kind, teamId, x, y) {
  match.setpiece = { kind, team: teamId, x, y };
  match.state = 'setpiece';
  match.stateT = 0;
  const team = match.teams[teamId];
  if (kind === 'corner') {
    match.stats.corners += 1;
    logEvent(match, `Corner for ${team.name}`);
    showBanner(match, 'CORNER', `${team.name} to take it`, 1.6);
  } else {
    match.stats.throwins += 1;
    logEvent(match, `Throw-in for ${team.name}`);
  }
}

function takeSetpiece(match) {
  const sp = match.setpiece;
  if (!sp) return;
  const b = match.ball;
  const team = match.teams[sp.team];
  const taker = team.players[3]; // midfielder takes every set-piece
  b.x = sp.x;
  b.y = sp.y;
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.owner = taker;
  taker.x = sp.kind === 'corner' ? sp.x + (sp.x < PITCH.x + PITCH.w / 2 ? 34 : -34) : sp.x;
  taker.y = sp.y;
  // Crowd the box for a corner; a throw-in just restarts play.
  if (sp.kind === 'corner') {
    const dir = team.attackDir;
    const boxX = dir > 0 ? PITCH.x + PITCH.w - 130 : PITCH.x + 130;
    const boxY = PITCH.y + PITCH.h / 2;
    team.players.forEach((p, i) => {
      if (p === taker || p.role === 'GK') return;
      p.x = boxX - dir * (20 + (i % 2) * 60);
      p.y = boxY + (i - 1.5) * 52;
    });
    team.opponent.players.forEach((p, i) => {
      if (p.role === 'GK') return;
      p.x = boxX - dir * (60 + (i % 2) * 50);
      p.y = boxY + (i - 1.5) * 46;
    });
    // The taker swings it in after a beat; the kick itself happens in the
    // set-piece state's update via the AI (the taker has the ball).
  }
  match.setpiece = null;
  match.state = 'play';
  match.stateT = 0;
}

function doHalftimeSubs(match) {
  // Swap the two most tired outfielders of each team for fresh bench legs.
  match.teams.forEach((team) => {
    const tired = [...team.players]
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, 2);
    tired.forEach((out, i) => {
      const sub = team.bench[i % team.bench.length];
      if (!sub) return;
      const idx = team.players.indexOf(out);
      const fresh = { ...sub, x: out.x, y: out.y, homeX: out.homeX, homeY: out.homeY,
        stamina: 100, team, teamId: team.id, facing: out.facing,
        sprinting: false, tackleCooldown: 0, passCooldown: 0, aiWait: 0 };
      team.players[idx] = fresh;
      match.stats.subs += 1;
      logEvent(match, `Substitusi ${team.short}: ${sub.name} masuk, ${out.name} keluar (stamina ${Math.round(out.stamina)})`);
    });
  });
  match.subNote = 'Half-time subs made — fresh legs on both sides';
}

export function updateMatch(match, dt, human, sound) {
  const b = match.ball;
  if (match.banner) {
    match.banner.t -= dt;
    if (match.banner.t <= 0) match.banner = null;
  }
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.35);

  if (match.state === 'fulltime') return;

  if (match.state === 'halftime') {
    match.stateT += dt;
    if (match.stateT >= HALFTIME_PAUSE) {
      match.half = 2;
      match.state = 'play';
      match.stateT = 0;
      placeKickoff(match.teams, b);
      match.ball.owner = match.teams[1].players[4]; // Ombak restart the second half
      showBanner(match, 'SECOND HALF', 'Ombak FC kick off', 1.8);
      logEvent(match, 'Second half underway');
    }
    return;
  }

  if (match.state === 'goal') {
    match.stateT += dt;
    // Players drift back while the crowd roars; ball stays in the net.
    updateBall(b, dt, null);
    if (match.stateT >= 2.6) {
      // The team that conceded restarts from the centre spot.
      resetKickoff(match, 1 - match.lastScorer);
    }
    return;
  }

  if (match.state === 'setpiece') {
    match.stateT += dt;
    if (match.stateT >= 1.1) takeSetpiece(match);
    return;
  }

  // --- state: play ---
  match.clock += dt;
  if (match.clock >= MATCH_SECONDS) {
    match.clock = MATCH_SECONDS;
    match.state = 'fulltime';
    match.stateT = 0;
    const [a, c] = match.score;
    const winner = a === c ? null : match.teams[a > c ? 0 : 1];
    showBanner(match, 'FULL TIME',
      winner ? `${winner.name} win ${a} - ${c}` : `Draw ${a} - ${c} — honours even`,
      999);
    logEvent(match, `Full time: ${match.teams[0].short} ${a} - ${c} ${match.teams[1].short}`);
    if (sound) sound.whistle(true);
    return;
  }
  if (match.half === 1 && match.clock >= HALF_SECONDS) {
    match.state = 'halftime';
    match.stateT = 0;
    doHalftimeSubs(match);
    showBanner(match, 'HALF TIME', `${match.score[0]} - ${match.score[1]} · ${match.subNote}`, 3.6);
    logEvent(match, `Half time: ${match.score[0]}-${match.score[1]}`);
    if (sound) sound.whistle(false);
    return;
  }

  // AI for every player except the human-controlled one.
  for (const team of match.teams) {
    for (const p of team.players) updatePlayerAI(p, b, dt, match.rng, sound, human);
  }
  // Human stamina still drains/regens even when the AI would have done it.
  if (human) {
    human.tackleCooldown = Math.max(0, human.tackleCooldown - dt);
    human.passCooldown = Math.max(0, human.passCooldown - dt);
    human.aiWait = Math.max(0, human.aiWait - dt);
    if (human.sprinting && human.stamina > 0) human.stamina = Math.max(0, human.stamina - 24 * dt);
    else human.stamina = Math.min(100, human.stamina + 9 * dt);
  }

  updateBall(b, dt, () => { if (sound) sound.bounce(); });

  // Pickups: anyone can claim a loose ball that rolls into reach.
  if (!b.owner) {
    for (const team of match.teams) {
      for (const p of team.players) {
        if (tryPickup(p, b)) break;
      }
      if (b.owner) break;
    }
  }

  // The boss keeper's save: a fast ball on target can still be stopped —
  // the wall's reach grows with every goal his team concedes.
  if (!b.owner && Math.hypot(b.vx, b.vy) > 300 && b.z < 44) {
    const dir = b.vx > 0 ? 1 : -1;
    const defending = dir > 0 ? match.teams[1] : match.teams[0];
    const keeper = defending.players[0];
    const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const t = (goalX - b.x) / (b.vx || 1);
    if (t > 0 && t < 0.9) {
      const yAtGoal = b.y + b.vy * t;
      const midY = PITCH.y + PITCH.h / 2;
      if (Math.abs(yAtGoal - midY) < GOAL_H / 2
        && Math.abs(keeper.y - yAtGoal) < 46 + defending.wallLevel * 14
        && Math.abs(keeper.x - goalX) < 90) {
        if (match.rng() < wallSaveChance(defending)) {
          // Saved! The keeper parries it back into play.
          b.vx = -b.vx * 0.45;
          b.vy = (match.rng() - 0.5) * 260;
          b.vz = 60;
          b.x = goalX - dir * 30;
          defending.momentum = clamp(defending.momentum + MOMENTUM_SHOT_ON_TARGET, 0, 100);
          logEvent(match, `Tembok Senja (LV ${defending.wallLevel}) saves it!`);
          if (sound) sound.kick(0.7);
          return;
        }
      }
    }
  }

  // Goals and out-of-bounds.
  const cross = goalLineCrossed(match);
  if (cross) {
    if (cross.goal) {
      const scorer = b.lastTouch !== null && b.lastTouch !== undefined
        ? match.teams[b.lastTouch] : match.teams[cross.team];
      const carrier = scorer.players.find((p) => p.role === 'FW') || scorer.players[4];
      awardGoal(match, cross.team, carrier.name);
      if (sound) sound.goalCheer();
      return;
    }
    // Out behind the goal: corner to the attacking team.
    const attacking = cross.side === 'right' ? 0 : 1;
    const cornerX = cross.side === 'right' ? PITCH.x + PITCH.w - 6 : PITCH.x + 6;
    const cornerY = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 6 : PITCH.y + PITCH.h - 6;
    startSetpiece(match, 'corner', attacking, cornerX, cornerY);
    return;
  }
  if (b.y < PITCH.y - 6 || b.y > PITCH.y + PITCH.h + 6) {
    // Over the touchline: throw-in to the team that did NOT touch it last.
    const teamId = b.lastTouch === 0 ? 1 : 0;
    const x = clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const y = b.y < PITCH.y ? PITCH.y + 6 : PITCH.y + PITCH.h - 6;
    startSetpiece(match, 'throwin', teamId, x, y);
  }
}
