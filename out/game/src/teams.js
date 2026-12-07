// Senja Cup — the two teams: player bodies, stamina, roles, and the AI that
// plays them. The human (when they take over) steers one outfielder; every
// other shirt on the pitch is driven here, including the boss keeper.
import {
  PITCH, GOAL_H, PLAYER_RADIUS, WALK_SPEED, SPRINT_SPEED,
  SPRINT_DRAIN, STAMINA_REGEN, TIRED_BELOW, TIRED_SPEED_MUL,
  TEAM_DEFS, WALL_BASE_SAVE, WALL_PER_LEVEL,
} from './config.js';
import { clamp, dist, makeRng } from './random.js';
import { kickBall } from './ball.js';

export function buildTeams(seed) {
  const rng = makeRng(seed);
  const teams = TEAM_DEFS.map((def) => ({
    ...def,
    players: def.players.map((p) => makePlayer(p, def)),
    bench: def.bench.map((p) => makePlayer(p, def)),
    momentum: 50,
    wallLevel: 0, // "Tembok Senja": rises each time this team concedes
    shots: 0,
    shotsOnTarget: 0,
    passes: 0,
    tackles: 0,
  }));
  teams.forEach((t, i) => {
    t.opponent = teams[1 - i];
    t.players.forEach((p) => { p.team = t; p.teamId = i; });
    t.bench.forEach((p) => { p.team = t; p.teamId = i; });
  });
  return { teams, rng };
}

function makePlayer(def, teamDef) {
  return {
    name: def.name,
    role: def.role,
    num: def.num,
    teamId: teamDef.id,
    x: 0, y: 0,
    vx: 0, vy: 0,
    facing: teamDef.attackDir > 0 ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleCooldown: 0,
    passCooldown: 0,
    aiWait: 0,
    homeX: 0, homeY: 0, // formation anchor
  };
}

// Formation anchors: keeper deep, defenders, midfielder, striker — mirrored
// per team by its attack direction.
export function placeKickoff(teams, ball) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  const spots = [
    { dx: -0.46, dy: 0 }, // GK
    { dx: -0.30, dy: -0.28 }, // DF
    { dx: -0.30, dy: 0.28 }, // DF
    { dx: -0.10, dy: 0 }, // MF
    { dx: 0.02, dy: 0 }, // FW (kickoff taker)
  ];
  teams.forEach((team) => {
    const dir = team.attackDir;
    team.players.forEach((p, i) => {
      const s = spots[i];
      p.homeX = cx + s.dx * PITCH.w * dir;
      p.homeY = cy + s.dy * PITCH.h;
      p.x = p.homeX;
      p.y = p.homeY;
      p.stamina = 100;
      p.facing = dir > 0 ? 0 : Math.PI;
    });
  });
  ball.x = cx;
  ball.y = cy;
  ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = teams[0].players[4]; // Senja's striker takes the kickoff
  ball.lastTouch = 0;
}

function speedOf(p, team) {
  let s = WALK_SPEED;
  if (p.sprinting && p.stamina > 0) s = SPRINT_SPEED;
  if (p.stamina < TIRED_BELOW) s *= TIRED_SPEED_MUL;
  const m = team.momentum;
  s *= 0.95 + (m / 100) * 0.13; // momentum bends pace: 0.95x .. 1.08x
  return s;
}

function moveToward(p, tx, ty, dt, team, sprint) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) return;
  p.sprinting = !!sprint && p.stamina > 1;
  const s = speedOf(p, team);
  p.x += ((tx - p.x) / d) * s * dt;
  p.y += ((ty - p.y) / d) * s * dt;
  p.facing = Math.atan2(ty - p.y, tx - p.x);
}

function drainStamina(p, dt) {
  if (p.sprinting && p.stamina > 0) {
    p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  } else {
    p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  }
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  p.passCooldown = Math.max(0, p.passCooldown - dt);
  p.aiWait = Math.max(0, p.aiWait - dt);
}

