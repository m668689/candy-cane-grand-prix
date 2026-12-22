// All drawing: a pre-rendered static circuit (snow, candy-cane
// curbs, gingerbread houses, pines, lamp strings) plus the dynamic
// layer — gift boxes, karts, snowballs, particles, HUD and screens.
// Pure canvas 2D, every shape procedural, no image assets.

import { LAPS, TRACK_WIDTH, VIEW_H, VIEW_W, formatTime, ordinal } from './config.js';
import { hash01 } from './random.js';
import {
  BOOST_PADS, HALF_WIDTH, HOUSES, ICE_PATCHES, POND, SAMPLES, SNOWMEN,
  TRACK_LENGTH, TREES, gridSlot, pointAt,
} from './track.js';

export const TITLE_BUTTON = { x: 490, y: 586, w: 300, h: 58 };
export const RESULTS_BUTTON = { x: 505, y: 688, w: 270, h: 52 };
export const RESUME_BUTTON = { x: 505, y: 420, w: 270, h: 52 };
export const RESTART_BUTTON = { x: 505, y: 486, w: 270, h: 52 };

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const DISPLAY = '"Arial Black", Arial, sans-serif';
const BULB_COLORS = ['#ff5d5d', '#ffd93b', '#5dd66f', '#5db9ff', '#ff8fb3'];

