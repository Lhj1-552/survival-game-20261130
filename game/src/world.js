// Emberwood's rules and state, with no drawing and no browser in it: the wanderer, the
// hollow's trees, rocks and berry bushes, the wolves that come at night, the campfire and
// shelter the player builds, hunger and health, and the day-night clock. step() advances
// one fixed step and returns what happened as bit flags, so the caller can play sounds
// and toasts without the world knowing about screens.

import {
  DAY_SECONDS, DAYS_TO_WIN, NIGHT_END, NIGHT_START, PLAYER, RESOURCE, WOLF, WORLD,
} from './config.js';
import { randomInt, randomRange } from './rng.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_POND = 'pond';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_EAT = 4;
export const EVENT_CRAFT = 8;
export const EVENT_DENIED = 16;
export const EVENT_HURT = 32;
export const EVENT_WOLF_HIT = 64;
export const EVENT_WOLF_DIED = 128;
export const EVENT_HOWL = 256;
export const EVENT_DUSK = 512;
export const EVENT_DAWN = 1024;
export const EVENT_WIN = 2048;
export const EVENT_OVER = 4096;
export const EVENT_SPLASH = 8192;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampToWorld(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2,
    facing: 0, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    attackTimer: 0, attackAngle: 0, swinging: false,
    hurtTimer: 0, gatherTimer: 0, torch: false, resting: false,
  };
  const inventory = { wood: 0, stone: 0, berries: 0, stew: 0 };
  const built = { campfires: [], shelters: [] };
  const wolves = [];
  const particles = [];
  const floats = [];
  const state = {
    player, inventory, built, wolves, particles, floats,
    resources: [],
    day: 1, timeOfDay: 0.12, // 0 = dawn, 1 = next dawn
    elapsed: 0, kills: 0, gathered: 0, crafted: 0,
    wolvesSpawnedTonight: 0, nightCount: 0,
    rain: 0, rainTimer: 18, message: '', messageTimer: 0,
    won: false, over: false, started: false,
    stats: { wood: 0, stone: 0, berries: 0 },
  };

  function scatterResources() {
    const list = [];
    const placed = [];
    function farEnough(x, y) {
      for (const other of placed) {
        if (distance(x, y, other.x, other.y) < 90) return false;
      }
      return true;
    }
    function place(kind, count, minX, maxX, minY, maxY) {
      let made = 0;
      let tries = 0;
      while (made < count && tries < count * 40) {
        tries += 1;
        const x = randomRange(random, minX, maxX);
        const y = randomRange(random, minY, maxY);
        if (!farEnough(x, y)) continue;
        if (kind === KIND_POND) {
          list.push({ kind, x, y, radius: 150, amount: 0, maxAmount: 0, regrow: 0 });
        } else {
          const maxAmount = kind === KIND_TREE ? RESOURCE.treeWood : kind === KIND_ROCK ? RESOURCE.rockStone : RESOURCE.bushBerries;
          list.push({
            kind, x, y,
            radius: kind === KIND_TREE ? 30 : kind === KIND_ROCK ? 26 : 24,
            amount: maxAmount, maxAmount,
            regrow: 0,
            seed: random(),
            lean: randomRange(random, -0.12, 0.12),
          });
        }
        placed.push({ x, y });
        made += 1;
      }
    }
    place(KIND_POND, 1, 300, 700, 300, 600);
    place(KIND_TREE, 46, 80, WORLD.width - 80, 80, WORLD.height - 80);
    place(KIND_ROCK, 20, 80, WORLD.width - 80, 80, WORLD.height - 80);
    place(KIND_BUSH, 18, 80, WORLD.width - 80, 80, WORLD.height - 80);
    state.resources = list;
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.facing = -Math.PI / 2;
    player.moving = false;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.attackTimer = 0;
    player.swinging = false;
    player.hurtTimer = 0;
    player.gatherTimer = 0;
    player.torch = false;
    player.resting = false;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berries = 0;
    inventory.stew = 0;
    built.campfires.length = 0;
    built.shelters.length = 0;
    wolves.length = 0;
    particles.length = 0;
    floats.length = 0;
    state.day = 1;
    state.timeOfDay = 0.12;
    state.elapsed = 0;
    state.kills = 0;
    state.gathered = 0;
    state.crafted = 0;
    state.wolvesSpawnedTonight = 0;
    state.nightCount = 0;
    state.rain = 0;
    state.rainTimer = 18;
    state.message = '';
    state.messageTimer = 0;
    state.won = false;
    state.over = false;
    state.started = true;
    state.stats = { wood: 0, stone: 0, berries: 0 };
    scatterResources();
  }

  function say(text, seconds) {
    state.message = text;
    state.messageTimer = seconds || 3.2;
  }

  function addFloat(x, y, text, colour) {
    floats.push({ x, y, text, colour: colour || '#f2e6c8', life: 1.2 });
    if (floats.length > 24) floats.shift();
  }

  function addParticles(x, y, count, colour, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const velocity = randomRange(random, speed * 0.3, speed);
      particles.push({
        x, y,
        vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 30,
        life: randomRange(random, 0.4, 0.9), maxLife: 0.9,
        colour, size: randomRange(random, 2, 5),
      });
    }
    if (particles.length > 240) particles.splice(0, particles.length - 240);
  }

  function isNight() {
    return state.timeOfDay >= NIGHT_START && state.timeOfDay < NIGHT_END;
  }

  function isDusk() {
    return state.timeOfDay >= NIGHT_START - 0.08 && state.timeOfDay < NIGHT_START;
  }

  /** 0 = high noon, 1 = deep night; used by the renderer for light and tint. */
  function darkness() {
    const t = state.timeOfDay;
    if (t < NIGHT_START - 0.08) return 0;
    if (t < NIGHT_START) return (t - (NIGHT_START - 0.08)) / 0.08 * 0.45;
    if (t < NIGHT_END) return 0.45 + 0.55 * Math.sin(((t - NIGHT_START) / (NIGHT_END - NIGHT_START)) * Math.PI);
    return Math.max(0, 0.45 * (1 - (t - NIGHT_END) / 0.04));
  }

  function nearestResource(kind) {
    let best = null;
    let bestDistance = Infinity;
    for (const resource of state.resources) {
      if (resource.kind !== kind || resource.amount <= 0) continue;
      const d = distance(player.x, player.y, resource.x, resource.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return { resource: best, distance: bestDistance };
  }

  function nearestGatherable() {
    let best = null;
    let bestDistance = Infinity;
    for (const resource of state.resources) {
      if (resource.kind === KIND_POND || resource.amount <= 0) continue;
      const d = distance(player.x, player.y, resource.x, resource.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return { resource: best, distance: bestDistance };
  }

  function gather() {
    if (player.gatherTimer > 0) return 0;
    const { resource, distance: d } = nearestGatherable();
    if (resource === null || d > PLAYER.gatherRange + resource.radius) return 0;
    player.gatherTimer = PLAYER.gatherCooldown;
    resource.amount -= 1;
    state.gathered += 1;
    if (resource.amount <= 0) resource.regrow = resource.kind === KIND_BUSH ? RESOURCE.bushRegrow : RESOURCE.treeRespawn;
    if (resource.kind === KIND_TREE) {
      inventory.wood += 1;
      state.stats.wood += 1;
      addFloat(resource.x, resource.y - 40, '+1 wood', '#e8c39a');
      addParticles(resource.x, resource.y, 8, '#c9a86a', 90);
      return EVENT_CHOP;
    }
    if (resource.kind === KIND_ROCK) {
      inventory.stone += 1;
      state.stats.stone += 1;
      addFloat(resource.x, resource.y - 34, '+1 stone', '#cfd2da');
      addParticles(resource.x, resource.y, 8, '#9a9aa2', 90);
      return EVENT_CHOP;
    }
    inventory.berries += 1;
    state.stats.berries += 1;
    addFloat(resource.x, resource.y - 30, '+1 berry', '#e88aa5');
    addParticles(resource.x, resource.y, 6, '#c94f6d', 70);
    return EVENT_PICKUP;
  }

  function nearCampfire(range) {
    for (const fire of built.campfires) {
      if (distance(player.x, player.y, fire.x, fire.y) < range) return fire;
    }
    return null;
  }

  function nearShelter(range) {
    for (const shelter of built.shelters) {
      if (distance(player.x, player.y, shelter.x, shelter.y) < range) return shelter;
    }
    return null;
  }

  function canAfford(cost) {
    return Object.keys(cost).every((key) => (inventory[key] || 0) >= cost[key]);
  }

  function pay(cost) {
    for (const key of Object.keys(cost)) inventory[key] -= cost[key];
  }

  function craft(kind) {
    if (kind === 'campfire' || kind === 'shelter') {
      const recipe = kind === 'campfire'
        ? { wood: 5, stone: 3 }
        : { wood: 8, stone: 4 };
      if (!canAfford(recipe)) return EVENT_DENIED;
      pay(recipe);
      const angle = player.facing + Math.PI / 2;
      const x = clampToWorld(player.x + Math.cos(angle) * 56, 60, WORLD.width - 60);
      const y = clampToWorld(player.y + Math.sin(angle) * 56, 60, WORLD.height - 60);
      if (kind === 'campfire') {
        built.campfires.push({ x, y, lit: true, flicker: random() * 10 });
        addParticles(x, y, 14, '#ff8c2e', 70);
        say('Campfire lit — its light keeps the wolves back.');
      } else {
        built.shelters.push({ x, y, angle: player.facing });
        say('Shelter raised — rest beside it at night to mend.');
      }
      state.crafted += 1;
      return EVENT_CRAFT;
    }
    if (kind === 'torch') {
      if (!canAfford({ wood: 2 })) return EVENT_DENIED;
      if (player.torch) return EVENT_DENIED;
      pay({ wood: 2 });
      player.torch = true;
      state.crafted += 1;
      say('Torch lit — the dark pulls back a little.');
      return EVENT_CRAFT;
    }
    if (kind === 'stew') {
      if (!canAfford({ berries: 3 })) return EVENT_DENIED;
      if (nearCampfire(170) === null) {
        say('Berry stew needs a campfire nearby.');
        return EVENT_DENIED;
      }
      pay({ berries: 3 });
      inventory.stew += 1;
      state.crafted += 1;
      say('Berry stew bubbling — hearty food for a cold night.');
      return EVENT_CRAFT;
    }
    return EVENT_DENIED;
  }

  function eat() {
    if (inventory.stew > 0) {
      inventory.stew -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + PLAYER.stewHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.stewHeal);
      addFloat(player.x, player.y - 34, '+stew', '#e8a13c');
      return EVENT_EAT;
    }
    if (inventory.berries > 0) {
      inventory.berries -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + PLAYER.berryHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.berryHeal);
      addFloat(player.x, player.y - 34, '+berry', '#e88aa5');
      return EVENT_EAT;
    }
    return EVENT_DENIED;
  }

  function swingAxe(angle) {
    if (player.attackTimer > 0) return 0;
    player.attackTimer = PLAYER.attackCooldown;
    player.attackAngle = angle;
    player.swinging = true;
    let events = 0;
    for (const wolf of wolves) {
      if (wolf.health <= 0) continue;
      const d = distance(player.x, player.y, wolf.x, wolf.y);
      if (d > PLAYER.attackRange + wolf.radius) continue;
      const toWolf = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      let diff = Math.abs(toWolf - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      wolf.health -= PLAYER.axeDamage;
      wolf.flash = 0.18;
      wolf.knockX = Math.cos(toWolf) * 260;
      wolf.knockY = Math.sin(toWolf) * 260;
      addParticles(wolf.x, wolf.y, 10, '#d84a3a', 130);
      events |= EVENT_WOLF_HIT;
      if (wolf.health <= 0) {
        state.kills += 1;
        events |= EVENT_WOLF_DIED;
        addFloat(wolf.x, wolf.y - 26, 'Wolf driven off!', '#f2e6c8');
      }
    }
    return events;
  }

  function spawnWolves() {
    const count = Math.min(2 + state.nightCount, 5);
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = randomRange(random, 620, 820);
      wolves.push({
        x: clampToWorld(player.x + Math.cos(angle) * radius, 40, WORLD.width - 40),
        y: clampToWorld(player.y + Math.sin(angle) * radius, 40, WORLD.height - 40),
        health: WOLF.health, radius: WOLF.radius,
        biteTimer: randomRange(random, 0, 0.6),
        flash: 0, knockX: 0, knockY: 0,
        howled: false, wander: random() * Math.PI * 2,
      });
    }
    state.wolvesSpawnedTonight = count;
  }

  function updateWolves(dt) {
    let events = 0;
    const night = isNight();
    for (const wolf of wolves) {
      if (wolf.health <= 0) continue;
      wolf.flash = Math.max(0, wolf.flash - dt);
      wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
      const d = distance(player.x, player.y, wolf.x, wolf.y);
      const fire = nearCampfire(WOLF.fireFear + 60);
      let speed = night ? WOLF.nightSpeed : WOLF.speed;
      let targetX = player.x;
      let targetY = player.y;
      if (fire !== null && distance(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireFear) {
        // The fire's light turns the wolf aside: circle it at a wary distance.
        const away = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
        targetX = fire.x + Math.cos(away) * (WOLF.fireFear + 40);
        targetY = fire.y + Math.sin(away) * (WOLF.fireFear + 40);
        speed *= 0.7;
      } else if (d > WOLF.senseRange && !night) {
        // By day a wolf that cannot see you wanders off instead of hunting.
        wolf.wander += dt * 0.4;
        targetX = wolf.x + Math.cos(wolf.wander) * 120;
        targetY = wolf.y + Math.sin(wolf.wander) * 120;
        speed *= 0.45;
      }
      const angle = Math.atan2(targetY - wolf.y, targetX - wolf.x);
      const stepDistance = speed * dt;
      wolf.x += Math.cos(angle) * stepDistance + wolf.knockX * dt;
      wolf.y += Math.sin(angle) * stepDistance + wolf.knockY * dt;
      wolf.knockX *= 0.86;
      wolf.knockY *= 0.86;
      wolf.x = clampToWorld(wolf.x, 24, WORLD.width - 24);
      wolf.y = clampToWorld(wolf.y, 24, WORLD.height - 24);
      wolf.facing = angle;
      if (d < player.radius + wolf.radius + 6 && wolf.biteTimer <= 0 && player.hurtTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        player.health -= WOLF.biteDamage;
        player.hurtTimer = 0.7;
        addParticles(player.x, player.y, 10, '#d84a3a', 120);
        events |= EVENT_HURT;
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
      if (!wolf.howled && night && d < 420) {
        wolf.howled = true;
        events |= EVENT_HOWL;
      }
    }
    // The dead are cleared so the renderer never draws them.
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      if (wolves[i].health <= 0) wolves.splice(i, 1);
    }
    return events;
  }

  function updateRain(dt) {
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.rain = state.rain > 0 ? 0 : random();
      state.rainTimer = state.rain > 0 ? randomRange(random, 9, 16) : randomRange(random, 14, 30);
      if (state.rain > 0) say('Rain moves in over the hollow.');
    }
    if (state.rain > 0 && random() < 0.35) {
      particles.push({
        x: player.x + randomRange(random, -640, 640),
        y: player.y + randomRange(random, -420, 420),
        vx: -60, vy: 520, life: 0.9, maxLife: 0.9,
        colour: '#9db8c8', size: 2, rain: true,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.rain) p.vy -= 20 * dt;
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) floats.splice(i, 1);
    }
  }

  /**
   * One fixed step. `input` carries the held movement vector, the one-shot actions
   * since the last step, and the mouse aim. Returns event flags for sounds and toasts.
   */
  function step(dt, input) {
    if (state.over || state.won) return 0;
    let events = 0;
    state.elapsed += dt;

    // --- the clock ---
    const wasNight = isNight();
    const wasDusk = isDusk();
    state.timeOfDay += dt / DAY_SECONDS;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.wolvesSpawnedTonight = 0;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        return EVENT_WIN | EVENT_DAWN;
      }
      events |= EVENT_DAWN;
    }
    if (!wasDusk && isDusk()) {
      events |= EVENT_DUSK;
      say('Dusk — the wolves will come. Get to your fire.');
    }
    if (!wasNight && isNight()) {
      state.nightCount += 1;
      spawnWolves();
      events |= EVENT_HOWL;
      say('Night falls. Something howls in the dark…');
    }

    // --- movement ---
    const mx = input.moveX || 0;
    const my = input.moveY || 0;
    const moving = mx !== 0 || my !== 0;
    player.moving = moving;
    if (moving) {
      const length = Math.hypot(mx, my) || 1;
      const speed = PLAYER.speed * (isNight() && !player.torch ? 0.92 : 1);
      player.x = clampToWorld(player.x + (mx / length) * speed * dt, 24, WORLD.width - 24);
      player.y = clampToWorld(player.y + (my / length) * speed * dt, 24, WORLD.height - 24);
      player.facing = Math.atan2(my, mx);
    }
    if (input.aimX !== undefined) {
      const aim = Math.atan2(input.aimY - player.y, input.aimX - player.x);
      if (input.aiming) player.facing = aim;
    }

    // --- one-shot actions ---
    if (input.gather) events |= gather();
    if (input.attack) events |= swingAxe(player.facing);
    if (input.eat) events |= eat();
    if (input.craft) events |= craft(input.craft);
    if (input.pond) {
      const pond = state.resources.find((r) => r.kind === KIND_POND);
      if (pond && distance(player.x, player.y, pond.x, pond.y) < pond.radius + 40) {
        events |= EVENT_SPLASH;
        addParticles(player.x, player.y, 8, '#4f8fa8', 90);
      }
    }

    // --- hunger, rest and starvation ---
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    const shelter = nearShelter(110);
    const fire = nearCampfire(130);
    player.resting = isNight() && shelter !== null;
    if (player.resting) {
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.restHeal * dt);
      if (random() < dt * 0.5) addParticles(player.x, player.y - 20, 1, '#9fd68a', 20);
    }
    if (player.hunger <= 0) {
      player.health -= PLAYER.starveDamage * dt;
      if (random() < dt * 0.4) addFloat(player.x, player.y - 34, 'starving…', '#d84a3a');
      if (player.health <= 0) {
        player.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }
    }
    if (player.hurtTimer > 0) player.hurtTimer -= dt;
    if (player.gatherTimer > 0) player.gatherTimer -= dt;
    if (player.attackTimer > 0) {
      player.attackTimer -= dt;
      if (player.attackTimer <= 0) player.swinging = false;
    }

    // --- regrowth ---
    for (const resource of state.resources) {
      if (resource.amount <= 0 && resource.regrow > 0) {
        resource.regrow -= dt;
        if (resource.regrow <= 0) resource.amount = resource.maxAmount;
      }
    }

    // --- campfire flicker + warmth ---
    for (const campfire of built.campfires) {
      campfire.flicker += dt * 7;
      if (fire === campfire && random() < dt * 2) {
        addParticles(campfire.x, campfire.y - 14, 1, '#ff8c2e', 40);
      }
    }

    events |= updateWolves(dt);
    updateRain(dt);
    updateParticles(dt);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    return events;
  }

  reset();
  return {
    state, reset, step, gather, craft, eat, swingAxe,
    isNight, isDusk, darkness, nearestGatherable, nearestResource,
    nearCampfire, nearShelter, say,
  };
}

/** How much of the recipe the player still lacks, for the craft bar's hints. */
export function missingFor(inventory, cost) {
  return Object.keys(cost)
    .filter((key) => (inventory[key] || 0) < cost[key])
    .map((key) => `${cost[key] - (inventory[key] || 0)} ${key}`);
}