// --- Passing triangles ----------------------------------------------------
// A pass target scores on three things: it moves the ball forward, it keeps
// a triangle (the passer, the target and a third teammate stay spread), and
// the lane is open. The best-scoring teammate gets the ball.
export function bestPassTarget(passer, ball, rng) {
  const team = passer.team;
  const dir = team.attackDir;
  const goalX = dir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  let best = null;
  let bestScore = -1e9;
  for (const mate of team.players) {
    if (mate === passer || mate.role === 'GK') continue;
    const forward = (mate.x - passer.x) * dir;
    const toGoal = dist(mate.x, mate.y, goalX, goalY);
    // Triangle spread: prefer a mate far from the passer and from the
    // nearest other teammate, so the shape stays wide.
    let spread = 0;
    for (const other of team.players) {
      if (other === mate || other === passer) continue;
      spread += dist(mate.x, mate.y, other.x, other.y);
    }
    // Lane openness: an opponent standing near the pass line blocks it.
    let blocked = 0;
    for (const foe of team.opponent.players) {
      const t = ((foe.x - passer.x) * (mate.x - passer.x) + (foe.y - passer.y) * (mate.y - passer.y))
        / Math.max(1, dist(passer.x, passer.y, mate.x, mate.y) ** 2);
      if (t > 0 && t < 1) {
        const px = passer.x + (mate.x - passer.x) * t;
        const py = passer.y + (mate.y - passer.y) * t;
        if (dist(foe.x, foe.y, px, py) < 42) blocked += 1;
      }
    }
    const score = forward * 0.9 - toGoal * 0.25 + spread * 0.12 - blocked * 160
      + rng() * 30;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function doPass(passer, ball, rng, sound) {
  if (passer.passCooldown > 0 || ball.owner !== passer) return false;
  const target = bestPassTarget(passer, ball, rng);
  if (!target) return false;
  const lead = 26;
  const tx = target.x + target.vx * 0.15 + Math.cos(target.facing) * lead * 0.2;
  const ty = target.y + target.vy * 0.15 + Math.sin(target.facing) * lead * 0.2;
  kickBall(ball, tx, ty, 420, 0, passer);
  passer.passCooldown = 0.55;
  passer.team.passes += 1;
  if (sound) sound.pass();
  return true;
}

export function doShoot(shooter, ball, rng, sound) {
  if (ball.owner !== shooter) return false;
  const team = shooter.team;
  const goalX = team.attackDir > 0 ? PITCH.x + PITCH.w + 6 : PITCH.x - 6;
  const goalY = PITCH.y + PITCH.h / 2;
  // Aim at a corner of the mouth, with a little error that shrinks as the
  // shooter closes in — long shots spray, close shots pick a corner.
  const dGoal = dist(shooter.x, shooter.y, goalX, goalY);
  const spread = clamp(dGoal * 0.16, 14, 60);
  const aimY = goalY + (rng() < 0.5 ? -1 : 1) * (GOAL_H / 2 - 18) * (0.55 + rng() * 0.45)
    + (rng() - 0.5) * spread;
  team.shots += 1;
  team.shotsOnTarget += 1;
  kickBall(ball, goalX, aimY, 620, 150 + rng() * 90, shooter);
  if (sound) sound.kick(1);
  return true;
}

// The boss keeper: his save chance grows with every goal his team concedes.
export function wallSaveChance(team) {
  return Math.min(0.85, WALL_BASE_SAVE + team.wallLevel * WALL_PER_LEVEL);
}

// One AI tick for a single player. `human` is the player the keyboard owns
// (null in demo mode, when the AI runs both teams).
export function updatePlayerAI(p, ball, dt, rng, sound, human) {
  if (p === human) return; // the keyboard drives this one
  drainStamina(p, dt);
  const team = p.team;
  const foeGoalX = team.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
  const foeGoalY = PITCH.y + PITCH.h / 2;
  const ownGoalX = team.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  const ownGoalY = PITCH.y + PITCH.h / 2;
  const hasBall = ball.owner === p;
  const mateHasBall = ball.owner && ball.owner.teamId === p.teamId;
  const loose = !ball.owner;

  if (p.role === 'GK') {
    updateKeeper(p, ball, dt, team, ownGoalX, ownGoalY, rng);
    return;
  }

  if (hasBall) {
    // Carrier: dribble at goal, pass when pressed, shoot when in range.
    // Decisions tick every half second so a carrier shapes a move instead
    // of shooting the instant the ball arrives.
    const dGoal = dist(p.x, p.y, foeGoalX, foeGoalY);
    const nearestFoe = nearestOpponent(p, team);
    const pressed = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 52;
    if (p.aiWait <= 0) {
      p.aiWait = 0.45;
      if (dGoal < 260 && rng() < 0.5) {
        doShoot(p, ball, rng, sound);
        return;
      }
      if ((pressed || dGoal > 420) && rng() < 0.6) {
        if (doPass(p, ball, rng, sound)) return;
      }
    }
    // Dribble: head for goal but arc away from the nearest defender.
    let tx = foeGoalX;
    let ty = foeGoalY + (p.y < foeGoalY ? -30 : 30) * 0.3;
    if (nearestFoe) {
      const away = Math.atan2(p.y - nearestFoe.y, p.x - nearestFoe.x);
      tx = p.x + Math.cos(away) * 60 + (foeGoalX - p.x) * 0.3;
      ty = p.y + Math.sin(away) * 60;
    }
    p.sprinting = dGoal < 300 && p.stamina > 25;
    moveToward(p, tx, ty, dt, team, p.sprinting);
    p.facing = Math.atan2(foeGoalY - p.y, foeGoalX - p.x);
    return;
  }

  if (mateHasBall) {
    // Off the ball: hold the triangle — push up-field, stay spread, and the
    // striker makes a run behind the line when the carrier is pressed.
    const carrier = ball.owner;
    const dir = team.attackDir;
    let tx = p.homeX + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.45;
    let ty = p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.55;
    if (p.role === 'FW') {
      const pressed = nearestOpponent(carrier, team)
        && dist(carrier.x, carrier.y, nearestOpponent(carrier, team).x, nearestOpponent(carrier, team).y) < 60;
      if (pressed) {
        tx = carrier.x + dir * 150;
        ty = clamp(carrier.y + (rng() - 0.5) * 120, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      }
    }
    tx = clamp(tx, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    ty = clamp(ty, PITCH.y + 20, PITCH.y + PITCH.h - 20);
    moveToward(p, tx, ty, dt, team, false);
    return;
  }

  if (loose) {
    // Loose ball: the closest outfielder of each team chases; the rest hold
    // shape, and the nearest defender presses the chase.
    const myDist = dist(p.x, p.y, ball.x, ball.y);
    let closest = true;
    for (const mate of team.players) {
      if (mate.role === 'GK' || mate === p) continue;
      if (dist(mate.x, mate.y, ball.x, ball.y) < myDist - 6) { closest = false; break; }
    }
    if (closest) {
      moveToward(p, ball.x, ball.y, dt, team, myDist > 120 && p.stamina > 20);
    } else {
      const tx = p.homeX + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.3;
      const ty = p.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
      moveToward(p, tx, ty, dt, team, false);
    }
    return;
  }

  // Opponent has it: nearest presses the carrier, the rest drop into shape
  // between ball and own goal; a close press can win a clean tackle.
  const carrier = ball.owner;
  const myDist = dist(p.x, p.y, carrier.x, carrier.y);
  let closest = true;
  for (const mate of team.players) {
    if (mate.role === 'GK' || mate === p) continue;
    if (dist(mate.x, mate.y, carrier.x, carrier.y) < myDist - 6) { closest = false; break; }
  }
  if (closest) {
    moveToward(p, carrier.x, carrier.y, dt, team, myDist > 100 && p.stamina > 20);
    if (myDist < 26 && p.tackleCooldown <= 0) {
      // Clean tackle: win the ball, bump momentum, brief cooldown.
      ball.owner = p;
      ball.lastTouch = p.teamId;
      team.momentum = clamp(team.momentum + 3, 0, 100);
      team.tackles += 1;
      p.tackleCooldown = 1.1;
      if (sound) sound.kick(0.4);
    }
  } else {
    const gx = ownGoalX;
    const gy = ownGoalY;
    const tx = p.homeX * 0.4 + (carrier.x + gx) / 2 * 0.6;
    const ty = p.homeY * 0.4 + (carrier.y + gy) / 2 * 0.6;
    moveToward(p, clamp(tx, PITCH.x + 16, PITCH.x + PITCH.w - 16),
      clamp(ty, PITCH.y + 16, PITCH.y + PITCH.h - 16), dt, team, false);
  }
}

function nearestOpponent(p, team) {
  let best = null;
  let bd = 1e9;
  for (const foe of team.opponent.players) {
    const d = dist(p.x, p.y, foe.x, foe.y);
    if (d < bd) { bd = d; best = foe; }
  }
  return best;
}

function updateKeeper(p, ball, dt, team, ownGoalX, ownGoalY, rng) {
  // Patrol the mouth: track the ball's y, stay a step off the line.
  const dir = team.attackDir;
  const lineX = ownGoalX + (dir > 0 ? 14 : -14);
  const targetY = clamp(ball.y, ownGoalY - GOAL_H / 2 + 12, ownGoalY + GOAL_H / 2 - 12);
  const danger = ball.owner && ball.owner.teamId !== p.teamId
    ? dist(ball.x, ball.y, ownGoalX, ownGoalY) : 9999;
  // A shot flying at the goal: rush out a step and meet it.
  const incoming = !ball.owner && Math.hypot(ball.vx, ball.vy) > 300
    && ((dir > 0 && ball.vx < 0) || (dir < 0 && ball.vx > 0));
  if (incoming && danger < 420) {
    moveToward(p, ball.x + (dir > 0 ? 26 : -26), ball.y, dt, team, true);
  } else {
    moveToward(p, lineX, targetY, dt, team, false);
  }
  // Catch a loose ball that rolls into reach — a slow one only. A fast shot
  // is the save check's job in match.js, not a free catch.
  if (!ball.owner && dist(p.x, p.y, ball.x, ball.y) < PLAYER_RADIUS + 12
    && ball.z < 26 && Math.hypot(ball.vx, ball.vy) < 260) {
    ball.owner = p;
    ball.lastTouch = p.teamId;
  }
  // Keeper with the ball: punt it up-field after a beat.
  if (ball.owner === p) {
    p.aiWait -= dt;
    if (p.aiWait <= -0.9) {
      const mate = team.players[3];
      kickBall(ball, mate.x, mate.y, 430, 60, p);
      p.aiWait = 0;
    }
  } else {
    p.aiWait = 0;
  }
}

// A player can pick up a loose ball that rolls into reach (low balls only;
// a lofted shot sails over a head, and a fast shot is not a free catch —
// the keeper's save check in match.js owns those).
export function tryPickup(p, ball) {
  if (ball.owner || ball.z > 30) return false;
  if (Math.hypot(ball.vx, ball.vy) > 260) return false;
  if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_RADIUS + 12) {
    ball.owner = p;
    ball.lastTouch = p.teamId;
    return true;
  }
  return false;
}
