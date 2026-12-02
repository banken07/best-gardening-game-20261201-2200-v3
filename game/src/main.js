// main.js — game loop and wiring for RAIN-BET GARDEN.
// One job: own the frame loop, route input to state.js, spawn particles,
// and expose the game for playtests (window.EG) and shots (?shot=N).
import { CANVAS_W, CANVAS_H, TOOLS, CROP_ORDER, RECIPES } from './config.js';
import { newGame, startGame, plant, water, harvest, treat, buySeed, sellStock, fulfilOrder, cookDish, endDay, seasonOf, GAME_SEED, absDay } from './state.js';
import { makeRng } from './random.js';
import { pickPlot, pickZone } from './input.js';
import { render } from './render.js';
import { stagedState } from './shots.js';
import { initAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(location.search);
const shotNo = params.has('shot') ? Number(params.get('shot')) : 0;

let game;
let rng;
let fx = [];
let mouse = { x: -100, y: -100 };
let t = 0; // seconds of game time (fixed per frame in shots, live otherwise)
let lastTs = 0;

function freshGame() {
  const g = newGame();
  rng = makeRng(GAME_SEED);
  fx = [];
  return g;
}

function freshGameState() {
  const g = freshGame();
  return { g, fx, mouse, t: 0 };
}

function spawnDrops(x, y) {
  for (let i = 0; i < 10; i++) fx.push({ kind: 'drop', x: x - 24 + rng.next() * 48, y: y - 30 + rng.next() * 20, life: 30, vy: 2 + rng.next() * 2 });
}
function spawnSparks(x, y) {
  for (let i = 0; i < 8; i++) fx.push({ kind: 'spark', x: x - 30 + rng.next() * 60, y: y - 30 + rng.next() * 40, life: 40, vy: -0.6 - rng.next() });
}
function spawnCoins(x, y) {
  for (let i = 0; i < 6; i++) fx.push({ kind: 'coin', x: x - 20 + rng.next() * 40, y: y - 10 + rng.next() * 20, life: 50, vy: -1 - rng.next() });
}

function plotCenter(bed, plot) {
  // 3 beds stacked; 4 plots across each bed.
  const px = plot;
  const pw = (808 - 28 - 30) / 4;
  return { x: 24 + 14 + px * (pw + 10) + pw / 2, y: 118 + bed * 156 + 14 + 58 };
}

function applyTool(bed, plot) {
  const g = game.g;
  if (g.state !== 'playing') return;
  const c = plotCenter(bed, plot);
  if (g.tool === 'seeds') {
    if (plant(g, bed, plot)) { sfx('plant'); spawnSparks(c.x, c.y); }
    else sfx('error');
  } else if (g.tool === 'water') {
    if (water(g, bed, plot)) { sfx('water'); spawnDrops(c.x, c.y); }
    else sfx('error');
  } else if (g.tool === 'harvest') {
    if (harvest(g, bed, plot)) { sfx('harvest'); sfx('coin'); spawnCoins(c.x, c.y); spawnSparks(c.x, c.y); }
    else sfx('error');
  } else if (g.tool === 'hands') {
    if (treat(g, bed, plot)) sfx('hands');
    else sfx('error');
  }
}

function activeOrders(g) {
  return g.orders.filter((o) => !o.filled && !o.expired);
}

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (CANVAS_W / r.width), y: (e.clientY - r.top) * (CANVAS_H / r.height) };
}

