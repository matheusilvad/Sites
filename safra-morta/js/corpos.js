'use strict';
// Corpos orgânicos: campos de distância (SDF) viram malha por "surface nets", já com pesos de esqueleto.
function malhaSDF(sdf, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) F[i] = sdf(min[0] + x * h, min[1] + y * h, min[2] + z * h);
  const I = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const i0 = I(x, y, z); let m = 0;
    const v = q => F[i0 + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny];
    for (let q = 0; q < 8; q++) if (v(q) < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) { if (q & b) continue; const w = q | b; if ((m >> q & 1) === (m >> w & 1)) continue;
      const a = v(q), t = a / (a - v(w)); sx += (q & 1) + (b === 1 ? t : 0); sy += (q >> 1 & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0); c++; }
    id[i0] = pos.length / 3; pos.push(min[0] + (x + sx / c) * h, min[1] + (y + sy / c) * h, min[2] + (z + sz / c) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = I(x, y, z), s = F[i] < 0;
    if (s !== F[i + 1] < 0) quad(id[I(x, y - 1, z - 1)], id[I(x, y, z - 1)], id[i], id[I(x, y - 1, z)], s);
    if (s !== F[i + nx] < 0) quad(id[I(x - 1, y, z - 1)], id[I(x - 1, y, z)], id[i], id[I(x, y, z - 1)], s);
    if (s !== F[i + nx * ny] < 0) quad(id[I(x - 1, y - 1, z)], id[I(x, y - 1, z)], id[i], id[I(x - 1, y, z)], s);
  }
  return { pos, idx };
}
const uniao = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// cápsula de raio variável; fz achata em z
function capsula(e, x, y, z) {
  const a = e.a, bx = e.c[0] - a[0], by = e.c[1] - a[1], bz = (e.c[2] - a[2]) * e.fz; const px = x - a[0], py = y - a[1], pz = (z - a[2]) * e.fz;
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9));
  return (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - lerp(e.r, e.s, t)) / Math.max(1, e.fz * .8);
}
const cap = (b, a, c, r, s, o) => ({ b, a, c, r, s: s ?? r, fz: 1, k: .035, ...o });

const OSSO = ['quadril', 'torso', 'cabeca', 'bracoE', 'anteE', 'bracoD', 'anteD', 'coxaE', 'pernaE', 'coxaD', 'pernaD'];
const PAI = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9];

