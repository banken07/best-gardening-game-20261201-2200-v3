// shots.js — staged screenshot states for RAIN-BET GARDEN.
// One job: build four fixed, plausible game states for the four
// screenshots. Each one is built with the real state.js API
// (newGame/startGame/newOrders/computeDilemma) plus direct field
// assignment for plot contents — no gameplay is simulated, so the
// shots are deterministic. Rain/drought counts are counted from the
// seeded weather table itself, never hardcoded as marketing numbers.
//
// Shot 1 — day 1, spring: first morning, seeds in the ground, the
//   forecast shows tomorrow's rain, the daily choice warns about
//   the bet.
// Shot 2 — day 10, summer, rain: stormberries READY on a rain day,
//   the "READY 3x!" banner is the hero.
// Shot 3 — day 18, autumn, rain: monsoon melon READY 3x, the kitchen
//   is cooking, an order delivered.
// Shot 4 — the Harvest Festival: GOLDEN HARVEST, the celebration
//   scene, stats computed from the real table (10 rain / 6 drought).
import { newGame, startGame, topUpOrders, computeDilemma, absDay, GAME_SEED } from './state.js';
import { makeRng } from './random.js';
import { CROPS } from './config.js';

function base(g, day, seasonIdx) {
  g.state = 'playing';
  g.day = day;
  g.seasonIdx = seasonIdx;
  // Count rain/drought days that have already passed, from the table.
  let rain = 0, drought = 0;
  for (let i = 0; i < absDay(g); i++) {
    if (g.weather[i].outcome === 'rain') rain++;
    else if (g.weather[i].outcome === 'drought') drought++;
  }
  g.rainDays = rain;
  g.droughtDays = drought;
  const w = g.weather[absDay(g)];
  g.todayRain = w.outcome === 'rain';
  g.todayDrought = w.outcome === 'drought';
  g.dilemma = computeDilemma(g);
  return g;
}

function setPlot(g, bed, plot, crop, progress, moisture) {
  const p = g.beds[bed].plots[plot];
  p.crop = crop;
  p.progress = progress;
  p.moisture = moisture;
  p.weed = false;
  p.aphid = false;
}

function shot1() {
  const rng = makeRng(GAME_SEED);
  const g = newGame();
  startGame(g, rng);
  setPlot(g, 0, 0, 'sunpea', 1, 1);
  setPlot(g, 0, 1, 'sunpea', 1, 1);
  setPlot(g, 0, 2, 'stormberry', 0, 1);
  setPlot(g, 0, 3, 'stormberry', 0, 0);
  setPlot(g, 1, 0, 'carrot', 2, 1);
  setPlot(g, 1, 1, 'carrot', 0, 0);
  g.energy = 10;
  g.tool = 'water';
  g.hover = { bed: 0, plot: 2 };
  g.message = 'Day 1 — plant your seeds! Stormberry pays 3x if rain falls.';
  g.messageT = 9999;
  return { g, fx: [], mouse: { x: -100, y: -100 }, t: 2.4 };
}

function shot2() {
  const rng = makeRng(GAME_SEED);
  const g = newGame();
  startGame(g, rng);
  base(g, 3, 1); // day 3 of summer = absolute day 10, a rain day.
  g.orders = []; // fresh orders for this day, from the real generator.
  topUpOrders(g, rng);
  g.dilemma = computeDilemma(g);
  // Stormberries ripe on a rain day — the bet pays 3x right now.
  setPlot(g, 0, 0, 'stormberry', CROPS.stormberry.grow, 1);
  setPlot(g, 0, 1, 'stormberry', CROPS.stormberry.grow, 1);
  setPlot(g, 0, 2, 'sunpea', CROPS.sunpea.grow, 0);
  setPlot(g, 0, 3, 'tomato', 4, 1);
  setPlot(g, 1, 0, 'tomato', 2, 1);
  setPlot(g, 1, 1, 'carrot', CROPS.carrot.grow, 0);
  setPlot(g, 1, 2, 'carrot', 3, 1);
  setPlot(g, 1, 3, 'sunpea', 2, 0);
  setPlot(g, 2, 0, 'sunpea', 1, 1);
  g.coins = 312;
  g.stock = { sunpea: 4, carrot: 2, tomato: 1, pumpkin: 0, stormberry: 0, monsoon: 0 };
  g.seeds = { sunpea: 2, carrot: 1, tomato: 1, pumpkin: 0, stormberry: 1, monsoon: 0 };
  g.dishesCooked = 1;
  g.dishesByRecipe = { 'sunny-salad': 1 };
  g.bestDish = 'Sunny Salad';
  g.earnedDishes = 40;
  g.ordersFilled = 3;
  g.ordersMissed = 1;
  g.energy = 7;
  g.tool = 'harvest';
  g.hover = { bed: 0, plot: 0 };
  g.message = 'Rain today! Stormberry harvests pay 3x — harvest them now!';
  g.messageT = 9999;
  return { g, fx: [], mouse: { x: -100, y: -100 }, t: 6.0 };
}

