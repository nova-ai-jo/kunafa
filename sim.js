import { at, L, HW, DS, N, TR, mod, wrapA, clamp, mix, sstep, rng, onBridge, inTunnel, BR0, BR1, S0, ZONES, THEATRE } from './core.js';
import { SIZE } from './cars.js';
export const DT = 1 / 60, INTRO = 2.6, PN = 420;
const WHO = [['أم أحمد', 'وينك يا ابني؟ الضيوف وصلوا والشاي بغلي!'], ['أبو خليل', 'عالسريع يا بطل، بدي إياها تمطّ مطّ!'], ['ست هدى', 'زيد القطر الله يرضى عليك'], ['الحج محمود', 'إذا بردت ما بدفع ولا قرش!'], ['دكتورة رنا', 'العيادة كلها بتستنى الكنافة'], ['عمو نبيل', 'خشنة ولا ناعمة؟ المهم سخنة!'], ['العريس سامر', 'أهل العروس عالباب، الحقني!'], ['خالتو سمر', 'لا تطلع من الدوار السابع، زحمة موت']];
const PRAISE = ['يا عيني عليك!', 'فنان!', 'ع راسي!', 'ولا أروع!', 'أسطورة!'], NEAR = ['شعرة!', 'مرقت بالميلّي!', 'يا ساتر!', 'أعصابك!', 'زحمة؟ ولا يهمك!'];
export const COLS = { taxi: ['#f7b60a'], sedan: ['#e9e9e6', '#2b2f36', '#8d9399', '#7a1f1f', '#274a73', '#c9c2b2'], hatch: ['#f3f3f0', '#b7322c', '#2f6e8e', '#d9d4c6', '#4c5a3c'], van: ['#f4f2ea', '#e9e4d2'], truck: ['#e8eef2', '#3d79b5'] };
export function newGame(auto = false) {
  const r = rng(4242), G = { n: 0, t: 0, auto, s: S0, lat: 2, D: 0, yaw: 0, va: 0, v: 0, st: 0, x: 0, y: 0, z: 0, pitch: 0, roll: 0, pv: 0, rv: 0, susp: 0, sv: 0, wheel: 0, nitro: 35, boost: 0, heat: 100, money: 0, combo: 0, comboT: 0, deliv: 0, shake: 0, toasts: [], ev: [], traffic: [], coins: [], cups: [], P: [], pi: 0, box: null, zone: 0, zoneT: 0, zoneK: 0, over: 0, r, lap: 1, best: 0, crash: 0, tgt: 2, cam: {}, air: 0 };
  for (let i = 0; i < PN; i++) G.P.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, l: 0, m: 1, s: 1, r: 1, g: 1, b: 1, a: 0, gr: 0, dr: 0, gw: 0 });
  const lanes = [[2.1, 1, 15, 15], [5.8, 1, 11, 17], [-2.1, -1, 15, 15], [-5.8, -1, 12, 15]]; let id = 0; const TY = ['taxi', 'sedan', 'taxi', 'hatch', 'van', 'sedan', 'taxi', 'truck', 'hatch', 'sedan'];
  for (const [lat, dir, v, n] of lanes) for (let i = 0; i < n; i++) { const s = mod(S0 + 70 + lat * 9 + (i + (r() - .5) * .5) * L / n, L), type = id === 2 ? 'truck' : TY[Math.floor(r() * 10)]; G.traffic.push({ id: id++, type, col: COLS[type][Math.floor(r() * COLS[type].length)], s, lat0: lat, lat, dir, v0: v, v, vy: 0, yaw: 0, spin: 0, near: 0, hit: 0 }); }
  for (let s = S0 + 60, k = 0; s < S0 + L - 60; s += 74, k++) { const l0 = [2.1, 5.8, 3.9, 2.1, 5.8, 2.1][k % 6], l1 = [2.1, 5.8, 2.1, 5.8, 2.1, 5.8][k % 6]; for (let i = 0; i < 7; i++) G.coins.push({ s: mod(s + i * 5, L), lat: mix(l0, l1, i / 6), t: -9 }); if (k % 4 === 2) G.cups.push({ s: mod(s + 52, L), lat: k % 8 === 2 ? 3.9 : 2.1, t: -9 }); }
  G.stops = [S0 + 292, BR1 - 118]; for (let s = BR1 + 330; s < S0 + L - 150; s += 410) G.stops.push(s); G.stops = G.stops.map((s) => mod(s, L)); G.stop = 0; G.who = WHO[0]; G.whoT = .4;
  const a = at(G.s, G.lat); G.yaw = G.va = a.th; G.x = a.x; G.y = a.y; G.z = a.z; return G;
}
const toast = (G, txt, sub, c = '#fff', big = 0) => { G.toasts.push({ txt, sub, c, t: G.t, big }); if (G.toasts.length > 3) G.toasts.shift(); };
export function emit(G, o) { const p = G.P[G.pi = (G.pi + 1) % PN]; Object.assign(p, { vx: 0, vy: 0, vz: 0, l: 1, m: 1, s: .3, r: 1, g: 1, b: 1, a: 1, gr: 0, dr: 0, gw: 0 }, o); p.m = p.l; }
const ds = (a, b) => { let d = mod(a - b, L); return d > L / 2 ? d - L : d; };
const O = {}, Q = {};
function pilot(G) { // the good driver: looks ahead, picks the open lane, prefers coins, brakes late
  const v = Math.max(G.v, 8); let best = 1e9, bl = G.tgt; at(G.s + v * .5, 0, O);
  for (let c = -5.9; c <= 6.61; c += .5) { let cost = Math.abs(c - G.lat) * .32 + Math.abs(c - G.tgt) * .3 + (c < 1.1 ? 2.2 - c * .8 : 0) + Math.max(0, Math.abs(c) - 6) * 3;
    for (const q of G.traffic) { const d = ds(q.s, G.s); if (d < -5 || d > 130) continue; const cl = v - q.dir * q.v; if (cl < 1 && d > 8) continue; const th = (d - 4.6) / Math.max(cl, 6); if (th > 2.7) continue; const w = SIZE[q.type][0] + 1.35, g = Math.abs(c - q.lat); if (g < w + .3) cost += (w + .3 - g) * 30 / (Math.max(th, 0) + .22); // squeezing across a car that is already alongside
      if (th < .75 && (c - q.lat) * (G.lat - q.lat) < 0) cost += 60; }
    for (const q of G.coins) { const d = ds(q.s, G.s); if (q.t < G.t - 20 && d > 8 && d < 62) cost -= .8 * Math.max(0, 1 - Math.abs(c - q.lat) / 1.1); } for (const q of G.cups) { const d = ds(q.s, G.s); if (q.t < G.t - 20 && d > 6 && d < 80) cost -= 3.5 * Math.max(0, 1 - Math.abs(c - q.lat) / 1.2); }
    if (cost < best) { best = cost; bl = c; } }
  G.tgt = bl; const e = bl - G.lat, want = clamp(e * .085, -.24, .24) * clamp(26 / v, .5, 1.5), herr = wrapA(G.yaw - at(G.s + v * .06, 0, O).th) + want; // positive => steer right
  let kmax = 0; for (let d = 0; d < 70; d += 10) kmax = Math.max(kmax, Math.abs(at(G.s + d, 0, O).k)); const vm = Math.sqrt(30 / Math.max(kmax, .004)); let brake = v > vm ? .6 : 0;
  for (const q of G.traffic) { const d = ds(q.s, G.s), cl = v - q.dir * q.v; if (d > 0 && cl > 0 && (d - 5) / cl < .55 && Math.abs(G.lat - q.lat) < 1.75) brake = 1; }
  return { st: clamp(herr * 5.5, -1, 1), th: brake ? 0 : 1, br: brake, hb: 0, ni: G.nitro > 25 && kmax < .006 && G.t > 4.5 || G.boost > 0 && G.nitro > 1 && kmax < .009 ? 1 : 0 };
}
export function step(G, inp) {
  G.n++; const t = G.t = G.n * DT, r = G.r; G.ev.length = 0; const go = t > INTRO && !G.over; let c = go ? (G.auto ? pilot(G) : inp) : { st: 0, th: 0, br: 0, hb: 0, ni: 0 };
  if (G.n === 36 || G.n === 78 || G.n === 120) G.ev.push('beep'); if (G.n === Math.ceil(INTRO * 60)) { G.ev.push('go'); toast(G, 'يلّا!', '', '#ffd23f', 1); }
  /* car */
  const a = at(G.s, 0, O); G.st += (c.st - G.st) * (Math.abs(c.st) > Math.abs(G.st) ? .16 : .24); G.boost = c.ni && G.nitro > 0 && G.v > 6 ? Math.min(1, G.boost + .06) : Math.max(0, G.boost - .04); if (G.boost > .05 && c.ni) G.nitro = Math.max(0, G.nitro - 17 * DT);
  const vm = 49 + 15 * G.boost, v0 = G.v; if (c.th) G.v += (19 + 17 * G.boost) * (1 - Math.pow(G.v / vm, 2)) * DT * c.th; else G.v -= G.v * .35 * DT; if (c.br) G.v -= (G.v > .5 ? 36 : 14) * c.br * DT; if (c.hb) G.v -= 9 * DT * (G.v > 0); G.v -= a.sl * 5 * DT; G.v = clamp(G.v, go ? -9 : 0, 70); if (!go) G.v *= .97;
  const f = Math.min(1, Math.abs(G.v) / 11) * Math.sign(G.v || 1); G.yaw -= G.st * f * (2.0 + (c.hb ? .8 : 0)) / (1 + Math.abs(G.v) * .034) * DT; G.yaw += a.k * G.v * .72 * DT; G.va += a.k * G.v * .72 * DT;
  G.va += wrapA(G.yaw - G.va) * Math.min(1, (c.hb ? 2.4 : 7.5) * DT); const slip = wrapA(G.yaw - G.va); if (!G.auto && !c.st) G.yaw += wrapA(a.th - G.yaw) * .9 * DT;
  const px = G.x, pz = G.z; G.x -= Math.sin(G.va) * G.v * DT; G.z -= Math.cos(G.va) * G.v * DT;
  { let dsn = (G.x - a.x) * a.tx + (G.z - a.z) * a.tz; G.s = mod(G.s + dsn, L); for (let i = 0; i < 2; i++) { at(G.s, 0, O); dsn = (G.x - O.x) * O.tx + (G.z - O.z) * O.tz; G.s = mod(G.s + dsn, L); } at(G.s, 0, O); G.lat = (G.x - O.x) * O.rx + (G.z - O.z) * O.rz; }
  const s0 = G._s ?? G.s; let adv = ds(G.s, s0); G.D += adv; G._s = G.s; if (mod(G.s - S0, L) < 60 && G.D > G.lap * L - 60) { G.lap++; toast(G, 'لفّة كاملة!', 'عمّان كلها بتعرفك', '#7dffb0', 1); G.money += 5; }
  const lim = HW - .98, over = Math.abs(G.lat) - lim; if (over > 0) { const sg = Math.sign(G.lat), hit = Math.sin(wrapA(G.va - O.th)) * -sg * G.v; G.lat = sg * lim; G.x = O.x + O.rx * G.lat; G.z = O.z + O.rz * G.lat; if (hit > .3) { G.va = O.th + sg * .03; G.yaw += wrapA(O.th + sg * .05 - G.yaw) * .35; G.v *= 1 - clamp(hit * .022, 0, .4); if (hit > 3) { G.shake = Math.min(1, hit * .08); G.ev.push('bump'); G.heat -= hit * .35; } } for (let i = 0; i < 2; i++) emit(G, { x: G.x + O.rx * sg * .95, y: G.y + .35, z: G.z + O.rz * sg * .95, vx: -O.tx * -G.v * .5 + (r() - .5) * 5, vy: r() * 4, vz: O.tz * G.v * .5 + (r() - .5) * 5, l: .35, s: .1, r: 6, g: 3, b: .8, gr: 12 }); }
  const gy = O.y + .1 * (1 - Math.abs(G.lat) / HW); G.y = gy; const lacc = (G.v - v0) / DT; G.pv += ((-lacc * .0022 - G.pitch) * 90 - G.pv * 11) * DT; G.pitch += G.pv * DT; const tr = G.st * f * Math.min(1, Math.abs(G.v) / 30) * .075; G.rv += ((tr - G.roll) * 80 - G.rv * 9) * DT; G.roll += G.rv * DT; G.slope = Math.atan(O.sl); G.wheel += G.v * DT / .34; G.sus = Math.sin(t * 31) * .004 * Math.min(1, G.v / 20) + Math.sin(G.s * .9) * .008 * Math.min(1, G.v / 20);
  G.slip = slip; const cy = Math.cos(G.yaw), sy = Math.sin(G.yaw), W = (lx, lz) => [G.x + cy * lx + sy * lz, G.z - sy * lx + cy * lz];
  if (Math.abs(slip) > .12 && G.v > 12 || c.br > .9 && G.v > 20) { for (const sx of [-.8, .8]) { const [x, z] = W(sx, 1.45); if (G.n % 2) emit(G, { x, y: gy + .15, z, vx: (r() - .5), vy: .8, vz: (r() - .5), l: .55, s: .3, gw: 1.7, r: .8, g: .73, b: .66, a: .1 }); } G.skid = 1; } else G.skid = 0;
  if (G.boost > .1 && c.ni) for (const k of [0, 1]) { const [x, z] = W(-.5, 2.5 + k * .4); emit(G, { x, y: gy + .32, z, vx: -Math.sin(G.va) * G.v * .86, vz: -Math.cos(G.va) * G.v * .86, vy: .1, l: .09, s: .3, gw: -2, r: .8, g: 2.2, b: 5, a: .8 }); }
  if (G.n % 3 === 0) { const [x, z] = W((r() - .5) * 1.1, -.35 + (r() - .5) * .9); const k = .35 + .65 * G.heat / 100; emit(G, { x, y: gy + 1.85, z, vx: -Math.sin(G.va) * G.v * .93, vz: -Math.cos(G.va) * G.v * .93, vy: 1.5, l: .5, s: .16, gw: .7, r: 1, g: .93, b: .82, a: .2 * k }); }
  /* traffic */
  for (const q of G.traffic) { q.v += (q.v0 * (q.hit > 0 ? .5 : 1) * (go || t > 1 ? 1 : 1) - q.v) * .03; q.s = mod(q.s + q.dir * q.v * DT, L); q.lat += q.vy * DT; q.vy *= .94; if (q.hit > 0) q.hit -= DT; else q.lat += (q.lat0 - q.lat) * .02; q.lat = clamp(q.lat, -7, 7); q.yaw += q.spin * DT; q.spin *= .93; q.yaw *= .96;
    const d = ds(q.s, G.s), [hw, hl] = SIZE[q.type], g = Math.abs(q.lat - G.lat); if (Math.abs(d) < hl + 2.2 && g < hw + .84) { // contact
      const rel = G.v - q.dir * q.v; if (!(q.hit > 1)) { G.v *= rel > 12 ? .55 : .85; G.heat -= Math.min(14, Math.abs(rel) * .4); G.shake = 1; G.ev.push('crash'); G.combo = 0; G.crash = t; toast(G, rel > 25 ? 'طخّ! 🙈' : 'آسف يا غالي!', 'الكنافة اهتزّت', '#ff7a5c'); for (let i = 0; i < 26; i++) emit(G, { x: (G.x + at(q.s, q.lat, Q).x) / 2, y: gy + .7, z: (G.z + Q.z) / 2, vx: (r() - .5) * 14 - Math.sin(G.va) * 12, vy: r() * 7, vz: (r() - .5) * 14 - Math.cos(G.va) * 12, l: .5 + r() * .3, s: .11, r: 7, g: 3.5, b: 1, gr: 14 }); }
      const k = Math.sign(q.lat - G.lat || 1); q.vy = k * 7; q.spin = k * -2.2 * Math.sign(d || 1); q.hit = 1.6; G.va += k * .05; }
    else if (d < 0 && d > -7 && g < hw + 2.0 && t - q.near > 4 && G.v > 18 && !(q.hit > 0)) { q.near = t; G.combo++; G.comboT = 3.2; const m = .1 * G.combo; G.money += m; G.nitro = Math.min(100, G.nitro + 9); toast(G, NEAR[(q.id + G.combo) % NEAR.length], `×${G.combo}  +${m.toFixed(2)} د.أ`, '#ffe27a'); G.ev.push('near'); } }
  G.comboT -= DT; if (G.comboT < 0) G.combo = 0;
  for (const q of G.coins) if (t - q.t > 20 || q.t < 0) { const d = ds(q.s, G.s); if (Math.abs(d) < 2 && Math.abs(q.lat - G.lat) < 1.7) { q.t = t; G.money += .05; G.nitro = Math.min(100, G.nitro + 1.6); G.ev.push('coin'); at(q.s, q.lat, Q); for (let i = 0; i < 5; i++) emit(G, { x: Q.x, y: Q.y + 1, z: Q.z, vx: (r() - .5) * 5 - Math.sin(G.va) * G.v * .8, vy: 2 + r() * 3, vz: (r() - .5) * 5 - Math.cos(G.va) * G.v * .8, l: .4, s: .13, r: 4, g: 2.6, b: .5, gr: 8 }); } }
  for (const q of G.cups) if (t - q.t > 20 || q.t < 0) { const d = ds(q.s, G.s); if (Math.abs(d) < 2.2 && Math.abs(q.lat - G.lat) < 2) { q.t = t; G.nitro = Math.min(100, G.nitro + 45); G.ev.push('cup'); toast(G, 'قهوة سادة!', 'نيترو +45', '#8fd8ff'); } }
  /* the order */
  if (go) { G.heat -= DT * (3.1 + Math.min(3, G.deliv * .16)); const st = G.stops[G.stop], d = ds(st, G.s); G.dist = d < 0 ? d + L : d; if (d < 0 && d > -30) { G.deliv++; const tip = 1 + G.heat / 50; G.money += tip; toast(G, 'توصّلت سخنة!', `${G.who[0]}: ${PRAISE[G.deliv % 5]}  +${tip.toFixed(2)} د.أ`, '#7dffb0', 1); G.heat = 100; G.nitro = Math.min(100, G.nitro + 30); G.ev.push('deliver'); const sd = 1, e = at(G.s + 26, HW + 2.4, {}); G.box = { t, x0: G.x, y0: G.y + 1.8, z0: G.z, x1: e.x, y1: e.y + 1, z1: e.z }; for (let i = 0; i < 120; i++) { const l = (r() - .5) * 15, q = at(st + 3 + r() * 26, l, Q), c = [[3, .3, .3], [2.6, 2.6, 2.5], [.2, 1.6, .6], [3, 1.9, .3]][i % 4]; emit(G, { x: q.x, y: q.y + 5 + r() * 4, z: q.z, vx: (r() - .5) * 4, vy: 1 + r() * 3, vz: (r() - .5) * 4, l: 1.6 + r(), s: .15, r: c[0], g: c[1], b: c[2], gr: 4, dr: 1.5 }); } G.stop = (G.stop + 1) % G.stops.length; G.who = WHO[G.deliv % WHO.length]; G.whoT = t + 1.3; }
    if (G.heat <= 0) { G.heat = 0; G.over = t; G.ev.push('over'); } }
  if (!go) G.dist = mod(G.stops[G.stop] - G.s, L);
  if (G.box && t - G.box.t > 1) G.box = null;
  let z = 0; for (let i = 0; i < ZONES.length; i++) if (G.s >= ZONES[i][0]) z = i; if (z !== G.zone && ZONES[z][1] !== ZONES[G.zone][1]) { G.zone = z; G.zoneT = t; } else if (G.n === 1) G.zoneT = .15;
  for (const p of G.P) if (p.l > 0) { p.l -= DT; p.vy -= p.gr * DT; if (p.dr) { const k = 1 - p.dr * DT; p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; p.s = Math.max(.02, p.s + p.gw * DT); }
  G.shake *= .92; camera(G, a);
}
function camera(G) { const C = G.cam, sp = clamp(G.v / 60), yw = at(G.s + 9, 0, Q).th, T = G.va + wrapA(yw - G.va) * .35; if (C.yaw === undefined) { C.yaw = G.yaw; C.y = G.y; C.fov = 58; C.lx = 0; C.d = 6.4; }
  C.yaw += wrapA(T - C.yaw) * .11; C.y += (G.y - C.y) * .22; C.fov += (58 + 13 * sp + 11 * G.boost - C.fov) * .07; C.d += (6.3 - .5 * sp + 1.1 * G.boost - C.d) * .06; C.lx += (G.st * .5 - C.lx) * .05;
  const s = Math.sin(C.yaw), c = Math.cos(C.yaw), sh = (G.shake * .22 + G.boost * .018) , n = G.t * 60, j1 = Math.sin(n * 1.7) * sh, j2 = Math.sin(n * 2.3 + 1) * sh; const sl = Math.tan(G.slope || 0);
  let e = [G.x + s * C.d + c * (C.lx + j1), C.y + 2.75 + j2 - sl * C.d * .85, G.z + c * C.d - s * (C.lx + j1)], l = [G.x - s * 9 , C.y + 1.55 + sl * 9, G.z - c * 9];
  const k = sstep(0, INTRO - .25, G.t); if (k < 1) { const ang = C.yaw + mix(-1.0, 0, k), dd = mix(13, C.d, k), hh = mix(7.5, 2.75, k); const e2 = [G.x + Math.sin(ang) * dd, C.y + hh, G.z + Math.cos(ang) * dd]; e = e2; const m = k * k; l = [mix(G.x + 3, l[0], m), mix(C.y + 3.2, l[1], m), mix(G.z - 6, l[2], m)]; }
  C.e = e; C.l = l; C.roll = -G.roll * .35; }
