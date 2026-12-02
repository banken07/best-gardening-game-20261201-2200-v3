// input.js — mouse + keyboard for RAIN-BET GARDEN.
// One job: turn pointer and key events into tool actions on plots,
// order cards, shop cells, kitchen cards and basket cells. Plot
// hit-testing lives here so render.js never guesses.
import { LAYOUT, CROP_ORDER, RECIPES } from './config.js';

const { bedsX, bedsY, bedW, bedH, bedGapY, plotGap, plotPad } = LAYOUT;

// Plot size: each bed holds 4 plots in one row.
export function plotSize() {
  return { w: (bedW - plotPad * 2 - plotGap * 3) / 4, h: bedH - plotPad * 2 };
}

export function bedOrigin(bed) {
  return { x: bedsX, y: bedsY + bed * (bedH + bedGapY) };
}

export function plotRect(bed, plot) {
  const o = bedOrigin(bed);
  const { w, h } = plotSize();
  return { x: o.x + plotPad + plot * (w + plotGap), y: o.y + plotPad, w, h };
}

// Which plot (if any) sits under canvas point (x, y)?
export function pickPlot(x, y) {
  for (let b = 0; b < 3; b++) {
    for (let p = 0; p < 4; p++) {
      const r = plotRect(b, p);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return { bed: b, plot: p };
    }
  }
  return null;
}

// All clickable zones outside the beds (canvas coordinates, drawn by render.js).
export function zones() {
  const { sideX, toolsY, toolW, toolGap, toolH, ordersY, orderH, orderGap, endDayY, endDayH, shopY, shopH, kitchenY, kitchenH, basketY, basketH, cellPitch, cellW } = LAYOUT;
  const tools = ['seeds', 'water', 'harvest', 'hands'].map((id, i) => ({ id, x: sideX + i * (toolW + toolGap), y: toolsY, w: toolW, h: toolH }));
  // Order cards: 3 slots, filled left to right from g.orders (active first).
  const orders = [0, 1, 2].map((i) => ({ slot: i, x: sideX, y: ordersY + i * (orderH + orderGap), w: 400, h: orderH }));
  // Seed shop cells: 6 across, under the beds.
  const shop = CROP_ORDER.map((crop, i) => ({ crop, x: 24 + i * cellPitch, y: shopY, w: cellW, h: shopH }));
  // Kitchen cards: 6 across, under the shop.
  const kitchen = RECIPES.map((recipe, i) => ({ recipe: recipe.id, x: 24 + i * cellPitch, y: kitchenY, w: cellW, h: kitchenH }));
  // Harvest basket cells: 6 across, under the kitchen.
  const basket = CROP_ORDER.map((crop, i) => ({ crop, x: 24 + i * cellPitch, y: basketY, w: cellW, h: basketH }));
  return {
    endDay: { x: sideX, y: endDayY, w: 400, h: endDayH },
    tools, orders, shop, kitchen, basket,
  };
}

export function pickZone(x, y) {
  const z = zones();
  const ed = z.endDay;
  if (x >= ed.x && x < ed.x + ed.w && y >= ed.y && y < ed.y + ed.h) return { kind: 'endDay' };
  for (const t of z.tools) {
    if (x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) return { kind: 'tool', id: t.id };
  }
  for (const o of z.orders) {
    if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) return { kind: 'order', slot: o.slot };
  }
  for (const s of z.shop) {
    if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return { kind: 'shop', crop: s.crop };
  }
  for (const k of z.kitchen) {
    if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) return { kind: 'kitchen', recipe: k.recipe };
  }
  for (const b of z.basket) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return { kind: 'basket', crop: b.crop };
  }
  return null;
}
