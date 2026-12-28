'use strict';
// Matemática, ruído e texturas: nada é baixado, tudo é gerado aqui.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const passo = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const amortece = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
function semente(s) {
  return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const PERM = new Uint8Array(1024), VAL = new Float32Array(256);
{ const r = semente(7), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 1024; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) VAL[i] = r(); }

// ruído 2D que se repete a cada p células (p <= 256)
function n2(x, y, p) {
  let xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  xi = ((xi % p) + p) % p; yi = ((yi % p) + p) % p;
  const x1 = (xi + 1) % p, y1 = (yi + 1) % p;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = VAL[PERM[PERM[xi] + yi]], b = VAL[PERM[PERM[x1] + yi]], c = VAL[PERM[PERM[xi] + y1]], d = VAL[PERM[PERM[x1] + y1]];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(u, v, p, o = 4) {
  let s = 0, a = .5, t = 0;
  for (let i = 0; i < o; i++) { s += a * n2(u * p + i * 17, v * p + i * 31, p); t += a; a *= .5; p *= 2; }
  return s / t;
}
function n3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  const h = (i, j, k) => VAL[PERM[PERM[PERM[X + i] + Y + j] + Z + k]];
  const a = lerp(lerp(h(0, 0, 0), h(1, 0, 0), fx), lerp(h(0, 1, 0), h(1, 1, 0), fx), fy);
  const b = lerp(lerp(h(0, 0, 1), h(1, 0, 1), fx), lerp(h(0, 1, 1), h(1, 1, 1), fx), fy);
  return lerp(a, b, fz);
}

function dataTex(data, n, srgb) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// fn(u,v,o) preenche o.r o.g o.b (cor), o.h (altura) e o.ro (aspereza)
function superficie(n, forca, fn) {
  const cor = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rug = new Uint8Array(n * n * 4), H = new Float32Array(n * n);
  const o = { r: 0, g: 0, b: 0, h: 0, ro: .9 };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    fn(x / n, y / n, o); H[i] = o.h; const k = i * 4;
    cor[k] = clamp(o.r) * 255; cor[k + 1] = clamp(o.g) * 255; cor[k + 2] = clamp(o.b) * 255; cor[k + 3] = 255;
    rug[k] = 255; rug[k + 1] = clamp(o.ro) * 255; rug[k + 2] = 255; rug[k + 3] = 255;
  }
  normais(H, nor, n, forca);
  return { map: dataTex(cor, n, true), normalMap: dataTex(nor, n), roughnessMap: dataTex(rug, n) };
}
function normais(H, nor, n, forca) {
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const dx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * forca, dy = (H[((y + 1) % n) * n + x] - H[((y + n - 1) % n) * n + x]) * forca;
    const l = 1 / Math.hypot(dx, dy, 1), k = i * 4;
    nor[k] = (-dx * l * .5 + .5) * 255; nor[k + 1] = (-dy * l * .5 + .5) * 255; nor[k + 2] = (l * .5 + .5) * 255; nor[k + 3] = 255;
  }
}
function tela(n, m, desenha) {
  const c = document.createElement('canvas'); c.width = n; c.height = m; desenha(c.getContext('2d'), n, m); return c;
}
function texTela(n, m, desenha, rep) {
  const t = new THREE.CanvasTexture(tela(n, m, desenha)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// textura pintada em canvas, com relevo tirado da luminosidade
function superficieTela(n, forca, ro, desenha) {
  const c = tela(n, n, desenha), px = c.getContext('2d').getImageData(0, 0, n, n).data;
  const H = new Float32Array(n * n), nor = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4; H[(n - 1 - y) * n + x] = (px[k] * .5 + px[k + 1] * .4 + px[k + 2] * .1) / 255; }
  normais(H, nor, n, forca);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return { map: t, normalMap: dataTex(nor, n), roughness: ro };
}
// traço que atravessa a borda e reaparece do outro lado, para a textura emendar
function tracoEmenda(g, n, x, y, dx, dy, cor, w) {
  g.strokeStyle = cor; g.lineWidth = w;
  for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
    if (x + ox < -60 || x + ox > n + 60 || y + oy < -60 || y + oy > n + 60) continue;
    g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx, y + oy + dy); g.stroke();
  }
}

