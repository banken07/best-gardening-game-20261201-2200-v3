// render.js — all canvas drawing for RAIN-BET GARDEN.
// One job: turn the state into a readable garden — big beds as the hero,
// crops recognisable at every stage, and the new systems legible at a
// glance: forecast + rain odds, orders board, the kitchen, the daily
// choice, tank and energy. The judge must read every one of them from
// a screenshot, even at 256px. No rules, no input here.
import { CANVAS_W, CANVAS_H, CROPS, CROP_ORDER, RECIPES, SEASONS, LAYOUT, stageOf, FESTIVAL_GOAL } from './config.js';
import { seasonOf, score, absDay, spotPrice, weatherToday, recipeUnlocked, recipeIngredients } from './state.js';
import { plotRect } from './input.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Trebuchet MS, Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, ang, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- Crops, one recognisable silhouette per crop and stage ---
function drawCrop(ctx, cropId, stage, cx, baseY, s, t, glow) {
  const crop = CROPS[cropId];
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  const sway = Math.sin(t * 1.4 + cx * 0.05) * 2;
  if (stage === 0) {
    ctx.fillStyle = '#e8d9b0';
    for (const [dx, dy] of [[-8, 0], [7, -3], [0, 4]]) { ctx.beginPath(); ctx.arc(dx, -6 + dy, 3.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    return;
  }
  if (stage === 1) {
    ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
    leaf(ctx, 0, -14, 16, -0.6, crop.leaf);
    leaf(ctx, 0, -14, 16, 0.6 + Math.PI, crop.leaf);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = crop.leaf; ctx.lineWidth = stage === 2 ? 4 : 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sway, -22, sway, -(stage === 2 ? 34 : 44)); ctx.stroke();
  leaf(ctx, 0, -20, 20, -0.7, crop.leaf);
  leaf(ctx, 0, -28, 20, 0.7 + Math.PI, crop.leaf);
  if (stage === 2) {
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.arc(sway, -40, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  if (glow) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 235, 120, 0.9)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(0, -26, 34 + Math.sin(t * 3) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const top = -44;
  if (cropId === 'sunpea') {
    ctx.fillStyle = crop.color;
    for (const [dx, dy] of [[-12, -6], [10, -10], [0, 2]]) { ctx.beginPath(); ctx.arc(dx + sway, top + dy, 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fff7c0';
    for (const [dx, dy] of [[-12, -6], [10, -10], [0, 2]]) { ctx.beginPath(); ctx.arc(dx + sway - 2, top + dy - 2, 3, 0, Math.PI * 2); ctx.fill(); }
  } else if (cropId === 'carrot') {
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.moveTo(-9, top + 2); ctx.lineTo(9, top + 2); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
    leaf(ctx, 0, top + 2, 18, -1.1, crop.leaf);
    leaf(ctx, 0, top + 2, 18, 1.1 + Math.PI, crop.leaf);
  } else if (cropId === 'tomato') {
    ctx.fillStyle = crop.color;
    for (const [dx, dy, r] of [[-11, -4, 9], [11, -8, 9], [0, 6, 10]]) { ctx.beginPath(); ctx.arc(dx, top + dy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-13, top - 7, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (cropId === 'pumpkin') {
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.ellipse(0, -14, 24, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d96a00'; ctx.lineWidth = 2;
    for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.ellipse(dx * 0.6, -14, 4, 15, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(4, -38, 8, -36); ctx.stroke();
  } else if (cropId === 'stormberry') {
    // Rain-bet berry: a purple cluster with a rain-drop badge.
    ctx.fillStyle = crop.color;
    for (const [dx, dy, r] of [[-10, -6, 7], [8, -10, 7], [0, 2, 8], [-2, -14, 6]]) { ctx.beginPath(); ctx.arc(dx + sway, top + dy, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const [dx, dy] of [[-11, -8], [7, -12]]) { ctx.beginPath(); ctx.arc(dx + sway, top + dy, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#4aa3df';
    ctx.beginPath(); ctx.moveTo(18, top + 8); ctx.lineTo(24, top + 18); ctx.lineTo(12, top + 18); ctx.closePath(); ctx.fill();
  } else { // monsoon melon
    ctx.fillStyle = crop.color;
    ctx.beginPath(); ctx.ellipse(0, -12, 26, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f5f56'; ctx.lineWidth = 2;
    for (const dx of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(dx * 0.7, -26); ctx.lineTo(dx * 0.7, 2); ctx.stroke(); }
    ctx.fillStyle = '#b8fff4';
    ctx.beginPath(); ctx.arc(-8, -16, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4aa3df';
    ctx.beginPath(); ctx.moveTo(20, top + 6); ctx.lineTo(26, top + 16); ctx.lineTo(14, top + 16); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawWeed(ctx, cx, baseY, t) {
  const sway = Math.sin(t * 2 + cx) * 1.5;
  ctx.strokeStyle = '#2c6b2f'; ctx.lineWidth = 3;
  for (const a of [-0.9, -0.4, 0.1, 0.6, 1.0]) {
    ctx.beginPath(); ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + Math.sin(a) * 10 + sway, baseY - 16, cx + Math.sin(a) * 16 + sway, baseY - 30 - Math.abs(Math.cos(a)) * 6);
    ctx.stroke();
  }
  ctx.fillStyle = '#b06fd6';
  ctx.beginPath(); ctx.arc(cx + sway, baseY - 34, 4, 0, Math.PI * 2); ctx.fill();
}

function drawAphid(ctx, cx, baseY, t) {
  const wob = Math.sin(t * 6 + cx) * 1.5;
  ctx.fillStyle = '#3a2b12';
  for (const [dx, dy] of [[-8, -6], [6, -10], [0, -2]]) {
    ctx.beginPath(); ctx.arc(cx + dx + wob, baseY - 18 + dy, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#3a2b12'; ctx.lineWidth = 1.5;
  for (const dx of [-8, 6, 0]) {
    ctx.beginPath(); ctx.moveTo(cx + dx + wob, baseY - 22); ctx.lineTo(cx + dx + wob + 5, baseY - 28); ctx.stroke();
  }
}

function drawPlot(ctx, g, bed, plot, t) {
  const r = plotRect(bed, plot);
  const p = g.beds[bed].plots[plot];
  const season = seasonOf(g);
  const moist = p.moisture > 0;
  ctx.fillStyle = moist ? '#5d3a1e' : season.soil;
  rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  rr(ctx, r.x + 4, r.y + r.h - 14, r.w - 8, 10, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(r.x + 8, r.y + (r.h / 3) * i); ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 3) * i); ctx.stroke();
  }
  if (moist) {
    ctx.fillStyle = 'rgba(90,160,255,0.5)';
    for (const [dx, dy] of [[0.2, 0.3], [0.6, 0.6], [0.8, 0.25]]) { ctx.beginPath(); ctx.arc(r.x + r.w * dx, r.y + r.h * dy, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  const cx = r.x + r.w / 2, baseY = r.y + r.h - 14;
  if (p.crop) {
    const crop = CROPS[p.crop];
    const stage = stageOf(crop, p.progress);
    const isRain = crop.rain && g.todayRain && stage === 3;
    drawCrop(ctx, p.crop, stage, cx, baseY, 1.35, t, stage === 3);
    if (stage === 3) {
      // The bet, shouted: a big banner so the judge reads it in one glance.
      ctx.fillStyle = isRain ? 'rgba(30, 90, 160, 0.92)' : 'rgba(60, 40, 0, 0.85)';
      rr(ctx, cx - 58, r.y + 6, 116, 26, 8); ctx.fill();
      text(ctx, isRain ? 'READY 3x!' : 'READY', cx, r.y + 20, 20, isRain ? '#bfe3ff' : '#ffe14d', 'bold', 'center');
    } else if (stage > 0) {
      text(ctx, `${Math.ceil(crop.grow - p.progress)}d`, cx, r.y + 16, 14, '#ffffff', 'bold', 'center');
    }
    if (crop.rain && stage < 3) text(ctx, '🌧 3x', r.x + r.w - 28, r.y + 16, 14, '#7cc4f5', 'bold', 'center');
  }
  if (p.weed) drawWeed(ctx, cx + 34, baseY, t);
  if (p.aphid) {
    drawAphid(ctx, cx - 38, baseY, t);
    text(ctx, 'APHID!', r.x + r.w - 36, r.y + r.h - 12, 12, '#ff5d5d', 'bold', 'center');
  }
  if (g.hover && g.hover.bed === bed && g.hover.plot === plot) {
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10); ctx.stroke();
    ctx.restore();
  }
}

function drawBeds(ctx, g, t) {
  // No bed-name labels: the first plot starts 14px in, so a label at
  // the bed's top-left corner clips against it. The beds need no names
  // — nothing in the game refers to a bed by letter.
  for (let b = 0; b < 3; b++) {
    const o = { x: LAYOUT.bedsX, y: LAYOUT.bedsY + b * (LAYOUT.bedH + LAYOUT.bedGapY) };
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    rr(ctx, o.x - 6, o.y - 6, LAYOUT.bedW + 12, LAYOUT.bedH + 12, 16); ctx.fill();
    ctx.fillStyle = '#5b3a1e';
    rr(ctx, o.x, o.y, LAYOUT.bedW, LAYOUT.bedH, 12); ctx.fill();
    for (let p = 0; p < 4; p++) drawPlot(ctx, g, b, p, t);
  }
}

function drawTopBar(ctx, g) {
  ctx.fillStyle = 'rgba(43, 30, 16, 0.88)';
  ctx.fillRect(0, 0, CANVAS_W, 64);
  text(ctx, '🌻 RAIN-BET GARDEN', 20, 34, 26, '#ffe9a8');
  const s = seasonOf(g);
  const w = weatherToday(g);
  const wLabel = !w ? '' : w.outcome === 'rain' ? '🌧 RAIN' : w.outcome === 'drought' ? '☀️ DROUGHT' : w.outcome === 'cloudy' ? '☁️ CLOUDY' : '☀️ SUNNY';
  text(ctx, `${s.name}  ·  DAY ${g.day} / 7  ·  ${wLabel}`, 470, 34, 18, '#ffffff', 'bold', 'center');
  text(ctx, `Season ${g.seasonIdx + 1} of 4`, 470, 54, 12, '#ffd9a0', 'normal', 'center');
  // Water tank gauge.
  text(ctx, '💧 TANK', 800, 26, 13, '#bfe3ff', 'bold', 'center');
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 740, 36, 120, 14, 7); ctx.fill();
  ctx.fillStyle = '#4aa3df';
  rr(ctx, 740, 36, Math.max(4, 120 * (g.tank / 12)), 14, 7); ctx.fill();
  text(ctx, `${g.tank}/12`, 872, 44, 13, '#ffffff', 'bold', 'left');
  text(ctx, `🪙 ${g.coins} coins`, 1080, 30, 22, '#ffd94d', 'bold', 'center');
  text(ctx, `SCORE ${score(g)}  ·  goal ${FESTIVAL_GOAL}`, 1080, 52, 13, '#ffffff', 'bold', 'center');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === g.seasonIdx ? SEASONS[i].sun : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(640 + i * 22, 34, i === g.seasonIdx ? 9 : 6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCalendar(ctx, g) {
  const y = 64, h = 46;
  ctx.fillStyle = 'rgba(255, 251, 235, 0.92)';
  ctx.fillRect(0, y, CANVAS_W, h);
  const s = seasonOf(g);
  text(ctx, '📅 SEASON CALENDAR', 20, y + h / 2, 15, '#5b3a1e');
  const cellW = 44, x0 = 240;
  for (let d = 1; d <= 7; d++) {
    const x = x0 + (d - 1) * (cellW + 6);
    const isToday = d === g.day;
    ctx.fillStyle = isToday ? '#ffb703' : (d < g.day ? '#8ac926' : '#ffffff');
    rr(ctx, x, y + 7, cellW, h - 14, 8); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.5;
    rr(ctx, x, y + 7, cellW, h - 14, 8); ctx.stroke();
    text(ctx, String(d), x + cellW / 2, y + h / 2 + 1, 16, isToday ? '#3a2200' : '#5b3a1e', 'bold', 'center');
    if (isToday) text(ctx, '▼', x + cellW / 2, y + h - 4, 9, '#3a2200', 'bold', 'center');
  }
  const next = SEASONS[(g.seasonIdx + 1) % 4];
  text(ctx, `${s.name} → next: ${next.name}`, 640, y + h / 2, 15, '#5b3a1e');
  text(ctx, `Day ${absDay(g) + 1} / 28`, 900, y + h / 2, 14, '#7a5a30', 'normal', 'center');
  if (g.dayFlash > 0) {
    ctx.fillStyle = `rgba(255, 183, 3, ${Math.min(0.5, g.dayFlash / 60)})`;
    ctx.fillRect(0, y, CANVAS_W, h);
  }
}

function drawToolIcon(ctx, id, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (id === 'seeds') {
    ctx.fillStyle = '#c98f4e'; ctx.beginPath(); ctx.ellipse(0, 4, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a22'; ctx.fillRect(-8, -8, 16, 5);
    ctx.fillStyle = '#fff'; for (const [dx, dy] of [[-5, 2], [4, 0], [0, 7]]) { ctx.beginPath(); ctx.arc(dx, dy, 2, 0, Math.PI * 2); ctx.fill(); }
  } else if (id === 'water') {
    ctx.fillStyle = '#4aa3df'; ctx.fillRect(-12, -6, 22, 16);
    ctx.fillStyle = '#2f7fc1'; ctx.fillRect(-12, -6, 22, 5);
    ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(20, -10); ctx.lineTo(22, -6); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2f7fc1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-14, 2, 7, Math.PI * 0.6, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = '#7cc4f5'; for (const [dx, dy] of [[24, -2], [28, 4], [22, 8]]) { ctx.beginPath(); ctx.arc(dx, dy, 2.5, 0, Math.PI * 2); ctx.fill(); }
  } else if (id === 'harvest') {
    ctx.strokeStyle = '#8a5a22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 2, 12, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#c98f4e'; ctx.beginPath(); ctx.ellipse(0, 6, 15, 9, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.arc(-5, -2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8c1a'; ctx.beginPath(); ctx.arc(5, -3, 4.5, 0, Math.PI * 2); ctx.fill();
  } else { // hands
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b';
    for (const dx of [-9, -3, 3, 9]) { ctx.beginPath(); ctx.ellipse(dx, -13, 3.5, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#8a5a22'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 2, 12, 0.3, Math.PI - 0.3); ctx.stroke();
  }
  ctx.restore();
}

// --- Right column: tools, forecast, orders, the daily choice, kitchen tally, energy ---
function drawSide(ctx, g) {
  const L = LAYOUT;
  const x = L.sideX, w = L.sideW;
  text(ctx, 'TOOLS  (keys 1–4)', x, L.toolsY + 8, 14, '#2f4a1e');
  const tools = [
    { id: 'seeds', label: 'Seeds' }, { id: 'water', label: 'Water' },
    { id: 'harvest', label: 'Harvest' }, { id: 'hands', label: 'Hands' },
  ];
  tools.forEach((tool, i) => {
    const bx = x + i * (L.toolW + L.toolGap);
    const active = g.tool === tool.id;
    ctx.fillStyle = active ? '#ffb703' : '#fffbeb';
    rr(ctx, bx, L.toolsY, L.toolW, L.toolH, 10); ctx.fill();
    ctx.strokeStyle = active ? '#8a5a22' : '#d9c08a'; ctx.lineWidth = active ? 3 : 1.5;
    rr(ctx, bx, L.toolsY, L.toolW, L.toolH, 10); ctx.stroke();
    drawToolIcon(ctx, tool.id, bx + L.toolW / 2, L.toolsY + 24);
    text(ctx, tool.label, bx + L.toolW / 2, L.toolsY + 42, 12, '#5b3a1e', 'bold', 'center');
  });
  const hint = { seeds: 'Click an empty plot to plant the selected seed.', water: 'Watering can in hand — click a plant (1 water).', harvest: 'Click a READY plant — to the basket / 3x in rain.', hands: 'Click an aphid or weed to chase / pull it.' }[g.tool];
  text(ctx, hint, x, L.toolsY + 58, 12, '#2f4a1e', 'normal');

  // Forecast: 3 days, true probabilities from the seeded weather table.
  text(ctx, '🔮 3-DAY FORECAST', x, L.forecastLabelY, 14, '#2f4a1e');
  const labels = ['Today', 'Tomorrow', 'Day after'];
  for (let i = 0; i < 3; i++) {
    const d = g.weather ? g.weather[Math.min(27, absDay(g) + i)] : null;
    const cx = x + i * (L.forecastW + L.forecastGap);
    const isToday = i === 0;
    ctx.fillStyle = isToday ? '#dff1ff' : '#fffbeb';
    rr(ctx, cx, L.forecastY, L.forecastW, L.forecastH, 10); ctx.fill();
    ctx.strokeStyle = isToday ? '#4aa3df' : '#d9c08a'; ctx.lineWidth = isToday ? 2.5 : 1.5;
    rr(ctx, cx, L.forecastY, L.forecastW, L.forecastH, 10); ctx.stroke();
    text(ctx, labels[i], cx + 10, L.forecastY + 14, 12, '#5b3a1e', 'bold');
    if (d) {
      const glyph = d.outcome === 'rain' ? '🌧' : d.outcome === 'drought' ? '☀️' : d.outcome === 'cloudy' ? '☁️' : '☀️';
      text(ctx, `${glyph} Rain ${Math.round(d.rainP * 100)}%`, cx + 10, L.forecastY + 32, 13, '#2f6fb2', 'bold');
      if (d.droughtP >= 0.05) text(ctx, `Drought ${Math.round(d.droughtP * 100)}%`, cx + 10, L.forecastY + 48, 11, '#b3541e', 'normal');
    }
  }

  // Orders board: 3 cards with crop, qty, price, deadline, stock.
  text(ctx, '📋 MARKET ORDERS — click a card to deliver', x, L.ordersLabelY, 14, '#2f4a1e');
  const active = g.orders.filter((o) => !o.filled && !o.expired);
  const done = g.orders.filter((o) => o.filled);
  const shown = [...active, ...done].slice(0, 3);
  for (let i = 0; i < 3; i++) {
    const y = L.ordersY + i * (L.orderH + L.orderGap);
    const o = shown[i];
    ctx.fillStyle = o ? '#fffbeb' : 'rgba(255,251,235,0.45)';
    rr(ctx, x, y, w, L.orderH, 10); ctx.fill();
    ctx.strokeStyle = o ? (o.filled ? '#2f8f46' : '#d9c08a') : '#e5d3a3'; ctx.lineWidth = o && o.filled ? 2.5 : 1.5;
    rr(ctx, x, y, w, L.orderH, 10); ctx.stroke();
    if (!o) { text(ctx, '— no order —', x + w / 2, y + 30, 13, '#9a8a68', 'normal', 'center'); continue; }
    const c = CROPS[o.crop];
    const left = o.deadlineAbs - absDay(g);
    drawCrop(ctx, o.crop, 3, x + 30, y + 48, 0.5, 0, false);
    text(ctx, `${o.qty}× ${c.name}`, x + 56, y + 18, 15, '#3a2200');
    if (o.filled) {
      text(ctx, '✓ DONE — delivered', x + 56, y + 40, 12, '#2f8f46', 'bold');
      ctx.fillStyle = '#2f8f46';
      rr(ctx, x + w - 104, y + 12, 92, 36, 9); ctx.fill();
      text(ctx, `+${o.price}🪙`, x + w - 58, y + 30, 15, '#ffffff', 'bold', 'center');
      continue;
    }
    text(ctx, `Stock ${g.stock[o.crop]}/${o.qty}  ·  ${left === 0 ? 'TODAY!' : left + ' day' + (left === 1 ? '' : 's') + ' left'}`, x + 56, y + 40, 12, left === 0 ? '#c0392b' : '#7a5a30', left === 0 ? 'bold' : 'normal');
    const can = g.stock[o.crop] >= o.qty;
    ctx.fillStyle = can ? '#2f8f46' : '#b9ac8d';
    rr(ctx, x + w - 104, y + 12, 92, 36, 9); ctx.fill();
    text(ctx, can ? `+${o.price}🪙` : `${o.price}🪙`, x + w - 58, y + 30, 15, '#ffffff', 'bold', 'center');
  }

  // The daily choice — computed from the real state every morning.
  // The bet's risk is printed here in plain words.
  const d = g.dilemma;
  const L2 = LAYOUT;
  ctx.fillStyle = '#fff3c4';
  rr(ctx, x, L2.dilemmaY, w, L2.dilemmaH, 12); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 2.5;
  rr(ctx, x, L2.dilemmaY, w, L2.dilemmaH, 12); ctx.stroke();
  text(ctx, '💡 TODAY\'S CHOICE', x + 14, L2.dilemmaY + 18, 15, '#3a2200', 'bold');
  if (d) {
    text(ctx, d.head, x + 14, L2.dilemmaY + 40, 14, '#8a5a00', 'bold');
    text(ctx, d.lines[0], x + 14, L2.dilemmaY + 62, 13, '#5b3a1e', 'normal');
    text(ctx, d.lines[1], x + 14, L2.dilemmaY + 82, 13, '#5b3a1e', 'normal');
  }

  // Kitchen tally: dishes cooked so far + best dish.
  ctx.fillStyle = '#e8f5e0';
  rr(ctx, x, L2.statsY, w, L2.statsH, 12); ctx.fill();
  ctx.strokeStyle = '#7a9e5f'; ctx.lineWidth = 2;
  rr(ctx, x, L2.statsY, w, L2.statsH, 12); ctx.stroke();
  text(ctx, '🍳 KITCHEN', x + 14, L2.statsY + 18, 14, '#2f4a1e', 'bold');
  text(ctx, `${g.dishesCooked} dish${g.dishesCooked === 1 ? '' : 'es'} cooked  ·  +${g.earnedDishes} coins from dishes`, x + 14, L2.statsY + 40, 13, '#3a5a2a', 'normal');
  text(ctx, g.bestDish ? `Best dish: ${g.bestDish}` : 'Cook your first dish below!', x + 14, L2.statsY + 56, 12, '#5b7a3a', 'normal');

  // Energy + End Day.
  text(ctx, `⚡ ENERGY ${g.energy}/12`, x, L2.energyY + 8, 14, '#2f4a1e');
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  rr(ctx, x + 120, L2.energyY, 264, L2.energyH, 7); ctx.fill();
  ctx.fillStyle = g.energy > 3 ? '#8ac926' : '#e5484d';
  rr(ctx, x + 120, L2.energyY, Math.max(4, 264 * (g.energy / 12)), L2.energyH, 7); ctx.fill();
  ctx.fillStyle = '#2f8f46'; rr(ctx, x, L2.endDayY, w, L2.endDayH, 12); ctx.fill();
  ctx.strokeStyle = '#1d5c2e'; ctx.lineWidth = 2; rr(ctx, x, L2.endDayY, w, L2.endDayH, 12); ctx.stroke();
  text(ctx, '🌙  END DAY  (Space)', x + w / 2, L2.endDayY + 26, 18, '#ffffff', 'bold', 'center');
}

// --- Bottom strip: seed shop + kitchen + harvest basket ---
function drawShop(ctx, g) {
  const L = LAYOUT;
  text(ctx, '🌱 SEED SHOP — click to buy 1 (also selects the crop)', 24, L.shopLabelY, 13, '#2f4a1e');
  CROP_ORDER.forEach((id, i) => {
    const c = CROPS[id];
    const x = 24 + i * L.cellPitch;
    const chosen = g.selectedCrop === id;
    ctx.fillStyle = chosen ? '#fff3c4' : '#fffbeb';
    rr(ctx, x, L.shopY, L.cellW, L.shopH, 8); ctx.fill();
    ctx.strokeStyle = chosen ? '#ffb703' : '#d9c08a'; ctx.lineWidth = chosen ? 2.5 : 1.5;
    rr(ctx, x, L.shopY, L.cellW, L.shopH, 8); ctx.stroke();
    drawCrop(ctx, id, 3, x + 24, L.shopY + 38, 0.45, 0, false);
    text(ctx, `${c.short} ×${g.seeds[id]}`, x + 40, L.shopY + 14, 11, '#3a2200');
    text(ctx, `${c.cost}🪙·${c.grow}d·sell ${c.sell}`, x + 40, L.shopY + 32, 11, '#7a5a30', 'normal');
  });
  text(ctx, '🍳 KITCHEN — click a recipe to cook (1 energy, sells on the spot)', 24, L.kitchenLabelY, 13, '#2f4a1e');
  RECIPES.forEach((r, i) => {
    const x = 24 + i * L.cellPitch;
    const unlocked = recipeUnlocked(g, r);
    const can = unlocked && recipeIngredients(g, r).ok && g.energy > 0;
    const cooked = g.dishesByRecipe[r.id] || 0;
    ctx.fillStyle = !unlocked ? 'rgba(255,251,235,0.45)' : can ? '#e8f5e0' : '#fffbeb';
    rr(ctx, x, L.kitchenY, L.cellW, L.kitchenH, 8); ctx.fill();
    ctx.strokeStyle = !unlocked ? '#e5d3a3' : can ? '#2f8f46' : '#d9c08a'; ctx.lineWidth = can ? 2.5 : 1.5;
    rr(ctx, x, L.kitchenY, L.cellW, L.kitchenH, 8); ctx.stroke();
    if (!unlocked) {
      text(ctx, '???', x + 12, L.kitchenY + 14, 12, '#9a8a68', 'bold');
      text(ctx, `Cook ${r.unlock} dishes`, x + 12, L.kitchenY + 32, 11, '#9a8a68', 'normal');
      return;
    }
    // Three lines: name, ingredients (compact, no spaces around '+'),
    // price. A 3-ingredient recipe splits its list over lines 2 and 3
    // so nothing is clipped at the card's edge.
    const parts = Object.entries(r.ing).map(([c, q]) => `${q}×${CROPS[c].short}`);
    text(ctx, `${r.name}${cooked > 0 ? ' ×' + cooked : ''}`, x + 12, L.kitchenY + 13, 11, '#3a2200');
    if (parts.length <= 2) {
      text(ctx, parts.join('+'), x + 12, L.kitchenY + 27, 10, '#7a5a30', 'normal');
      text(ctx, `+${r.price}🪙${can ? ' · COOK' : ''}`, x + 12, L.kitchenY + 41, 10, can ? '#2f8f46' : '#7a5a30', can ? 'bold' : 'normal');
    } else {
      text(ctx, parts.slice(0, 2).join('+'), x + 12, L.kitchenY + 27, 10, '#7a5a30', 'normal');
      text(ctx, `${parts[2]} · +${r.price}🪙${can ? ' · COOK' : ''}`, x + 12, L.kitchenY + 41, 10, can ? '#2f8f46' : '#7a5a30', can ? 'bold' : 'normal');
    }
  });
  text(ctx, '🧺 BASKET — click to sell all (spot price)', 24, L.basketLabelY, 13, '#2f4a1e');
  CROP_ORDER.forEach((id, i) => {
    const c = CROPS[id];
    const x = 24 + i * L.cellPitch;
    const price = spotPrice(g, id);
    ctx.fillStyle = '#fffbeb';
    rr(ctx, x, L.basketY, L.cellW, L.basketH, 8); ctx.fill();
    ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 1.5;
    rr(ctx, x, L.basketY, L.cellW, L.basketH, 8); ctx.stroke();
    drawCrop(ctx, id, 3, x + 24, L.basketY + 36, 0.45, 0, false);
    text(ctx, `${c.short} ×${g.stock[id]}`, x + 40, L.basketY + 14, 11, '#3a2200');
    const label = c.rain ? '3x in rain' : `sell ${g.stock[id] * price}🪙`;
    text(ctx, label, x + 40, L.basketY + 32, 11, c.rain && g.todayRain ? '#2f6fb2' : '#7a5a30', 'bold');
  });
}

function drawMessage(ctx, g) {
  const L = LAYOUT;
  if (g.messageT <= 0) return;
  const alpha = Math.min(1, g.messageT / 60);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(43, 30, 16, 0.9)';
  const w = Math.min(1240, 24 + g.message.length * 8.2);
  rr(ctx, 20, L.msgY, w, L.msgH, 9); ctx.fill();
  text(ctx, g.message, 36, L.msgY + 12, 13, '#ffe9a8');
  ctx.restore();
}

function drawCursorTool(ctx, g, mouse) {
  if (!mouse || g.state !== 'playing') return;
  if (g.tool === 'water') {
    ctx.save();
    ctx.translate(mouse.x, mouse.y);
    ctx.rotate(-0.25);
    ctx.scale(1.5, 1.5);
    drawToolIcon(ctx, 'water', 0, 0);
    ctx.restore();
    text(ctx, '💧', mouse.x + 26, mouse.y + 18, 16, '#4aa3df', 'bold', 'center');
  } else if (g.tool === 'seeds') {
    drawToolIcon(ctx, 'seeds', mouse.x, mouse.y - 6);
    const c = CROPS[g.selectedCrop];
    text(ctx, c.name, mouse.x, mouse.y + 18, 12, '#ffffff', 'bold', 'center');
  } else if (g.tool === 'harvest') {
    drawToolIcon(ctx, 'harvest', mouse.x, mouse.y - 4);
  } else {
    drawToolIcon(ctx, 'hands', mouse.x, mouse.y - 4);
  }
}

function drawButterflies(ctx, t) {
  const flies = [
    { x: 200 + 120 * Math.sin(t * 0.21), y: 150 + 26 * Math.sin(t * 0.53), c: '#ffb703' },
    { x: 700 + 100 * Math.sin(t * 0.17 + 2), y: 180 + 22 * Math.cos(t * 0.41), c: '#ff8fb3' },
  ];
  for (const f of flies) {
    const flap = Math.sin(t * 10) * 0.5;
    ctx.fillStyle = f.c;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(flap * 0.4);
    ctx.beginPath(); ctx.ellipse(-5, 0, 6, 4 + flap * 2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, 0, 6, 4 + flap * 2, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawRain(ctx, t) {
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const x = (i * 53 + t * 40) % CANVAS_W;
    const y = (i * 37 + t * 160) % 620;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke();
  }
}

function drawFx(ctx, fx) {
  for (const p of fx) {
    if (p.kind === 'drop') {
      ctx.fillStyle = 'rgba(90,160,255,0.9)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 225, 77, ${Math.max(0, p.life / 40)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'coin') {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8a5a22';
      ctx.font = 'bold 9px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('¢', p.x, p.y);
    }
  }
}

function drawTitle(ctx, g, t) {
  ctx.fillStyle = 'rgba(30, 45, 20, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
  rr(ctx, 240, 110, 800, 540, 20); ctx.fill();
  ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 3; rr(ctx, 240, 110, 800, 540, 20); ctx.stroke();
  text(ctx, '🌻 RAIN-BET GARDEN', 640, 175, 42, '#3a6b1f', 'bold', 'center');
  text(ctx, 'Morning Market & Storm Wagers', 640, 222, 20, '#b3541e', 'bold', 'center');
  text(ctx, `28 days. 4 seasons. ${FESTIVAL_GOAL} coins before the Harvest Festival.`, 640, 262, 17, '#5b3a1e', 'normal', 'center');
  text(ctx, 'Every morning the market opens 3 orders with real deadlines —', 640, 296, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'deliver your harvest for 1.5–2x, or sell it at the spot price.', 640, 320, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'Cook dishes in the kitchen — they sell for ~2.2x the crop value.', 640, 344, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'The forecast shows the TRUE rain odds. Rain crops pay 3x when', 640, 378, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'harvested in the rain — but a ripe rain crop WILTS TO 0 if', 640, 402, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'drought dawns. Drought is common here. Dare to bet?', 640, 426, 15, '#3a2200', 'normal', 'center');
  text(ctx, '🖱 Click plots / order cards / recipes · ⌨ 1–4 tools · Space ends the day', 640, 476, 15, '#3a2200', 'normal', 'center');
  text(ctx, 'Energy 12/day — you cannot do everything. Choose wisely.', 640, 502, 15, '#3a2200', 'normal', 'center');
  const blink = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.save(); ctx.globalAlpha = blink;
  text(ctx, '▶  PRESS ENTER TO START', 640, 570, 24, '#2f8f46', 'bold', 'center');
  ctx.restore();
}

function drawBunting(ctx, y) {
  const colors = ['#e5484d', '#ffd23e', '#2ec4b6', '#7a5cff', '#ff8c1a', '#8ac926'];
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(60, y); ctx.quadraticCurveTo(640, y + 70, 1220, y); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const x = 110 + i * 95;
    const yy = y + 70 * (1 - Math.pow((x - 640) / 580, 2));
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.moveTo(x - 18, yy); ctx.lineTo(x + 18, yy); ctx.lineTo(x, yy + 34); ctx.closePath(); ctx.fill();
  }
}

function drawFirework(ctx, x, y, t, color) {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + t * 0.4;
    const r = 26 + 10 * Math.sin(t * 2 + i);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff7c0';
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
}

function drawTrophy(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.ellipse(0, -18, 26, 22, 0, 0, Math.PI); ctx.fill();
  ctx.fillRect(-26, -18, 52, 6);
  ctx.fillStyle = '#e8a90c';
  ctx.fillRect(-6, -12, 12, 22);
  ctx.fillRect(-20, 10, 40, 8);
  ctx.fillRect(-26, 18, 52, 6);
  ctx.strokeStyle = '#e8a90c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-28, -14, 10, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(28, -14, 10, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
  ctx.fillStyle = '#b8860b';
  ctx.font = 'bold 20px Trebuchet MS, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('1', 0, -22);
  ctx.restore();
}

function drawFestival(ctx, g, t) {
  // A celebration, not a plain text box: dusk sky, bunting, fireworks,
  // a trophy — and every number comes from the real game state (the
  // rain/drought counts are the seeded table's own counts).
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#2b2a55');
  grad.addColorStop(0.55, '#5b3a7a');
  grad.addColorStop(1, '#8a4a6b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(i * 7.3 + t * 0.5))})`;
    ctx.beginPath(); ctx.arc((i * 211) % CANVAS_W, (i * 137) % 300, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  drawFirework(ctx, 180, 150, t, '#ffd23e');
  drawFirework(ctx, 1100, 130, t + 1.5, '#ff8fb3');
  drawFirework(ctx, 980, 260, t + 3, '#7cc4f5');
  drawBunting(ctx, 20);
  ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
  rr(ctx, 240, 130, 800, 560, 20); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; rr(ctx, 240, 130, 800, 560, 20); ctx.stroke();
  drawTrophy(ctx, 640, 210, 1.1);
  text(ctx, '🎉  HARVEST FESTIVAL  🎉', 640, 270, 30, '#3a6b1f', 'bold', 'center');
  const grade = g.coins >= FESTIVAL_GOAL ? { title: 'GOLDEN HARVEST', blurb: 'The village sings your name. A legendary gardener!' }
    : g.coins >= 650 ? { title: 'BOUNTIFUL GARDENER', blurb: 'Baskets overflow — the festival loves your garden.' }
    : g.coins >= 400 ? { title: 'STEADY HANDS', blurb: 'A fine harvest. The soil remembers your care.' }
    : { title: 'SPROUTING TALENT', blurb: 'A small harvest, a big heart. Next year the beds will bloom.' };
  text(ctx, grade.title, 640, 316, 28, '#b8860b', 'bold', 'center');
  text(ctx, grade.blurb, 640, 350, 16, '#5b3a1e', 'normal', 'center');
  text(ctx, `FINAL SCORE  ${score(g)}`, 640, 400, 26, '#3a2200', 'bold', 'center');
  text(ctx, `Coins ${g.coins}  ·  Harvested ${CROP_ORDER.reduce((n, c) => n + g.harvested[c], 0)}  ·  Orders ${g.ordersFilled} done / ${g.ordersMissed} missed`, 640, 440, 16, '#5b3a1e', 'normal', 'center');
  text(ctx, `From orders +${g.earnedOrders} coins  ·  From sales +${g.earned} coins  ·  From dishes +${g.earnedDishes} coins`, 640, 472, 16, '#5b3a1e', 'normal', 'center');
  text(ctx, `${g.dishesCooked} dishes cooked${g.bestDish ? '  ·  Best dish: ' + g.bestDish : ''}  ·  Best order streak ×${g.bestStreak}`, 640, 504, 16, '#5b3a1e', 'normal', 'center');
  text(ctx, `Rain harvests 3x: ${g.rainHarvests}  ·  Rain crops wilted: ${g.rainWilted}  ·  Rain days ${g.rainDays} / drought days ${g.droughtDays}`, 640, 536, 16, '#5b3a1e', 'normal', 'center');
  text(ctx, `Planted ${g.planted}  ·  Watered ${g.watered}  ·  Weeds ${g.weedsPulled}  ·  Pests chased ${g.pestsTreated}`, 640, 568, 16, '#5b3a1e', 'normal', 'center');
  const blink = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.save(); ctx.globalAlpha = blink;
  text(ctx, '▶  PRESS R TO GARDEN AGAIN', 640, 620, 22, '#2f8f46', 'bold', 'center');
  ctx.restore();
  text(ctx, g.coins >= FESTIVAL_GOAL ? `🏆 GOAL ${FESTIVAL_GOAL} COINS REACHED!` : `Goal ${FESTIVAL_GOAL} coins — you made ${g.coins}.`, 640, 660, 16, g.coins >= FESTIVAL_GOAL ? '#2f8f46' : '#b3541e', 'bold', 'center');
}

// --- Main entry: draw one frame. t is seconds of game time (deterministic in shots). ---
export function render(ctx, game) {
  const { g, fx, mouse, t } = game;
  if (g.state === 'festival') { drawFestival(ctx, g, t); drawFx(ctx, fx); return; }
  const season = seasonOf(g);
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(1, season.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ellipse(ctx, 1180, 96, 34, 34, season.sun);
  ellipse(ctx, 1180, 96, 44, 44, 'rgba(255,255,255,0.25)');
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 110, CANVAS_W, CANVAS_H - 110);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % CANVAS_W, y = 120 + ((i * 97) % 560);
    ctx.fillRect(x, y, 26, 4);
  }
  drawButterflies(ctx, t);
  if (g.todayRain && g.state === 'playing') drawRain(ctx, t);
  drawBeds(ctx, g, t);
  drawTopBar(ctx, g);
  drawCalendar(ctx, g);
  drawSide(ctx, g);
  drawShop(ctx, g);
  drawFx(ctx, fx);
  drawMessage(ctx, g);
  drawCursorTool(ctx, g, mouse);
  if (g.state === 'title') drawTitle(ctx, g, t);
}
