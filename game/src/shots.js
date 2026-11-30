// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a small autopilot
// (walk to the nearest thing worth gathering, gather it, stand by the fire at night), so
// every frame is what real play looks like and the same seed always gives the same frame.

import { PLAYER, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_WIN } from './render.js';

function autopilotGather(world) {
  const player = world.state.player;
  const found = world.nearestGatherable();
  if (found.resource === null) return { moveX: 0, moveY: 0, gather: false };
  const dx = found.resource.x - player.x;
  const dy = found.resource.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < PLAYER.gatherRange + found.resource.radius - 6) {
    return { moveX: 0, moveY: 0, gather: true };
  }
  return { moveX: dx / distance, moveY: dy / distance, gather: false };
}

function autopilotHoldFire(world, fight) {
  const player = world.state.player;
  const fires = world.state.built.campfires;
  if (fires.length === 0) return { moveX: 0, moveY: 0, gather: false };
  let fire = fires[0];
  for (const candidate of fires) {
    const dCandidate = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    const dFire = Math.hypot(fire.x - player.x, fire.y - player.y);
    if (dCandidate < dFire) fire = candidate;
  }
  const dx = fire.x - player.x;
  const dy = fire.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 70) {
    // Stand by the fire and swing at anything that comes close — unless this
    // scene wants the pack alive on screen, in which case just stand and watch.
    if (fight === false) return { moveX: 0, moveY: 0, gather: false };
    const wolf = world.state.wolves[0];
    if (wolf) {
      const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      return { moveX: 0, moveY: 0, attack: true, aimX: player.x + Math.cos(angle) * 100, aimY: player.y + Math.sin(angle) * 100, aiming: true };
    }
    return { moveX: 0, moveY: 0, gather: false };
  }
  return { moveX: dx / distance, moveY: dy / distance, gather: false };
}

function stepFor(world, seconds, pilot) {
  const steps = Math.round(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    const input = pilot ? pilot(world) : { moveX: 0, moveY: 0 };
    events |= world.step(STEP, input);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/** Put a campfire and a shelter beside the player, as if the player had built them. */
function buildCamp(world) {
  const player = world.state.player;
  const inventory = world.state.inventory;
  inventory.wood = 16;
  inventory.stone = 8;
  inventory.berries = 6;
  player.facing = -Math.PI / 2;
  world.craft('campfire');
  player.facing = Math.PI / 2;
  world.craft('shelter');
  player.facing = -Math.PI / 2;
}

function stageStart(world) {
  world.reset();
  world.state.timeOfDay = 0.14;
  // Walk to the nearest tree and take a swing at it, so the frame shows gathering.
  stepFor(world, 9, autopilotGather);
  return { screen: SCREEN_PLAY };
}

function stagePlay(world) {
  world.reset();
  world.state.timeOfDay = 0.3;
  buildCamp(world);
  // Gather through the morning: wood and berries in the pack, fire already burning.
  stepFor(world, 26, autopilotGather);
  // Then walk back to the campfire, so the frame shows what was built as well
  // as what was gathered.
  stepFor(world, 8, autopilotHoldFire);
  return { screen: SCREEN_PLAY };
}

function stageNight(world) {
  world.reset();
  world.state.timeOfDay = 0.3;
  buildCamp(world);
  world.craft('torch');
  stepFor(world, 6, autopilotGather);
  // Walk the clock to just before nightfall, then let night arrive for real
  // (the wolves spawn on the transition) and hold by the fire as they close in.
  // Five seconds: long enough for the pack to reach the firelight, short enough
  // that the shot still shows the threat alive.
  world.state.timeOfDay = 0.565;
  stepFor(world, 3, autopilotGather);
  stepFor(world, 5, (staged) => autopilotHoldFire(staged, false));
  return { screen: SCREEN_PLAY };
}

function stageEnd(world) {
  world.reset();
  world.state.timeOfDay = 0.3;
  buildCamp(world);
  world.craft('torch');
  stepFor(world, 20, autopilotGather);
  // Jump to the last dawn of the third day and let the win arrive through the rules.
  world.state.day = 3;
  world.state.timeOfDay = 0.985;
  world.state.player.health = 82;
  world.state.player.hunger = 74;
  const events = stepFor(world, 12, autopilotHoldFire);
  if (events & EVENT_WIN || world.state.won) return { screen: SCREEN_WIN };
  return { screen: SCREEN_PLAY };
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'night') return stageNight(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}
