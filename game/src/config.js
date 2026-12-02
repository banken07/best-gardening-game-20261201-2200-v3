// config.js — tuning, crops, recipes, seasons, weather and layout for
// RAIN-BET GARDEN. One job: every number the game balances on lives here.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

export const SEASONS = [
  { id: 'spring', name: 'SPRING', days: 7, sky: ['#bfe8ff', '#eaf9d8'], sun: '#ffd94d', soil: '#7a5230', grass: '#79c25f', rainBase: 0.55 },
  { id: 'summer', name: 'SUMMER', days: 7, sky: ['#8fd4ff', '#fff3b0'], sun: '#ffcf2e', soil: '#8a5a33', grass: '#5da844', rainBase: 0.30 },
  { id: 'autumn', name: 'AUTUMN', days: 7, sky: ['#ffd9a0', '#ffe9c9'], sun: '#ff9a3d', soil: '#7c4a26', grass: '#c98a3d', rainBase: 0.45 },
  { id: 'winter', name: 'WINTER', days: 7, sky: ['#cfe4f5', '#eef6fb'], sun: '#fff3c4', soil: '#6b4a30', grass: '#9db98a', rainBase: 0.35 },
];

// Crops: cost (coins per seed), growDays to maturity, spot sell price,
// favourite season (+1 growth/day there). rain: true = rain-bet crop —
// sells 3x when harvested on a rainy day, wilts to 0 if mature when a
// drought day dawns. That is the bet: the forecast shows the odds.
export const CROPS = {
  sunpea:     { name: 'Sunpea',        short: 'Sunpea',   plural: 'Sunpeas',        cost: 4,  grow: 2, sell: 9,  season: 'spring', color: '#ffd23e', leaf: '#3f9e4d', rain: false, desc: 'Fast & cheerful' },
  carrot:     { name: 'Ember Carrot',  short: 'Carrot',   plural: 'Ember Carrots',  cost: 6,  grow: 3, sell: 15, season: 'summer', color: '#ff7a2e', leaf: '#2f8f46', rain: false, desc: 'Sweet summer root' },
  tomato:     { name: 'Moon Tomato',   short: 'Tomato',   plural: 'Moon Tomatoes',  cost: 10, grow: 5, sell: 28, season: 'summer', color: '#e5484d', leaf: '#3c8a3f', rain: false, desc: 'Slow, heavy, loved' },
  pumpkin:    { name: 'Star Pumpkin',  short: 'Pumpkin',  plural: 'Star Pumpkins',  cost: 16, grow: 7, sell: 45, season: 'autumn', color: '#ff8c1a', leaf: '#2e7d32', rain: false, desc: 'Autumn showpiece' },
  stormberry: { name: 'Stormberry',    short: 'Stormbry', plural: 'Stormberries',   cost: 8,  grow: 3, sell: 15, season: 'spring', color: '#7a5cff', leaf: '#4d7dd6', rain: true,  desc: 'RAIN 3x in rain, wilts in drought' },
  monsoon:    { name: 'Monsoon Melon', short: 'Monsoon',  plural: 'Monsoon Melons', cost: 14, grow: 5, sell: 36, season: 'autumn', color: '#2ec4b6', leaf: '#1f7a6d', rain: true,  desc: 'RAIN 3x in rain, wilts in drought' },
};
export const CROP_ORDER = ['sunpea', 'carrot', 'tomato', 'pumpkin', 'stormberry', 'monsoon'];
export const RAIN_CROPS = ['stormberry', 'monsoon'];

