// Senja Cup — everything the eye sees: the striped pitch with its marked
// areas, both goals with nets, the players in readable kits, the ball with
// its shadow and speed trail, and the full HUD (scoreboard, clock, momentum,
// stamina, event feed). Drawn every frame from the match state, nothing more.
import {
  VIEW_W, VIEW_H, HUD_H, PITCH, GOAL_W, GOAL_H,
  MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS,
} from './config.js';
import { clamp } from './random.js';
import { drawCrowd } from './crowd.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  // Grass stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  // Sunset glow at the Senja end.
  const glow = ctx.createLinearGradient(PITCH.x, 0, PITCH.x + 220, 0);
  glow.addColorStop(0, 'rgba(255,122,26,0.16)');
  glow.addColorStop(1, 'rgba(255,122,26,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x, PITCH.y, 220, PITCH.h);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Boundary, halfway line, centre circle and spot.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const edge = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    ctx.strokeRect(Math.min(edge, edge + dir * 150), PITCH.y + PITCH.h / 2 - 130, 150, 260);
    ctx.strokeRect(Math.min(edge, edge + dir * 62), PITCH.y + PITCH.h / 2 - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(edge + dir * 108, PITCH.y + PITCH.h / 2, 62, -Math.PI / 3.2 * dir, Math.PI / 3.2 * dir, dir < 0);
    ctx.stroke();
    // Corner arcs: a quarter circle inside the pitch at each corner.
    const corners = [
      { x: PITCH.x, y: PITCH.y, a0: 0, a1: Math.PI / 2 },
      { x: PITCH.x + PITCH.w, y: PITCH.y, a0: Math.PI / 2, a1: Math.PI },
      { x: PITCH.x, y: PITCH.y + PITCH.h, a0: -Math.PI / 2, a1: 0 },
      { x: PITCH.x + PITCH.w, y: PITCH.y + PITCH.h, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 14, c.a0, c.a1);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const midY = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const x = side === 0 ? PITCH.x - GOAL_W : PITCH.x + PITCH.w;
    // Net: pale mesh with a frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, midY - GOAL_H / 2, GOAL_W, GOAL_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x, midY - GOAL_H / 2 + (GOAL_H / 6) * i);
      ctx.lineTo(x + GOAL_W, midY - GOAL_H / 2 + (GOAL_H / 6) * i);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (GOAL_W / 3) * i, midY - GOAL_H / 2);
      ctx.lineTo(x + (GOAL_W / 3) * i, midY + GOAL_H / 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, midY - GOAL_H / 2, GOAL_W, GOAL_H);
  }
}