function criaCorpo(p) {
  const g = p.g || 1, ba = p.braco || 1, bar = p.barriga || 0;
  const J = [[0, .95, 0], [0, 1.08, 0], [0, 1.5, 0], [.185 * g, 1.41, 0], [.185 * g + .15, 1.16, 0], [-.185 * g, 1.41, 0], [-.185 * g - .15, 1.16, 0], [.095 * g, .92, 0], [.115 * g, .5, .015], [-.095 * g, .92, 0], [-.115 * g, .5, .015]];
  const E = [
    cap(0, [-.06 * g, .95, 0], [.06 * g, .95, 0], .115 * g, null, { fz: 1.2 }),
    cap(1, [0, 1.04, .01 + bar * .06], [0, 1.2, .01 + bar * .05], .115 * g + bar * .1, .12 * g + bar * .07, { fz: 1.15 }),
    cap(1, [-.07 * g, 1.31, 0], [.07 * g, 1.31, 0], .125 * g, null, { fz: 1.25 }),
    cap(1, [-.15 * g, 1.42, -.01], [.15 * g, 1.42, -.01], .058 * g * ba),
    cap(1, [0, 1.42, -.01], [0, 1.54, .015], .062 * Math.sqrt(g), .05 * Math.sqrt(g)),
  ];
  for (const s of [1, -1]) { const o = s > 0 ? 0 : 2, S = s * .185 * g, el = s * (.185 * g + .15), w = s * (.185 * g + .27);
    E.push(cap(3 + o, [S, 1.41, 0], [el, 1.16, 0], .055 * ba, .042 * ba), cap(4 + o, [el, 1.16, 0], [w, .94, .03], .043 * ba, .028 * ba), cap(4 + o, [w, .93, .03], [w + s * .02, .87, .04], .034 * ba, .03 * ba, { k: .02 }));
    for (let i = 0; i < 4; i++) { const z = .005 + i * .021 * ba; E.push(cap(4 + o, [w + s * .022, .87, z], [w + s * (.05 - i * .003), .8, z + .004], .012 * ba, .0105 * ba, { k: .008 }), cap(4 + o, [w + s * .05, .8, z], [w + s * .038, .745 - .02 * (ba - 1), z + .018], .0105 * ba, .006 * ba, { k: .008 })); }
    const q = 7 + o, X = s * .1 * g, K = s * .115 * g; E.push(cap(q, [X, .9, 0], [K, .5, .015], .088 * g, .058 * g), cap(q + 1, [K, .5, .015], [K + s * .008, .1, -.01], .058 * g, .042 * g), cap(q + 1, [K, .27, -.02], [K, .36, -.02], .05 * g), cap(q + 1, [K + s * .008, .055, -.03], [K + s * .03, .04, .16], .05, .04, { k: .03 })); }
  let ultimo = 0; const furo = p.furo ?? .6, sd = p.sd || 0;
  const vestido = (i, x, y, z) => { const b = E[i].b;
    if (b >= 7) return y > .1 + (n3(x * 30 + sd, 1, z * 30) - .5) * .12 && n3(x * 9 + sd, y * 9, z * 9) < furo + .16;
    if (i === 4) return false;
    if (b === 0 || b === 1) return y < 1.47 && n3(x * 8 + sd, y * 8, z * 8 + 5) < furo;
    if (b === 3 || b === 5) return !p.regata && y > 1.2 + (n3(x * 26, y * 26, sd) - .5) * .12; return false; };
  const corpo = (x, y, z) => { let d = 9, m = 9; for (let i = 0; i < E.length; i++) { const q = capsula(E[i], x, y, z); if (q < m) { m = q; ultimo = i; } d = uniao(d, q, E[i].k); }
    if (d > .09) return d; const v = vestido(ultimo, x, y, z);
    if (v) { d -= .011 + (n3(x * 17 + sd, y * 7, z * 17) - .5) * .026; } else if (E[ultimo].b === 1 || E[ultimo].b === 0) { d += Math.abs(Math.sin(y * 62)) * .006 + .004; } else d += (n3(x * 34, y * 34, z * 34 + sd) - .5) * .009;
    return d; };
  const HB = 2, H = [cap(HB, [0, 1.655, -.018], [0, 1.67, .012], .092, .088, { k: .03 }), cap(HB, [0, 1.6, .035], [0, 1.565, .062], .055, .034, { k: .04 }), cap(HB, [-.042, 1.612, .055], [.042, 1.612, .055], .027, null, { k: .02 }), cap(HB, [0, 1.655, .092], [0, 1.622, .108], .0085, .013, { k: .016 }), cap(HB, [-.032, 1.688, .076], [.032, 1.688, .076], .0135, null, { k: .016 }), cap(1, [0, 1.42, -.01], [0, 1.58, .01], .058 * Math.sqrt(g), .05 * Math.sqrt(g), { k: .03 }), cap(HB, [.094, 1.645, 0], [.1, 1.665, -.012], .013, .014, { k: .008, fz: .8 }), cap(HB, [-.094, 1.645, 0], [-.1, 1.665, -.012], .013, .014, { k: .008, fz: .8 })];
  if (p.chifres) for (const s of [1, -1]) H.push(cap(HB, [s * .06, 1.73, 0], [s * .15, 1.84, -.03], .021, .017, { k: .02 }), cap(HB, [s * .15, 1.84, -.03], [s * .17, 2.0, .02], .017, .005, { k: .01 }), cap(HB, [s * .13, 1.81, -.02], [s * .24, 1.88, .05], .013, .004, { k: .01 }));
  const cabeca = (x, y, z) => { let d = 9; for (const e of H) d = uniao(d, capsula(e, x, y, z), e.k);
    if (d > .06) return d; const ax = Math.abs(x);
    const olho = Math.hypot(ax - .035, (y - 1.665) * 1.15, z - .099) - .0215; d = -uniao(-d, olho, .01);
    const boca = Math.hypot(x * .8, (y - 1.587) * (p.chifres ? .8 : 1.15), (z - .1) * .8) - .024; d = -uniao(-d, boca, .008);
    const bochecha = Math.hypot((ax - .078), (y - 1.6) * .8, z - .062) - .02; d = -uniao(-d, bochecha, .02);
    if (p.capuz && z < .055 + (y - 1.6) * .25 && y > 1.5) d -= .014 + n3(x * 18, y * 18, z * 18) * .012;
    else if (y > 1.69 && z < .07) d -= n3(x * 70, y * 24, z * 70) * (p.careca ? .001 : .013);
    return d + (n3(x * 46, y * 46, z * 46 + sd) - .5) * .007; };
  const M = p.g > 1.3 ? .024 : .0195, lx = .185 * g + .4;
  const A = malhaSDF(corpo, [-lx, -.02, -.24 * g], [lx, 1.6, .24 * g + bar * .14], M), B = malhaSDF(cabeca, [-.26 * (p.chifres ? 1 : .5), 1.46, -.14], [.26 * (p.chifres ? 1 : .5), p.chifres ? 2.02 : 1.79, .14], .0095);
  const n = (A.pos.length + B.pos.length) / 3, P = new Float32Array([...A.pos, ...B.pos]), N = new Float32Array(n * 3), C = new Float32Array(n * 3), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), na = A.pos.length / 3;
  const pele = p.pele || [.36, .37, .28], camisa = p.camisa || [.2, .13, .1], calca = p.calca || [.09, .1, .13], w = new Float32Array(OSSO.length), nd = new Float32Array(OSSO.length);
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], eC = i >= na, f = eC ? cabeca : corpo, e = eC ? .004 : .008;
    const d0 = f(x, y, z); const u = ultimo; let a = f(x + e, y, z) - d0, b = f(x, y + e, z) - d0, c = f(x, y, z + e) - d0; const l = 1 / (Math.hypot(a, b, c) || 1); N.set([a * l, b * l, c * l], i * 3);
    let r, q, s; const man = n3(x * 13, y * 13, z * 13 + sd), fino = n3(x * 60, y * 60, z * 60);
    const hood = eC && p.capuz && z < .055 + (y - 1.6) * .25 && y > 1.5, v = eC ? hood : vestido(u, x, y, z), o = eC ? 2 : E[u].b;
    if (v) { const k = o >= 7 || (o === 0 && y < 1) ? calca : camisa, m = .62 + man * .5 + fino * .22; [r, q, s] = k.map(t => t * m); const suj = passo(.55, .75, n3(x * 6 + 3, y * 6, z * 6)) * .6; r = lerp(r, .11, suj); q = lerp(q, .08, suj); s = lerp(s, .055, suj); }
    else { const m = .5 + man * .7 + fino * .25; [r, q, s] = pele.map(t => t * m); const v2 = passo(.6, .8, n3(x * 24, y * 24, z * 24)); r = lerp(r, .22, v2 * .7); q = lerp(q, .07, v2 * .7); s = lerp(s, .06, v2 * .7);
      if (o >= 7 && y < .11) r = q = s = .05 + fino * .03;
      if (eC) { if (y > 1.69 && z < .07 && !p.careca) r = q = s = .035 + fino * .05; const oc = passo(.036, .018, Math.hypot(Math.abs(x) - .035, y - 1.665, z - .085)), bo = passo(.045, .02, Math.hypot(x * .8, y - 1.585, z - .085)); r *= 1 - oc * .85; q *= 1 - oc * .9; s *= 1 - oc * .9; r = lerp(r, .13, bo); q = lerp(q, .012, bo); s = lerp(s, .01, bo); if (p.chifres && y > 1.75) { r = .3 * m; q = .25 * m; s = .19 * m; } } }
    const sg = passo(.56, .7, n3(x * 7 + sd * 3, y * 6, z * 7 + 9)) * (y > 1.15 || o === 4 || o === 6 ? .85 : .35); r = lerp(r, .15, sg); q = lerp(q, .012, sg); s = lerp(s, .012, sg);
    if (p.brasa) { const t = passo(.03, .0, Math.abs(n3(x * 11, y * 11, z * 11) - .5)); r += t * 5 * p.brasa[0]; q += t * 5 * p.brasa[1]; s += t * 5 * p.brasa[2]; }
    C.set([r * r * 2.2 + r * .25, q * q * 2.2 + q * .25, s * s * 2.2 + s * .25], i * 3);
    nd.fill(9); if (eC) { nd[2] = 0; nd[1] = Math.max(0, y - 1.47); } else for (const el of E) nd[el.b] = Math.min(nd[el.b], capsula(el, x, y, z));
    let mn = 9; for (const t of nd) mn = Math.min(mn, t); let ord = []; for (let k = 0; k < OSSO.length; k++) { w[k] = nd[k] > 8 ? 0 : Math.exp(-(nd[k] - mn) * 62); ord.push(k); }
    ord.sort((k, m) => w[m] - w[k]); let t = 0; for (let k = 0; k < 4; k++) t += w[ord[k]]; for (let k = 0; k < 4; k++) { SI[i * 4 + k] = ord[k]; SW[i * 4 + k] = w[ord[k]] / t; } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3));
  G.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); G.setIndex([...A.idx, ...B.idx.map(i => i + na)]);
  G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4);
  // olhos acesos
  const og = []; for (const s of [1, -1]) { const e = new THREE.SphereGeometry(.0105, 10, 8); e.translate(s * .035, .165, .084); og.push(e); }
  return { geo: G, J, olhos: THREE.mergeGeometries(og), p };
}
function instanciaCorpo(c) {
  const p = c.p, ossos = OSSO.map((n, i) => { const b = new THREE.Bone(); const q = PAI[i] < 0 ? [0, 0, 0] : c.J[PAI[i]]; b.position.set(c.J[i][0] - q[0], c.J[i][1] - q[1], c.J[i][2] - q[2]); return b; });
  ossos.forEach((b, i) => { if (PAI[i] >= 0) ossos[PAI[i]].add(b); });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: p.brasa ? .8 : .62, envMapIntensity: .8 });
  const m = new THREE.SkinnedMesh(c.geo, mat); m.add(ossos[0]); m.bind(new THREE.Skeleton(ossos)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  const ol = new THREE.Mesh(c.olhos, new THREE.MeshBasicMaterial({ color: new THREE.Color(...(p.olho || [4, 1.6, .3])), fog: false })); ossos[2].add(ol);
  const raiz = new THREE.Group(); raiz.add(m); m.scale.setScalar(p.esc || 1);
  return { raiz, malha: m, mat, ossos, olhos: ol };
}
const TIPOS = {
  andarilho: { nome: 'Andarilho', vida: 60, dano: 11, vel: [1.0, 1.5], xp: 11, sucata: 7, raio: .36, corpo: { sd: 1 } },
  corredor: { nome: 'Corredor', vida: 42, dano: 9, vel: [3.3, 4.0], xp: 14, sucata: 9, raio: .33, corpo: { sd: 4, g: .9, capuz: 1, furo: .66, camisa: [.13, .13, .15], calca: [.13, .11, .08], olho: [5, .9, .2] } },
  rastejante: { nome: 'Rastejante', vida: 46, dano: 10, vel: [1.9, 2.5], xp: 13, sucata: 8, raio: .4, rasteja: 1, corpo: { sd: 9, g: .92, furo: .5, regata: 1, careca: 1, camisa: [.24, .22, .17], pele: [.42, .38, .32] } },
  bruto: { nome: 'Brutamontes', vida: 330, dano: 26, vel: [1.15, 1.45], xp: 46, sucata: 32, raio: .58, pesado: 1, corpo: { sd: 13, g: 1.55, braco: 1.6, esc: 1.22, barriga: .45, careca: 1, regata: 1, furo: .62, camisa: [.42, .37, .3], calca: [.1, .08, .07], pele: [.4, .31, .27] } },
  cuspidor: { nome: 'Cuspidor', vida: 78, dano: 14, vel: [1.3, 1.7], xp: 24, sucata: 16, raio: .42, cospe: 1, corpo: { sd: 17, g: 1.08, barriga: 1, careca: 1, regata: 1, furo: .47, camisa: [.15, .17, .12], pele: [.27, .32, .19], olho: [.8, 4, .5], brasa: [.02, .085, .01] } },
  ceifador: { nome: 'O Ceifador', vida: 2600, dano: 34, vel: [1.7, 2.0], xp: 900, sucata: 600, raio: .85, pesado: 1, chefe: 1, corpo: { sd: 23, g: 1.35, braco: 1.45, esc: 1.85, chifres: 1, careca: 1, furo: .55, camisa: [.09, .06, .06], calca: [.07, .05, .05], pele: [.17, .12, .11], olho: [9, .8, .2], brasa: [.34, .05, .01] } },
};
const CORPOS = {};
const CARGA_CORPOS = Object.keys(TIPOS).map(k => () => { CORPOS[k] = [criaCorpo(TIPOS[k].corpo)]; });
CARGA_CORPOS.push(() => CORPOS.andarilho.push(criaCorpo({ sd: 6, g: 1.06, furo: .64, careca: 1, camisa: [.12, .17, .22], calca: [.16, .13, .09], pele: [.39, .35, .28] })));

