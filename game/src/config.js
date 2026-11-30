// Emberwood — every tuning number in one place. The world is a fixed-size clearing
// (WORLD_W x WORLD_H) that the camera pans across; the canvas is always 1280x800.
// One game day lasts DAY_SECONDS of real time; survive DAYS_TO_WIN nights to win.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2600, height: 1800 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const DAY_SECONDS = 150;
export const DAYS_TO_WIN = 3;
export const NIGHT_START = 0.58; // fraction of the day when dusk begins
export const NIGHT_END = 0.96;   // fraction of the day when dawn breaks

export const PLAYER = {
  radius: 20,
  speed: 250,
  gatherRange: 92,
  gatherCooldown: 0.45, // seconds between chops/picks: gathering takes swings, not instants
  attackRange: 84,
  attackArc: 1.9,
  attackCooldown: 0.42,
  axeDamage: 30,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 0.62,   // hunger points lost per second while awake
  starveDamage: 2.2,   // health lost per second while hunger is 0
  restHeal: 3.0,        // health regained per second while resting by a shelter at night
  berryHunger: 16,
  berryHeal: 5,
  stewHunger: 46,
  stewHeal: 16,
};

export const WOLF = {
  radius: 18,
  health: 55,
  speed: 168,
  nightSpeed: 196,
  biteDamage: 13,
  biteCooldown: 1.1,
  senseRange: 560,
  fireFear: 150,   // wolves will not come closer than this to a lit campfire
  peltValue: 0,
};

export const RESOURCE = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 4,
  treeRespawn: 90,
  bushRegrow: 60,
};

export const RECIPE = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  shelter: { wood: 8, stone: 4, label: 'Shelter', key: '2' },
  torch: { wood: 2, stone: 0, label: 'Torch', key: '3' },
  stew: { berries: 3, label: 'Berry stew', key: '4' },
};

export const PALETTE = {
  grassDay: '#5d8a3c',
  grassDusk: '#4a6b35',
  grassNight: '#1e2f22',
  dirt: '#8a6b46',
  dirtDark: '#6b5236',
  pond: '#4f8fa8',
  pondNight: '#274b5e',
  pine: '#2c5a2e',
  pineDark: '#1e4020',
  oak: '#4d7a2e',
  oakTrunk: '#6b4a2a',
  rock: '#8d8d94',
  rockDark: '#6a6a72',
  berry: '#c94f6d',
  playerCloak: '#b5762e',
  playerHood: '#8a5a22',
  playerSkin: '#e8c39a',
  wolf: '#7a7f8c',
  wolfDark: '#565b66',
  wolfEye: '#e8b13c',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e84a1e',
  hudPanel: 'rgba(20, 16, 10, 0.72)',
  hudText: '#f2e6c8',
  hudMuted: '#c9a86a',
  barHealth: '#d84a3a',
  barHunger: '#e8a13c',
  barBack: 'rgba(0, 0, 0, 0.55)',
  nightTint: 'rgba(8, 12, 40, 0.55)',
  duskTint: 'rgba(120, 50, 30, 0.22)',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = '"Trebuchet MS", Verdana, sans-serif';
