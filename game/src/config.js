// Emberfield Cup — shared constants: pitch, teams, match rules.
// One clear job: every number the rest of the game agrees on lives here.

export const PITCH = {
  width: 1280,
  height: 800,
  // Playable area inside the touchlines (the canvas keeps a margin for the crowd).
  left: 90,
  top: 110,
  right: 1190,
  bottom: 690,
  goalHalfWidth: 85, // half the width of each goal mouth
  goalDepth: 34,
};

export const MATCH = {
  halfSeconds: 60, // two halves of 60 seconds: a full match lasts 120 seconds
  kickoffPauseSeconds: 1.2,
  goalBannerSeconds: 2.6,
  halfTimeSeconds: 3.0,
  playerRadius: 15,
  ballRadius: 9,
  baseSpeed: 235, // pixels per second for a fresh player
  sprintMultiplier: 1.45,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 18,
  passSpeed: 520,
  shotSpeed: 780,
  ballFriction: 0.985, // per-frame damping at 60fps, scaled by dt in physics
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Emberfield Rovers',
    short: 'ROV',
    shirt: '#e8491d',
    shirtTrim: '#ffd23f',
    shorts: '#7a1d05',
    skin: '#f2c89b',
    attackRight: true,
  },
  away: {
    key: 'away',
    name: 'Harbour City Blues',
    short: 'HCB',
    shirt: '#1d6fe8',
    shirtTrim: '#ffffff',
    shorts: '#0d2f66',
    skin: '#e8b98a',
    attackRight: false,
  },
};

// Squad names, printed above players so the screenshots name real people.
export const SQUADS = {
  home: ['Mara Voss', 'Tomas Rye', 'Ilya Brandt', 'Sana Kaur', 'Jude Okafor', 'Pip Marlowe'],
  away: ['Dario Fontaine', 'Kofi Mensah', 'Lena Hoffmann', 'Ravi Chandran', 'Noor Haddad', 'Felix Aubert'],
};

// 5-a-side formations: [x, y] as fractions of the pitch, attack direction right.
export const FORMATION = [
  { x: 0.06, y: 0.5, role: 'goalkeeper' },
  { x: 0.28, y: 0.22, role: 'defender' },
  { x: 0.28, y: 0.78, role: 'defender' },
  { x: 0.55, y: 0.38, role: 'midfielder' },
  { x: 0.55, y: 0.62, role: 'midfielder' },
  { x: 0.76, y: 0.5, role: 'striker' },
];
