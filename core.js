import * as THREE from 'three';
export const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), u), mix(h2(i, j + 1), h2(i + 1, j + 1), u), v); };

/* ---------- shared uniforms + directional haze used by every material ---------- */
const v = (x) => ({ value: x });
export const U = { uTime: v(0), uNight: v(0), uSunDir: v(new THREE.Vector3(0, 1, 0)), uFogA: v(new THREE.Color()), uFogB: v(new THREE.Color()), uFogD: v(.0011), uTop: v(new THREE.Color()), uMid: v(new THREE.Color()), uSunCol: v(new THREE.Color()), uSunI: v(1) };
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFW=(inverse(viewMatrix)*mvPosition).xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 uFogA,uFogB,uSunDir; uniform float uFogD; varying vec3 vFW;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
 vec3 fd=vFW-cameraPosition; float fl=length(fd); fd/=fl;
 float ff=1.-exp(-pow(fl*uFogD,1.3)); ff=clamp(ff*(.62+.6*exp(-max(vFW.y,0.)*.014)),0.,1.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uFogA,uFogB,pow(max(dot(fd,uSunDir),0.),5.)),ff);
#endif`;
export function patch(m, f, key) { m.onBeforeCompile = (s) => { for (const k in U) s.uniforms[k] = U[k]; f && f(s); }; m.customProgramCacheKey = () => key || 'p'; return m; }

/* ---------- uber material: vertex colour + material kind ----------
 0 matte 1 paint(tinted) 2 glass 3 headlight 4 tail 5 metal 6 lamp 7 matte tinted */
