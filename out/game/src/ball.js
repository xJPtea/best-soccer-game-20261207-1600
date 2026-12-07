// Senja Cup — the ball: ground physics plus a height axis, so shots can
// rise over a defender and drop into the net, and the crowd can see a ball
// that reads at speed (trail + shadow that shrinks as it climbs).
import { BALL_FRICTION, BALL_RADIUS, BALL_STOP, PITCH } from './config.js';
import { clamp } from './random.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the grass, in px
    vz: 0, // vertical speed
    vx: 0,
    vy: 0,
    owner: null, // the Player currently dribbling, or null when loose
    lastTouch: null, // team id of the last player to touch it
    trail: [], // recent positions, drawn as a speed streak
  };
}

export function kickBall(ball, tx, ty, speed, loft, kicker) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = loft || 0;
  ball.owner = null;
  if (kicker) ball.lastTouch = kicker.teamId;
}

export function updateBall(ball, dt, onBounce) {
  if (ball.owner) {
    // Dribbled ball rides just ahead of its carrier.
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * 20;
    ball.y = o.y + Math.sin(o.facing) * 20;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-BALL_FRICTION * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Height: gravity pulls a lofted ball back down; it bounces once, softly.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 900 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (Math.abs(ball.vz) > 120) {
          ball.vz = -ball.vz * 0.42;
          if (onBounce) onBounce();
        } else {
          ball.vz = 0;
        }
      }
    }
  }
  ball.x = clamp(ball.x, -40, PITCH.x + PITCH.w + 40);
  ball.y = clamp(ball.y, -40, PITCH.y + PITCH.h + 40);

  // Keep a short trail only while the ball is genuinely fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 7) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }
}

export function ballRadius() {
  return BALL_RADIUS;
}
