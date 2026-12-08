// ROOFTOP RUMBLE — shared constants. One place for every number the
// world, renderer and shot staging agree on, so a tweak lands everywhere.
export const W = 1280;
export const H = 720;

// The pitch lives under the skyline HUD strip; the ticker sits at the bottom.
export const PITCH = { x: 70, y: 104, w: 1140, h: 556 };
export const GOAL_MOUTH = 150; // goal mouth height in px
export const GOAL_DEPTH = 30;
export const HUD_H = 96;
export const TICKER_H = 30;

export const MATCH_SECONDS = 90; // a 90-second match reads as a 90-minute game
export const GOAL_CELEBRATION = 2.4; // seconds the GOAL! banner holds

export const BALL_R = 9;
export const PLAYER_R = 17;

// Team identities: original names, original colours.
export const FOX = {
  key: 'fox',
  name: 'FOXES',
  full: 'Neon Foxes',
  color: '#22d3ee',
  dark: '#0e7490',
  trim: '#a5f3fc',
  attacks: 1, // attacks the right-hand goal
};
export const RAV = {
  key: 'rav',
  name: 'RAVENS',
  full: 'Rooftop Ravens',
  color: '#fb923c',
  dark: '#9a3412',
  trim: '#fed7aa',
  attacks: -1, // attacks the left-hand goal
};

export const DIFFICULTIES = {
  street: { label: 'STREET', aiSpeed: 0.82, aiReact: 0.55, gkReach: 0.9, tag: 'Relaxed — learn the ropes' },
  pro: { label: 'PRO', aiSpeed: 1.12, aiReact: 0.9, gkReach: 1.15, tag: 'Fast AI, ruthless finishing' },
};

export const CONTROLS = [
  ['WASD / Arrows', 'Move'],
  ['Hold SPACE', 'Charge shot — release to shoot at the mouse'],
  ['Click', 'Shoot toward the click'],
  ['X', 'Pass to a teammate'],
  ['C', 'Slide tackle'],
  ['SHIFT', 'Sprint (drains stamina)'],
  ['P', 'Pause'],
  ['M', 'Mute'],
  ['R', 'Restart match'],
  ['ENTER', 'Start / play again'],
];

export const ACHIEVEMENTS = [
  { id: 'first', name: 'FIRST BLOOD', desc: 'Score your first goal' },
  { id: 'hattrick', name: 'HAT-TRICK HERO', desc: 'Foxes score 3 in one match' },
  { id: 'cleansheet', name: 'CLEAN SHEET', desc: 'Win without conceding' },
  { id: 'wall', name: 'BRICK WALL', desc: 'Make 5 tackles in a match' },
  { id: 'thunder', name: 'THUNDERBOLT', desc: 'Score with a fully charged shot' },
  { id: 'comeback', name: 'COMEBACK KINGS', desc: 'Win after trailing' },
  { id: 'longrange', name: 'FROM DOWNTOWN', desc: 'Score from your own half' },
  { id: 'derby', name: 'DERBY HERO', desc: 'Win by 3 goals or more' },
];
