// Senja Cup — the crowd: two stands of dots that bounce, wave and roar.
// Excitement rises with the match (shots, tackles, goals); a goal sends a
// full Mexican wave around the stands plus confetti over the pitch.
import { PITCH, STAND_H, HUD_H, VIEW_W } from './config.js';

export function createCrowd(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const palette = ['#ffd23e', '#ff7a1a', '#ffffff', '#0e7fd6', '#ff5d8f', '#7dff8a', '#c9a7ff'];
  const fans = [];
  for (let side = 0; side < 2; side++) {
    const yBase = side === 0 ? HUD_H + 6 : PITCH.y + PITCH.h + 6;
    for (let i = 0; i < 150; i++) {
      fans.push({
        x: 30 + rnd() * (VIEW_W - 60),
        y: yBase + rnd() * (STAND_H - 14),
        c: palette[Math.floor(rnd() * palette.length)],
        phase: rnd() * Math.PI * 2,
        speed: 2 + rnd() * 3,
        side,
      });
    }
  }
  return { fans, excitement: 0.25, waveT: 0, confetti: [] };
}

export function crowdExcite(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

export function crowdGoalBurst(crowd) {
  crowd.excitement = 1;
  crowd.waveT = 0;
  for (let i = 0; i < 90; i++) {
    crowd.confetti.push({
      x: 80 + Math.random() * (VIEW_W - 160),
      y: HUD_H + Math.random() * 60,
      vx: (Math.random() - 0.5) * 60,
      vy: 40 + Math.random() * 90,
      c: ['#ffd23e', '#ff7a1a', '#ffffff', '#0e7fd6', '#ff5d8f'][i % 5],
      t: 0,
      life: 2.2 + Math.random() * 1.2,
    });
  }
}

export function updateCrowd(crowd, dt, goalFlash) {
  crowd.excitement = Math.max(0.22, crowd.excitement - dt * 0.06);
  if (goalFlash > 0.05) crowd.excitement = Math.max(crowd.excitement, goalFlash);
  crowd.waveT += dt;
  for (const c of crowd.confetti) {
    c.t += dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.t < c.life);
}

export function drawCrowd(ctx, crowd, time) {
  // Stand boards.
  for (const side of [0, 1]) {
    const y = side === 0 ? HUD_H : PITCH.y + PITCH.h + 2;
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(24, y, VIEW_W - 48, STAND_H - 6);
    ctx.fillStyle = '#31465c';
    ctx.fillRect(24, y, VIEW_W - 48, 3);
  }
  const ex = crowd.excitement;
  for (const f of crowd.fans) {
    // A goal wave travels left to right across each stand.
    const wave = crowd.waveT < 3
      ? Math.max(0, Math.sin((f.x / VIEW_W) * Math.PI * 2 - crowd.waveT * 5)) * 10 * ex
      : 0;
    const bounce = Math.abs(Math.sin(time * f.speed + f.phase)) * (2 + ex * 7) + wave;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Confetti rain after a goal.
  for (const c of crowd.confetti) {
    ctx.globalAlpha = Math.max(0, 1 - c.t / c.life);
    ctx.fillStyle = c.c;
    ctx.fillRect(c.x, c.y, 5, 8);
  }
  ctx.globalAlpha = 1;
}
