// Screenshot staging: ?shot=start|play|goal|end (with &seed=N) paints one
// fixed scene instead of running the loop, twice, then sets
// window.__shotReady so the screenshot runner knows the frame is final.
// Every scene is a real render of the game's own code — no compositing.
import { PITCH, GOAL_MOUTH } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_GOAL, SCREEN_OVER } from './world.js';

function setPlayer(world, id, x, y) {
  const p = world.state.players.find((q) => q.id === id);
  if (p) { p.x = x; p.y = y; p.vx = 0; p.vy = 0; }
  return p;
}

export function stageShot(name, world) {
  const s = world.state;
  const midY = PITCH.y + PITCH.h / 2;
  const cx = PITCH.x + PITCH.w / 2;

  if (name === 'start') {
    s.screen = SCREEN_TITLE;
    s.clock = 0;
    s.score = { fox: 0, rav: 0 };
    s.events = ['Neon Foxes vs Rooftop Ravens — kickoff under the floodlights.'];
    s.difficulty = 'street';
    world.resetPositions?.('fox');
    return { screen: SCREEN_TITLE, best: 2 };
  }

  if (name === 'play') {
    // 63rd minute, 1-1, Foxes pressing the Ravens' box: number 10 has just
    // released a fully charged shot — the ball is mid-flight to the top
    // corner, the keeper is fully extended, the crowd holds its breath.
    s.screen = SCREEN_PLAY;
    s.clock = 62;
    s.score = { fox: 1, rav: 1 };
    s.events = [
      "62' — Foxes pressing high, the Ravens are pinned in their own box.",
      "63' — Number 10 unleashes a rocket… the keeper is fully stretched!",
    ];
    s.stats.shots = { fox: 6, rav: 4 };
    s.stats.onTarget = { fox: 3, rav: 2 };
    s.stats.saves = { fox: 1, rav: 2 };
    s.stats.tackles = { fox: 4, rav: 3 };
    s.stats.possession = { fox: 34, rav: 28 };
    world.resetPositions?.('fox');
    setPlayer(world, 'fox3', cx + 300, midY - 70); // FW 9, making the run
    const ten = setPlayer(world, 'fox4', cx + 330, midY + 40); // FW 10, just shot
    setPlayer(world, 'fox1', cx + 60, midY - 130);
    setPlayer(world, 'fox2', cx + 40, midY + 150);
    setPlayer(world, 'rav0', PITCH.x + PITCH.w - 70, midY - 55); // GK fully extended
    const gk = world.state.players.find((p) => p.id === 'rav0');
    if (gk) { gk.diveT = 0.5; gk.vy = -320; gk.vx = -60; }
    setPlayer(world, 'rav1', PITCH.x + PITCH.w - 190, midY - 90);
    setPlayer(world, 'rav2', PITCH.x + PITCH.w - 210, midY + 110);
    setPlayer(world, 'rav3', cx + 180, midY - 40);
    setPlayer(world, 'rav4', cx + 120, midY + 90);
    // The ball is flying at the top corner, trail behind it.
    s.ball.x = PITCH.x + PITCH.w - 150;
    s.ball.y = midY - 52;
    s.ball.vx = 700; s.ball.vy = -60;
    s.ball.lastTouch = 'fox';
    s.ball.trail = [];
    for (let i = 1; i <= 12; i++) s.ball.trail.push({ x: s.ball.x - i * 14, y: s.ball.y + i * 3 });
    s.controlledId = 'fox4';
    s.charge = 1; // just released a full-power shot
    s.shotFlash = 0.12;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'goal') {
    // 71st minute: Foxes just scored to lead 2-1 — confetti, banner, crowd wave.
    s.screen = SCREEN_GOAL;
    s.clock = 70;
    s.score = { fox: 2, rav: 1 };
    s.goalTeam = 'fox';
    s.goalTimer = 2.0;
    s.crowdWave = 1;
    s.events = [
      "70' — GOAL! Number 10 rifles it into the top corner!",
      'The rooftop crowd is bouncing — Foxes lead 2-1!',
    ];
    s.stats.shots = { fox: 8, rav: 5 };
    s.stats.onTarget = { fox: 4, rav: 2 };
    s.stats.tackles = { fox: 5, rav: 3 };
    s.stats.possession = { fox: 38, rav: 32 };
    world.resetPositions?.('fox');
    const gk = world.state.players.find((p) => p.id === 'rav0');
    if (gk) { gk.x = PITCH.x + PITCH.w - 40; gk.y = midY + 60; gk.diveT = 0.3; }
    setPlayer(world, 'fox4', PITCH.x + PITCH.w - 260, midY - 40);
    setPlayer(world, 'fox3', PITCH.x + PITCH.w - 320, midY + 80);
    s.ball.x = PITCH.x + PITCH.w - 12;
    s.ball.y = midY - GOAL_MOUTH / 2 + 18;
    s.ball.vx = 0; s.ball.vy = 0;
    s.ball.lastTouch = 'fox';
    // Dense, long-lived confetti: the screenshot lands ~0.9 s after staging,
    // so the burst must still be in the air when the shutter fires.
    world.burst(s.ball.x, s.ball.y, '#22d3ee', 110, 260, 1.8);
    world.burst(s.ball.x, s.ball.y, '#fde047', 80, 220, 1.8);
    world.burst(s.ball.x, s.ball.y, '#ffffff', 50, 180, 1.8);
    world.burst(cx, midY - 60, '#f472b6', 60, 200, 1.8);
    return { screen: SCREEN_GOAL, best: 0 };
  }

  if (name === 'end') {
    // Full time: Foxes 3-1, stats filled, two achievements unlocked.
    s.screen = SCREEN_OVER;
    s.clock = 90;
    s.score = { fox: 3, rav: 1 };
    s.events = ['FULL TIME — Foxes win 3-1! The rooftop erupts!'];
    s.stats.shots = { fox: 11, rav: 6 };
    s.stats.onTarget = { fox: 6, rav: 3 };
    s.stats.saves = { fox: 2, rav: 3 };
    s.stats.tackles = { fox: 7, rav: 4 };
    s.stats.possession = { fox: 52, rav: 38 };
    world.resetPositions?.('fox');
    s.achievements = new Set(['first', 'hattrick']);
    s.newAchievements = [
      { id: 'first', name: 'FIRST BLOOD', desc: 'Score your first goal' },
      { id: 'hattrick', name: 'HAT-TRICK HERO', desc: 'Foxes score 3 in one match' },
    ];
    s.scorerLog = [
      { num: 10, team: 'fox' },
      { num: 9, team: 'fox' },
      { num: 10, team: 'fox' },
      { num: 9, team: 'rav' },
    ];
    s.ball.x = cx;
    s.ball.y = midY;
    return { screen: SCREEN_OVER, best: 3 };
  }

  // Unknown shot name: fall back to the title scene.
  return stageShot('start', world);
}
