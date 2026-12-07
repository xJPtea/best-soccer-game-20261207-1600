// Senja Cup — entry point: boots straight into a match that is already
// playing. No title screen, no "press enter", no countdown: on load the game
// pre-rolls eight seconds of AI football, so the first painted frame is
// mid-gameplay with the clock running, the ball live and the HUD complete.
// Until the player touches a key or the mouse, both teams play themselves
// (demo mode); the first gesture hands Senja FC's nearest outfielder over.
import { VIEW_W, VIEW_H, PITCH, WALK_SPEED, SPRINT_SPEED } from './config.js';
import { clamp, dist } from './random.js';
import { createMatch, updateMatch, logEvent, showBanner } from './match.js';
import { createCrowd, updateCrowd, crowdExcite, crowdGoalBurst } from './crowd.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { drawScene } from './render.js';
import { applyShotPreset } from './shots.js';
import { bestPassTarget, doPass, doShoot } from './teams.js';
import { kickBall } from './ball.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const sound = createSoundBank();
const input = createInput(canvas);
const match = createMatch(seed);
const crowd = createCrowd(seed * 31 + 5);
let human = null; // the Senja outfielder the keyboard owns, once claimed
let passTarget = null;
let lastTime = performance.now();
let elapsed = 0;

function nearestSenjaOutfielder() {
  const b = match.ball;
  let best = null;
  let bd = 1e9;
  for (const p of match.teams[0].players) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// Pre-roll: simulate eight seconds of AI football before the first paint, so
// the opening frame is already a live match, not a kickoff pose.
for (let i = 0; i < 480; i++) {
  updateMatch(match, 1 / 60, null, null);
}
match.humanTookOver = false;
logEvent(match, 'Senja Cup — kick-off under the sunset lights');

if (shot) {
  // A staged shot freezes a real state; the plain boot page stays live.
  applyShotPreset(match, crowd, shot);
  match.frozen = true;
}

function claimHuman() {
  if (human || match.state === 'fulltime') return;
  human = nearestSenjaOutfielder();
  match.humanTookOver = true;
  sound.ensure();
  logEvent(match, `${human.name} under your control — X pass, Space shoot`);
}

function updateHuman(dt) {
  if (!human) return;
  const b = match.ball;
  // Auto-switch: whoever is closest to the ball when our team wins it.
  if (b.owner && b.owner.teamId === 0 && b.owner !== human && b.owner.role !== 'GK') {
    human = b.owner;
  }
  if (b.owner && b.owner.teamId === 1) {
    // Defending: control the Senja shirt nearest the carrier.
    const carrier = b.owner;
    let best = human;
    let bd = dist(human.x, human.y, carrier.x, carrier.y);
    for (const p of match.teams[0].players) {
      if (p.role === 'GK') continue;
      const d = dist(p.x, p.y, carrier.x, carrier.y);
      if (d < bd - 12) { bd = d; best = p; }
    }
    human = best;
  }
  const mv = input.moveVector();
  const sprint = input.keys.has('Shift');
  const speed = human.stamina > 0 && sprint ? SPRINT_SPEED : WALK_SPEED;
  const tired = human.stamina < 30 ? 0.78 : 1;
  const mom = 0.95 + (match.teams[0].momentum / 100) * 0.13;
  human.sprinting = sprint && human.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  human.x = clamp(human.x + mv.x * speed * tired * mom * dt, PITCH.x + 8, PITCH.x + PITCH.w - 8);
  human.y = clamp(human.y + mv.y * speed * tired * mom * dt, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  if (mv.x !== 0 || mv.y !== 0) human.facing = Math.atan2(mv.y, mv.x);

  // Pass: X sends it to the best triangle teammate (shown with a dotted line).
  if (b.owner === human) {
    passTarget = bestPassTarget(human, b, match.rng);
  } else {
    passTarget = null;
  }
  if (input.wasPressed('x') && b.owner === human) {
    doPass(human, b, match.rng, sound);
    crowdExcite(crowd, 0.05);
  }
  // Shoot: Space or Z, toward the Ombak goal with a rising ball.
  if ((input.wasPressed(' ') || input.wasPressed('z')) && b.owner === human) {
    if (doShoot(human, b, match.rng, sound)) crowdExcite(crowd, 0.12);
  }
  // Tackle: X without the ball lunges the carrier when close.
  if (input.wasPressed('x') && b.owner && b.owner.teamId === 1) {
    const carrier = b.owner;
    if (dist(human.x, human.y, carrier.x, carrier.y) < 30 && human.tackleCooldown <= 0) {
      b.owner = human;
      b.lastTouch = 0;
      match.teams[0].momentum = clamp(match.teams[0].momentum + 3, 0, 100);
      match.teams[0].tackles += 1;
      human.tackleCooldown = 1.1;
      sound.kick(0.4);
      logEvent(match, `Clean tackle by ${human.name}!`);
    }
  }
  // Click the pitch: pass toward that side when carrying, else run there.
  if (input.click && b.owner === human) {
    const dir = match.teams[0].attackDir;
    const tx = input.click.x;
    const ty = input.click.y;
    kickBall(b, tx, ty, 420, 0, human);
    match.teams[0].passes += 1;
    sound.pass();
  }
  if (input.wasPressed('m')) sound.enabled = !sound.enabled;
  if (input.wasPressed('r') && match.state === 'fulltime') location.reload();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (input.anyInput && !human) claimHuman();
  if (input.anyInput) sound.ensure();

  const prevFlash = match.goalFlash;
  if (!match.frozen) {
    updateHuman(dt);
    updateMatch(match, dt, human, sound);
  }
  updateCrowd(crowd, dt, match.goalFlash);
  if (match.goalFlash > 0.5 && prevFlash <= 0.5) crowdGoalBurst(crowd);

  drawScene(ctx, match, crowd, human, passTarget, elapsed);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
