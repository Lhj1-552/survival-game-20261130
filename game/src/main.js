// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the hollow's layout. ?shot=start|play|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot. No network, no storage: the game keeps nothing between visits.

import { STEP } from './config.js';
import { createSeededRandom } from './rng.js';
import { createSoundBank } from './audio.js';
import { createWorld } from './world.js';
import {
  EVENT_CHOP, EVENT_CRAFT, EVENT_DAWN, EVENT_DENIED, EVENT_DUSK, EVENT_EAT,
  EVENT_HOWL, EVENT_HURT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN, EVENT_WOLF_DIED,
  EVENT_WOLF_HIT,
} from './world.js';
import { ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const sounds = createSoundBank();
const world = createWorld(createSeededRandom(seed));
const renderer = createRenderer(canvas, world);

function playEventSounds(events) {
  if (events & EVENT_CHOP) sounds.chop();
  if (events & EVENT_PICKUP) sounds.pickup();
  if (events & EVENT_EAT) sounds.eat();
  if (events & EVENT_CRAFT) sounds.craft();
  if (events & EVENT_DENIED) sounds.denied();
  if (events & EVENT_HURT) sounds.hurt();
  if (events & EVENT_WOLF_HIT) sounds.wolfHit();
  if (events & EVENT_WOLF_DIED) sounds.craft();
  if (events & EVENT_HOWL) sounds.howl();
  if (events & EVENT_DUSK) sounds.howl();
  if (events & EVENT_DAWN) sounds.dawn();
  if (events & EVENT_WIN) sounds.win();
  if (events & EVENT_OVER) sounds.lose();
}

function runShot(name) {
  // Screenshots show the game alone: hide the page's control hint for the shot.
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
  const scene = stageShot(name, world);
  // The camera eases toward the player over frames in live play, but a staged
  // shot paints only twice: snap it onto the player first, or the camp ends up
  // at the frame's edge and the player behind the HUD.
  renderer.snapCamera();
  let painted = 0;
  function paint() {
    renderer.draw(scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => sounds.unlock());
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
  }

  // Presses are taken once per frame and shared: the screen handler eats the ones
  // that change screens (start, restart, unpause) and the first simulation step
  // eats the rest (gather, eat, attack, craft), so no press is lost or doubled.
  function handlePresses(presses) {
    if (presses.actions & ACTION_MUTE) {
      sounds.toggleMute();
      return;
    }
    if (presses.actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_TITLE && (presses.attack || presses.gather)) {
      startGame();
      return;
    }
    if ((screen === SCREEN_OVER || screen === SCREEN_WIN) && presses.attack) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED && (presses.attack || presses.gather)) {
      screen = SCREEN_PLAY;
    }
    if (presses.actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function step(presses) {
    const move = input.moveVector();
    const mouse = input.mouse();
    const cam = renderer.cameraPosition();
    const inputState = {
      moveX: move.x,
      moveY: move.y,
      gather: presses.gather,
      eat: presses.eat,
      attack: presses.attack,
      craft: presses.craft,
      aiming: mouse.inside,
      aimX: cam.x + mouse.x,
      aimY: cam.y + mouse.y,
    };
    const events = world.step(STEP, inputState);
    playEventSounds(events);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const presses = input.takePresses();
    handlePresses(presses);
    if (screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? presses : { gather: false, eat: false, attack: false, craft: null });
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
