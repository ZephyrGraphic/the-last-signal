// Main browser entrypoint for The Last Signal — wires world, renderer, WebAudio, input, and ?shot= staging.

import { createAudio } from './audio.js';
import { CANVAS } from './config.js';
import { attachInput } from './input.js';
import { parseSeed } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const seed = parseSeed(window.location.search);
const shotName = params.get('shot');

const world = createWorld(seed);
const renderer = createRenderer();
const audio = createAudio();

let regions = [];

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

world.on((event) => {
  switch (event) {
    case 'select':
    case 'enterSystem':
    case 'map':
    case 'leaveSurface':
    case 'land':
      audio.playClick();
      break;
    case 'travel':
      audio.playTravel();
      announce(`Arrived at ${world.currentSystem()?.name ?? 'system'}. Fuel ${world.state.fuel}.`);
      break;
    case 'scan':
      audio.playScan();
      announce(`Scan complete. Probes ${world.state.probes}, Data ${world.state.data}.`);
      break;
    case 'scoop':
      audio.playScoop();
      announce(`Fuel scooped. Fuel ${world.state.fuel}.`);
      break;
    case 'excavate':
    case 'trade':
      audio.playExcavate();
      announce(`Resources updated. Fuel ${world.state.fuel}, Data ${world.state.data}.`);
      break;
    case 'fragment':
      audio.playFragment();
      announce(`Signal fragment ${world.state.fragmentsFound} of 3 decoded.`);
      break;
    case 'haven':
      audio.playHaven();
      announce('CSV Haven located! Expedition complete.');
      break;
    case 'drift':
    case 'error':
      audio.playError();
      break;
    default:
      break;
  }
});

attachInput(canvas, world, audio, () => regions);

if (shotName) {
  stageShot(shotName, world);
  regions = renderer.render(ctx, world.state, audio);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    world.step(dt);
    regions = renderer.render(ctx, world.state, audio);
    requestAnimationFrame(frame);
  }
  regions = renderer.render(ctx, world.state, audio);
  requestAnimationFrame(frame);
}
