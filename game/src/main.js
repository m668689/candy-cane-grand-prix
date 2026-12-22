// Candy Cane Grand Prix — entry point. Wires the simulation, the
// renderer, input and audio together, runs the fixed-step loop,
// and handles the title / race / pause / results flow. Also serves
// the deterministic ?shot= scenes and the ?selftest=1 check.

import { STEP, VIEW_H, VIEW_W } from './config.js';
import { createAudio } from './audio.js';
import { createInput, insideRect } from './input.js';
import { createRace, stepRace } from './race.js';
import {
  RESTART_BUTTON, RESULTS_BUTTON, RESUME_BUTTON, TITLE_BUTTON, drawScene,
} from './render.js';
import { selfTest, shotScene } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const audio = createAudio();

let screen = 'title'; // title | race
let race = createRace(3);
let paused = false;
let hover = null;
let seedCounter = 3;

function startRace() {
  seedCounter += 1;
  race = createRace(seedCounter);
  screen = 'race';
  paused = false;
  audio.unlock();
  status.textContent = 'Race started. Three laps, eight karts.';
}

function drainEvents() {
  for (const event of race.events) {
    // Only the player's own drama and the shared race beats make
    // noise; seven rivals bumping far away stay quiet.
    const audible = event.kart === 0
      || ['count', 'go', 'finish'].includes(event.type);
    if (audible) audio.play(event);
    if (event.type === 'finish' && event.kart === 0) {
      status.textContent = `Finished ${race.player.finishPlace} of 8.`;
    }
  }
  race.events.length = 0;
}

const input = createInput(canvas, {
  onPause() {
    if (screen === 'race' && race.phase !== 'finished') paused = !paused;
  },
  onRestart() {
    if (screen === 'race') startRace();
  },
  onMute() {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Sound off.' : 'Sound on.';
  },
  onConfirm() {
    if (screen === 'title' || race.phase === 'finished') startRace();
    else if (paused) paused = false;
  },
  onClick(x, y) {
    audio.unlock();
    if (screen === 'title' && insideRect(x, y, TITLE_BUTTON)) startRace();
    else if (race.phase === 'finished' && insideRect(x, y, RESULTS_BUTTON)) startRace();
    else if (paused && insideRect(x, y, RESUME_BUTTON)) paused = false;
    else if (paused && insideRect(x, y, RESTART_BUTTON)) startRace();
  },
  onHover(x, y) {
    if (screen === 'title') hover = insideRect(x, y, TITLE_BUTTON) ? 'title' : null;
    else if (race.phase === 'finished') hover = insideRect(x, y, RESULTS_BUTTON) ? 'results' : null;
    else if (paused && insideRect(x, y, RESUME_BUTTON)) hover = 'resume';
    else if (paused && insideRect(x, y, RESTART_BUTTON)) hover = 'restart';
    else hover = null;
    canvas.style.cursor = hover ? 'pointer' : 'default';
  },
});

// --- Screenshot scenes: one frozen, deterministic frame. ---
if (params.has('shot')) {
  const scene = shotScene(params.get('shot') || 'race');
  drawScene(ctx, {
    race: scene.race, screen: scene.screen, paused: false,
    muted: false, hover: null, time: scene.time,
  });
  status.textContent = `Screenshot scene: ${params.get('shot')}`;
} else if (params.has('selftest')) {
  const result = selfTest();
  const scene = shotScene('race');
  drawScene(ctx, {
    race: scene.race, screen: 'race', paused: false,
    muted: false, hover: null, time: scene.time,
  });
  ctx.fillStyle = 'rgba(13,18,36,0.94)';
  ctx.fillRect(240, 250, 800, 250);
  ctx.strokeStyle = result.pass ? '#5dd66f' : '#ff5d5d';
  ctx.lineWidth = 4;
  ctx.strokeRect(240, 250, 800, 250);
  ctx.textAlign = 'center';
  ctx.fillStyle = result.pass ? '#5dd66f' : '#ff5d5d';
  ctx.font = 'bold 54px "Arial Black", Arial, sans-serif';
  ctx.fillText(result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL', VIEW_W / 2, 330);
  ctx.fillStyle = '#e8f2fb';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  result.lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 392 + i * 40));
  status.textContent = result.pass ? 'SELFTEST PASS' : 'SELFTEST FAIL';
} else {
  // --- The live game loop: fixed steps, render each frame. ---
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25; // tab was away; don't lurch
    if (screen === 'race' && !paused && race.phase !== 'finished') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepRace(race, input.controls(), STEP);
        accumulator -= STEP;
      }
      drainEvents();
    } else {
      accumulator = 0;
    }
    audio.engine(race.player.forwardSpeed,
      screen === 'race' && !paused && race.phase === 'racing');
    drawScene(ctx, {
      race, screen, paused, muted: audio.muted, hover,
      time: race.time + (race.phase === 'countdown' ? 3.6 - race.countdown : 0),
    });
  }
  requestAnimationFrame(frame);
}