export function uber(extra = {}) {
  return patch(new THREE.MeshStandardMaterial({ roughness: .8, ...extra }), (s) => {
    s.vertexShader = 'attribute vec3 aCol; attribute float aK; attribute vec3 iCol; varying vec3 vC; varying float vK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK=aK; vC=aCol; if(abs(aK-1.)<.1||abs(aK-7.)<.1) vC*=iCol;');
    s.fragmentShader = 'varying vec3 vC; varying float vK; uniform float uNight;\n' + s.fragmentShader
      .replace('#include <map_fragment>', 'int kk=int(vK+.5); diffuseColor.rgb=vC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor= kk==1?.22: kk==2?.06: kk==5?.25: (kk==3||kk==4)?.2: kk==8?.62:.85;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor= kk==1?.25: kk==2?.5: kk==5?.9:0.;')
      .replace('#include <emissivemap_fragment>', `if(kk==3) totalEmissiveRadiance+=vec3(1.,.9,.7)*(.5+5.*uNight); if(kk==4) totalEmissiveRadiance+=vec3(1.,.02,.012)*(.3+1.0*uNight); if(kk==8) totalEmissiveRadiance+=vC*(.03+.34*uNight); if(kk==6) totalEmissiveRadiance+=vC*(.12+6.*uNight*uNight);`);
  }, 'uber');
}
export const part = (g, col, k = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new THREE.Color(col), a = new Float32Array(n * 3), b = new Float32Array(n).fill(k); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('aCol', new THREE.BufferAttribute(a, 3)); g.setAttribute('aK', new THREE.BufferAttribute(b, 1)); return g; };
export function merge(list) {
  const out = new THREE.BufferGeometry(); let n = 0; for (const g of list) n += g.attributes.position.count;
  for (const [k, s] of [['position', 3], ['normal', 3], ['aCol', 3], ['aK', 1]]) { const a = new Float32Array(n * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array.subarray(0, g.attributes.position.count * s), o); o += g.attributes.position.count * s; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  return out;
}
export const box = (w, h, d, x, y, z, col, k = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return part(g, col, k); };
export const cyl = (r1, r2, h, x, y, z, col, k = 0, seg = 10, rot) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (rot === 'x') g.rotateX(Math.PI / 2); if (rot === 'z') g.rotateZ(Math.PI / 2); g.translate(x, y, z); return part(g, col, k); };
export function rod(a, b, r, col, k = 0, seg = 5) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return part(g, col, k); }
export function instanced(geo, mat, list) { const g = geo.clone(), m = new THREE.InstancedMesh(g, mat, list.length), c = new Float32Array(list.length * 3); list.forEach((o, i) => { m.setMatrixAt(i, o.m); const k = o.c || WHITE; c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(c, 3)); return m; }
const WHITE = new THREE.Color(1, 1, 1);

/* ---------- the road: one closed loop through Amman ---------- */
const P = [[0, 0, 0], [0, 0, -130], [40, 4, -240], [130, 13, -310], [215, 22, -385], [250, 28, -490], [235, 31, -600], [205, 32, -710], [225, 32, -820], [300, 34, -915], [430, 38, -955], [570, 41, -930], [675, 43, -830], [690, 41, -690], [640, 35, -560], [675, 27, -420], [635, 19, -285], [520, 13, -185], [425, 11, -80], [440, 8, 50], [340, 4, 150], [190, 1.5, 185], [60, 0, 130]];
const curve = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), true, 'centripetal'); curve.arcLengthDivisions = 2000;
export const L = curve.getLength(), N = Math.round(L / 2), DS = L / N, HW = 8;
const T = Array.from({ length: N }, (_, i) => { const p = curve.getPointAt(i / N); return { x: p.x, y: p.y, z: p.z }; });
for (let k = 0; k < 6; k++) { const y = T.map((_, i) => { let a = 0; for (let j = -4; j <= 4; j++) a += T[(i + j + N) % N].y; return a / 9; }); T.forEach((p, i) => p.y = y[i]); }
T.forEach((p, i) => { const a = T[(i - 1 + N) % N], b = T[(i + 1) % N], d = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / d; p.tz = (b.z - a.z) / d; p.sl = (b.y - a.y) / d; p.th = Math.atan2(-p.tx, -p.tz); });
export const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const K0 = T.map((p, i) => wrapA(T[(i + 1) % N].th - T[(i - 1 + N) % N].th) / (2 * DS)); T.forEach((p, i) => { let a = 0; for (let j = -5; j <= 5; j++) a += K0[(i + j + N) % N]; p.k = a / 11; });
export const TR = T, mod = (a, n) => ((a % n) + n) % n;
export function at(s, lat = 0, o = {}) { const f = mod(s, L) / DS, i = Math.floor(f) % N, u = f - Math.floor(f), a = T[i], b = T[(i + 1) % N]; let tx = mix(a.tx, b.tx, u), tz = mix(a.tz, b.tz, u); const d = Math.hypot(tx, tz); tx /= d; tz /= d; o.tx = tx; o.tz = tz; o.rx = -tz; o.rz = tx; o.x = mix(a.x, b.x, u) + o.rx * lat; o.z = mix(a.z, b.z, u) + o.rz * lat; o.y = mix(a.y, b.y, u); o.k = mix(a.k, b.k, u); o.sl = mix(a.sl, b.sl, u); o.th = Math.atan2(-tx, -tz); return o; }
export function sNear(x, z) { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { const d = (T[i].x - x) ** 2 + (T[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b * DS; }
export const BR0 = sNear(250, -512), BR1 = sNear(214, -792), TU0 = sNear(688, -760), TU1 = sNear(672, -640), S0 = sNear(0, -14);
export const onBridge = (s, m = 0) => { s = mod(s, L); return s > BR0 - m && s < BR1 + m; }, inTunnel = (s, m = 0) => { s = mod(s, L); return s > TU0 - m && s < TU1 + m; };
export const ZONES = [[0, 'وسط البلد', 'DOWNTOWN'], [sNear(60, -262), 'طلعة القلعة', 'CITADEL HILL'], [BR0 - 20, 'جسر عبدون', 'ABDOUN BRIDGE'], [BR1 + 50, 'العبدلي', 'AL-ABDALI'], [TU0 - 30, 'نفق الدوار الرابع', '4TH CIRCLE TUNNEL'], [TU1 + 40, 'جبل عمّان', 'JABAL AMMAN'], [sNear(520, -185), 'شارع الرينبو', 'RAINBOW STREET'], [sNear(340, 150), 'رأس العين', 'RAS AL-AIN']];
export const THEATRE = { x: 36, z: -100 }, MOSQUE = { x: -34, z: -168 }, CIT = { x: -165, z: -350 }, BLUE = { x: 455, z: -1025 }, POLE = { x: 20, z: -520 };
/* ---------- the hills ---------- */
const RS = T.filter((_, i) => i % 3 === 0).map((p, i) => ({ x: p.x, y: p.y, z: p.z, b: onBridge(i * 3 * DS, -6) }));
export function ground(x, z, o) {
  let bd = 1e9, by = 0, dd = 1e9, dy = 0; for (const p of RS) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (p.b) { if (d < dd) { dd = d; dy = p.y; } } else if (d < bd) { bd = d; by = p.y; } } bd = Math.sqrt(bd); dd = Math.sqrt(dd);
  let h = 6 + 46 * noise(x / 230 + 7, z / 230 + 3) + 16 * noise(x / 90, z / 90) + sstep(500, 1100, Math.hypot(x - 330, z + 400)) * 45;
  h += 62 * Math.exp(-(((x - CIT.x) / 105) ** 2 + ((z - CIT.z) / 85) ** 2)); if (x < 60) h -= 14 * Math.exp(-(((x) / 60) ** 2));
  h -= 78 * Math.exp(-(((z + 652 - (x - 230) * .18) / 88) ** 2)) * (1 - sstep(430, 600, x)); h = Math.max(h, -34 + 6 * noise(x / 40, z / 40));
  h = mix(by - .25, h, sstep(13, 75, bd)); if (dd < 40) h = Math.min(h, mix(dy - 7, h, sstep(24, 40, dd)));
  const r = Math.hypot(x - THEATRE.x, z - THEATRE.z); if (r < 72) h = mix(x > THEATRE.x ? Math.max(-.3, (r - 18) * .72 - 8) : Math.min(h, -.2), h, sstep(52, 72, r));
  if (Math.hypot(x - MOSQUE.x, z - MOSQUE.z) < 24 && x < -11) h = Math.min(h, .1);
  if (o) { o.d = bd; o.b = dd; } return h;
}
