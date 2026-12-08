// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, goal, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { MATCH_SECONDS } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL, EVENT_END, SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED } from './world.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_MUTE,
  ACTION_PASS, ACTION_TACKLE, ACTION_DIFF_STREET, ACTION_DIFF_PRO,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const BEST_KEY = 'rooftop-rumble-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    // A fresh confetti burst on the second paint keeps the GOAL! scene
    // dense when the screenshot fires ~0.9 s after staging.
    if (name === 'goal' && painted === 1) {
      const b = world.state.ball;
      world.burst(b.x, b.y, '#22d3ee', 60, 240, 1.8);
      world.burst(b.x, b.y, '#fde047', 40, 200, 1.8);
    }
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let prevCharging = false;
  let pendingShot = null; // { power, x, y } from a released Space charge
  let pendingPass = false;
  let pendingTackle = false;
  let prevScoreFox = 0;
  let prevScoreRav = 0;
  let prevShotsFox = 0;
  let prevTacklesFox = 0;
  let prevScreen = SCREEN_TITLE;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    world.reset(world.state.difficulty);
    screen = SCREEN_PLAY;
    prevScoreFox = 0;
    prevScoreRav = 0;
    prevShotsFox = 0;
    prevTacklesFox = 0;
    audio.whistle(1);
    audio.startCheerLoop();
    announce(`Kickoff. Neon Foxes versus Rooftop Ravens, ${world.state.difficulty} difficulty.`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    audio.stopCheerLoop();
    audio.whistle(3);
    const fox = world.state.score.fox;
    if (fox > world.state.score.rav && fox > best) {
      best = fox;
      saveBest(best);
    }
    announce(`Full time. Foxes ${fox}, Ravens ${world.state.score.rav}.`);
  }

  // The adapter the world steps against: one-shot actions are consumed here.
  const adapter = {
    direction: () => input.direction(),
    get sprint() { return input.sprint; },
    get charging() { return input.charging; },
    get chargeTime() { return input.chargeTime; },
    mouse: () => input.mouse(),
    takeClick: () => input.takeClick(),
    takePass() {
      const v = pendingPass;
      pendingPass = false;
      return v;
    },
    takeTackle() {
      const v = pendingTackle;
      pendingTackle = false;
      return v;
    },
    shootRelease() {
      const s = pendingShot;
      pendingShot = null;
      return s;
    },
  };

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_DIFF_STREET) world.setDifficulty('street');
    if (actions & ACTION_DIFF_PRO) world.setDifficulty('pro');
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      audio.stopCheerLoop();
      startMatch();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        world.state.screen = SCREEN_PAUSED;
        audio.stopCheerLoop();
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        world.state.screen = SCREEN_PLAY;
        audio.startCheerLoop();
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        audio.click();
        startMatch();
      }
      return;
    }
    if (actions & ACTION_PASS) pendingPass = true;
    if (actions & ACTION_TACKLE) pendingTackle = true;
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    if (screen === SCREEN_TITLE) {
      // Difficulty cards: street at x 380..620, pro at x 660..900, y 440..514.
      if (click.y >= 440 && click.y <= 514) {
        if (click.x >= 380 && click.x <= 620) { world.setDifficulty('street'); audio.click(); return; }
        if (click.x >= 660 && click.x <= 900) { world.setDifficulty('pro'); audio.click(); return; }
      }
      audio.click();
      startMatch();
      return;
    }
    if (screen === SCREEN_OVER) {
      startMatch();
    }
  }

  function step(now) {
    requestAnimationFrame(step);
    const frame = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) handleClick();

    // Space charge: releasing Space after a real charge queues a shot at
    // the mouse position (or the facing direction when the mouse never moved).
    const charging = input.charging && screen === SCREEN_PLAY;
    if (charging) input.addChargeTime(frame);
    if (prevCharging && !charging && input.chargeTime > 0.12 && screen === SCREEN_PLAY) {
      const m = input.mouse();
      pendingShot = {
        power: Math.min(1, input.chargeTime / 0.9),
        x: m.used ? m.x : world.state.ball.x + 400,
        y: m.used ? m.y : world.state.ball.y,
      };
      input.resetCharge();
    } else if (!charging) {
      input.resetCharge();
    }
    prevCharging = charging;

    // Keep the world's screen in step with the outer screen.
    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      world.state.screen = world.state.screen === SCREEN_PAUSED ? SCREEN_PLAY : world.state.screen;
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_GOAL) {
      accumulator += frame;
      while (accumulator >= STEP) {
        const event = world.step(STEP, adapter);
        accumulator -= STEP;
        if (event === EVENT_GOAL) {
          screen = SCREEN_GOAL;
          audio.horn();
          audio.cheer(true);
          announce(`Goal! Foxes ${world.state.score.fox}, Ravens ${world.state.score.rav}.`);
        } else if (event === EVENT_END) {
          endMatch();
        }
        if (world.state.screen === SCREEN_PLAY && screen === SCREEN_GOAL) screen = SCREEN_PLAY;
      }
      // Sound cues from state changes.
      if (world.state.score.fox !== prevScoreFox || world.state.score.rav !== prevScoreRav) {
        prevScoreFox = world.state.score.fox;
        prevScoreRav = world.state.score.rav;
      }
      if (world.state.stats.shots.fox > prevShotsFox) {
        prevShotsFox = world.state.stats.shots.fox;
        audio.kick(0.7);
      }
      if (world.state.stats.tackles.fox > prevTacklesFox) {
        prevTacklesFox = world.state.stats.tackles.fox;
        audio.tackle();
      }
      if (world.state.screen === SCREEN_PLAY && screen === SCREEN_GOAL) screen = SCREEN_PLAY;
      if (world.state.screen === SCREEN_OVER && screen !== SCREEN_OVER) endMatch();
    } else if (screen === SCREEN_TITLE) {
      // Attract mode: drift the ball so the title scene is alive.
      accumulator += frame;
      while (accumulator >= STEP) {
        world.step(STEP, adapter);
        accumulator -= STEP;
      }
      world.state.screen = SCREEN_TITLE;
    }

    if (prevScreen !== screen) prevScreen = screen;
    renderer.draw(world.state, screen, best);
  }

  announce('ROOFTOP RUMBLE. Press Enter to kick off.');
  requestAnimationFrame(step);
}

if (shot) runShot(shot);
else runGame();
