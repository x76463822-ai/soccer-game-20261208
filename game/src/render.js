// Canvas rendering: a dusk rooftop pitch — city skyline, neon signs and
// floodlight cones above the grass, striped pitch, goals with nets,
// numbered players with shadows, a big scoreboard, and the commentary
// ticker. Everything is drawn from the world state, so screenshots are
// honest renders of the game.
import { W, H, PITCH, GOAL_MOUTH, GOAL_DEPTH, HUD_H, TICKER_H, MATCH_SECONDS, FOX, RAV, CONTROLS, ACHIEVEMENTS } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_OVER, SCREEN_PAUSED } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  // The skyline is fixed per canvas (seeded once) so title and play share it.
  const buildings = [];
  {
    let x = -20;
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    while (x < W + 40) {
      const w = 46 + rnd() * 90;
      const h = 26 + rnd() * 62;
      const windows = [];
      const cols = Math.floor(w / 16);
      const rows = Math.floor(h / 18);
      for (let i = 0; i < cols * rows; i++) {
        if (rnd() < 0.42) windows.push(i);
      }
      buildings.push({ x, w, h, windows, cols, rows, lit: rnd() });
      x += w + 4 + rnd() * 14;
    }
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

  function drawSkyline(state) {
    // Dusk gradient.
    const sky = ctx.createLinearGradient(0, 0, 0, HUD_H + 8);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.55, '#4c1d95');
    sky.addColorStop(1, '#9a3412');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HUD_H + 8);
    // Sun sliver on the horizon.
    const sun = ctx.createRadialGradient(1020, 92, 4, 1020, 92, 70);
    sun.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
    sun.addColorStop(0.4, 'rgba(251, 146, 60, 0.45)');
    sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(930, 0, 190, HUD_H + 8);
    // Buildings.
    for (const b of buildings) {
      ctx.fillStyle = '#0f0a2e';
      ctx.fillRect(b.x, HUD_H + 8 - b.h, b.w, b.h);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.75)';
      for (const i of b.windows) {
        const cx = b.x + 6 + (i % b.cols) * 16;
        const cy = HUD_H + 8 - b.h + 8 + Math.floor(i / b.cols) * 18;
        ctx.fillRect(cx, cy, 7, 9);
      }
      // Rooftop antenna with a blinking beacon on a few towers.
      if (b.lit > 0.8) {
        ctx.strokeStyle = '#312e81';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w / 2, HUD_H + 8 - b.h);
        ctx.lineTo(b.x + b.w / 2, HUD_H - b.h - 12);
        ctx.stroke();
        ctx.fillStyle = (state.clock * 2 | 0) % 2 === 0 ? '#f87171' : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, HUD_H - b.h - 13, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Neon sign on the tallest block.
    ctx.save();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#a5f3fc';
    ctx.fillText('ROOFTOP RUMBLE', 176, 34);
    ctx.shadowColor = '#fb923c';
    ctx.fillStyle = '#fed7aa';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('★ 5-A-SIDE UNDER THE LIGHTS ★', 176, 52);
    ctx.restore();
  }

  function drawFloodlights() {
    // Two light cones from the roof corners onto the pitch.
    for (const cx of [150, 1130]) {
      const cone = ctx.createLinearGradient(cx, 96, cx, 420);
      cone.addColorStop(0, 'rgba(254, 249, 195, 0.16)');
      cone.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(cx - 14, 96);
      ctx.lineTo(cx + 14, 96);
      ctx.lineTo(cx + 150, 470);
      ctx.lineTo(cx - 150, 470);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(cx, 96, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, 96);
      ctx.lineTo(cx, 66);
      ctx.stroke();
    }
  }

  function drawPitch(state) {
    const { x, y, w, h } = PITCH;
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#15803d';
      ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
    }
    // Rooftop edge: the pitch is a roof — dark rim and a safety fence glow.
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 8, y - 8, w + 16, h + 16);
    // Crowd dots along the roof edge (they bounce when crowdWave is up).
    const wave = state.crowdWave;
    for (let i = 0; i < 46; i++) {
      const cx = x + 14 + (i / 45) * (w - 28);
      const bounce = wave > 0 ? Math.abs(Math.sin(i * 1.7 + state.clock * 9)) * 7 * wave : 0;
      ctx.fillStyle = i % 3 === 0 ? '#f472b6' : i % 3 === 1 ? '#22d3ee' : '#fde047';
      ctx.beginPath();
      ctx.arc(cx, y - 18 - bounce, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Line markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes.
    ctx.strokeRect(x, y + h / 2 - 110, 120, 220);
    ctx.strokeRect(x + w - 120, y + h / 2 - 110, 120, 220);
    ctx.strokeRect(x, y + h / 2 - 58, 52, 116);
    ctx.strokeRect(x + w - 52, y + h / 2 - 58, 52, 116);
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(x + 88, y + h / 2, 4, 0, Math.PI * 2);
    ctx.arc(x + w - 88, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    drawGoals();
  }

  function drawGoals() {
    const { x, y, w, h } = PITCH;
    const midY = y + h / 2;
    for (const side of [-1, 1]) {
      const gx = side === -1 ? x : x + w;
      const depth = side === -1 ? -GOAL_DEPTH : GOAL_DEPTH;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(gx, gx + depth), midY - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        const ny = midY - GOAL_MOUTH / 2 + (GOAL_MOUTH / 6) * i;
        ctx.beginPath();
        ctx.moveTo(gx, ny);
        ctx.lineTo(gx + depth, ny);
        ctx.stroke();
      }
      for (let i = 1; i < 3; i++) {
        const nx = gx + (depth / 3) * i;
        ctx.beginPath();
        ctx.moveTo(nx, midY - GOAL_MOUTH / 2);
        ctx.lineTo(nx, midY + GOAL_MOUTH / 2);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, midY - GOAL_MOUTH / 2);
      ctx.lineTo(gx + depth, midY - GOAL_MOUTH / 2);
      ctx.lineTo(gx + depth, midY + GOAL_MOUTH / 2);
      ctx.lineTo(gx, midY + GOAL_MOUTH / 2);
      ctx.stroke();
    }
  }

  function drawBall(state) {
    const b = state.ball;
    // Trail on a fast shot.
    if (b.trail.length > 2) {
      for (let i = b.trail.length - 1; i >= 1; i--) {
        const p = b.trail[i];
        const a = (1 - i / b.trail.length) * 0.35;
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9 * (1 - i / b.trail.length) + 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x + 4, b.y + 8, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball: white with pentagon dots.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 4, b.y + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 1, b.y - 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(state) {
    const controlled = state.players.find((p) => p.id === state.controlledId);
    for (const p of state.players) {
      const team = p.team === 'fox' ? FOX : RAV;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 12, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Slide tackle: stretched low silhouette.
      if (p.slideT > 0) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.slideY, p.slideX));
        ctx.fillStyle = team.color;
        roundRect(-20, -8, 40, 16, 8);
        ctx.fill();
        ctx.restore();
        continue;
      }
      // Goalkeeper dive: stretched horizontal body, gloves first.
      if (p.role === 'GK' && p.diveT > 0) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(clamp(ang, -1.1, 1.1));
        ctx.fillStyle = team.color;
        roundRect(-22, -9, 44, 18, 9);
        ctx.fill();
        ctx.strokeStyle = team.dark;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(24, -4, 5, 0, Math.PI * 2);
        ctx.arc(24, 5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.num), 0, 0.5);
        ctx.restore();
        continue;
      }
      // Body.
      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = team.dark;
      ctx.stroke();
      // Inner ring + number.
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
      // Facing tick toward the ball.
      const ang = Math.atan2(state.ball.y - p.y, state.ball.x - p.x);
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(ang) * 18, p.y + Math.sin(ang) * 18);
      ctx.lineTo(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24);
      ctx.stroke();
      // Steal flash.
      if (p.flash > 0) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${clamp(p.flash * 3, 0, 1).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 23, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Goalkeeper gloves: a white band.
      if (p.role === 'GK') {
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(p.x - 12, p.y - 12, 4, 0, Math.PI * 2);
        ctx.arc(p.x + 12, p.y - 12, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Controlled-player ring + charge bar. Gold, so the eye finds the
    // human player first even in a 768 px contact sheet.
    if (controlled && state.screen !== SCREEN_TITLE) {
      const pulse = 1 + Math.sin(state.clock * 6) * 0.12;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(controlled.x, controlled.y, 27 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(controlled.x, controlled.y - 32);
      ctx.lineTo(controlled.x - 6, controlled.y - 42);
      ctx.lineTo(controlled.x + 6, controlled.y - 42);
      ctx.closePath();
      ctx.fill();
      if (state.charge > 0) {
        const bw = 64;
        const bx = controlled.x - bw / 2;
        const by = controlled.y - 52;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        roundRect(bx - 2, by - 2, bw + 4, 10, 5);
        ctx.fill();
        const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
        grad.addColorStop(0, '#fde047');
        grad.addColorStop(1, '#ef4444');
        ctx.fillStyle = grad;
        roundRect(bx, by, bw * state.charge, 6, 3);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('POWER', controlled.x, by - 5);
      }
      // Stamina bar under the controlled player.
      const sw = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(controlled.x - sw / 2, controlled.y + 26, sw, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
      roundRect(controlled.x - sw / 2, controlled.y + 26, sw * clamp(controlled.stamina / 100, 0, 1), 5, 2.5);
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.7);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const cx = W / 2;
    const minute = Math.min(90, Math.floor(state.clock) + 1);
    const phaseLabel = state.screen === SCREEN_OVER ? 'FULL TIME'
      : state.screen === SCREEN_GOAL ? 'GOAL!'
      : state.screen === SCREEN_PAUSED ? 'PAUSED'
      : `${minute}'`;
    // Board.
    ctx.fillStyle = 'rgba(8, 6, 32, 0.88)';
    roundRect(cx - 250, 8, 500, 66, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Team chips.
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = FOX.color;
    ctx.fillText('FOXES', cx - 108, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = RAV.color;
    ctx.fillText('RAVENS', cx + 108, 34);
    // Score.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${state.score.fox} — ${state.score.rav}`, cx, 36);
    // Clock + difficulty.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(phaseLabel, cx, 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`★ ${state.difficulty.toUpperCase()}`, cx - 238, 60);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`SHOTS ${state.stats.shots.fox}–${state.stats.shots.rav}`, cx + 238, 60);
  }

  function drawTicker(state) {
    ctx.fillStyle = 'rgba(8, 6, 32, 0.92)';
    ctx.fillRect(0, H - TICKER_H, W, TICKER_H);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, H - TICKER_H, 4, TICKER_H);
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const lines = state.events.slice(-2);
    const text = lines.length ? lines.join('   •   ') : 'Welcome to the rooftop — first to the final whistle takes the derby.';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(text, 16, H - TICKER_H / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('WASD move · SPACE shoot · X pass · C tackle', W - 16, H - TICKER_H / 2 + 1);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 6, 32, 0.62)';
    ctx.fillRect(0, HUD_H, W, H - HUD_H - TICKER_H);
    // Title.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.save();
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('ROOFTOP', W / 2, 250);
    ctx.shadowColor = '#fb923c';
    ctx.fillStyle = '#fed7aa';
    ctx.fillText('RUMBLE', W / 2, 336);
    ctx.restore();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('5-A-SIDE STREET SOCCER · 90 SECONDS · FIRST TO THE FINAL WHISTLE', W / 2, 378);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Neon Foxes vs Rooftop Ravens — under the floodlights, above the city.', W / 2, 408);
    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('5V5  ·  CHARGED SHOTS  ·  SLIDE TACKLES  ·  DIVING KEEPERS  ·  8 ACHIEVEMENTS  ·  2 DIFFICULTIES', W / 2, 430);
    // Difficulty cards.
    for (const [i, key] of ['street', 'pro'].entries()) {
      const bx = W / 2 - 260 + i * 280;
      const by = 440;
      const selected = state.difficulty === key;
      ctx.fillStyle = selected ? 'rgba(34, 211, 238, 0.22)' : 'rgba(255,255,255,0.07)';
      roundRect(bx, by, 240, 74, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? '#22d3ee' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`${i + 1} · ${key === 'street' ? 'STREET' : 'PRO'}`, bx + 120, by + 32);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(key === 'street' ? 'Relaxed — learn the ropes' : 'Fast AI, ruthless finishing', bx + 120, by + 56);
    }
    const blink = Math.floor(state.clock * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', W / 2, 566);
    }
    // Controls strip.
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('WASD move · hold SPACE to charge a shot (aim with the mouse) · X pass · C slide tackle · SHIFT sprint · P pause · M mute', W / 2, 606);
    if (best > 0) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`Best result: Foxes ${best} — can you beat it?`, W / 2, 632);
    }
  }

  function drawGoalBanner(state) {
    const team = state.goalTeam === 'fox' ? FOX : RAV;
    ctx.fillStyle = 'rgba(8, 6, 32, 0.45)';
    ctx.fillRect(0, 250, W, 150);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = team.color;
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('GOAL!', W / 2, 350);
    ctx.restore();
    ctx.fillStyle = team.color;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${team.full} — ${state.score.fox} : ${state.score.rav}`, W / 2, 388);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 6, 32, 0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, 340);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume · R to restart', W / 2, 384);
  }

  function drawFullTime(state) {
    const fox = state.score.fox;
    const rav = state.score.rav;
    const result = fox > rav ? 'FOXES WIN THE DERBY!' : rav > fox ? 'RAVENS TAKE THE DERBY' : 'HONOURS EVEN';
    ctx.fillStyle = 'rgba(8, 6, 32, 0.78)';
    ctx.fillRect(0, HUD_H, W, H - HUD_H - TICKER_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = fox >= rav ? '#22d3ee' : '#fb923c';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('FULL TIME', W / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(result, W / 2, 258);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(`${fox} — ${rav}`, W / 2, 336);
    // Stats table.
    const rows = [
      ['Shots', state.stats.shots.fox, state.stats.shots.rav],
      ['On target', state.stats.onTarget.fox, state.stats.onTarget.rav],
      ['Saves', state.stats.saves.fox, state.stats.saves.rav],
      ['Tackles', state.stats.tackles.fox, state.stats.tackles.rav],
      ['Possession', `${possPct(state, 'fox')}%`, `${possPct(state, 'rav')}%`],
    ];
    const tx = W / 2 - 190;
    const ty = 380;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(tx, ty, 380, 34 + rows.length * 32, 10);
    ctx.fill();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('FOXES', tx + 70, ty + 22);
    ctx.fillText('RAVENS', tx + 310, ty + 22);
    rows.forEach(([label, a, b], i) => {
      const ry = ty + 34 + i * 32;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(label, W / 2, ry + 12);
      ctx.fillStyle = FOX.color;
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(String(a), tx + 70, ry + 12);
      ctx.fillStyle = RAV.color;
      ctx.fillText(String(b), tx + 310, ry + 12);
    });
    // Achievements unlocked this match.
    const topScorer = (() => {
      const counts = new Map();
      for (const g of state.scorerLog || []) {
        const k = `${g.team}|${g.num}`;
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      let bestEntry = null;
      for (const [k, n] of counts) if (!bestEntry || n > bestEntry[1]) bestEntry = [k, n];
      if (!bestEntry) return null;
      const [team, num] = bestEntry[0].split('|');
      return { label: `${team === 'fox' ? 'Foxes' : 'Ravens'} #${num}`, goals: bestEntry[1] };
    })();
    if (topScorer) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(`Top scorer: ${topScorer.label} — ${topScorer.goals} goal${topScorer.goals > 1 ? 's' : ''}`, W / 2, ty + 34 + rows.length * 32 + 6);
    }
    if (state.newAchievements.length) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('★ ' + state.newAchievements.map((a) => a.name).join('  ·  '), W / 2, ty + 34 + rows.length * 32 + 28);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`Achievements unlocked: ${state.achievements.size} / ${ACHIEVEMENTS.length} — score, tackle and win to collect them all`, W / 2, ty + 34 + rows.length * 32 + 28);
    }
    const blink = Math.floor(state.clock * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('PRESS ENTER FOR A REMATCH', W / 2, 640);
    }
  }

  function possPct(state, team) {
    const total = state.stats.possession.fox + state.stats.possession.rav;
    if (total <= 0) return 50;
    return Math.round((state.stats.possession[team] / total) * 100);
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, W, H);
    drawSkyline(state);
    drawPitch(state);
    drawFloodlights();
    drawBall(state);
    drawPlayers(state);
    drawParticles(state);
    drawScoreboard(state);
    drawTicker(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_GOAL) drawGoalBanner(state);
    else if (screen === SCREEN_OVER) drawFullTime(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    // Power-shot flash: a white vignette that fades in a blink.
    if (state.shotFlash > 0) {
      const a = clamp(state.shotFlash * 2.2, 0, 0.32);
      const flash = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 720);
      flash.addColorStop(0, `rgba(255,255,255,0)`);
      flash.addColorStop(1, `rgba(255,255,255,${a.toFixed(2)})`);
      ctx.fillStyle = flash;
      ctx.fillRect(0, 0, W, H);
    }
  }

  return { draw };
}
