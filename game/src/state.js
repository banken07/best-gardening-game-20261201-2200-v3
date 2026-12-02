// state.js — garden state and the rules of RAIN-BET GARDEN.
// One job: what is planted where, scarce water, seeded weather, market
// orders with deadlines, the kitchen (recipes), energy, and the rain bet.
// No drawing here.
//
// THE RAIN BET (the core decision): the forecast shows the TRUE rain
// probability for the next 3 days. A rain crop harvested on a rainy day
// pays 3x on the spot; a mature rain crop left in its bed when a drought
// day dawns wilts to 0. Drought is common enough now (5–8 days in 28)
// that the risk is real. The player bets beds against the forecast.
//
// THE KITCHEN: harvested crops can be cooked into dishes that sell on
// the spot for ~2.2x their ingredient value. Recipes unlock as you cook
// (that is the progression). Cooking competes with orders for the same
// stock — cook now, or save the crop for a contract?
import { CROPS, CROP_ORDER, RECIPES, SEASONS, START_COINS, START_SEEDS, START_STOCK, TANK_CAP, TANK_REFILL, ENERGY_MAX, FESTIVAL_GOAL } from './config.js';
import { makeRng } from './random.js';

export const GAME_SEED = 20261203;

function blankPlots() {
  const beds = [];
  for (let b = 0; b < 3; b++) {
    const plots = [];
    for (let p = 0; p < 4; p++) plots.push({ crop: null, progress: 0, moisture: 0, weed: false, aphid: false });
    beds.push({ plots });
  }
  return beds;
}

// Build the whole 28-day weather table from the seeded stream, once.
// rainP is the TRUE probability the seeded draw below uses; the forecast
// on screen shows exactly these numbers. droughtP is the true chance of
// a drought day (soil dries, mature rain crops wilt). Drought is tuned
// to be a real threat: ~5–8 drought days in 28, so a rain bet can
// actually lose — in v2 there was only 1 drought day in the whole run
// and the bet read as "3x for free".
export function buildWeather(rng) {
  const table = [];
  for (let d = 0; d < 28; d++) {
    const season = SEASONS[Math.floor(d / 7)];
    const jitter = (rng.next() * 2 - 1) * 0.18;
    const rainP = Math.min(0.9, Math.max(0.05, season.rainBase + jitter));
    const droughtP = Math.min(0.45, Math.max(0.12, (0.78 - rainP) * 0.75));
    const u = rng.next();
    let outcome = 'sunny';
    if (u < rainP) outcome = 'rain';
    else if (u < rainP + droughtP) outcome = 'drought';
    else if (u < rainP + droughtP + 0.35) outcome = 'cloudy';
    table.push({ rainP, droughtP, outcome });
  }
  return table;
}

export function newGame() {
  const g = {
    state: 'title', // title | playing | festival
    beds: blankPlots(),
    seasonIdx: 0,
    day: 1, // 1..7 inside the season
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    stock: { ...START_STOCK },
    harvested: { sunpea: 0, carrot: 0, tomato: 0, pumpkin: 0, stormberry: 0, monsoon: 0 },
    earned: 0, // lifetime coins from spot sales
    earnedOrders: 0, // lifetime coins from fulfilled orders
    earnedDishes: 0, // lifetime coins from cooked dishes
    dishesCooked: 0, // total dishes cooked
    dishesByRecipe: {}, // recipe id -> count
    bestDish: null, // name of the most valuable dish cooked so far
    planted: 0,
    watered: 0,
    weedsPulled: 0,
    pestsTreated: 0,
    ordersFilled: 0,
    ordersMissed: 0,
    streak: 0, // days in a row with >=1 order filled
    streakToday: false,
    bestStreak: 0,
    rainHarvests: 0, // rain crops harvested on a rainy day (paid 3x)
    rainWilted: 0, // mature rain crops lost to drought
    rainDays: 0,
    droughtDays: 0,
    tank: TANK_CAP,
    energy: ENERGY_MAX,
    weather: null, // built by startGame (needs the rng)
    orders: [], // {id, crop, qty, price, deadlineAbs, filled}
    nextOrderId: 1,
    todayRain: false,
    todayDrought: false,
    selectedCrop: 'sunpea',
    tool: 'water',
    hover: null,
    message: 'Welcome to Rain-Bet Garden!',
    messageT: 0,
    dayFlash: 0,
    dilemma: { head: '🌱 SEASON TIP', lines: ['Plant your first seed in an empty plot.', 'Water is scarce — water the best crop first.'] },
    yearDone: false,
  };
  return g;
}

