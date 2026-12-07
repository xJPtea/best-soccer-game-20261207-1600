// Senja Cup — staged screenshots. ?shot=goal|corner|fulltime drives the real
// match into a real, reachable state (a goal just scored, a corner about to
// be taken, the final whistle) and freezes the clock there, so every shot is
// a render of the game's own code, never a mock-up.
import { PITCH, GOAL_H } from './config.js';
import { clamp } from './random.js';
import { logEvent, showBanner } from './match.js';
import { crowdGoalBurst } from './crowd.js';
import { kickBall } from './ball.js';

export function applyShotPreset(match, crowd, shot) {
  const b = match.ball;
  const midY = PITCH.y + PITCH.h / 2;
  if (shot === 'goal') {
    // A goal for Senja, ball in the net, crowd mid-roar, scoreboard 1-0.
    match.score = [1, 0];
    match.clock = 47;
    match.half = 1;
    b.x = PITCH.x + PITCH.w + 4;
    b.y = midY - 30;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    b.owner = null;
    b.lastTouch = 0;
    match.state = 'goal';
    match.stateT = 0.9;
    match.goalFlash = 1;
    match.teams[0].momentum = 66;
    match.teams[1].momentum = 34;
    match.teams[1].wallLevel = 1;
    showBanner(match, 'GOOOL!', 'Fajar scores for Senja FC — 1 : 0', 999);
    logEvent(match, 'GOOOL! Fajar (SEN) 1-0');
    logEvent(match, 'Tembok Senja naik ke LV 1 — makin sulit ditembus!');
    crowdGoalBurst(crowd);
    // Celebration: scorer and mates run toward the corner flag.
    const scorer = match.teams[0].players[4];
    scorer.x = PITCH.x + PITCH.w - 120;
    scorer.y = PITCH.y + 60;
    match.teams[0].players[3].x = PITCH.x + PITCH.w - 190;
    match.teams[0].players[3].y = PITCH.y + 110;
  } else if (shot === 'corner') {
    // Corner for Senja: taker at the arc, both boxes crowded, keeper set.
    match.score = [0, 0];
    match.clock = 74;
    match.half = 2;
    const cx = PITCH.x + PITCH.w - 6;
    const cy = PITCH.y + 6;
    b.x = cx; b.y = cy;
    b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    b.owner = null;
    const taker = match.teams[0].players[3];
    taker.x = cx - 34; taker.y = cy + 30;
    const boxX = PITCH.x + PITCH.w - 130;
    match.teams[0].players.forEach((p, i) => {
      if (p === taker || p.role === 'GK') return;
      p.x = boxX - (20 + (i % 2) * 60);
      p.y = midY + (i - 1.5) * 52;
    });
    match.teams[1].players.forEach((p, i) => {
      if (p.role === 'GK') { p.x = PITCH.x + PITCH.w - 16; p.y = midY; return; }
      p.x = boxX - (60 + (i % 2) * 50);
      p.y = midY + (i - 1.5) * 46;
    });
    match.state = 'setpiece';
    match.stateT = 0.4;
    match.setpiece = { kind: 'corner', team: 0, x: cx, y: cy };
    showBanner(match, 'CORNER', 'Senja FC to take it', 999);
    logEvent(match, 'Corner for Senja FC');
  } else if (shot === 'fulltime') {
    // Final whistle: 2-1 to Senja, full-time board and match stats up.
    match.score = [2, 1];
    match.clock = 120;
    match.half = 2;
    match.state = 'fulltime';
    match.stateT = 0;
    match.teams[0].shots = 9; match.teams[0].shotsOnTarget = 6;
    match.teams[0].passes = 41; match.teams[0].tackles = 12;
    match.teams[1].shots = 7; match.teams[1].shotsOnTarget = 4;
    match.teams[1].passes = 33; match.teams[1].tackles = 10;
    match.stats.corners = 4; match.stats.throwins = 6; match.stats.subs = 4;
    match.teams[0].momentum = 64; match.teams[1].momentum = 36;
    match.teams[1].wallLevel = 2;
    showBanner(match, 'FULL TIME', 'Senja FC win 2 - 1', 999);
    logEvent(match, 'Full time: SEN 2 - 1 OMB');
    logEvent(match, 'GOOOL! Fajar (SEN) 2-1');
    b.x = PITCH.x + PITCH.w / 2;
    b.y = midY;
    b.owner = null;
    // Final-whistle spread: both teams walk back toward their own halves.
    for (const team of match.teams) {
      for (const p of team.players) {
        p.x = p.homeX + (team.attackDir * -40);
        p.y = p.homeY;
      }
    }
  }
  // Keep every staged player on the grass.
  for (const team of match.teams) {
    for (const p of team.players) {
      p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
      p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
    }
  }
}
