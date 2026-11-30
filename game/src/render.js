// Drawing only: the world's state and the current screen in, pixels out. The canvas is
// a fixed 1280x800; a camera follows the wanderer across the 2600x1800 hollow. Night is
// painted as a dark layer with holes of warm light cut around the player, the torch and
// every campfire, so the dark really does close in. The HUD is drawn in the same hand-
// painted style as the world: health and hunger bars, a day dial, an inventory strip
// and craft buttons with their costs.

import { FONT, FONT_UI, PALETTE, VIEW, WORLD } from './config.js';
import { KIND_BUSH, KIND_POND, KIND_ROCK, KIND_TREE } from './world.js';
import { createSeededRandom, randomRange } from './rng.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Decorative tufts and flowers, scattered once from a fixed seed so every run matches. */
function makeDecorations() {
  const random = createSeededRandom(20261130);
  const tufts = [];
  const flowers = [];
  const stones = [];
  for (let i = 0; i < 420; i += 1) {
    tufts.push({
      x: random() * WORLD.width, y: random() * WORLD.height,
      lean: randomRange(random, -0.3, 0.3), size: randomRange(random, 5, 11),
    });
  }
  for (let i = 0; i < 90; i += 1) {
    flowers.push({
      x: random() * WORLD.width, y: random() * WORLD.height,
      colour: ['#e8d44f', '#e89a4f', '#d97a8a', '#f2f2f2'][Math.floor(random() * 4)],
    });
  }
  for (let i = 0; i < 60; i += 1) {
    stones.push({
      x: random() * WORLD.width, y: random() * WORLD.height,
      size: randomRange(random, 3, 8),
    });
  }
  return { tufts, flowers, stones };
}