let staticLayer = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', font = FONT, weight = 'bold') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function centrelinePath(ctx, lane = 0) {
  ctx.beginPath();
  for (let i = 0; i < SAMPLES.length; i += 2) {
    const p = pointAt(SAMPLES[i].s, lane);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

// --- Static circuit ---------------------------------------------------

function drawSnowGround(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#e8f2fb');
  grad.addColorStop(0.55, '#d7e8f6');
  grad.addColorStop(1, '#c3dcee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Soft drifts and sparkle, placed by hash so they never move.
  for (let i = 0; i < 90; i++) {
    const x = hash01(i * 3 + 1) * VIEW_W;
    const y = 60 + hash01(i * 3 + 2) * (VIEW_H - 110);
    const r = 18 + hash01(i * 3 + 3) * 46;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 130; i++) {
    const x = hash01(i * 7 + 11) * VIEW_W;
    const y = 64 + hash01(i * 7 + 12) * (VIEW_H - 120);
    const r = 2 + hash01(i * 7 + 13) * 2.6;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
  }
  // Frozen pond in the infield.
  ctx.save();
  ctx.translate(POND.x, POND.y);
  const pondGrad = ctx.createRadialGradient(-30, -14, 8, 0, 0, POND.rx);
  pondGrad.addColorStop(0, '#cdeffb');
  pondGrad.addColorStop(1, '#8fd0ee');
  ctx.fillStyle = pondGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, POND.rx, POND.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const a = hash01(i * 13 + 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 7);
    ctx.lineTo(Math.cos(a) * POND.rx * 0.78, Math.sin(a) * POND.ry * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTrackSurface(ctx) {
  // Candy-cane curbs: alternating red and white segments wider than
  // the asphalt, so the edge reads from across the room.
  ctx.lineCap = 'round';
  for (let i = 0; i < SAMPLES.length; i += 3) {
    const a = SAMPLES[i];
    const b = SAMPLES[(i + 3) % SAMPLES.length];
    ctx.strokeStyle = Math.floor(i / 3) % 2 === 0 ? '#d93a4a' : '#fff6f0';
    ctx.lineWidth = TRACK_WIDTH + 17;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Asphalt with a soft centre sheen.
  centrelinePath(ctx);
  ctx.strokeStyle = '#39415a';
  ctx.lineWidth = TRACK_WIDTH;
  ctx.stroke();
  centrelinePath(ctx);
  ctx.strokeStyle = '#454f6b';
  ctx.lineWidth = TRACK_WIDTH - 22;
  ctx.stroke();
  // Edge lines.
  for (const lane of [-HALF_WIDTH + 4, HALF_WIDTH - 4]) {
    centrelinePath(ctx, lane);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  // Centre dashes.
  centrelinePath(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 4;
  ctx.setLineDash([16, 24]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawIceAndPads(ctx) {
  for (const ice of ICE_PATCHES) {
    ctx.save();
    ctx.translate(ice.x, ice.y);
    ctx.rotate(ice.rot);
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, ice.rx);
    g.addColorStop(0, 'rgba(196,240,255,0.92)');
    g.addColorStop(1, 'rgba(130,205,245,0.55)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, ice.rx, ice.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = hash01(i * 17 + ice.x) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * ice.rx * 0.8, Math.sin(a) * ice.ry * 0.8);
      ctx.stroke();
    }
    // Keep the label upright whichever way the patch runs.
    if (Math.cos(ice.rot) < 0) ctx.rotate(Math.PI);
    text(ctx, 'ICE', 0, 0, 15, 'rgba(30,90,140,0.75)', 'center', DISPLAY);
    ctx.restore();
  }
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.shadowColor = '#ffb03b';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ff8a2a';
    roundRect(ctx, -30, -21, 60, 42, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9b0';
    for (const off of [-16, 2]) {
      ctx.beginPath();
      ctx.moveTo(off, -13);
      ctx.lineTo(off + 15, 0);
      ctx.lineTo(off, 13);
      ctx.lineTo(off + 7, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartAndGrid(ctx) {
  // Chequered start/finish line across the full width.
  const start = pointAt(0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const cols = 8;
  const cellW = TRACK_WIDTH / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#14161f' : '#ffffff';
      ctx.fillRect(-11 + r * 11, -HALF_WIDTH + c * cellW, 11, cellW);
    }
  }
  ctx.restore();
  // Grid slots behind the line, numbered.
  for (let slot = 0; slot < 8; slot++) {
    const g = gridSlot(slot);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    roundRect(ctx, -24, -17, 48, 34, 6);
    ctx.stroke();
    ctx.restore();
    text(ctx, String(slot + 1), g.x - Math.cos(g.angle) * 34, g.y - Math.sin(g.angle) * 34,
      15, 'rgba(255,255,255,0.95)', 'center', DISPLAY);
  }
}

function drawStartSign(ctx) {
  // Infield sign so the finish reads even at thumbnail size. Drawn
  // after the scenery so no pine can hide it.
  const sign = pointAt(6, -82);
  ctx.save();
  ctx.translate(sign.x, sign.y);
  ctx.fillStyle = 'rgba(20,26,44,0.55)';
  roundRect(ctx, -86, -17, 172, 38, 9);
  ctx.fill();
  ctx.fillStyle = '#c22f42';
  roundRect(ctx, -90, -21, 172, 38, 9);
  ctx.fill();
  ctx.strokeStyle = '#fff6f0';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'START · FINISH', -4, -2, 19, '#ffffff', 'center', DISPLAY);
  ctx.restore();
}

function drawHouse(ctx, house) {
  const { x, y, w, h } = house;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(70,100,140,0.25)';
  ctx.beginPath();
  ctx.ellipse(4, h / 2 + 6, w * 0.58, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Gingerbread walls with icing trim.
  ctx.fillStyle = house.wall;
  roundRect(ctx, -w / 2, -h / 2 + 12, w, h - 12, 5);
  ctx.fill();
  ctx.strokeStyle = '#fff6f0';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Roof with a snow cap.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 10, -h / 2 + 16);
  ctx.lineTo(0, -h / 2 - 26);
  ctx.lineTo(w / 2 + 10, -h / 2 + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 10, -h / 2 + 16);
  ctx.lineTo(0, -h / 2 - 26);
  ctx.lineTo(w / 2 + 10, -h / 2 + 16);
  ctx.lineTo(w / 2 - 6, -h / 2 + 16);
  ctx.lineTo(0, -h / 2 - 14);
  ctx.lineTo(-w / 2 + 6, -h / 2 + 16);
  ctx.closePath();
  ctx.fill();
  // Chimney with smoke puffs.
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(w / 4, -h / 2 - 22, 13, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(w / 4 + 7 + i * 7, -h / 2 - 30 - i * 10, 6 + i * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warm windows and a candy door.
  ctx.fillStyle = '#ffd93b';
  for (const wx of [-w / 3, w / 3]) {
    roundRect(ctx, wx - 10, -6, 20, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#fff6f0';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx, -6); ctx.lineTo(wx, 16);
    ctx.moveTo(wx - 10, 5); ctx.lineTo(wx + 10, 5);
    ctx.stroke();
  }
  ctx.fillStyle = '#c22f42';
  roundRect(ctx, -11, h / 2 - 34, 22, 34, 9);
  ctx.fill();
  ctx.strokeStyle = '#fff6f0';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath();
  ctx.arc(6, h / 2 - 17, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTree(ctx, tree, seed) {
  const { x, y, r } = tree;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(70,100,140,0.25)';
  ctx.beginPath();
  ctx.ellipse(3, r * 0.92, r * 0.85, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(-3.5, r * 0.55, 7, r * 0.42);
  const tiers = [
    { w: r, top: -r * 0.15, base: r * 0.78 },
    { w: r * 0.78, top: -r * 0.72, base: r * 0.34 },
    { w: r * 0.52, top: -r * 1.28, base: -r * 0.12 },
  ];
  tiers.forEach((tier, ti) => {
    ctx.fillStyle = ['#1f6b45', '#278355', '#2f9e63'][ti];
    ctx.beginPath();
    ctx.moveTo(-tier.w, tier.base);
    ctx.lineTo(0, tier.top);
    ctx.lineTo(tier.w, tier.base);
    ctx.closePath();
    ctx.fill();
    // Snow dusting along the tier edge.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-tier.w * 0.82, tier.base - 2);
    ctx.lineTo(0, tier.top + (tier.base - tier.top) * 0.22);
    ctx.lineTo(tier.w * 0.82, tier.base - 2);
    ctx.stroke();
  });
  // Baubles and a star.
  for (let i = 0; i < 7; i++) {
    const bx = (hash01(seed * 31 + i * 7) - 0.5) * r * 1.25;
    const by = -r * 0.95 + hash01(seed * 31 + i * 7 + 3) * r * 1.55;
    ctx.fillStyle = BULB_COLORS[i % BULB_COLORS.length];
    ctx.beginPath();
    ctx.arc(bx, by, 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? 7 : 3;
    const px = Math.cos(a) * rr;
    const py = -r * 1.34 + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowman(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(70,100,140,0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 20, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#b9d4ea';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 10, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -10, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#22242e';
  ctx.beginPath(); ctx.arc(-3.6, -13, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.6, -13, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(11, -8); ctx.lineTo(0, -6.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c22f42';
  roundRect(ctx, -9, -3.4, 18, 5.4, 2.6);
  ctx.fill();
  ctx.fillRect(4, 1, 5.4, 13);
  ctx.fillStyle = '#22242e';
  ctx.beginPath(); ctx.arc(0, 7, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 14, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function lampPositions() {
  const lamps = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const s = (i / count) * TRACK_LENGTH;
    // Pick the side away from the infield so strings frame the track.
    const inner = pointAt(s, -70);
    const outer = pointAt(s, 70);
    const dInner = Math.hypot(inner.x - 640, inner.y - 400);
    const dOuter = Math.hypot(outer.x - 640, outer.y - 400);
    const p = dOuter > dInner ? outer : inner;
    lamps.push({ x: p.x, y: p.y });
  }
  return lamps;
}

function drawLamps(ctx) {
  const lamps = lampPositions();
  // Sagging strings of coloured bulbs between neighbouring lamps.
  for (let i = 0; i < lamps.length; i++) {
    const a = lamps[i];
    const b = lamps[(i + 1) % lamps.length];
    if (Math.hypot(b.x - a.x, b.y - a.y) > 330) continue;
    ctx.strokeStyle = 'rgba(40,60,90,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 26);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, b.x, b.y - 26);
    ctx.stroke();
    for (let j = 1; j < 9; j++) {
      const t = j / 9;
      const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * ((a.x + b.x) / 2) + t * t * b.x;
      const y = (1 - t) * (1 - t) * (a.y - 26) + 2 * (1 - t) * t * ((a.y + b.y) / 2 - 8) + t * t * (b.y - 26);
      ctx.fillStyle = BULB_COLORS[(i * 9 + j) % BULB_COLORS.length];
      ctx.beginPath();
      ctx.arc(x, y + 3, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(x - 1, y + 2, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const lamp of lamps) {
    ctx.fillStyle = '#2c3a52';
    ctx.fillRect(lamp.x - 2, lamp.y - 26, 4, 28);
    const glow = ctx.createRadialGradient(lamp.x, lamp.y - 30, 2, lamp.x, lamp.y - 30, 22);
    glow.addColorStop(0, 'rgba(255,224,140,0.95)');
    glow.addColorStop(1, 'rgba(255,224,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y - 30, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y - 30, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c3a52';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function buildStaticLayer() {
  const layer = document.createElement('canvas');
  layer.width = VIEW_W;
  layer.height = VIEW_H;
  const ctx = layer.getContext('2d');
  drawSnowGround(ctx);
  drawTrackSurface(ctx);
  drawIceAndPads(ctx);
  drawStartAndGrid(ctx);
  for (const house of HOUSES) drawHouse(ctx, house);
  TREES.forEach((tree, i) => drawTree(ctx, tree, i + 1));
  for (const s of SNOWMEN) drawSnowman(ctx, s);
  drawLamps(ctx);
  drawStartSign(ctx);
  return layer;
}

// --- Dynamic pieces ---------------------------------------------------

function drawGiftBox(ctx, box, time, index) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.2 + index * 1.7) * 3;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(20,26,44,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 17 - bob, 17, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const pulse = 0.55 + 0.3 * Math.sin(time * 4 + index);
  ctx.strokeStyle = `rgba(255,217,59,${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.stroke();
  // Gift box with ribbon and a big question mark: the pickup read.
  ctx.fillStyle = '#ff5d8f';
  roundRect(ctx, -15, -15, 30, 30, 5);
  ctx.fill();
  ctx.strokeStyle = '#fff6f0';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd93b';
  ctx.fillRect(-3.4, -15, 6.8, 30);
  ctx.fillRect(-15, -3.4, 30, 6.8);
  ctx.strokeStyle = '#ffd93b';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-6, -18, 5.4, 0, Math.PI * 2);
  ctx.arc(6, -18, 5.4, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, '?', 0, 1.5, 21, '#ffffff', 'center', DISPLAY);
  ctx.restore();
}

export function drawKart(ctx, kart, time, scale = 1) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.scale(scale, scale);
  // Shadow.
  ctx.fillStyle = 'rgba(20,26,44,0.32)';
  ctx.beginPath();
  ctx.ellipse(2.5, 5, 21, 12.5, kart.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(kart.angle);
  // Boost flame.
  if (kart.boostTimer > 0) {
    const flicker = 16 + Math.sin(time * 46 + kart.index * 3) * 6;
    const flame = ctx.createLinearGradient(-18, 0, -18 - flicker - 14, 0);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.45, '#ffb03b');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-17, -6.5);
    ctx.lineTo(-18 - flicker - 14, 0);
    ctx.lineTo(-17, 6.5);
    ctx.closePath();
    ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#191c26';
  for (const [wx, wy] of [[11, -13.5], [11, 13.5], [-12, -14], [-12, 14]]) {
    roundRect(ctx, wx - 6, wy - 3.6, 12, 7.2, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#e8ecf4';
  for (const [wx, wy] of [[11, -13.5], [11, 13.5], [-12, -14], [-12, 14]]) {
    ctx.beginPath();
    ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: tapered nose, side pods, rear wing.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(21, 0);
  ctx.quadraticCurveTo(20, -9, 9, -11);
  ctx.lineTo(-9, -12.5);
  ctx.quadraticCurveTo(-18, -12, -18, -6);
  ctx.lineTo(-18, 6);
  ctx.quadraticCurveTo(-18, 12, -9, 12.5);
  ctx.lineTo(9, 11);
  ctx.quadraticCurveTo(20, 9, 21, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,44,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose stripe and side pods.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(20.5, 0);
  ctx.quadraticCurveTo(15, -4.6, 6, -5);
  ctx.lineTo(6, 5);
  ctx.quadraticCurveTo(15, 4.6, 20.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,26,44,0.28)';
  roundRect(ctx, -7, -13.4, 15, 5, 2.4);
  ctx.fill();
  roundRect(ctx, -7, 8.4, 15, 5, 2.4);
  ctx.fill();
  // Seat and driver.
  ctx.fillStyle = '#232839';
  roundRect(ctx, -13, -8, 15, 16, 5);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.ellipse(-3.5, 0, 7.6, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Helmet with stripe and visor.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(-2.5, 0, 6.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,44,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = kart.color;
  ctx.fillRect(-9.1, -2.1, 13.2, 4.2);
  ctx.fillStyle = '#232839';
  ctx.beginPath();
  ctx.ellipse(2.6, 0, 3, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Steering wheel.
  ctx.strokeStyle = '#191c26';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(6.5, 0, 4.4, 0, Math.PI * 2);
  ctx.stroke();
  // Rear wing on struts.
  ctx.fillStyle = '#232839';
  ctx.fillRect(-19.5, -6, 3, 3.4);
  ctx.fillRect(-19.5, 2.6, 3, 3.4);
  ctx.fillStyle = kart.color;
  roundRect(ctx, -23, -13, 6.5, 26, 2.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,44,0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // Shield bubble and spin stars ride above the kart, unrotated.
  if (kart.shieldTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(120,220,255,0.22)';
    ctx.strokeStyle = 'rgba(160,235,255,0.95)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 27 + Math.sin(time * 5) * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-10, -13, 7, 4, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (kart.spinTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 24);
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + (i * Math.PI * 2) / 3;
      text(ctx, '★', Math.cos(a) * 15, Math.sin(a) * 5, 15, '#ffd93b');
    }
    ctx.restore();
  }
}

function drawNameTags(ctx, race, time) {
  for (const kart of race.karts) {
    const label = kart.isPlayer ? '▼ YOU' : kart.name;
    const bob = kart.isPlayer ? Math.sin(time * 5) * 2.4 : 0;
    ctx.font = `bold ${kart.isPlayer ? 14 : 11}px ${FONT}`;
    const w = ctx.measureText(label).width + 14;
    const x = kart.x;
    const y = kart.y - 34 + bob;
    ctx.fillStyle = kart.isPlayer ? 'rgba(194,47,66,0.94)' : 'rgba(20,26,44,0.72)';
    roundRect(ctx, x - w / 2, y - 10, w, 20, 9);
    ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(x - w / 2 + 9, y, 4, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, label, x + 5, y + 0.5, kart.isPlayer ? 14 : 11, '#ffffff');
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSnowballs(ctx, race) {
  for (const ball of race.snowballs) {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.fillStyle = 'rgba(20,26,44,0.28)';
    ctx.beginPath();
    ctx.ellipse(2, 7, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(-3, -3, 1.5, 0, 0, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#bfe0f2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fc3e2';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }
}

// --- HUD --------------------------------------------------------------

function drawItemIcon(ctx, item, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'star') {
    ctx.fillStyle = '#ffd93b';
    ctx.strokeStyle = '#d99a16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? size : size * 0.46;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (item === 'snowball') {
    const g = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 2, 0, 0, size);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#a9d4ee');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fc3e2';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (item === 'shield') {
    ctx.fillStyle = 'rgba(120,220,255,0.35)';
    ctx.strokeStyle = '#a0ebff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.36, -size * 0.42, size * 0.3, size * 0.17, -0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, race, muted) {
  const player = race.player;
  // Top bar.
  ctx.fillStyle = 'rgba(16,22,40,0.93)';
  ctx.fillRect(0, 0, VIEW_W, 58);
  ctx.fillStyle = '#ffd93b';
  ctx.fillRect(0, 58, VIEW_W, 3);

  text(ctx, `POS ${player.position}/8`, 108, 30, 31, '#ffffff', 'center', DISPLAY);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(212, 12, 2, 34);
  text(ctx, `LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 292, 30, 31, '#ffd93b', 'center', DISPLAY);
  ctx.fillRect(374, 12, 2, 34);

  const lapTime = race.phase === 'racing' ? race.time - player.lapStart : 0;
  text(ctx, `TIME ${formatTime(race.time)}`, 478, 20, 17, '#ffffff');
  text(ctx, `LAP ${formatTime(lapTime)}   BEST ${formatTime(player.bestLap ?? NaN)}`,
    478, 42, 14.5, '#bcd6f2');

  text(ctx, 'CANDY CANE GRAND PRIX', 706, 21, 16.5, '#ff8fb3', 'center', DISPLAY);
  text(ctx, muted ? 'M unmute · P pause · R restart' : 'SPACE item · SHIFT drift · P pause',
    706, 42, 13.5, '#bcd6f2');

  // Item slot.
  const slotX = 922;
  ctx.fillStyle = player.item ? 'rgba(255,217,59,0.18)' : 'rgba(255,255,255,0.08)';
  roundRect(ctx, slotX, 7, 196, 44, 10);
  ctx.fill();
  ctx.strokeStyle = player.item ? '#ffd93b' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  if (player.item) {
    drawItemIcon(ctx, player.item, slotX + 30, 29, 16);
    const names = { star: 'STAR BOOST', snowball: 'SNOWBALL', shield: 'SHIELD' };
    text(ctx, names[player.item], slotX + 118, 21, 16, '#ffffff');
    text(ctx, 'SPACE to use', slotX + 118, 40, 12.5, '#ffd93b');
  } else {
    text(ctx, 'ITEM —', slotX + 98, 21, 16, '#8fa8c8');
    text(ctx, 'grab a gift box!', slotX + 98, 40, 12.5, '#8fa8c8');
  }

  const kmh = Math.round(Math.abs(player.forwardSpeed) * 0.55);
  text(ctx, `${kmh}`, 1186, 24, 27, '#ffffff', 'center', DISPLAY);
  text(ctx, 'km/h', 1186, 46, 12, '#bcd6f2');

  // Bottom progress strip: every kart's race progress as a dot.
  ctx.fillStyle = 'rgba(16,22,40,0.9)';
  roundRect(ctx, 56, 750, VIEW_W - 112, 40, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const x0 = 150;
  const x1 = 1130;
  const y = 770;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  for (let lap = 1; lap < LAPS; lap++) {
    const x = x0 + ((x1 - x0) * lap) / LAPS;
    ctx.strokeStyle = 'rgba(255,217,59,0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 8);
    ctx.stroke();
  }
  text(ctx, 'START', x0 - 42, y, 12.5, '#bcd6f2', 'center', DISPLAY);
  text(ctx, '🏁', x1 + 34, y, 19, '#ffffff');
  const total = LAPS * TRACK_LENGTH;
  const sorted = [...race.karts].sort((a, b) => a.progress - b.progress);
  sorted.forEach((kart, i) => {
    const t = Math.max(0, Math.min(1, kart.progress / total));
    const x = x0 + (x1 - x0) * t;
    // Stagger the dots vertically so a close pack stays readable.
    const dy = (i % 2 === 0 ? -1 : 1) * 7;
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(16,22,40,0.8)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.8;
    ctx.beginPath();
    ctx.arc(x, y + dy, kart.isPlayer ? 10.5 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    text(ctx, kart.isPlayer ? 'YOU' : kart.name[0], x, y + dy + 0.5,
      kart.isPlayer ? 8.5 : 9.5, '#ffffff', 'center', DISPLAY);
  });
}

function drawToast(ctx, race) {
  if (!race.message) return;
  ctx.font = `bold 27px ${DISPLAY}`;
  const w = ctx.measureText(race.message.text).width + 52;
  ctx.fillStyle = 'rgba(16,22,40,0.88)';
  roundRect(ctx, VIEW_W / 2 - w / 2, 78, w, 46, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd93b';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  text(ctx, race.message.text, VIEW_W / 2, 102, 27, '#ffd93b', 'center', DISPLAY);
}

function drawCountdown(ctx, race) {
  if (race.phase !== 'countdown') return;
  const n = Math.ceil(race.countdown - 0.6);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const lit = race.countdown < 3.6 - i * 1.0;
    ctx.fillStyle = 'rgba(16,22,40,0.9)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 52 + i * 52, 108, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? '#ff4040' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 52 + i * 52, 108, 15, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n >= 1 && n <= 3) {
    ctx.save();
    ctx.font = `bold 168px ${DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(String(n), VIEW_W / 2, 392);
    ctx.fillStyle = '#d93a4a';
    ctx.fillText(String(n), VIEW_W / 2, 392);
    ctx.restore();
    ctx.fillStyle = 'rgba(16,22,40,0.88)';
    roundRect(ctx, VIEW_W / 2 - 128, 472, 256, 46, 14);
    ctx.fill();
    text(ctx, 'GET READY…', VIEW_W / 2, 496, 27, '#ffd93b', 'center', DISPLAY);
  }
}

// --- Screens ----------------------------------------------------------

function drawButton(ctx, rect, label, hover) {
  ctx.save();
  ctx.shadowColor = 'rgba(16,22,40,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = hover ? '#e0475c' : '#c22f42';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 15);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 25, '#ffffff', 'center', DISPLAY);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,18,36,0.9)';
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,59,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawTitle(ctx, race, hover) {
  ctx.fillStyle = 'rgba(10,16,34,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 300, 92, 680, 568);
  text(ctx, '🎄 CANDY CANE 🎄', VIEW_W / 2, 148, 30, '#7fe6b0', 'center', DISPLAY);
  text(ctx, 'GRAND PRIX', VIEW_W / 2, 202, 64, '#ffffff', 'center', DISPLAY);
  text(ctx, 'Eight karts · three laps · one snowy gingerbread circuit',
    VIEW_W / 2, 248, 18.5, '#ffd93b');
  const lines = [
    '🏁  Race 7 rivals over 3 laps — first across the line wins',
    '🎁  Gift boxes hold a Star Boost, a Snowball or a Bubble Shield',
    '❄️  Ice patches slide, boost pads kick, deep snow slows you',
    '🌀  Hold SHIFT through a bend to drift, release for a boost',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 300 + i * 36, 18, '#e8f2fb');
  });
  text(ctx, 'Drive  ↑↓←→ / WASD      Item  SPACE      Drift  SHIFT',
    VIEW_W / 2, 468, 18.5, '#bcd6f2');
  text(ctx, 'Pause  P      Restart  R      Mute  M', VIEW_W / 2, 500, 18.5, '#bcd6f2');
  text(ctx, 'You start 4th on the grid, in the red kart. Good luck!',
    VIEW_W / 2, 542, 16.5, '#ff8fb3');
  drawButton(ctx, TITLE_BUTTON, '▶  START RACE', hover === 'title');
  // The field, lined up under the panel text as a colour key.
  race.karts.forEach((kart, i) => {
    const x = VIEW_W / 2 - 245 + i * 70;
    drawKart(ctx, { ...kart, x, y: 632, angle: -Math.PI / 2, boostTimer: 0, shieldTimer: 0, spinTimer: 0 }, 0);
  });
}

function drawPause(ctx, hover) {
  ctx.fillStyle = 'rgba(10,16,34,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 420, 238, 440, 330);
  text(ctx, 'PAUSED', VIEW_W / 2, 300, 46, '#ffffff', 'center', DISPLAY);
  text(ctx, 'The cocoa is getting cold…', VIEW_W / 2, 348, 18, '#bcd6f2');
  drawButton(ctx, RESUME_BUTTON, '▶  RESUME', hover === 'resume');
  drawButton(ctx, RESTART_BUTTON, '↻  RESTART RACE', hover === 'restart');
}

function drawResults(ctx, race, hover, time) {
  ctx.fillStyle = 'rgba(10,16,34,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 262, 66, 756, 682);
  const playerPlace = race.player.finishPlace;
  text(ctx, '🏁 GRAND PRIX RESULTS 🏁', VIEW_W / 2, 112, 37, '#ffd93b', 'center', DISPLAY);
  text(ctx, playerPlace === 1
    ? 'You win the Candy Cane Grand Prix!'
    : `You finished ${ordinal(playerPlace)} of 8 — ${formatTime(race.player.finishTime)}`,
  VIEW_W / 2, 152, 20, '#ffffff');

  // Podium for the top three.
  const podium = [
    { place: 2, x: VIEW_W / 2 - 168, h: 74, color: '#c0c8d8' },
    { place: 1, x: VIEW_W / 2, h: 108, color: '#ffd93b' },
    { place: 3, x: VIEW_W / 2 + 168, h: 52, color: '#e0a06a' },
  ];
  const baseY = 372;
  for (const step of podium) {
    const kart = race.karts[race.finishOrder[step.place - 1]];
    if (!kart) continue;
    ctx.fillStyle = step.color;
    roundRect(ctx, step.x - 72, baseY - step.h, 144, step.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16,22,40,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, String(step.place), step.x, baseY - step.h / 2, 40, '#232839', 'center', DISPLAY);
    drawKart(ctx, { ...kart, x: step.x, y: baseY - step.h - 30, angle: -Math.PI / 2, boostTimer: 0, shieldTimer: 0, spinTimer: 0 }, time, 1.25);
    text(ctx, kart.isPlayer ? 'YOU' : kart.name, step.x, baseY - step.h - 74, 18, '#ffffff', 'center', DISPLAY);
    text(ctx, formatTime(kart.finishTime), step.x, baseY + 20, 16, '#bcd6f2');
  }

  // Full classification.
  const rowY = 424;
  race.finishOrder.forEach((kartIndex, i) => {
    const kart = race.karts[kartIndex];
    const y = rowY + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,59,0.2)';
      roundRect(ctx, 352, y - 14, 576, 28, 8);
      ctx.fill();
    }
    text(ctx, `${i + 1}.`, 392, y, 18, '#ffd93b', 'right', DISPLAY);
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(420, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, kart.isPlayer ? 'YOU' : kart.name, 442, y, 18, '#ffffff', 'left');
    text(ctx, formatTime(kart.finishTime), 742, y, 18, '#e8f2fb', 'right');
    text(ctx, `best ${formatTime(kart.bestLap ?? NaN)}`, 918, y, 15.5, '#bcd6f2', 'right');
  });
  drawButton(ctx, RESULTS_BUTTON, '↻  RACE AGAIN', hover === 'results');
}

// One full frame. `view` = { race, screen, paused, muted, hover, time }.
export function drawScene(ctx, view) {
  const { race, screen, paused, muted, hover } = view;
  const time = view.time ?? race.time;
  if (!staticLayer) staticLayer = buildStaticLayer();
  ctx.drawImage(staticLayer, 0, 0);

  race.boxes.forEach((box, i) => drawGiftBox(ctx, box, time, i));
  const byY = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of byY) drawKart(ctx, kart, time);
  drawSnowballs(ctx, race);
  drawParticles(ctx, race);
  if (screen === 'race' && race.phase !== 'finished') drawNameTags(ctx, race, time);

  drawHud(ctx, race, muted);
  if (screen === 'race') {
    drawToast(ctx, race);
    drawCountdown(ctx, race);
    if (race.player.wrongWay && race.phase === 'racing') {
      ctx.fillStyle = 'rgba(194,47,66,0.94)';
      roundRect(ctx, VIEW_W / 2 - 110, 134, 220, 40, 12);
      ctx.fill();
      text(ctx, '⚠ WRONG WAY!', VIEW_W / 2, 155, 21, '#ffffff', 'center', DISPLAY);
    }
    if (race.phase === 'finished') drawResults(ctx, race, hover, time);
    else if (paused) drawPause(ctx, hover);
  } else if (screen === 'title') {
    drawTitle(ctx, race, hover);
  }
}