export function seasonOf(g) { return SEASONS[g.seasonIdx]; }
export function absDay(g) { return g.seasonIdx * 7 + (g.day - 1); } // 0..27
export function plotAt(g, bed, plot) { return g.beds[bed].plots[plot]; }
export function say(g, msg) { g.message = msg; g.messageT = 300; }
export function weatherToday(g) { return g.weather ? g.weather[absDay(g)] : null; }
export function spotPrice(g, cropId) {
  const crop = CROPS[cropId];
  if (crop.rain && g.todayRain) return crop.sell * 3;
  return crop.sell;
}
export function isMature(g, bed, plot) {
  const p = plotAt(g, bed, plot);
  if (!p.crop) return false;
  return p.progress >= CROPS[p.crop].grow;
}
export function matureRainCrops(g) {
  let n = 0;
  for (const bed of g.beds) for (const p of bed.plots) {
    if (p.crop && CROPS[p.crop].rain && p.progress >= CROPS[p.crop].grow) n++;
  }
  return n;
}

// --- Recipes: a recipe opens after you have cooked `unlock` dishes.
export function recipeUnlocked(g, recipe) {
  return g.dishesCooked >= recipe.unlock;
}
export function recipeIngredients(g, recipe) {
  // Returns { ok, missing } — ok when every ingredient is in stock.
  for (const [crop, qty] of Object.entries(recipe.ing)) {
    if ((g.stock[crop] || 0) < qty) return { ok: false, missing: crop };
  }
  return { ok: true, missing: null };
}
export function recipeIngText(recipe) {
  return Object.entries(recipe.ing).map(([c, q]) => `${q}× ${CROPS[c].short}`).join(' + ');
}

// Cook a dish: consumes the ingredients + 1 energy, pays the dish price
// on the spot (the market stall buys it at once). Returns the price paid
// or 0 when it cannot be cooked.
export function cookDish(g, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return 0;
  if (!recipeUnlocked(g, recipe)) { say(g, `Locked — cook ${recipe.unlock} dish${recipe.unlock === 1 ? '' : 'es'} first!`); return 0; }
  if (!recipeIngredients(g, recipe).ok) { say(g, `Not enough ingredients for ${recipe.name}.`); return 0; }
  if (g.energy <= 0) { say(g, 'Out of energy — end the day to rest!'); return 0; }
  for (const [crop, qty] of Object.entries(recipe.ing)) g.stock[crop] -= qty;
  g.energy -= 1;
  g.coins += recipe.price;
  g.earnedDishes += recipe.price;
  g.dishesCooked += 1;
  g.dishesByRecipe[recipe.id] = (g.dishesByRecipe[recipe.id] || 0) + 1;
  if (!g.bestDish || recipe.price > (RECIPES.find((r) => r.name === g.bestDish) || { price: 0 }).price) g.bestDish = recipe.name;
  say(g, `🍳 Cooked ${recipe.name} — sold on the spot for +${recipe.price} coins!`);
  return recipe.price;
}

// --- Orders: one per morning, up to 3 active, crop x qty x price x
// deadline. The deadline now follows the crop's grow time (grow + 1
// day), so an order can actually be filled by planting today — in v2
// a 2–3 day deadline for a 5–7 day crop was dead on arrival.
function genOrder(g, rng) {
  const regular = CROP_ORDER.filter((c) => !CROPS[c].rain);
  const fav = regular.filter((c) => CROPS[c].season === seasonOf(g).id);
  const r = rng.next();
  let crop;
  if (r < 0.5 && fav.length) crop = fav[Math.floor(rng.next() * fav.length)];
  else crop = regular[Math.floor(rng.next() * regular.length)];
  const qty = 2 + Math.floor(rng.next() * 2); // 2..3 (fillable from a few harvests)
  const mult = 1.5 + rng.next() * 0.5; // 1.5x..2x spot
  const price = Math.round(qty * CROPS[crop].sell * mult);
  const deadlineAbs = Math.min(27, absDay(g) + CROPS[crop].grow + 1);
  return { id: g.nextOrderId++, crop, qty, price, deadlineAbs, filled: false };
}
export function topUpOrders(g, rng) {
  while (g.orders.filter((o) => !o.filled).length < 3 && absDay(g) < 27) {
    g.orders.push(genOrder(g, rng));
  }
}

