// Frostbutton Curling Club — sheet geometry, teams and shot tuning.
// The sheet is drawn top-down, hack on the left, house on the right,
// on a fixed 1280x720 canvas that scales to the window.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56,
  right: 1224,
  top: 118,
  bottom: 622,
  centreY: 370,
  hackX: 150,
  hogX: 788,
  houseX: 1028,
  houseY: 370,
  houseR: 168,
  backX: 1196,
};

export const STONE_R = 18;
export const STONES_PER_END = 8;
export const ENDS_IN_MATCH = 4;

export const TEAMS = {
  crimson: {
    id: 'crimson',
    name: 'CRIMSON',
    skip: 'You',
    handle: '#c1272d',
    handleDark: '#7e161c',
    handleLight: '#e4574f',
  },
  gold: {
    id: 'gold',
    name: 'GOLD',
    skip: 'CPU skip',
    handle: '#e9a13b',
    handleDark: '#9a6214',
    handleLight: '#ffc766',
  },
};

export const otherTeam = (team) => (team === 'crimson' ? 'gold' : 'crimson');

// Shot tuning. Speeds are px/s on the canvas; friction is a constant
// deceleration, so stopping distance is v^2 / (2 * friction).
export const SHOT = {
  minSpeed: 175, // a soft guard
  maxSpeed: 460, // a peel-weight takeout
  friction: 52,
  maxAimAngle: 0.095, // radians either side of the centre line
  chargeSeconds: 1.7, // hold time from softest to hardest
};

// Weight landmarks shown on the power meter, as fractions of full charge.
export const WEIGHT_MARKS = [
  { at: 0.22, label: 'GUARD' },
  { at: 0.45, label: 'DRAW' },
  { at: 0.79, label: 'TAKEOUT' },
];

export const speedForPower = (power) =>
  SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * power;

export const powerForSpeed = (speed) =>
  (speed - SHOT.minSpeed) / (SHOT.maxSpeed - SHOT.minSpeed);