// ---- mãos do jogador: punho fechado em volta de um eixo vertical ----
let MAO_D, MAO_E;
CARGA_CORPOS.push(() => {
  const E = [cap(0, [.03, .03, .018], [.034, -.036, .02], .02, .019, { k: .02 }), cap(0, [.012, .03, .036], [.016, -.034, .036], .016, .015, { k: .02 }), cap(1, [.036, -.03, .034], [.05, -.055, .09], .026, .027, { k: .025 }), cap(2, [.052, -.058, .095], [.14, -.17, .4], .036, .056, { k: .015 })];
  for (let i = 0; i < 4; i++) { const y = .036 - i * .0225, R = .0325 - (i === 3 ? .002 : 0), an = [-.25, .85, 1.9, 3.0], pt = an.map(a => [Math.cos(a) * R, y - Math.sin(a) * .003, -Math.sin(a) * R]); for (let j = 0; j < 3; j++) E.push(cap(j === 2 ? 3 : 0, pt[j], pt[j + 1], .0118 - j * .0008 - (i === 3 ? .001 : 0), .011 - j * .0009, { k: .004 })); }
  E.push(cap(0, [.014, .036, .036], [-.018, .05, .026], .0145, .0125, { k: .014 }), cap(3, [-.018, .05, .026], [-.034, .05, -.012], .0122, .0095, { k: .006 }));
  let u = 0; const f = (x, y, z) => { let d = 9, m = 9; for (const e of E) { const q = capsula(e, x, y, z); if (q < m) { m = q; u = e.b; } d = uniao(d, q, e.k); } if (u === 2) d += (n3(x * 40, y * 40, z * 26) - .5) * .02 - Math.sin(z * 90 + n3(x * 20, y * 20, z * 9) * 6) * .0022; if (u === 1) d -= .003; return d + (n3(x * 160, y * 160, z * 160) - .5) * .0016; };
  const M = malhaSDF(f, [-.06, -.25, -.055], [.21, .075, .42], .0052), n = M.pos.length / 3, faz = s => { const P = new Float32Array(M.pos), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const x = M.pos[i * 3], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2], d = f(x, y, z), z0 = u, e = .003, a = f(x + e, y, z) - d, b = f(x, y + e, z) - d, c = f(x, y, z + e) - d, l = 1 / Math.hypot(a, b, c), k = .7 + n3(x * 90, y * 90, z * 90) * .6; N.set([a * l * s, b * l, c * l], i * 3); P[i * 3] *= s;
      C.set((z0 === 3 ? [.27, .125, .075] : z0 === 2 ? [.036, .04, .043] : z0 === 1 ? [.012, .012, .014] : [.03, .027, .025]).map(t => t * k), i * 3); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setIndex(s > 0 ? M.idx : M.idx.map((_, i) => M.idx[i - i % 3 + 2 - i % 3])); return G; };
  MAO_D = faz(1); MAO_E = faz(-1);
});