// --- The daily dilemma, computed from the real state every morning.
export function computeDilemma(g) {
  const today = weatherToday(g);
  const tomorrow = g.weather[Math.min(27, absDay(g) + 1)];
  const matureRain = matureRainCrops(g);
  const expiring = g.orders.filter((o) => !o.filled && o.deadlineAbs - absDay(g) <= 1);
  const short = expiring.find((o) => g.stock[o.crop] < o.qty);
  const nextRecipe = RECIPES.find((r) => !recipeUnlocked(g, r));
  if (g.todayRain && matureRain > 0) {
    return { head: '🌧 RAIN TODAY!', lines: [`Harvest ${matureRain} rain crop${matureRain === 1 ? '' : 's'} NOW — they pay 3x.`, 'Tomorrow may be dry. Do not wait!'] };
  }
  if (matureRain > 0 && tomorrow && tomorrow.droughtP >= 0.15) {
    return { head: '⚠ DROUGHT RISK — BET ON THE LINE', lines: [`${matureRain} rain crop${matureRain === 1 ? '' : 's'} ripe, drought ${Math.round(tomorrow.droughtP * 100)}% tomorrow.`, 'Take 1x now, or bet on rain? Drought = wilt to 0.'] };
  }
  if (g.tank <= 3 && tomorrow && tomorrow.rainP >= 0.6) {
    return { head: '💧 LOW WATER', lines: [`Only ${g.tank} water left — rain ${Math.round(tomorrow.rainP * 100)}% tomorrow.`, 'Water only what pays best, save the rest.'] };
  }
  if (short) {
    const need = short.qty - g.stock[short.crop];
    return { head: '📋 ORDER ALMOST LOST', lines: [`Order ${short.qty}× ${CROPS[short.crop].name} ends ${short.deadlineAbs - absDay(g) === 0 ? 'TODAY' : 'tomorrow'} — short ${need}.`, 'Harvest first, or hand in what you have?'] };
  }
  if (today && today.rainP >= 0.65) {
    return { head: '🌧 BIG RAIN CHANCE', lines: [`Rain ${Math.round(today.rainP * 100)}% today — rain crops pay 3x in rain.`, 'Plant Stormberry now, harvest while it pours.'] };
  }
  if (nextRecipe && g.dishesCooked >= 0 && absDay(g) <= 2) {
    return { head: '🍳 FIRST DISH WAITING', lines: [`Cook ${nextRecipe.name}: ${recipeIngText(nextRecipe)}.`, 'Dishes pay ~2.2x. Cook, or save it for an order?'] };
  }
  // Winter has no favourite-season crop (no crop lists 'winter'), so
  // the lookup can return undefined — guard it instead of crashing.
  const fav = CROP_ORDER.find((c) => CROPS[c].season === seasonOf(g).id);
  if (!fav) {
    return { head: '🌱 SEASON TIP', lines: ['Winter — no crop grows faster this season.', 'Water is scarce — water the best crop first.'] };
  }
  return { head: '🌱 SEASON TIP', lines: [`${seasonOf(g).name} — ${CROPS[fav].name} grows 2x faster this season.`, 'Water is scarce — water the best crop first.'] };
}

// --- Dawn: resolve today's weather, refill tank + energy, top up orders.
export function dawn(g, rng) {
  const w = weatherToday(g);
  g.todayRain = w.outcome === 'rain';
  g.todayDrought = w.outcome === 'drought';
  if (g.todayRain) {
    g.rainDays += 1;
    for (const bed of g.beds) for (const p of bed.plots) if (p.crop) p.moisture = 2;
    g.tank = TANK_CAP;
    say(g, '🌧 RAIN! Every bed watered free, tank full. Rain crops pay 3x today!');
  } else if (g.todayDrought) {
    g.droughtDays += 1;
    let lost = 0;
    for (const bed of g.beds) for (const p of bed.plots) {
      p.moisture = 0;
      if (p.crop && CROPS[p.crop].rain && p.progress >= CROPS[p.crop].grow) {
        p.crop = null; p.progress = 0; lost += 1;
      }
    }
    g.rainWilted += lost;
    say(g, lost > 0 ? `☀️ DROUGHT! ${lost} ripe rain crop${lost === 1 ? '' : 's'} wilted to 0. The soil is dry.` : '☀️ DROUGHT! The soil is dry — water what matters most.');
  } else {
    g.tank = Math.min(TANK_CAP, g.tank + TANK_REFILL);
    say(g, `Day ${g.day} of ${seasonOf(g).name}. Tank +${TANK_REFILL} water, energy full.`);
  }
  g.energy = ENERGY_MAX;
  g.streakToday = false;
  topUpOrders(g, rng);
  g.dilemma = computeDilemma(g);
  g.dayFlash = 60;
}