const TEX = {}, MAT = {};
const vento = { value: 0 };
function comVento(m, amp) {
  m.onBeforeCompile = s => { s.uniforms.uT = vento;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 wp = vec4(position,1.); 
        #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
        #endif
        float k = ${amp.toFixed(3)} * clamp(position.y,0.,3.);
        transformed.x += sin(uT*1.7 + wp.x*.7 + wp.z*.5)*k; transformed.z += cos(uT*1.3 + wp.x*.4 - wp.z*.6)*k*.7; }`); };
  return m;
}
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });

// etapas de carga; cada uma cabe num quadro para a barra andar
const CARGA_TEX = [
  () => { const o = superficie(512, 5, (u, v, o) => {
      const a = fbm(u, v, 6, 5), b = fbm(u + .3, v + .7, 22, 3), p = fbm(u, v, 48, 2), poca = passo(.56, .66, fbm(u + .5, v, 4, 3));
      const seixo = passo(.66, .76, b); const l = .22 + a * .32 + (p - .5) * .22 + seixo * .12;
      o.r = l * 1.0 * (1 - poca * .45); o.g = l * .82 * (1 - poca * .42); o.b = l * .64 * (1 - poca * .32);
      o.h = a * .55 + p * .16 * (1 - poca) + seixo * .28 - poca * .06; o.ro = lerp(.97, .62, poca); });
    MAT.terra = std({ ...o, roughness: 1 }); },
  () => { const o = superficie(512, 4, (u, v, o) => {
      const t = u * 4, i = Math.floor(t), f = t - i, s = VAL[i * 37 & 255];
      const veio = n2(u * 64 + s * 40, v * 4 + s * 9 + fbm(u, v, 4, 2) * 3, 256) , fino = n2(u * 200, v * 7 + s * 50, 256);
      const fresta = Math.min(f, 1 - f), g = passo(.012, .045, fresta);
      const l = (.26 + s * .12 + veio * .2 + fino * .12) * lerp(.18, 1, g);
      o.r = l * 1.05; o.g = l * .83; o.b = l * .66; o.h = g * .6 + veio * .22 + fino * .16; o.ro = .82 + fino * .18; });
    MAT.madeira = std({ ...o }); },
  () => { MAT.feno = std(superficieTela(512, 2.6, .95, (g, n) => { const r = semente(3); g.fillStyle = '#3c2f14'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 9000; i++) { const a = (r() - .5) * 1.1 + (r() < .25 ? 1.3 : 0), l = 14 + r() * 34, b = 45 + r() * 120 * (i / 9000) + 25;
        tracoEmenda(g, n, r() * n, r() * n, Math.cos(a) * l, Math.sin(a) * l, `rgb(${b * 1.12 | 0},${b * .86 | 0},${b * .42 | 0})`, .8 + r() * 1.5); } })); },
  () => { const o = superficie(512, 4, (u, v, o) => {
      const tx = u * 6, ty = v * 6, fx = tx % 1, fy = ty % 1, id = VAL[PERM[(tx | 0) + 9 * (ty | 0)]], e = Math.min(fx, 1 - fx, fy, 1 - fy), g = passo(.015, .04, e);
      const s = fbm(u, v, 5, 5), f = fbm(u + .4, v + .1, 24, 3), suj = passo(.42, .72, s), l = lerp(.16, .5 + id * .1, g) * (1 - suj * .55) * (.8 + f * .3);
      const sangue = passo(.66, .72, fbm(u + .2, v + .6, 4, 4));
      o.r = lerp(l, .2, sangue); o.g = lerp(l * .98, .03, sangue); o.b = lerp(l * .9, .025, sangue); o.h = g * .5 + f * .1; o.ro = lerp(.28, .85, suj) + (1 - g) * .3; });
    MAT.azulejo = std({ ...o }); },
  () => { const o = superficie(512, 4, (u, v, o) => {
      const lin = Math.floor(v * 6), x = u * 4 + (lin & 1) * .5, fx = x - Math.floor(x), fy = v * 6 - lin, id = VAL[PERM[(Math.floor(x) & 3) + lin * 11]];
      const w = (fbm(u, v, 12, 3) - .5) * .09, e = Math.min(fx * 1.5, (1 - fx) * 1.5, fy, 1 - fy) + w, g = passo(.02, .09, e), s = fbm(u, v, 10, 5), mus = passo(.55, .75, fbm(u + .6, v + .2, 5, 4));
      const l = lerp(.1, .24 + id * .13 + s * .16, g); o.r = l * lerp(1, .7, mus); o.g = l * lerp(.97, .86, mus); o.b = l * lerp(.98, .5, mus); o.h = g * .7 + s * .4; o.ro = .92; });
    MAT.pedra = std({ ...o }); },
  () => { const o = superficie(512, 3, (u, v, o) => {
      const on = Math.sin(u * TAU * 10) * .5 + .5, f = fbm(u, v, 6, 5), r = passo(.42, .64, f + (fbm(u, v, 40, 2) - .5) * .25), g = n2(u * 90, v * 3, 90);
      const l = .34 + on * .06 + g * .06; o.r = lerp(l, .33 + f * .16, r); o.g = lerp(l * 1.02, .15 + f * .1, r); o.b = lerp(l * 1.06, .07 + f * .05, r); o.h = on * 1.5 + f * .25; o.ro = lerp(.45, .95, r); });
    MAT.zinco = std({ ...o, metalness: .45 });
    const q = superficie(256, 2, (u, v, o) => { const f = fbm(u, v, 6, 5), r = passo(.46, .7, f), a = fbm(u, v, 30, 2), l = .2 + a * .12; o.r = lerp(l, .36, r); o.g = lerp(l, .17, r); o.b = lerp(l * 1.05, .08, r); o.h = f * .6 + a * .3; o.ro = lerp(.5, .95, r); });
    MAT.ferro = std({ ...q, metalness: .6 }); },
  () => { MAT.casca = std(superficieTela(256, 4, .95, (g, n) => { const r = semente(5); g.fillStyle = '#231c17'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 1500; i++) { const b = 26 + r() * 62; tracoEmenda(g, n, r() * n, r() * n, (r() - .5) * 8, 16 + r() * 40, `rgb(${b * 1.1 | 0},${b * .92 | 0},${b * .8 | 0})`, 1 + r() * 3); } }));
    const folha = texTela(512, 512, (g, n) => { const r = semente(9);
      for (let i = 0; i < 230; i++) { const a = r() * TAU, d = Math.sqrt(r()) * n * .4, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, s = 17 + r() * 21, k = .55 + r() * .75;
        g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = `rgb(${66 * k | 0},${82 * k | 0},${34 * k | 0})`;
        g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * .2, -s * .62, s, 0); g.quadraticCurveTo(-s * .2, s * .62, -s, 0); g.fill();
        g.strokeStyle = `rgba(150,150,90,${.35 * k})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); } });
    MAT.folha = comVento(std({ map: folha, alphaTest: .45, side: THREE.DoubleSide, roughness: .75 }), .012);
    const capim = texTela(256, 256, (g, n) => { const r = semente(12);
      for (let i = 0; i < 70; i++) { const x = n * (.12 + r() * .76), h = n * (.35 + r() * .6), t = (r() - .5) * 90, w = 2.5 + r() * 4, k = .5 + r() * .8;
        g.fillStyle = `rgb(${112 * k | 0},${98 * k | 0},${50 * k | 0})`; g.beginPath(); g.moveTo(x - w, n); g.quadraticCurveTo(x, n - h * .6, x + t, n - h); g.quadraticCurveTo(x + w, n - h * .5, x + w, n); g.fill(); } });
    MAT.capim = comVento(new THREE.MeshStandardMaterial({ map: capim, alphaTest: .4, side: THREE.DoubleSide, roughness: 1 }), .09);
    const milho = texTela(256, 512, (g, w, h) => { const r = semente(21); g.lineCap = 'round';
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8d7a3c'); gr.addColorStop(1, '#4d4a22'); g.strokeStyle = gr; g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2 + 6, 40); g.stroke();
      for (let i = 0; i < 15; i++) { const y = h - 40 - i * 29, s = i & 1 ? 1 : -1, l = 62 + r() * 58, k = .55 + r() * .6; g.fillStyle = `rgb(${124 * k | 0},${112 * k | 0},${50 * k | 0})`;
        g.beginPath(); g.moveTo(w / 2, y + 7); g.quadraticCurveTo(w / 2 + s * l * .5, y - 62, w / 2 + s * l, y + 14 + r() * 46); g.quadraticCurveTo(w / 2 + s * l * .45, y - 34, w / 2, y - 9); g.fill(); }
      g.strokeStyle = '#a08a4e'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w / 2 + 5, 56); g.lineTo(w / 2 + 5 + (i - 4) * 9, 6 + Math.abs(i - 4) * 5); g.stroke(); } });
    MAT.milho = comVento(new THREE.MeshStandardMaterial({ map: milho, alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }), .03); },
  () => { // camuflagem marinho com trama dourada, como na referência
    const pinta = (g, n) => { const r = semente(31); g.fillStyle = '#1d2531'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 90; i++) { g.fillStyle = ['#26303f', '#151b25', '#303a48', '#1a222d'][i & 3]; const x = r() * n, y = r() * n, R = 22 + r() * 60;
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, q = R * (.5 + VAL[(i * 9 + k) & 255] * .8); g.lineTo(x + ox + Math.cos(a) * q * 1.6, y + oy + Math.sin(a) * q * .7); } g.fill(); } }
      return r; };
    const base = tela(1024, 1024, (g, n) => { const r = pinta(g, n);
      g.strokeStyle = '#c9a052'; g.lineWidth = 3.2; g.globalAlpha = .92; const p = n / 12;
      for (let i = -12; i < 24; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p + n, n); g.stroke(); g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p - n, n); g.stroke(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 14; i++) { g.save(); g.translate(r() * n, r() * n); g.rotate(r() * 3); g.fillStyle = ['#1d2531', '#1a212c', '#222b38'][i % 3]; g.beginPath(); g.ellipse(0, 0, 120, 44, 0, 0, TAU); g.fill(); g.restore(); }
      for (let i = 0; i < 70; i++) { g.fillStyle = '#d9512c'; g.beginPath(); g.ellipse(r() * n, r() * n, 2 + r() * 7, 1.5 + r() * 4, r() * 3, 0, TAU); g.fill(); }
      g.lineWidth = 1; for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(190,200,215,${r() * .3})`; const x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 70, y + (r() - .5) * 26); g.stroke(); } });
    const t = new THREE.CanvasTexture(base); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; TEX.camo = t;
    const px = base.getContext('2d').getImageData(0, 0, 1024, 1024).data, n = 512, mr = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * 2 * 1024 + x * 2) * 4, i = ((n - 1 - y) * n + x) * 4, ouro = px[k] > px[k + 2] * 1.25 ? 1 : 0, a = fbm(x / n, y / n, 16, 3);
      mr[i] = 255; mr[i + 1] = (ouro ? .3 : .34 + a * .3) * 255; mr[i + 2] = (ouro ? 1 : .45) * 255; mr[i + 3] = 255; }
    TEX.camoMR = dataTex(mr, n);
    TEX.gasto = superficie(256, 1.4, (u, v, o) => { const a = fbm(u, v, 18, 4), b = n2(u * 128, v * 10, 128); o.r = o.g = o.b = .82 + a * .18; o.h = a * .6 + b * .15; o.ro = .55 + a * .7; }); },
  () => { const rad = (n, p) => texTela(n, n, (g) => { const d = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [a, c] of p) d.addColorStop(a, c); g.fillStyle = d; g.fillRect(0, 0, n, n); });
    TEX.ponto = rad(64, [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
    TEX.halo = rad(256, [[0, 'rgba(255,255,255,.9)'], [.2, 'rgba(255,255,255,.35)'], [.5, 'rgba(255,255,255,.09)'], [1, 'rgba(255,255,255,0)']]);
    TEX.clarao = texTela(256, 256, (g, n) => { const r = semente(4); g.translate(n / 2, n / 2); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + r() * .3, l = n * (.22 + r() * .26), d = g.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l); d.addColorStop(0, 'rgba(255,245,210,1)'); d.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = d; g.beginPath(); g.moveTo(Math.cos(a + 1.5) * 15, Math.sin(a + 1.5) * 15); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a - 1.5) * 15, Math.sin(a - 1.5) * 15); g.fill(); }
      const d = g.createRadialGradient(0, 0, 0, 0, 0, 56); d.addColorStop(0, 'rgba(255,255,240,1)'); d.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = d; g.beginPath(); g.arc(0, 0, 56, 0, TAU); g.fill(); });
    TEX.sangue = texTela(256, 256, (g, n) => { const r = semente(15); g.fillStyle = '#4a0808'; for (let i = 0; i < 90; i++) { const a = r() * TAU, d = r() * r() * n * .46; g.beginPath(); g.arc(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, 2 + (1 - d / n * 2) * 26 * r(), 0, TAU); g.fill(); } });
    TEX.nevoa = texTela(256, 256, (g, n) => { const d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4, R = Math.hypot(x / n - .5, y / n - .5) * 2, f = fbm(x / n, y / n, 4, 5); d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = clamp((1 - R) * 1.5) * clamp((f - .28) * 2.1) * 255; } g.putImageData(d, 0, 0); });
    TEX.ritual = texTela(512, 512, (g, n) => { const r = semente(77); g.translate(n / 2, n / 2);
      const d = g.createRadialGradient(0, 0, 20, 0, 0, n / 2); d.addColorStop(0, 'rgba(255,40,60,.5)'); d.addColorStop(.55, 'rgba(255,20,45,.24)'); d.addColorStop(1, 'rgba(255,0,30,0)'); g.fillStyle = d; g.fillRect(-n / 2, -n / 2, n, n);
      g.strokeStyle = 'rgba(255,215,205,1)'; g.lineWidth = 7; for (const R of [205, 178, 96]) { g.beginPath(); for (let a = 0; a <= 90; a++) { const q = R + (r() - .5) * 7; g.lineTo(Math.cos(a / 90 * TAU) * q, Math.sin(a / 90 * TAU) * q); } g.stroke(); }
      g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 7; i++) { const a = i * 3 / 7 * TAU; g.lineTo(Math.cos(a) * 178, Math.sin(a) * 178); } g.stroke();
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.save(); g.rotate(a); g.beginPath(); g.moveTo(184, -6); g.lineTo(199, (r() - .5) * 14); g.lineTo(186, 7); g.stroke(); g.restore(); } });
    MAT.liso = std({ roughness: .8 }); MAT.metal = std({ roughness: .4, metalness: .85, roughnessMap: TEX.gasto.roughnessMap });
    MAT.brilho = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); },
];

// ---- céu pintado por shader e assado num cubemap ----
const ceuU = {}; for (const k of ['topo', 'meio', 'hor', 'sol', 'nuvE', 'nuvL']) ceuU[k] = { value: new THREE.Color() };
ceuU.dir = { value: new THREE.Vector3() }; ceuU.cob = { value: .5 }; ceuU.astro = { value: 0 };
const ceuMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: ceuU,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 topo,meio,hor,sol,nuvE,nuvL,dir; uniform float cob,astro;
  float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<7;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
  void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,dir),0.);
    vec3 c=mix(hor,meio,smoothstep(0.,.28,y)); c=mix(c,topo,smoothstep(.2,.85,y));
    c+=sol*(pow(s,5.)*.35+pow(s,40.)*.6)*(1.-smoothstep(.3,.9,y));
    c+=sol*astro*(smoothstep(.9988,.9992,s)*4.+pow(s,350.)*.8);
    vec2 p=v.xz/(y+.22)*1.25; vec2 w=vec2(fb(p*.7+4.),fb(p*.7+9.)); float a=fb(p*.9+w*1.7), b=fb((p+dir.xz*.35)*.9+w*1.7);
    float m=smoothstep(1.-cob,1.-cob+.32,a+.12); float luz=clamp((a-b)*2.6+.42,0.,1.);
    vec3 nv=mix(nuvE,nuvL,luz*(.35+.65*pow(s*.5+.5,2.))); nv+=sol*pow(s,8.)*.3*luz;
    c=mix(c,nv,m*smoothstep(.0,.16,y)*.92); c=mix(c,hor*.8,1.-smoothstep(-.12,0.,v.y)); gl_FragColor=vec4(c,1.); }` });
const ceuCena = new THREE.Scene(); ceuCena.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 20), ceuMat));

// névoa que esquenta na direção do sol
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  vec3 corNev = fogColor;
  #if defined(STANDARD) && NUM_DIR_LIGHTS > 0
    { float qs = max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.); corNev += directionalLights[0].color * pow(qs, 6.) * .055; }
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, corNev, fogFactor );
#endif`;