canvas.addEventListener('mousemove', (e) => {
  mouse = canvasPoint(e);
  if (game.g.state === 'playing') game.g.hover = pickPlot(mouse.x, mouse.y);
});
canvas.addEventListener('mouseleave', () => { mouse = { x: -100, y: -100 }; game.g.hover = null; });
canvas.addEventListener('click', (e) => {
  initAudio();
  const p = canvasPoint(e);
  const g = game.g;
  if (g.state === 'title') return; // Enter starts the game.
  if (g.state === 'festival') return; // R restarts.
  const zone = pickZone(p.x, p.y);
  if (zone) {
    if (zone.kind === 'endDay') { const wasRain = g.todayRain; endDay(g, rng); sfx(g.todayRain ? 'rain' : 'day'); if (!wasRain && g.todayRain) sfx('rain'); }
    else if (zone.kind === 'tool') { g.tool = zone.id; sfx('plant'); }
    else if (zone.kind === 'shop') {
      if (buySeed(g, zone.crop)) { g.tool = 'seeds'; sfx('coin'); }
      else sfx('error');
    } else if (zone.kind === 'kitchen') {
      if (cookDish(g, zone.recipe)) { sfx('cook'); sfx('coin'); spawnCoins(p.x, p.y); }
      else sfx('error');
    } else if (zone.kind === 'basket') {
      if (sellStock(g, zone.crop)) sfx('coin');
      else sfx('error');
    } else if (zone.kind === 'order') {
      const list = activeOrders(g);
      const o = list[zone.slot];
      if (o) {
        if (fulfilOrder(g, o.id)) sfx('order');
        else sfx('error');
      }
    }
    return;
  }
  const plot = pickPlot(p.x, p.y);
  if (plot) applyTool(plot.bed, plot.plot);
});

window.addEventListener('keydown', (e) => {
  const g = game.g;
  if (e.code === 'Enter' && g.state === 'title') { initAudio(); startGame(g, rng); sfx('day'); return; }
  if (e.code === 'KeyR' && (g.state === 'festival' || g.state === 'playing')) { game = freshGameState(); sfx('day'); return; }
  if (g.state !== 'playing') return;
  if (e.code === 'Space') { e.preventDefault(); endDay(g, rng); sfx(g.todayRain ? 'rain' : 'day'); return; }
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (e.code === 'Tab') { e.preventDefault(); cycleTool(1); return; }
  if (e.code === 'KeyS') { if (sellStock(g, g.selectedCrop)) sfx('coin'); else sfx('error'); return; }
  if (e.code === 'KeyC') { // cook the best available recipe
    const r = RECIPES.find((x) => x.id === 'sunny-salad');
    if (r && cookDish(g, r.id)) { sfx('cook'); sfx('coin'); }
    else sfx('error');
    return;
  }
  const tool = TOOLS.find((t2) => t2.key === e.key);
  if (tool) { g.tool = tool.id; return; }
  if (e.key === 'q' || e.key === 'Q') cycleCrop(-1);
  if (e.key === 'e' || e.key === 'E') cycleCrop(1);
});

function cycleTool(dir) {
  const idx = TOOLS.findIndex((t2) => t2.id === game.g.tool);
  game.g.tool = TOOLS[(idx + dir + TOOLS.length) % TOOLS.length].id;
}
function cycleCrop(dir) {
  const idx = CROP_ORDER.indexOf(game.g.selectedCrop);
  game.g.selectedCrop = CROP_ORDER[(idx + dir + CROP_ORDER.length) % CROP_ORDER.length];
  game.g.tool = 'seeds';
}

function frame(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;
  t += dt;
  game.t = t;
  fx = fx.filter((p) => (p.life -= 1) > 0);
  for (const p of fx) if (p.vy) p.y += p.vy;
  game.fx = fx;
  if (game.g.messageT > 0) game.g.messageT -= 1;
  if (game.g.dayFlash > 0) game.g.dayFlash -= 1;
  render(ctx, game);
  if (game.g.state === 'festival' && !game._festivalPlayed) { game._festivalPlayed = true; sfx('festival'); }
  requestAnimationFrame(frame);
}

function boot() {
  if (shotNo >= 1 && shotNo <= 4) {
    // Staged screenshot: fixed state, fixed time, one frame, then signal ready.
    const staged = stagedState(shotNo);
    game = { g: staged.g, fx: staged.fx, mouse: staged.mouse || { x: 640, y: 400 }, t: staged.t };
    render(ctx, game);
    // Expose the staged state too, so the playtest driver can read it back.
    window.EG = { get game() { return game.g; } };
    window.__shotReady = true;
    return;
  }
  game = freshGameState();
  window.EG = {
    get game() { return game.g; },
    get fx() { return fx; },
    endDay: (g) => endDay(g || game.g, rng),
    start: (g) => startGame(g || game.g, rng),
    fulfil: (id) => fulfilOrder(game.g, id),
    sell: (c) => sellStock(game.g, c),
    cook: (r) => cookDish(game.g, r),
    absDay: () => absDay(game.g),
    season: () => seasonOf(game.g),
  };
  requestAnimationFrame(frame);
}

boot();