// Start a fresh run: build the weather table, open day 1.
export function startGame(g, rng) {
  rng = rng || makeRng(GAME_SEED);
  g.weather = buildWeather(rng);
  g.state = 'playing';
  dawn(g, rng);
}

// --- Field actions: each costs 1 energy (shop + market clicks are free).
function spendEnergy(g) {
  if (g.energy <= 0) { say(g, 'Out of energy — end the day to rest!'); return false; }
  g.energy -= 1;
  return true;
}

export function plant(g, bed, plot) {
  const p = plotAt(g, bed, plot);
  const crop = CROPS[g.selectedCrop];
  if (p.crop) { say(g, 'Something is already growing here.'); return false; }
  if (p.weed) { say(g, 'Pull the weed first!'); return false; }
  if (p.aphid) { say(g, 'Chase the aphids off first!'); return false; }
  if (g.seeds[g.selectedCrop] <= 0) { say(g, `Out of ${crop.name} seeds — buy more!`); return false; }
  if (!spendEnergy(g)) return false;
  g.seeds[g.selectedCrop] -= 1;
  p.crop = g.selectedCrop; p.progress = 0; p.moisture = 0;
  g.planted += 1;
  say(g, `${crop.name} planted. Water it so it grows!`);
  return true;
}

export function water(g, bed, plot) {
  const p = plotAt(g, bed, plot);
  if (!p.crop) { say(g, 'Nothing planted here.'); return false; }
  if (p.moisture >= 2) { say(g, 'This soil is already wet.'); return false; }
  if (g.tank <= 0) { say(g, 'Tank empty — wait for rain or tomorrow (+5 water).'); return false; }
  if (!spendEnergy(g)) return false;
  p.moisture = 2;
  g.tank -= 1;
  g.watered += 1;
  say(g, 'Splash! Wet soil stays damp until tomorrow.');
  return true;
}

// Harvest: regular crops go to stock (sell later, fill orders, or cook).
// Rain crops pay out immediately: 3x on a rainy day, 1x when dry.
export function harvest(g, bed, plot) {
  const p = plotAt(g, bed, plot);
  if (!p.crop) { say(g, 'Nothing to harvest here.'); return false; }
  const crop = CROPS[p.crop];
  if (p.progress < crop.grow) { say(g, `${crop.name} is not ripe yet — ${Math.ceil(crop.grow - p.progress)} more day${Math.ceil(crop.grow - p.progress) === 1 ? '' : 's'}.`); return false; }
  if (!spendEnergy(g)) return false;
  if (crop.rain) {
    const pay = g.todayRain ? crop.sell * 3 : crop.sell;
    g.coins += pay;
    g.earned += pay;
    if (g.todayRain) { g.rainHarvests += 1; say(g, `🌧 Harvested ${crop.name} in the rain: +${pay} coins (3x)!`); }
    else say(g, `Harvested ${crop.name} +${pay} coins (dry — 1x).`);
  } else {
    g.stock[p.crop] += 1;
    say(g, `Harvested ${crop.name} into the basket — sell it, fill an order, or cook it!`);
  }
  g.harvested[p.crop] += 1;
  p.crop = null; p.progress = 0; p.moisture = 0;
  return true;
}

// Hands: treat an aphid or pull a weed (1 energy).
export function treat(g, bed, plot) {
  const p = plotAt(g, bed, plot);
  if (p.aphid) {
    if (!spendEnergy(g)) return false;
    p.aphid = false;
    g.pestsTreated += 1;
    say(g, 'Aphids chased off! The plant can grow again.');
    return true;
  }
  if (p.weed) {
    if (!spendEnergy(g)) return false;
    p.weed = false;
    g.weedsPulled += 1;
    say(g, 'Weed pulled. The bed can breathe again.');
    return true;
  }
  say(g, 'No pest or weed here.');
  return false;
}

