// Senja Cup — configuration: pitch geometry, match length, teams, tuning knobs.
// One place for every number the rest of the game reads, so a tweak never
// means hunting through the physics or the renderer.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const HUD_H = 76;
export const STAND_H = 44;

// Playable pitch rectangle (inside the stands).
export const PITCH = { x: 56, y: HUD_H + STAND_H + 8, w: 1168, h: 512 };
export const GOAL_W = 26; // goal mouth depth drawn outside the pitch edge
export const GOAL_H = 150; // goal mouth height

export const MATCH_SECONDS = 120; // a full match lasts two minutes
export const HALF_SECONDS = 60;
export const HALFTIME_PAUSE = 4; // seconds the half-time board stays up

export const TEAM_DEFS = [
  {
    id: 0,
    name: 'Senja FC',
    short: 'SEN',
    kit: '#ff7a1a',
    kitTrim: '#ffd23e',
    socks: '#7a2d00',
    attackDir: 1, // attacks the right-hand goal
    players: [
      { name: 'Bima', role: 'GK', num: 1 },
      { name: 'Raka', role: 'DF', num: 2 },
      { name: 'Dimas', role: 'DF', num: 3 },
      { name: 'Agus', role: 'MF', num: 8 },
      { name: 'Fajar', role: 'FW', num: 9 },
    ],
    bench: [
      { name: 'Yoga', role: 'MF', num: 14 },
      { name: 'Tono', role: 'FW', num: 17 },
    ],
  },
  {
    id: 1,
    name: 'Ombak FC',
    short: 'OMB',
    kit: '#0e7fd6',
    kitTrim: '#aee6ff',
    socks: '#083a5e',
    attackDir: -1, // attacks the left-hand goal
    players: [
      { name: 'Eko', role: 'GK', num: 1 },
      { name: 'Budi', role: 'DF', num: 4 },
      { name: 'Joko', role: 'DF', num: 5 },
      { name: 'Andi', role: 'MF', num: 7 },
      { name: 'Sinta', role: 'FW', num: 10 },
    ],
    bench: [
      { name: 'Rani', role: 'MF', num: 12 },
      { name: 'Dedi', role: 'FW', num: 19 },
    ],
  },
];

// The opposing keeper is the match's boss: "Tembok Senja" (the Sunset Wall).
// Every goal his team concedes raises his wall level and his save reach.
export const WALL_BASE_SAVE = 0.34;
export const WALL_PER_LEVEL = 0.09;
export const WALL_MAX_LEVEL = 5;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const WALK_SPEED = 165; // px per second
export const SPRINT_SPEED = 248;
export const SPRINT_DRAIN = 24; // stamina per second while sprinting
export const STAMINA_REGEN = 9; // stamina per second otherwise
export const TIRED_BELOW = 30; // under this, a player runs at TIRED_SPEED_MUL
export const TIRED_SPEED_MUL = 0.78;

export const BALL_FRICTION = 0.4; // per-second damping factor on the ground
export const BALL_STOP = 6; // px/s under which the ball is treated as still
export const SHOT_SPEED = 620;
export const PASS_SPEED = 420;
export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its carrier

// Momentum: 0..100 per team, starts at 50. Goals and clean tackles move it;
// it bends speed a little, so a team on a run genuinely feels faster.
export const MOMENTUM_START = 50;
export const MOMENTUM_GOAL = 16;
export const MOMENTUM_TACKLE = 3;
export const MOMENTUM_SHOT_ON_TARGET = 2;