// Recipes: the kitchen. A dish sells the moment it is cooked, at ~2.2x
// the spot value of its ingredients — a premium second economy. unlock
// is how many dishes must already be cooked before the recipe opens, so
// the book fills in as you cook (that is the progression). Recipes use
// REGULAR crops only: rain crops pay out in coins at harvest and never
// enter the basket, so a recipe asking for one could never be cooked.
export const RECIPES = [
  { id: 'sunny-salad',    name: 'Sunny Salad',    ing: { sunpea: 2 },                        price: 40,  unlock: 0, desc: 'Crisp & bright' },
  { id: 'ember-soup',     name: 'Ember Soup',     ing: { carrot: 2, sunpea: 1 },             price: 86,  unlock: 1, desc: 'Warm & sweet' },
  { id: 'moon-tart',      name: 'Moon Tart',      ing: { tomato: 2 },                        price: 123, unlock: 2, desc: 'Slow-baked' },
  { id: 'harvest-stew',   name: 'Harvest Stew',   ing: { pumpkin: 2, carrot: 1 },           price: 231, unlock: 3, desc: 'Slow & hearty' },
  { id: 'golden-roast',   name: 'Golden Roast',   ing: { pumpkin: 2, tomato: 1 },           price: 260, unlock: 4, desc: 'Autumn showpiece' },
  { id: 'festival-feast', name: 'Festival Feast', ing: { pumpkin: 2, tomato: 1, carrot: 1 }, price: 293, unlock: 6, desc: 'The grand dish' },
];

// Growth stages shown on screen: 0 seed, 1 sprout, 2 growing, 3 mature.
export function stageOf(crop, progress) {
  if (progress <= 0) return 0;
  const frac = progress / crop.grow;
  if (frac < 0.45) return 1;
  if (frac < 1) return 2;
  return 3;
}

export const START_COINS = 40;
export const START_SEEDS = { sunpea: 4, carrot: 3, tomato: 2, pumpkin: 1, stormberry: 2, monsoon: 1 };
export const START_STOCK = { sunpea: 2, carrot: 1, tomato: 0, pumpkin: 0, stormberry: 0, monsoon: 0 };
export const FESTIVAL_GOAL = 1000; // coins on hand at the Harvest Festival = a triumph (retuned after the bot run)

// Water tank: scarce on purpose. +TANK_REFILL every morning, rain refills
// it full and waters every planted plot for free. One watering costs 1.
export const TANK_CAP = 12;
export const TANK_REFILL = 5;

// Energy: every field action costs 1. You cannot do everything in a day.
export const ENERGY_MAX = 12;

// Tools: 1 seeds, 2 watering can, 3 harvest basket, 4 hands (pest + weed).
export const TOOLS = [
  { id: 'seeds',   key: '1', name: 'Seeds',   icon: 'seed' },
  { id: 'water',   key: '2', name: 'Water',   icon: 'can' },
  { id: 'harvest', key: '3', name: 'Harvest', icon: 'basket' },
  { id: 'hands',   key: '4', name: 'Hands',   icon: 'hands' },
];

// Layout (canvas 1280x800). The beds are the hero and dominate the frame;
// the right column carries tools, forecast, orders, the daily choice and
// the kitchen tally; the bottom strip carries the seed shop, the kitchen
// and the harvest basket.
export const LAYOUT = {
  topBarH: 64,
  calH: 46,
  // 3 beds stacked, 4 plots across each. Plot ~187x116 (was 183x97 in v2).
  bedsX: 24, bedsY: 118, bedW: 808, bedH: 144, bedGapY: 12,
  plotGap: 10, plotPad: 14,
  // Right column (x 856..1256, w 400).
  sideX: 856, sideW: 400,
  toolsY: 122, toolH: 50, toolW: 94, toolGap: 8,
  forecastLabelY: 198, forecastY: 208, forecastH: 56, forecastW: 128, forecastGap: 8,
  ordersLabelY: 274, ordersY: 284, orderH: 60, orderGap: 8,
  dilemmaY: 496, dilemmaH: 92,
  statsY: 598, statsH: 64,
  energyY: 672, energyH: 14,
  endDayY: 706, endDayH: 52,
  // Bottom strip (x 24..832, 6 cells each, pitch 134).
  shopLabelY: 580, shopY: 588, shopH: 50,
  kitchenLabelY: 644, kitchenY: 652, kitchenH: 50,
  basketLabelY: 708, basketY: 716, basketH: 48,
  cellPitch: 134, cellW: 130,
  msgY: 770, msgH: 24,
};