export function buySeed(g, cropId) {
  const crop = CROPS[cropId];
  if (g.coins < crop.cost) { say(g, `Not enough coins for a ${crop.name} seed (${crop.cost}).`); return false; }
  g.coins -= crop.cost;
  g.seeds[cropId] += 1;
  g.selectedCrop = cropId;
  say(g, `Bought 1 ${crop.name} seed.`);
  return true;
}

// Sell the whole stock of a regular crop at the spot price.
export function sellStock(g, cropId) {
  const n = g.stock[cropId];
  if (n <= 0) { say(g, `No ${CROPS[cropId].name} in the basket.`); return false; }
  const pay = n * CROPS[cropId].sell;
  g.stock[cropId] = 0;
  g.coins += pay;
  g.earned += pay;
  say(g, `Sold ${n}× ${CROPS[cropId].name} +${pay} coins (spot price).`);
  return true;
}

// Fulfil an order from stock: fixed price, but the deadline is real.
export function fulfilOrder(g, orderId) {
  const o = g.orders.find((x) => x.id === orderId);
  if (!o || o.filled) return false;
  if (g.stock[o.crop] < o.qty) { say(g, `Not enough ${CROPS[o.crop].name} in stock (${g.stock[o.crop]}/${o.qty}).`); return false; }
  g.stock[o.crop] -= o.qty;
  g.coins += o.price;
  g.earnedOrders += o.price;
  o.filled = true;
  g.ordersFilled += 1;
  g.streakToday = true;
  say(g, `✅ Order done: ${o.qty}× ${CROPS[o.crop].name} +${o.price} coins!`);
  return true;
}

// End the day: watered plots grow (favourite-season crops grow an extra
// step), moisture fades, weeds/aphids may strike (seeded RNG), orders
// expire, then dawn breaks on the next day — or the festival.
export function endDay(g, rng) {
  rng = rng || makeRng(GAME_SEED + absDay(g) + 1);
  for (const bed of g.beds) {
    for (const p of bed.plots) {
      if (p.crop) {
        const crop = CROPS[p.crop];
        if (p.moisture > 0 && !p.weed && !p.aphid) {
          let gain = 1;
          if (crop.season === seasonOf(g).id) gain += 1;
          p.progress = Math.min(crop.grow, p.progress + gain);
        }
        p.moisture = Math.max(0, p.moisture - 1);
      }
      if (!p.weed && rng.chance(0.06)) p.weed = true;
      if (p.crop && !p.aphid && rng.chance(0.10)) p.aphid = true;
    }
  }
  // Streak: a day counts if at least one order was filled.
  if (g.streakToday) { g.streak += 1; g.bestStreak = Math.max(g.bestStreak, g.streak); }
  else g.streak = 0;
  // Expire unfilled orders whose deadline was today.
  const today = absDay(g);
  for (const o of g.orders) {
    if (!o.filled && o.deadlineAbs <= today) { o.filled = false; o.expired = true; g.ordersMissed += 1; }
  }
  g.orders = g.orders.filter((o) => !o.expired);
  g.day += 1;
  if (g.day > 7) {
    g.day = 1;
    g.seasonIdx += 1;
    if (g.seasonIdx >= SEASONS.length) {
      g.seasonIdx = SEASONS.length - 1;
      g.day = 7;
      g.state = 'festival';
      g.yearDone = true;
      say(g, 'The Harvest Festival is here!');
      return;
    }
    say(g, `New season: ${seasonOf(g).name}!`);
  } else {
    say(g, `Day ${g.day} of ${seasonOf(g).name}. The garden wakes.`);
  }
  dawn(g, rng);
}

export function score(g) {
  const totalHarvest = CROP_ORDER.reduce((n, c) => n + g.harvested[c], 0);
  return g.coins + 5 * totalHarvest + 25 * g.ordersFilled + 10 * g.dishesCooked;
}

export function festivalGrade(g) {
  if (g.coins >= FESTIVAL_GOAL) return { title: 'GOLDEN HARVEST', blurb: 'The village sings your name. A legendary gardener!' };
  if (g.coins >= 650) return { title: 'BOUNTIFUL GARDENER', blurb: 'Baskets overflow — the festival loves your garden.' };
  if (g.coins >= 400) return { title: 'STEADY HANDS', blurb: 'A fine harvest. The soil remembers your care.' };
  return { title: 'SPROUTING TALENT', blurb: 'A small harvest, a big heart. Next year the beds will bloom.' };
}