function drawBall(ctx, ball) {
  // Trail first, then shadow (shrinks as the ball climbs), then the ball.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ball.trail.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y - p.z);
    else ctx.lineTo(p.x, p.y - p.z);
  });
  ctx.stroke();
  const shadowScale = clamp(1 - ball.z / 220, 0.35, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_RADIUS - 1, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlayer(ctx, p, isHuman, isTarget) {
  const team = p.team;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring for the human-controlled player; dashed ring for the pass target.
  if (isHuman) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else if (isTarget) {
    ctx.strokeStyle = 'rgba(255,210,62,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Body: kit circle with trim ring, number, and a facing tick.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Direction tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS - 2), p.y + Math.sin(p.facing) * (PLAYER_RADIUS - 2));
  ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 5), p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Name tag for the human player and the keeper boss (clamped on-screen:
  // keepers stand at the pitch edge, where a centred label would clip).
  if (isHuman || p.role === 'GK') {
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = p.role === 'GK' ? '#ffd23e' : '#fff';
    const lx = clamp(p.x, 64, VIEW_W - 64);
    ctx.fillText(p.role === 'GK' ? `TEMBOK LV${p.team.wallLevel}` : p.name, lx, p.y - PLAYER_RADIUS - 11);
  }
  // Stamina bar above the human player; a thin one above anyone exhausted.
  if (isHuman || p.stamina < 30) {
    const w = 30;
    const frac = clamp(p.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_RADIUS - 7, w, 4);
    ctx.fillStyle = frac < 0.3 ? '#ff5252' : frac < 0.6 ? '#ffb020' : '#4ade80';
    ctx.fillRect(p.x - w / 2, p.y - PLAYER_RADIUS - 7, w * frac, 4);
  }
}

function drawHud(ctx, match, human) {
  const [a, b] = match.score;
  const t0 = match.teams[0];
  const t1 = match.teams[1];
  // Top bar.
  ctx.fillStyle = '#12202e';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);

  // Title + systems strip, left.
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('SENJA CUP', 20, 26);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('5v5 · Passing Triangles · Stamina Sprints · Momentum · Tembok Senja', 20, 47);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · X pass · Space shoot · Shift sprint · R restart', 20, 66);

  // Scoreboard, centre.
  const cx = VIEW_W / 2;
  ctx.fillStyle = '#0b1520';
  ctx.fillRect(cx - 210, 10, 420, 56);
  ctx.strokeStyle = '#31465c';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 210, 10, 420, 56);
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = t0.kit;
  ctx.fillText('SEN', cx - 150, 40);
  ctx.fillStyle = '#fff';
  ctx.fillText(`${a} - ${b}`, cx, 40);
  ctx.fillStyle = t1.kit;
  ctx.fillText('OMB', cx + 150, 40);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd23e';
  const clockText = match.state === 'fulltime' ? 'FULL TIME' : fmtClock(match.clock);
  ctx.fillText(clockText, cx, 60);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText(match.half === 1 ? '1st HALF' : '2nd HALF', cx - 88, 60);
  ctx.fillText(`HT ${fmtClock(MATCH_SECONDS)}`, cx + 88, 60);

  // Momentum bars, right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('MOMENTUM', VIEW_W - 20, 20);
  for (let i = 0; i < 2; i++) {
    const team = match.teams[i];
    const y = 28 + i * 18;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(VIEW_W - 180, y, 160, 10);
    ctx.fillStyle = team.kit;
    ctx.fillRect(VIEW_W - 180, y, 160 * (team.momentum / 100), 10);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.short, VIEW_W - 200, y + 9);
  }
  ctx.textAlign = 'left';
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`Tembok Senja LV ${t1.wallLevel} (OMB) · LV ${t0.wallLevel} (SEN)`, VIEW_W - 330, 66);

  // Event feed, bottom-left over the stand.
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  match.events.forEach((ev, i) => {
    ctx.globalAlpha = 1 - i * 0.14;
    ctx.fillStyle = i === 0 ? '#ffd23e' : '#cfe0ee';
    ctx.fillText(ev, 24, VIEW_H - 14 - i * 16);
  });
  ctx.globalAlpha = 1;

  // Demo banner: the game is already playing itself; any key takes over.
  if (!match.humanTookOver && match.state === 'play') {
    ctx.fillStyle = 'rgba(11,21,32,0.85)';
    const msg = 'DEMO — both teams play themselves · press any key to take Senja FC';
    ctx.font = 'bold 14px sans-serif';
    const w = ctx.measureText(msg).width + 28;
    ctx.fillRect((VIEW_W - w) / 2, HUD_H + 6, w, 26);
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'center';
    ctx.fillText(msg, VIEW_W / 2, HUD_H + 24);
    ctx.textAlign = 'left';
  }

  // Big centre banner (goal / corner / half / full time).
  if (match.banner) {
    const by = VIEW_H / 2 - 60;
    ctx.fillStyle = 'rgba(11,21,32,0.88)';
    ctx.fillRect(VIEW_W / 2 - 330, by - 34, 660, match.banner.sub ? 96 : 62);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.strokeRect(VIEW_W / 2 - 330, by - 34, 660, match.banner.sub ? 96 : 62);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(match.banner.text, VIEW_W / 2, by + 8);
    if (match.banner.sub) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(match.banner.sub, VIEW_W / 2, by + 38);
    }
    ctx.textAlign = 'left';
  }

  // Full-time result panel with the match stats.
  if (match.state === 'fulltime') {
    const t0s = match.teams[0];
    const t1s = match.teams[1];
    ctx.fillStyle = 'rgba(11,21,32,0.92)';
    ctx.fillRect(VIEW_W / 2 - 300, VIEW_H / 2 + 40, 600, 178);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW_W / 2 - 300, VIEW_H / 2 + 40, 600, 178);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MATCH STATS', VIEW_W / 2, VIEW_H / 2 + 66);
    ctx.font = '14px sans-serif';
    const rows = [
      `Shots        ${t0s.shots}  —  ${t1s.shots}`,
      `Shots on target   ${t0s.shotsOnTarget}  —  ${t1s.shotsOnTarget}`,
      `Passes       ${t0s.passes}  —  ${t1s.passes}`,
      `Tackles      ${t0s.tackles}  —  ${t1s.tackles}`,
      `Corners · throw-ins   ${match.stats.corners} · ${match.stats.throwins}`,
      `Subs made    ${match.stats.subs}`,
    ];
    rows.forEach((r, i) => ctx.fillText(r, VIEW_W / 2, VIEW_H / 2 + 92 + i * 17));
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Press R to play again', VIEW_W / 2, VIEW_H / 2 + 92 + rows.length * 17 + 4);
    ctx.textAlign = 'left';
  }
}

export function drawScene(ctx, match, crowd, human, passTarget, time) {
  ctx.fillStyle = '#0e1a26';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawPitch(ctx);
  drawGoals(ctx);
  drawCrowd(ctx, crowd, time);
  // Pass-target arrow: a dotted line from the carrier to the triangle pick.
  if (passTarget && match.ball.owner === human) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(match.ball.x, match.ball.y);
    ctx.lineTo(passTarget.x, passTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Players: keepers first (under the outfield), then the rest.
  for (const team of match.teams) {
    for (const p of team.players) {
      if (p.role === 'GK') drawPlayer(ctx, p, p === human, false);
    }
  }
  for (const team of match.teams) {
    for (const p of team.players) {
      if (p.role !== 'GK') drawPlayer(ctx, p, p === human, p === passTarget);
    }
  }
  drawBall(ctx, match.ball);
  drawHud(ctx, match, human);
}