const DECOR = makeDecorations();

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');
  const camera = { x: 0, y: 0 };
  const fonts = new Map();

  function text(value, x, y, size, colour, align, font) {
    const key = `${size}|${font || FONT_UI}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font || FONT_UI}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = colour;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function updateCamera() {
    const player = world.state.player;
    const targetX = Math.min(Math.max(player.x - VIEW.width / 2, 0), WORLD.width - VIEW.width);
    const targetY = Math.min(Math.max(player.y - VIEW.height / 2, 0), WORLD.height - VIEW.height);
    camera.x += (targetX - camera.x) * 0.12;
    camera.y += (targetY - camera.y) * 0.12;
  }

  function snapCamera() {
    const player = world.state.player;
    camera.x = Math.min(Math.max(player.x - VIEW.width / 2, 0), WORLD.width - VIEW.width);
    camera.y = Math.min(Math.max(player.y - VIEW.height / 2, 0), WORLD.height - VIEW.height);
  }

  function inView(x, y, margin) {
    return x > camera.x - margin && x < camera.x + VIEW.width + margin
      && y > camera.y - margin && y < camera.y + VIEW.height + margin;
  }

  function drawGround() {
    const dark = world.darkness();
    const grass = dark > 0.5 ? PALETTE.grassNight : dark > 0.15 ? PALETTE.grassDusk : PALETTE.grassDay;
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Dirt patches and the worn path through the middle of the hollow.
    ctx.fillStyle = dark > 0.5 ? '#3a2f22' : PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - camera.x, WORLD.height / 2 - camera.y, 420, 260, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark > 0.5 ? '#2e2418' : PALETTE.dirtDark;
    ctx.beginPath();
    ctx.ellipse(420 - camera.x, 1420 - camera.y, 200, 130, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2150 - camera.x, 420 - camera.y, 220, 140, 0.5, 0, Math.PI * 2);
    ctx.fill();
    for (const tuft of DECOR.tufts) {
      if (!inView(tuft.x, tuft.y, 20)) continue;
      const x = tuft.x - camera.x;
      const y = tuft.y - camera.y;
      ctx.strokeStyle = dark > 0.5 ? '#2c4a26' : '#4a7a32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + tuft.lean * 10, y - tuft.size);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 4 + tuft.lean * 8, y - tuft.size * 0.8);
      ctx.stroke();
    }
    for (const flower of DECOR.flowers) {
      if (!inView(flower.x, flower.y, 12)) continue;
      ctx.fillStyle = flower.colour;
      ctx.beginPath();
      ctx.arc(flower.x - camera.x, flower.y - camera.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const stone of DECOR.stones) {
      if (!inView(stone.x, stone.y, 12)) continue;
      ctx.fillStyle = '#7a7a72';
      ctx.beginPath();
      ctx.ellipse(stone.x - camera.x, stone.y - camera.y, stone.size, stone.size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPond(resource) {
    const dark = world.darkness();
    const x = resource.x - camera.x;
    const y = resource.y - camera.y;
    ctx.fillStyle = dark > 0.5 ? PALETTE.pondNight : PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(x, y, resource.radius, resource.radius * 0.62, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x - 20, y - 8, 60, 22, 0.2, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + 30, y + 16, 44, 16, 0.2, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  }

  function drawTree(resource) {
    const x = resource.x - camera.x;
    const y = resource.y - camera.y;
    const dark = world.darkness();
    if (resource.amount <= 0) {
      // A stump, waiting to regrow.
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a87c4a';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.oakTrunk;
    ctx.fillRect(x - 6, y - 10, 12, 30);
    // Ground shadow so the tree sits in the world.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    const sway = Math.sin(resource.seed * 20 + world.state.elapsed * 0.7) * 2;
    if (resource.seed > 0.5) {
      // Pine: stacked triangles, taller than the player.
      ctx.fillStyle = dark > 0.5 ? PALETTE.pineDark : PALETTE.pine;
      for (let tier = 0; tier < 3; tier += 1) {
        const width = 62 - tier * 16;
        const top = y - 108 + tier * 30;
        ctx.beginPath();
        ctx.moveTo(x + sway - width / 2, top + 46);
        ctx.lineTo(x + sway, top);
        ctx.lineTo(x + sway + width / 2, top + 46);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Oak: a broad round crown.
      ctx.fillStyle = dark > 0.5 ? '#33521f' : PALETTE.oak;
      ctx.beginPath();
      ctx.arc(x + sway - 22, y - 56, 30, 0, Math.PI * 2);
      ctx.arc(x + sway + 22, y - 56, 30, 0, Math.PI * 2);
      ctx.arc(x + sway, y - 84, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark > 0.5 ? '#2c4a26' : '#5d8a3c';
      ctx.beginPath();
      ctx.arc(x + sway - 8, y - 66, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(resource) {
    const x = resource.x - camera.x;
    const y = resource.y - camera.y;
    const depleted = resource.amount <= 0;
    ctx.fillStyle = depleted ? '#5c5c62' : PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 8);
    ctx.lineTo(x - 14, y - 18);
    ctx.lineTo(x + 8, y - 22);
    ctx.lineTo(x + 24, y + 4);
    ctx.lineTo(x + 12, y + 12);
    ctx.lineTo(x - 12, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 18);
    ctx.lineTo(x + 8, y - 22);
    ctx.lineTo(x + 2, y + 2);
    ctx.lineTo(x - 12, y + 2);
    ctx.closePath();
    ctx.fill();
    if (!depleted) {
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.arc(x - 6, y - 10, 3, 0, Math.PI * 2);
      ctx.arc(x + 8, y - 6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(resource) {
    const x = resource.x - camera.x;
    const y = resource.y - camera.y;
    const dark = world.darkness();
    ctx.fillStyle = dark > 0.5 ? '#243d1e' : '#3d6b2a';
    ctx.beginPath();
    ctx.arc(x - 14, y - 6, 16, 0, Math.PI * 2);
    ctx.arc(x + 14, y - 6, 16, 0, Math.PI * 2);
    ctx.arc(x, y - 16, 18, 0, Math.PI * 2);
    ctx.fill();
    if (resource.amount > 0) {
      ctx.fillStyle = PALETTE.berry;
      const spots = [[-14, -14], [6, -20], [16, -4], [-2, -8], [10, -12]];
      for (let i = 0; i < resource.amount; i += 1) {
        const spot = spots[i % spots.length];
        ctx.beginPath();
        ctx.arc(x + spot[0], y + spot[1], 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(fire) {
    const x = fire.x - camera.x;
    const y = fire.y - camera.y;
    const flicker = Math.sin(fire.flicker) * 0.5 + Math.sin(fire.flicker * 2.7) * 0.3;
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 26, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crossed logs.
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 4);
    ctx.lineTo(x + 16, y + 6);
    ctx.moveTo(x + 16, y - 4);
    ctx.lineTo(x - 16, y + 6);
    ctx.stroke();
    // Flame: three layered tongues that dance with the flicker.
    const height = 34 + flicker * 5;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.quadraticCurveTo(x - 8, y - height, x + flicker * 4, y - height - 8);
    ctx.quadraticCurveTo(x + 8, y - height, x + 12, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.quadraticCurveTo(x - 5, y - height * 0.66, x + flicker * 3, y - height * 0.72);
    ctx.quadraticCurveTo(x + 5, y - height * 0.66, x + 8, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(x + flicker * 2, y - height * 0.28, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(shelter) {
    const x = shelter.x - camera.x;
    const y = shelter.y - camera.y;
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(x - 46, y + 16);
    ctx.lineTo(x + 10, y - 52);
    ctx.lineTo(x + 46, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i += 1) {
      const t = i / 4;
      ctx.beginPath();
      ctx.moveTo(x - 46 + t * 56, y + 16 - t * 68);
      ctx.lineTo(x - 46 + t * 56 + 18, y + 16 - t * 68 + 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#3d6b2a';
    ctx.beginPath();
    ctx.moveTo(x - 50, y + 16);
    ctx.lineTo(x + 8, y - 56);
    ctx.lineTo(x + 20, y - 40);
    ctx.lineTo(x - 30, y + 16);
    ctx.closePath();
    ctx.fill();
    // A bedroll inside.
    ctx.fillStyle = '#8a2f2f';
    roundRect(x - 26, y + 6, 34, 10, 4);
    ctx.fill();
  }

  function drawPlayer() {
    const player = world.state.player;
    const x = player.x - camera.x;
    const y = player.y - camera.y;
    const dark = world.darkness();
    if (player.hurtTimer > 0 && Math.floor(player.hurtTimer * 12) % 2 === 0) return; // hit blink
    const bob = player.moving ? Math.sin(world.state.elapsed * 12) * 2 : 0;
    const facing = player.facing;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = dark > 0.5 ? '#7a4a1a' : PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 22 + bob);
    ctx.quadraticCurveTo(x + 16, y - 4 + bob, x + 13, y + 16);
    ctx.quadraticCurveTo(x, y + 20, x - 13, y + 16);
    ctx.quadraticCurveTo(x - 16, y - 4 + bob, x, y - 22 + bob);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = dark > 0.5 ? '#5a3a16' : PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(x, y - 26 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x + Math.cos(facing) * 4, y - 25 + bob + Math.sin(facing) * 3, 7, 0, Math.PI * 2);
    ctx.fill();
    // Axe, raised while swinging.
    const swing = player.swinging ? Math.sin((1 - player.attackTimer / 0.42) * Math.PI) * 0.9 : 0;
    const axeAngle = facing + 0.7 - swing * 1.6;
    const handX = x + Math.cos(facing) * 14;
    const handY = y - 4 + bob + Math.sin(facing) * 8;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + Math.cos(axeAngle) * 26, handY + Math.sin(axeAngle) * 26);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(handX + Math.cos(axeAngle) * 28, handY + Math.sin(axeAngle) * 28, 7, 0, Math.PI * 2);
    ctx.fill();
    if (player.swinging) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 52, player.attackAngle - 1.1, player.attackAngle + 1.1);
      ctx.stroke();
    }
    // Torch flame in the off hand.
    if (player.torch) {
      const torchX = x - Math.cos(facing) * 16;
      const torchY = y + 2 + bob - Math.sin(facing) * 6;
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(torchX, torchY + 8);
      ctx.lineTo(torchX, torchY - 4);
      ctx.stroke();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.arc(torchX, torchY - 9, 5 + Math.sin(world.state.elapsed * 9) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(torchX, torchY - 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (player.resting) {
      text('z z', x + 16, y - 40 + bob, 15, '#cfe8ff', 'left', FONT_UI);
    }
  }

  function drawWolf(wolf) {
    const x = wolf.x - camera.x;
    const y = wolf.y - camera.y;
    const run = Math.sin(world.state.elapsed * 14 + wolf.x) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const facing = wolf.facing || 0;
    const flip = Math.cos(facing) < 0 ? -1 : 1;
    ctx.fillStyle = wolf.flash > 0 ? '#c8ccd4' : PALETTE.wolf;
    // Body.
    ctx.beginPath();
    ctx.ellipse(x, y + run * 0.3, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - flip * 24, y - 2);
    ctx.quadraticCurveTo(x - flip * 36, y - 10, x - flip * 34, y - 18 + run);
    ctx.stroke();
    // Head.
    const headX = x + flip * 26;
    ctx.fillStyle = wolf.flash > 0 ? '#c8ccd4' : PALETTE.wolf;
    ctx.beginPath();
    ctx.arc(headX, y - 6, 11, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(headX - 6, y - 14);
    ctx.lineTo(headX - 3, y - 24);
    ctx.lineTo(headX + 1, y - 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headX + 3, y - 15);
    ctx.lineTo(headX + 7, y - 24);
    ctx.lineTo(headX + 10, y - 13);
    ctx.closePath();
    ctx.fill();
    // Snout and glowing eye.
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.ellipse(headX + flip * 10, y - 4, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(headX + flip * 4, y - 9, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 4;
    for (const leg of [-16, -6, 8, 16]) {
      ctx.beginPath();
      ctx.moveTo(x + leg, y + 8);
      ctx.lineTo(x + leg + Math.sin(world.state.elapsed * 14 + leg) * 4, y + 16);
      ctx.stroke();
    }
  }

  function drawParticles() {
    for (const p of world.state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      if (p.rain) {
        ctx.fillRect(p.x - camera.x, p.y - camera.y, 1.5, 12);
      } else {
        ctx.beginPath();
        ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const f of world.state.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x - camera.x, f.y - camera.y, 16, f.colour, 'center', FONT_UI);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight() {
    const dark = world.darkness();
    if (dark <= 0.02) return;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(6, 10, 34, ${dark})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Dusk gets a warm wash instead of holes of light.
    if (dark < 0.5) {
      ctx.drawImage(lightCanvas, 0, 0);
      return;
    }
    lightCtx.globalCompositeOperation = 'destination-out';
    function hole(x, y, radius, strength) {
      const gradient = lightCtx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    }
    const player = world.state.player;
    hole(player.x - camera.x, player.y - camera.y, player.torch ? 260 : 150, 0.95);
    for (const fire of world.state.built.campfires) {
      const flicker = 200 + Math.sin(fire.flicker) * 18;
      hole(fire.x - camera.x, fire.y - camera.y, flicker, 0.96);
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Stars and the moon, drawn over the dark.
    if (dark > 0.4) {
      ctx.fillStyle = 'rgba(240,240,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = (i * 173 + 41) % VIEW.width;
        const sy = (i * 97 + 13) % 260;
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(world.state.elapsed * 1.5 + i));
        ctx.globalAlpha = twinkle * dark;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f2ead0';
      ctx.beginPath();
      ctx.arc(VIEW.width - 130, 84, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(6,10,34,0.5)';
      ctx.beginPath();
      ctx.arc(VIEW.width - 142, 76, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBar(x, y, width, height, fraction, colour, label, valueText) {
    ctx.fillStyle = PALETTE.barBack;
    roundRect(x - 2, y - 2, width + 4, height + 4, 5);
    ctx.fill();
    ctx.fillStyle = colour;
    const filled = Math.max(0, Math.min(1, fraction)) * width;
    if (filled > 0) {
      roundRect(x, y, filled, height, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudText;
    text(label, x, y - 8, 13, PALETTE.hudText, 'left', FONT_UI);
    text(valueText, x + width, y - 8, 13, PALETTE.hudText, 'right', FONT_UI);
  }

  function drawClock() {
    const state = world.state;
    const cx = VIEW.width / 2;
    const cy = 44;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudMuted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.stroke();
    // Sun / moon dial: angle follows the time of day.
    const angle = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
    const dotX = cx + Math.cos(angle) * 21;
    const dotY = cy + Math.sin(angle) * 21;
    const night = world.isNight();
    ctx.fillStyle = night ? '#f2ead0' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    text(`Day ${state.day} / ${3}`, cx, cy + 52, 15, PALETTE.hudText, 'center', FONT_UI);
    text(night ? 'Night — wolves hunt' : world.isDusk() ? 'Dusk — get to your fire' : 'Daylight — gather', cx, cy + 72, 13, PALETTE.hudMuted, 'center', FONT_UI);
  }

  function drawHud() {
    const state = world.state;
    const player = state.player;
    // Top-left vitals.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(14, 14, 268, 92, 10);
    ctx.fill();
    drawBar(28, 44, 200, 14, player.health / 100, PALETTE.barHealth, '♥ Health', `${Math.ceil(player.health)}`);
    drawBar(28, 82, 200, 14, player.hunger / 100, PALETTE.barHunger, '🍖 Hunger', `${Math.ceil(player.hunger)}`);
    drawClock();
    // Top-right: kills and gathered.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(VIEW.width - 208, 14, 194, 52, 10);
    ctx.fill();
    text(`Wolves driven off: ${state.kills}`, VIEW.width - 28, 36, 14, PALETTE.hudText, 'right', FONT_UI);
    text(`Gathered: ${state.gathered}  ·  Built: ${state.crafted}`, VIEW.width - 28, 58, 14, PALETTE.hudMuted, 'right', FONT_UI);
    // Bottom inventory strip with craft buttons.
    const inv = state.inventory;
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(14, VIEW.height - 78, 760, 64, 10);
    ctx.fill();
    const slots = [
      { icon: '🪵', label: 'Wood', value: inv.wood },
      { icon: '🪨', label: 'Stone', value: inv.stone },
      { icon: '🫐', label: 'Berries', value: inv.berries },
      { icon: '🍲', label: 'Stew', value: inv.stew },
    ];
    let x = 30;
    for (const slot of slots) {
      text(slot.icon, x, VIEW.height - 34, 22, PALETTE.hudText, 'left', FONT_UI);
      text(`${slot.label} ${slot.value}`, x + 30, VIEW.height - 34, 15, PALETTE.hudText, 'left', FONT_UI);
      x += 118;
    }
    // Craft buttons.
    const crafts = [
      { key: '1', kind: 'campfire', label: 'Campfire', cost: '5🪵 3🪨' },
      { key: '2', kind: 'shelter', label: 'Shelter', cost: '8🪵 4🪨' },
      { key: '3', kind: 'torch', label: 'Torch', cost: '2🪵' },
      { key: '4', kind: 'stew', label: 'Stew', cost: '3🫐 + fire' },
    ];
    let bx = 800;
    for (const craft of crafts) {
      const affordable = craft.kind === 'campfire'
        ? inv.wood >= 5 && inv.stone >= 3
        : craft.kind === 'shelter'
          ? inv.wood >= 8 && inv.stone >= 4
          : craft.kind === 'torch'
            ? inv.wood >= 2 && !player.torch
            : inv.berries >= 3;
      ctx.fillStyle = affordable ? 'rgba(201,168,106,0.9)' : 'rgba(90,80,66,0.85)';
      roundRect(bx, VIEW.height - 70, 112, 48, 8);
      ctx.fill();
      ctx.fillStyle = affordable ? '#241a10' : '#c9b896';
      text(`[${craft.key}] ${craft.label}`, bx + 56, VIEW.height - 48, 13, affordable ? '#241a10' : '#c9b896', 'center', FONT_UI);
      text(craft.cost, bx + 56, VIEW.height - 30, 11, affordable ? '#4a3421' : '#a89878', 'center', FONT_UI);
      bx += 120;
    }
    // Objective + message toast.
    const objective = state.day === 1 && state.crafted === 0
      ? 'Gather wood, stone and berries — build a campfire before dark.'
      : world.isNight()
        ? 'Night: stay near your fire. The wolves fear its light.'
        : `Day ${state.day}: gather, build, eat. Survive ${3} nights to win.`;
    text(objective, VIEW.width / 2, VIEW.height - 92, 15, PALETTE.hudText, 'center', FONT_UI);
    if (state.messageTimer > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageTimer);
      ctx.fillStyle = PALETTE.hudPanel;
      const width = ctx.measureText(state.message).width + 36;
      roundRect(VIEW.width / 2 - width / 2, 108, width, 36, 8);
      ctx.fill();
      text(state.message, VIEW.width / 2, 132, 15, PALETTE.hudText, 'center', FONT_UI);
      ctx.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    ctx.fillStyle = 'rgba(10, 8, 6, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const width = 640;
    const height = 150 + lines.length * 34 + 70;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    ctx.fillStyle = 'rgba(28, 22, 14, 0.96)';
    roundRect(x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudMuted;
    ctx.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    ctx.stroke();
    text(title, VIEW.width / 2, y + 64, 44, accent || PALETTE.hudText, 'center', FONT);
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, y + 112 + i * 34, 19, PALETTE.hudMuted, 'center', FONT_UI);
    });
    text(prompt, VIEW.width / 2, y + height - 32, 20, '#e8c39a', 'center', FONT_UI);
  }

  /** Paint one frame for the screen the game is on. */
  function draw(screen) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#14100c';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      // Title over a calm daytime hollow.
      snapCamera();
      drawGround();
      for (const resource of world.state.resources) {
        if (!inView(resource.x, resource.y, 80)) continue;
        if (resource.kind === KIND_POND) drawPond(resource);
        else if (resource.kind === KIND_TREE) drawTree(resource);
        else if (resource.kind === KIND_ROCK) drawRock(resource);
        else if (resource.kind === KIND_BUSH) drawBush(resource);
      }
      drawPlayer();
      drawPanel('EMBERWOOD', [
        'A wanderer, a hollow, three nights to survive.',
        'Chop wood, gather stone, pick berries. Build a campfire',
        'and a shelter before dark — the wolves come at night.',
        'Eat when you are hungry. Rest by your shelter to mend.',
      ], 'Press Enter or click to begin  ·  WASD move · E gather · Space swing · Q eat', '#ffd23e');
      return;
    }
    updateCamera();
    drawGround();
    // Draw order: pond, shelters, campfires, resources, wolves, player, particles.
    for (const resource of world.state.resources) {
      if (!inView(resource.x, resource.y, 90)) continue;
      if (resource.kind === KIND_POND) drawPond(resource);
    }
    for (const shelter of world.state.built.shelters) {
      if (inView(shelter.x, shelter.y, 90)) drawShelter(shelter);
    }
    for (const fire of world.state.built.campfires) {
      if (inView(fire.x, fire.y, 90)) drawCampfire(fire);
    }
    for (const resource of world.state.resources) {
      if (!inView(resource.x, resource.y, 90) || resource.kind === KIND_POND) continue;
      if (resource.kind === KIND_TREE) drawTree(resource);
      else if (resource.kind === KIND_ROCK) drawRock(resource);
      else if (resource.kind === KIND_BUSH) drawBush(resource);
    }
    for (const wolf of world.state.wolves) {
      if (inView(wolf.x, wolf.y, 60)) drawWolf(wolf);
    }
    drawPlayer();
    drawParticles();
    drawNight();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud();
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The hollow waits for you.'], 'Press P or click to carry on');
    } else if (screen === SCREEN_OVER) {
      const state = world.state;
      drawPanel('The hollow keeps you', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} and gathered ${state.gathered} things.`,
        `Wolves driven off: ${state.kills}  ·  Things built: ${state.crafted}`,
        'The fire burns low. The wolves grow bold.',
      ], 'Press R or click to try again', '#d84a3a');
    } else if (screen === SCREEN_WIN) {
      const state = world.state;
      drawPanel('Three dawns — you lived!', [
        `You survived all ${3} nights in the hollow.`,
        `Gathered ${state.gathered} · Built ${state.crafted} · Wolves driven off ${state.kills}`,
        'The road home is open now, and the fire is still warm.',
      ], 'Press R or click to play again', '#ffd23e');
    }
  }

  return { draw, snapCamera, cameraPosition: () => ({ x: camera.x, y: camera.y }) };
}