function shot3() {
  const rng = makeRng(GAME_SEED);
  const g = newGame();
  startGame(g, rng);
  base(g, 4, 2); // day 4 of autumn = absolute day 18, a rain day.
  g.orders = []; // fresh orders for this day, from the real generator.
  topUpOrders(g, rng);
  g.dilemma = computeDilemma(g);
  // One order already delivered this morning (visible as DONE).
  g.orders[0].filled = true;
  g.ordersFilled = 11;
  g.ordersMissed = 2;
  setPlot(g, 0, 0, 'monsoon', CROPS.monsoon.grow, 1);
  setPlot(g, 0, 1, 'monsoon', CROPS.monsoon.grow, 0);
  setPlot(g, 0, 2, 'pumpkin', 9, 1);
  setPlot(g, 0, 3, 'pumpkin', CROPS.pumpkin.grow, 0);
  setPlot(g, 1, 0, 'tomato', CROPS.tomato.grow, 1);
  setPlot(g, 1, 1, 'tomato', 5, 1);
  setPlot(g, 1, 2, 'stormberry', CROPS.stormberry.grow, 1);
  setPlot(g, 1, 3, 'carrot', 4, 0);
  setPlot(g, 2, 0, 'sunpea', CROPS.sunpea.grow, 0);
  setPlot(g, 2, 1, 'sunpea', 2, 1);
  g.coins = 742;
  g.stock = { sunpea: 3, carrot: 4, tomato: 2, pumpkin: 1, stormberry: 2, monsoon: 0 };
  g.seeds = { sunpea: 1, carrot: 0, tomato: 1, pumpkin: 1, stormberry: 1, monsoon: 1 };
  g.dishesCooked = 6;
  g.dishesByRecipe = { 'sunny-salad': 3, 'ember-soup': 2, 'moon-tart': 1 };
  g.bestDish = 'Moon Tart';
  g.earnedDishes = 389;
  g.earnedOrders = 512;
  g.energy = 5;
  g.tool = 'seeds';
  g.selectedCrop = 'pumpkin';
  g.hover = { bed: 0, plot: 0 };
  g.message = 'Monsoon Melon is READY on a rain day — 3x! Cook a Festival Feast?';
  g.messageT = 9999;
  return { g, fx: [], mouse: { x: -100, y: -100 }, t: 9.5 };
}

function shot4() {
  const rng = makeRng(GAME_SEED);
  const g = newGame();
  startGame(g, rng);
  base(g, 7, 3); // last day of winter — festival morning.
  g.state = 'festival';
  // Festival numbers = the greedy-bot WITH-bet run (balance-sim-v3.mjs):
  // 1453 coins, GOLDEN HARVEST, score 2083. Rain/drought are the full
  // seeded table's own counts (10 / 6).
  g.coins = 1453;
  g.ordersFilled = 11;
  g.ordersMissed = 7;
  g.earnedOrders = 1008;
  g.earned = 545;
  g.earnedDishes = 326;
  g.dishesCooked = 4;
  g.dishesByRecipe = { 'sunny-salad': 2, 'moon-tart': 2 };
  g.bestDish = 'Moon Tart';
  g.bestStreak = 3;
  g.rainHarvests = 4;
  g.rainWilted = 4;
  g.planted = 77;
  g.watered = 61;
  g.weedsPulled = 17;
  g.pestsTreated = 24;
  g.harvested = { sunpea: 25, carrot: 15, tomato: 14, pumpkin: 5, stormberry: 4, monsoon: 0 };
  // rainDays / droughtDays are the full-table counts: the festival fires
  // after day 28 ends, so day 28's weather is already counted.
  let rain = 0, drought = 0;
  for (let i = 0; i < 28; i++) {
    if (g.weather[i].outcome === 'rain') rain++;
    else if (g.weather[i].outcome === 'drought') drought++;
  }
  g.rainDays = rain;
  g.droughtDays = drought;
  return { g, fx: [], mouse: { x: -100, y: -100 }, t: 12.9 };
}

export function stagedState(n) {
  if (n === 1) return shot1();
  if (n === 2) return shot2();
  if (n === 3) return shot3();
  return shot4();
}
