// The match itself: players, ball, goals, clock, stats, achievements and
// the commentary ticker. Pure simulation — no drawing here — stepped in
// fixed 1/60 s slices so the game plays the same on any machine.
import {
  H, BALL_R, PLAYER_R, PITCH, GOAL_MOUTH, GOAL_DEPTH, MATCH_SECONDS,
  GOAL_CELEBRATION, FOX, RAV, DIFFICULTIES, ACHIEVEMENTS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

export const EVENT_GOAL = 'goal';
export const EVENT_END = 'end';
export const EVENT_KICKOFF = 'kickoff';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Formation anchors as fractions of the pitch (from each team's own goal).
// 5-a-side: GK, two defenders, two forwards.
const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'FW', x: 0.55, y: 0.32 },
  { role: 'FW', x: 0.55, y: 0.68 },
];
const NUMBERS = [1, 2, 3, 9, 10];

const GOAL_LINES = [
  'TOP BINS! The crowd on the roof is bouncing!',
  'A rocket into the net — the keeper had no chance!',
  'GOAL! The neon sign flickers with the noise!',
  'Clinical finish under the floodlights!',
  'He picked his spot and buried it!',
];

export function createWorld(rand, difficultyKey = 'street') {
  const diff = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.street;
  const state = {
    difficulty: difficultyKey,
    screen: SCREEN_TITLE,
    players: [],
    ball: { x: 640, y: 382, vx: 0, vy: 0, lastTouch: 'fox', trail: [] },
    score: { fox: 0, rav: 0 },
    clock: 0, // elapsed match seconds; reads as minutes 0..90
    goalTimer: 0,
    goalScorer: null,
    goalTeam: null,
    scorerLog: [],
    events: [], // commentary lines, newest last
    stats: {
      shots: { fox: 0, rav: 0 },
      onTarget: { fox: 0, rav: 0 },
      saves: { fox: 0, rav: 0 },
      tackles: { fox: 0, rav: 0 },
      possession: { fox: 0, rav: 0 }, // ticks of ball control
    },
    achievements: new Set(),
    newAchievements: [],
    particles: [],
    crowdWave: 0,
    charge: 0, // current shot charge of the controlled player, 0..1
    controlledId: null,
    wasTrailing: false,
    kickoffTeam: 'fox',
    message: null,
    shotFlash: 0,
  };

  function teamOf(key) { return key === 'fox' ? FOX : RAV; }

  function makePlayers() {
    const list = [];
    for (const team of [FOX, RAV]) {
      FORMATION.forEach((slot, i) => {
        // Anchor measured from the team's own goal: foxes attack right, so
        // their x grows right; ravens mirror.
        const ax = team.attacks === 1
          ? PITCH.x + slot.x * PITCH.w
          : PITCH.x + (1 - slot.x) * PITCH.w;
        const ay = PITCH.y + slot.y * PITCH.h;
        list.push({
          id: `${team.key}${i}`,
          team: team.key,
          role: slot.role,
          num: NUMBERS[i],
          x: ax, y: ay, vx: 0, vy: 0,
          homeX: ax, homeY: ay,
          stamina: 100,
          tackleCd: 0,
          stealCd: 0,
          slideT: 0, // >0 while sliding
          slideX: 0, slideY: 0,
          diveT: 0, // goalkeeper dive timer
          kickCd: 0,
          flash: 0,
        });
      });
    }
    return list;
  }

  function resetPositions(kickoffTeam) {
    state.players = makePlayers();
    state.ball.x = PITCH.x + PITCH.w / 2;
    state.ball.y = PITCH.y + PITCH.h / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastTouch = kickoffTeam;
    state.ball.trail = [];
    // Kickoff team takes the ball at the centre spot.
    const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW' && p.num === 10);
    if (taker) {
      taker.x = state.ball.x - (kickoffTeam === 'fox' ? 26 : -26);
      taker.y = state.ball.y;
    }
    pickControlled();
  }

  function pickControlled() {
    // The human controls the nearest Foxes outfield player to the ball.
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 'fox' || p.role === 'GK') continue;
      const d = dist(p, state.ball);
      if (d < bestD) { bestD = d; best = p; }
    }
    state.controlledId = best ? best.id : null;
  }

  function addEvent(text) {
    state.events.push(text);
    if (state.events.length > 4) state.events.shift();
  }

  function unlock(id) {
    if (state.achievements.has(id)) return;
    state.achievements.add(id);
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) {
      state.newAchievements.push(def);
      addEvent(`ACHIEVEMENT — ${def.name}!`);
    }
  }

  function burst(x, y, color, n, speed, lifeScale = 1) {
    for (let i = 0; i < n; i++) {
      const a = rand.next() * Math.PI * 2;
      const s = speed * (0.4 + rand.next() * 0.8);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: (0.9 + rand.next() * 0.7) * lifeScale, maxLife: 1.6 * lifeScale,
        color, size: 3 + rand.next() * 4, gravity: 320,
      });
    }
  }

  function goalAt(teamKey) {
    return teamKey === 'fox'
      ? { x: PITCH.x + PITCH.w, cx: PITCH.x + PITCH.w / 2 }
      : { x: PITCH.x, cx: PITCH.x + PITCH.w / 2 };
  }

  function shoot(p, power, tx, ty) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 420 + power * 620;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.lastTouch = p.team;
    state.stats.shots[p.team] += 1;
    const g = goalAt(p.team);
    const towardGoal = (p.team === 'fox' && dx > 0) || (p.team === 'rav' && dx < 0);
    if (towardGoal && Math.abs(ty - (PITCH.y + PITCH.h / 2)) < GOAL_MOUTH) state.stats.onTarget[p.team] += 1;
    if (power > 0.55) {
      state.shotFlash = 0.18;
      burst(state.ball.x, state.ball.y, '#fde047', 10, 160);
    }
    p.kickCd = 0.35;
    return true;
  }

  function passBall(p) {
    // Pass to the teammate best placed ahead of the ball carrier.
    const mates = state.players.filter((q) => q.team === p.team && q.id !== p.id && q.role !== 'GK');
    if (!mates.length) return false;
    const gx = goalAt(p.team).x;
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = (gx - state.ball.x) * (m.x - state.ball.x) > 0 ? 1 : 0;
      const score = forward * 200 - dist(m, state.ball) * 0.4 + (m.role === 'FW' ? 30 : 0);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (!best) return false;
    const dx = best.x - state.ball.x;
    const dy = best.y - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = 380 + len * 0.55;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.lastTouch = p.team;
    p.kickCd = 0.3;
    return true;
  }

  function slideTackle(p, dirX, dirY) {
    if (p.tackleCd > 0 || p.stamina < 20) return false;
    const len = Math.hypot(dirX, dirY) || 1;
    p.slideT = 0.38;
    p.slideX = (dirX / len) * 620;
    p.slideY = (dirY / len) * 620;
    p.stamina = Math.max(0, p.stamina - 22);
    p.tackleCd = 1.1;
    burst(p.x, p.y, '#4ade80', 10, 130);
    burst(p.x, p.y, '#ffffff', 6, 100);
    return true;
  }

  function checkGoal() {
    const b = state.ball;
    const midY = PITCH.y + PITCH.h / 2;
    if (b.y > midY - GOAL_MOUTH / 2 && b.y < midY + GOAL_MOUTH / 2) {
      if (b.x >= PITCH.x + PITCH.w - 2) return 'fox'; // into the right goal
      if (b.x <= PITCH.x + 2) return 'rav'; // into the left goal
    }
    return null;
  }

  function onGoal(teamKey) {
    state.score[teamKey] += 1;
    state.goalTeam = teamKey;
    state.screen = SCREEN_GOAL;
    state.goalTimer = GOAL_CELEBRATION;
    const scorer = state.players.find((p) => p.team === teamKey && dist(p, state.ball) < 320) ?? null;
    state.goalScorer = scorer;
    if (scorer) state.scorerLog.push({ num: scorer.num, team: teamKey });
    const minute = Math.floor(state.clock) + 1;
    addEvent(`${minute}' GOAL — ${teamOf(teamKey).full}! ${rand.pick(GOAL_LINES)}`);
    burst(state.ball.x, state.ball.y, teamOf(teamKey).color, 90, 260);
    burst(state.ball.x, state.ball.y, '#fde047', 60, 220);
    burst(state.ball.x, state.ball.y, '#ffffff', 40, 180);
    state.crowdWave = 1;
    // Achievements.
    if (teamKey === 'fox') {
      unlock('first');
      if (state.score.fox >= 3) unlock('hattrick');
      if (state.charge >= 0.8) unlock('thunder');
      if (state.ball.x < PITCH.x + PITCH.w / 2) unlock('longrange');
      if (state.wasTrailing) unlock('comeback');
    }
    if (teamKey === 'rav' && state.score.fox === 0) state.wasTrailing = state.score.fox < state.score.rav;
    state.kickoffTeam = teamKey === 'fox' ? 'rav' : 'fox';
    return EVENT_GOAL;
  }

  function endMatch() {
    state.screen = SCREEN_OVER;
    state.goalTimer = 0;
    const fox = state.score.fox;
    const rav = state.score.rav;
    if (fox > rav) {
      addEvent(`FULL TIME — Foxes win ${fox}-${rav}! The rooftop erupts!`);
      if (rav === 0) unlock('cleansheet');
      if (fox - rav >= 3) unlock('derby');
    } else if (rav > fox) {
      addEvent(`FULL TIME — Ravens take it ${rav}-${fox}. Rematch?`);
    } else {
      addEvent(`FULL TIME — ${fox}-${rav}, honours even under the lights.`);
    }
    if (state.stats.tackles.fox >= 5) unlock('wall');
    return EVENT_END;
  }

  function restartAfterGoal() {
    resetPositions(state.kickoffTeam);
    state.screen = SCREEN_PLAY;
    state.goalScorer = null;
    addEvent('Kickoff — back under way.');
  }

  function outOfBounds() {
    // Ball over the touchline (top/bottom) or behind the goal outside the mouth.
    const b = state.ball;
    const midY = PITCH.y + PITCH.h / 2;
    const inMouth = b.y > midY - GOAL_MOUTH / 2 && b.y < midY + GOAL_MOUTH / 2;
    if (b.y < PITCH.y || b.y > PITCH.y + PITCH.h) {
      // Throw-in: other team takes it from the touchline.
      const team = b.lastTouch === 'fox' ? 'rav' : 'fox';
      b.y = clamp(b.y, PITCH.y + 14, PITCH.y + PITCH.h - 14);
      b.x = clamp(b.x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      b.vx = 0; b.vy = 0;
      const taker = nearestPlayer(team, b.x, b.y);
      if (taker) { taker.x = b.x; taker.y = b.y + (team === 'fox' ? 24 : -24); }
      b.lastTouch = team;
      addEvent(`Throw-in — ${teamOf(team).full}.`);
    } else if (!inMouth && (b.x < PITCH.x || b.x > PITCH.x + PITCH.w)) {
      // Behind the goal: goal kick for the defending team.
      const defending = b.x < PITCH.x ? 'fox' : 'rav';
      const gk = state.players.find((p) => p.team === defending && p.role === 'GK');
      b.x = defending === 'fox' ? PITCH.x + 90 : PITCH.x + PITCH.w - 90;
      b.y = midY;
      b.vx = 0; b.vy = 0;
      if (gk) { gk.x = b.x; gk.y = b.y; }
      b.lastTouch = defending;
      addEvent(`Goal kick — ${teamOf(defending).full}.`);
    }
  }

  function nearestPlayer(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function movePlayer(p, tx, ty, maxSpeed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 2) {
      p.vx *= Math.pow(0.0001, dt);
      p.vy *= Math.pow(0.0001, dt);
    } else {
      const sp = Math.min(maxSpeed, len * 6);
      p.vx += ((dx / len) * sp - p.vx) * Math.min(1, dt * 10);
      p.vy += ((dy / len) * sp - p.vy) * Math.min(1, dt * 10);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - GOAL_DEPTH + 6, PITCH.x + PITCH.w + GOAL_DEPTH - 6);
    p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  }

  function aiThink(p, dt) {
    const b = state.ball;
    const team = teamOf(p.team);
    const gx = goalAt(p.team).x;
    const ownGoalX = p.team === 'fox' ? PITCH.x : PITCH.x + PITCH.w;
    const ballSpeed = Math.hypot(b.vx, b.vy);
    const hasBall = b.lastTouch === p.team && dist(p, b) < 30 && ballSpeed < 260;
    const speed = 235 * diff.aiSpeed * (p.role === 'FW' ? 1.06 : 1);
    const react = diff.aiReact;

    if (p.role === 'GK') {
      // Track the ball along the goal line; dive at fast incoming shots.
      const targetY = clamp(b.y, PITCH.y + PITCH.h / 2 - GOAL_MOUTH / 2 + 10, PITCH.y + PITCH.h / 2 + GOAL_MOUTH / 2 - 10);
      const targetX = ownGoalX + (p.team === 'fox' ? 26 : -26);
      const incoming = ballSpeed > 480 && ((p.team === 'fox' && b.vx < 0) || (p.team === 'rav' && b.vx > 0));
      if (incoming && Math.abs(b.x - targetX) < 320 * diff.gkReach && p.diveT <= 0) {
        p.diveT = 0.5;
        p.vy = clamp((b.y - p.y) * 6, -520, 520);
        p.vx = (targetX - p.x) * 2;
      } else if (p.diveT > 0) {
        p.diveT -= dt;
      } else if (dist(p, b) < 30 && ballSpeed < 200 && p.kickCd <= 0) {
        // Caught it: distribute upfield instead of standing on the ball.
        passBall(p);
      } else {
        movePlayer(p, targetX, targetY, 300 * diff.gkReach, dt);
      }
      return;
    }

    if (hasBall) {
      // Dribble at the goal; shoot in range; pass if a defender is on top.
      const goalDist = Math.hypot(gx - b.x, (PITCH.y + PITCH.h / 2) - b.y);
      const nearestFoe = nearestPlayer(p.team === 'fox' ? 'rav' : 'fox', p.x, p.y);
      const pressured = nearestFoe && dist(nearestFoe, p) < 46;
      if (goalDist < 300 && rand.next() < 0.12) {
        const aimY = (PITCH.y + PITCH.h / 2) + (rand.next() - 0.5) * (GOAL_MOUTH - 30);
        shoot(p, 0.55 + rand.next() * 0.4, gx, aimY);
      } else if (pressured && rand.next() < 0.18) {
        passBall(p);
      } else {
        const laneY = (PITCH.y + PITCH.h / 2) + (p.homeY - (PITCH.y + PITCH.h / 2)) * 0.25;
        movePlayer(p, gx + (p.team === 'fox' ? -40 : 40), laneY, speed, dt);
        // Dribble: the ball stays glued to the carrier's feet, pushed
        // toward the goal they attack.
        const fx = gx - p.x;
        const fy = (PITCH.y + PITCH.h / 2) - p.y;
        const fl = Math.hypot(fx, fy) || 1;
        b.x = p.x + (fx / fl) * 24;
        b.y = p.y + (fy / fl) * 24;
        b.vx = p.vx * 0.9;
        b.vy = p.vy * 0.9;
        b.lastTouch = p.team;
      }
      return;
    }

    const teamHasBall = b.lastTouch === p.team;
    if (teamHasBall && ballSpeed > 120) {
      // Chase a loose or passed ball: the nearest teammate goes to meet it.
      const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
      let nearest = mates[0];
      for (const q of mates) if (dist(q, b) < dist(nearest, b)) nearest = q;
      if (nearest === p) {
        movePlayer(p, b.x, b.y, speed, dt);
        return;
      }
    }
    const distToBall = dist(p, b);
    if (teamHasBall) {
      // Support run: push upfield, stay in a lane.
      const push = team.attacks * clamp((b.x - (PITCH.x + PITCH.w / 2)) * 0.35, -140, 140);
      movePlayer(p, p.homeX + push, p.homeY + (b.y - (PITCH.y + PITCH.h / 2)) * 0.18, speed * 0.9, dt);
    } else if (distToBall < 300 && (p.role === 'FW' || p.role === 'DF')) {
      // Press the ball, but only the two nearest press hard.
      const mates = state.players.filter((q) => q.team === p.team && q.role !== 'GK');
      const rank = mates.filter((q) => dist(q, b) < distToBall).length;
      if (rank < 2) movePlayer(p, b.x, b.y, speed * 1.05, dt);
      else movePlayer(p, p.homeX + (b.x - (PITCH.x + PITCH.w / 2)) * 0.25, p.homeY, speed * 0.85, dt);
    } else {
      // Hold shape, shifted toward the ball.
      const shift = clamp((b.x - (PITCH.x + PITCH.w / 2)) * 0.3, -120, 120);
      movePlayer(p, p.homeX + shift, p.homeY + (b.y - (PITCH.y + PITCH.h / 2)) * 0.15, speed * 0.8, dt);
    }
  }

  function stepBall(dt) {
    const b = state.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const decay = Math.pow(0.35, dt); // rolling friction
    b.vx *= decay;
    b.vy *= decay;
    if (Math.abs(b.vx) < 4) b.vx = 0;
    if (Math.abs(b.vy) < 4) b.vy = 0;
    // Trail for fast shots.
    b.trail.unshift({ x: b.x, y: b.y });
    if (b.trail.length > 14) b.trail.pop();
    // Wall bounce off the touchlines is handled by outOfBounds; the goal
    // frame posts bounce the ball back into play.
    const midY = PITCH.y + PITCH.h / 2;
    const postTop = midY - GOAL_MOUTH / 2;
    const postBot = midY + GOAL_MOUTH / 2;
    if ((b.y < postTop - BALL_R || b.y > postBot + BALL_R)) {
      if (b.x < PITCH.x + BALL_R) { b.x = PITCH.x + BALL_R; b.vx = Math.abs(b.vx) * 0.55; }
      if (b.x > PITCH.x + PITCH.w - BALL_R) { b.x = PITCH.x + PITCH.w - BALL_R; b.vx = -Math.abs(b.vx) * 0.55; }
    }
    if (b.y < PITCH.y + BALL_R) { b.y = PITCH.y + BALL_R; b.vy = Math.abs(b.vy) * 0.55; }
    if (b.y > PITCH.y + PITCH.h - BALL_R) { b.y = PITCH.y + PITCH.h - BALL_R; b.vy = -Math.abs(b.vy) * 0.55; }
  }

  function stepPlayers(dt, input) {
    const b = state.ball;
    const controlled = state.players.find((p) => p.id === state.controlledId) ?? null;

    for (const p of state.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.stealCd = Math.max(0, p.stealCd - dt);
      p.flash = Math.max(0, p.flash - dt);
      if (p.slideT > 0) {
        p.slideT -= dt;
        p.x += p.slideX * dt;
        p.y += p.slideY * dt;
        p.x = clamp(p.x, PITCH.x + 4, PITCH.x + PITCH.w - 4);
        p.y = clamp(p.y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
        // A sliding player wins the ball if they reach it.
        if (dist(p, b) < PLAYER_R + BALL_R + 6 && b.lastTouch !== p.team && Math.hypot(b.vx, b.vy) < 420) {
          b.vx = p.slideX * 0.35;
          b.vy = p.slideY * 0.35;
          b.lastTouch = p.team;
          state.stats.tackles[p.team] += 1;
          p.flash = 0.3;
          if (p.team === 'fox' && state.stats.tackles.fox >= 5) unlock('wall');
        }
        continue;
      }
      if (p === controlled) continue; // human-driven below
      aiThink(p, dt);
      // Stamina recovers for AI.
      p.stamina = Math.min(100, p.stamina + dt * 6);
    }

    if (controlled) {
      const dir = input.direction();
      const sprinting = input.sprint && controlled.stamina > 5 && (dir.x !== 0 || dir.y !== 0);
      const maxSpeed = sprinting ? 335 : 252;
      if (sprinting) controlled.stamina = Math.max(0, controlled.stamina - dt * 26);
      else controlled.stamina = Math.min(100, controlled.stamina + dt * 9);
      const tx = controlled.x + dir.x * 60;
      const ty = controlled.y + dir.y * 60;
      movePlayer(controlled, tx, ty, maxSpeed, dt);
      // Dribble: a slow ball near the controlled player sticks to their feet.
      const ballSpeed = Math.hypot(b.vx, b.vy);
      if (dist(controlled, b) < PLAYER_R + BALL_R + 4 && ballSpeed < 300) {
        const fx = dir.x !== 0 || dir.y !== 0 ? dir.x : (controlled.team === 'fox' ? 1 : -1);
        const fy = dir.y;
        const fl = Math.hypot(fx, fy) || 1;
        b.x = controlled.x + (fx / fl) * (PLAYER_R + BALL_R - 2);
        b.y = controlled.y + (fy / fl) * (PLAYER_R + BALL_R - 2);
        b.vx *= 0.5;
        b.vy *= 0.5;
        b.lastTouch = 'fox';
      }
      // One-shot actions.
      if (input.takePass && input.takePass()) {
        if (dist(controlled, b) < PLAYER_R + BALL_R + 10 && controlled.kickCd <= 0) {
          if (passBall(controlled)) state.lastPassOk = true;
        }
      }
      if (input.takeTackle && input.takeTackle()) {
        if (slideTackle(controlled, dir.x || (controlled.team === 'fox' ? 1 : -1), dir.y)) {
          burst(controlled.x, controlled.y, '#a7f3d0', 8, 120);
        }
      }
    }
  }

  function stepParticles(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0 && pt.y < H + 40);
    if (state.crowdWave > 0) state.crowdWave = Math.max(0, state.crowdWave - dt * 0.5);
    if (state.shotFlash > 0) state.shotFlash -= dt;
  }

  function step(dt, input) {
    // input: { direction(), sprint, charging, chargeTime, takePass(), takeTackle(),
    //          mouse(), takeClick(), shootRelease(power, x, y) }
    stepParticles(dt);
    if (state.screen === SCREEN_PLAY) {
      state.clock += dt;
      state.charge = input.charging ? clamp(input.chargeTime / 0.9, 0, 1) : 0;
      // Possession accounting.
      if (state.ball.lastTouch) state.stats.possession[state.ball.lastTouch] += dt;
      stepPlayers(dt, input);
      stepBall(dt);

      // Ball carrier steals: a defender touching a slow ball wins it, but
      // only once per short window, so a carrier can shield and turn.
      const b = state.ball;
      for (const p of state.players) {
        if (p.slideT > 0) continue;
        if (b.lastTouch !== p.team && p.stealCd <= 0 && dist(p, b) < PLAYER_R + BALL_R + 2 && Math.hypot(b.vx, b.vy) < 300) {
          b.lastTouch = p.team;
          b.vx *= 0.4;
          b.vy *= 0.4;
          p.flash = 0.25;
          p.stealCd = 0.6;
          for (const q of state.players) if (q.team === p.team) q.stealCd = Math.max(q.stealCd, 0.25);
        }
      }

      // Body blocks: a fast ball bounces off any player it hits. A
      // goalkeeper catches a saveable shot instead of letting it through.
      for (const p of state.players) {
        const d = dist(p, b);
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > 200 && d < PLAYER_R + BALL_R - 2) {
          const nx = (b.x - p.x) / (d || 1);
          const ny = (b.y - p.y) / (d || 1);
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            if (p.role === 'GK' && speed < 780) {
              b.vx = 0;
              b.vy = 0;
              b.x = p.x + nx * (PLAYER_R + BALL_R);
              b.y = p.y + ny * (PLAYER_R + BALL_R);
              b.lastTouch = p.team;
              p.flash = 0.4;
              state.stats.saves[p.team] += 1;
              if (speed > 450) addEvent(`SAVE! The ${teamOf(p.team).full} keeper denies a rocket!`);
              burst(b.x, b.y, '#fef9c3', 8, 120);
            } else {
              b.vx -= 1.7 * dot * nx;
              b.vy -= 1.7 * dot * ny;
              b.x = p.x + nx * (PLAYER_R + BALL_R);
              b.y = p.y + ny * (PLAYER_R + BALL_R);
              p.flash = 0.2;
            }
          }
        }
      }

      // Release-to-shoot.
      if (input.shootRelease) {
        const rel = input.shootRelease();
        if (rel) {
          const controlled = state.players.find((p) => p.id === state.controlledId);
          if (controlled && dist(controlled, b) < PLAYER_R + BALL_R + 12 && controlled.kickCd <= 0) {
            shoot(controlled, rel.power, rel.x, rel.y);
          }
        }
      }
      // Click-to-shoot.
      if (input.takeClick) {
        const click = input.takeClick();
        if (click) {
          const controlled = state.players.find((p) => p.id === state.controlledId);
          if (controlled && dist(controlled, b) < PLAYER_R + BALL_R + 12 && controlled.kickCd <= 0) {
            shoot(controlled, 0.55, click.x, click.y);
          }
        }
      }

      // Re-pick the controlled player when the ball changes hands.
      pickControlled();

      const goal = checkGoal();
      if (goal) return onGoal(goal);
      outOfBounds();

      // Trailing flag for the comeback achievement.
      if (state.score.fox < state.score.rav) state.wasTrailing = true;

      if (state.clock >= MATCH_SECONDS) return endMatch();
    } else if (state.screen === SCREEN_GOAL) {
      state.goalTimer -= dt;
      stepBall(dt * 0.2); // the ball settles while the crowd celebrates
      if (state.goalTimer <= 0) restartAfterGoal();
    } else if (state.screen === SCREEN_TITLE) {
      // Idle attract mode: the ball drifts and players hold shape.
      stepBall(dt * 0.3);
    }
    return null;
  }

  function reset(difficultyKey) {
    const key = DIFFICULTIES[difficultyKey] ? difficultyKey : 'street';
    state.difficulty = key;
    state.score = { fox: 0, rav: 0 };
    state.clock = 0;
    state.goalTimer = 0;
    state.goalScorer = null;
    state.goalTeam = null;
    state.scorerLog = [];
    state.events = [];
    state.stats = {
      shots: { fox: 0, rav: 0 },
      onTarget: { fox: 0, rav: 0 },
      saves: { fox: 0, rav: 0 },
      tackles: { fox: 0, rav: 0 },
      possession: { fox: 0, rav: 0 },
    };
    state.achievements = new Set();
    state.newAchievements = [];
    state.particles = [];
    state.crowdWave = 0;
    state.charge = 0;
    state.wasTrailing = false;
    state.kickoffTeam = 'fox';
    state.message = null;
    resetPositions('fox');
    state.screen = SCREEN_PLAY;
    addEvent(`Kickoff — ${teamOf('fox').full} v ${teamOf('rav').full}, ${DIFFICULTIES[key].label} difficulty. First to the final whistle!`);
  }

  function setDifficulty(key) {
    if (DIFFICULTIES[key]) {
      state.difficulty = key;
    }
  }

  resetPositions('fox');
  return { state, step, reset, setDifficulty, pickControlled, addEvent, unlock, burst, resetPositions };
}
