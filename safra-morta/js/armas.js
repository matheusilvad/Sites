'use strict';
// Armas em primeira pessoa. Cano aponta para -z, escala em metros.
const GM = {};
function naFrente(m) { // comprime a profundidade para a arma não entrar nas paredes
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z = (gl_Position.z + gl_Position.w) * .08 - gl_Position.w;'); }; return m;
}
function criaMateriaisArma() {
  const w = TEX.gasto, base = { normalMap: w.normalMap, roughnessMap: w.roughnessMap, normalScale: new THREE.Vector2(.5, .5) };
  GM.preto = naFrente(new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: .75, roughness: .62, ...base }));
  GM.poli = naFrente(new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: .1, roughness: .8, ...base }));
  GM.camo = naFrente(new THREE.MeshStandardMaterial({ map: TEX.camo, metalness: 1, roughness: 1, metalnessMap: TEX.camoMR, roughnessMap: TEX.camoMR, normalMap: w.normalMap, normalScale: new THREE.Vector2(.35, .35) }));
  GM.cobre = naFrente(new THREE.MeshStandardMaterial({ color: 0xc24a26, metalness: .8, roughness: .5, ...base }));
  GM.ouro = naFrente(new THREE.MeshStandardMaterial({ color: 0xa88145, metalness: .9, roughness: .55, ...base }));
  GM.aco = naFrente(new THREE.MeshStandardMaterial({ color: 0x5a5d62, metalness: .95, roughness: .42, ...base }));
  GM.lata = naFrente(new THREE.MeshStandardMaterial({ color: 0xc88a4a, metalness: 1, roughness: .3 }));
  GM.vao = naFrente(new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 1 }));
  GM.pele = naFrente(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }));
  GM.mira = naFrente(new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .8, .3), fog: false }));
}
class Peca {
  constructor() { this.m = new Map(); }
  p(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    if (g.userData.caixa !== false) { const P = g.attributes.position, N = g.attributes.normal, U = new Float32Array(P.count * 2), k = 5.2;
      for (let i = 0; i < P.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)); const px = P.getX(i), py = P.getY(i), pz = P.getZ(i); U.set(a >= b && a >= c ? [pz * k, py * k] : b >= c ? [pz * k, px * k] : [px * k, py * k], i * 2); }
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (this.m.get(mat) || this.m.set(mat, []).get(mat)).push(g); return this;
  }
  // perfil lateral [z,y] extrudado em x, com chanfro
  perfil(mat, pts, larg, bis = .003, x = 0) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))), b = Math.min(bis, larg * .4), g = new THREE.ExtrudeGeometry(s, { depth: larg - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, bevelOffset: -b }); g.translate(0, 0, -(larg - 2 * b) / 2); g.rotateY(-Math.PI / 2); return this.p(mat, g, x); }
  cx(mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const a = d / 2, b = h / 2, g = new Peca().perfil(mat, [[-a, -b], [a, -b], [a, b], [-a, b]], w, Math.min(w, h, d) * .16).m.get(mat)[0]; return this.p(mat, g, x, y, z, rx, ry, rz); }
  tubo(mat, r, r2, l, x, y, z, seg = 28) { const g = new THREE.CylinderGeometry(r, r2, l, seg); g.rotateX(-Math.PI / 2); return this.p(mat, g, x, y, z); }
  torno(mat, pts, x, y, z, seg = 32) { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[1], q[0])), seg); g.rotateX(-Math.PI / 2); return this.p(mat, g, x, y, z); }
  pino(mat, r, w, x, y, z, seg = 18) { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); return this.p(mat, g, x, y, z); }
  guarda(x, y, z, r, mat = GM.preto) { const g = new THREE.TorusGeometry(r, .0035, 8, 20, Math.PI); g.scale(1.15, 1, 2); g.rotateY(Math.PI / 2); g.rotateX(Math.PI); return this.p(mat, g, x, y, z); }
  fim() { const G = new THREE.Group(); for (const [mat, gs] of this.m) { const o = new THREE.Mesh(THREE.mergeGeometries(gs), mat); o.receiveShadow = true; o.frustumCulled = false; G.add(o); } return G; }
}
const empunha = (q, mat, z, y) => { q.perfil(mat, [[z - .02, y], [z + .026, y], [z + .046, y - .1], [z + .04, y - .108], [z + .004, y - .108], [z - .006, y - .06]], .031, .009); };
function pente(q, mat, z, y, l, curva, w, prof) { // carregador curvo com projéteis à mostra
  const f = [], t = []; for (let i = 0; i <= 8; i++) { const k = i / 8; f.push([z - prof / 2 - curva * k * k, y - l * k]); t.unshift([z + prof / 2 - curva * k * k * .86, y - l * k]); }
  q.perfil(mat, [...f, ...t], w, .004); for (let i = 1; i < 6; i++) q.cx(GM.preto, w + .002, .003, prof * .8, 0, y - l * i / 6.5, z - curva * (i / 6.5) ** 2);
  for (const s of [-1, 1]) { const b = new THREE.LatheGeometry([[0, -.014], [.0028, -.011], [.0047, -.002], [.005, .012]].map(p => new THREE.Vector2(...p)), 14); q.p(GM.cobre, b, s * w * .16, y + .006, z - .004, -Math.PI / 2); q.tubo(GM.lata, .0052, .0052, .016, s * w * .16, y + .006, z + .016, 14); }
}
function supressor(q, y, z, r = .0215, l = .13) {
  const p = [[0, .008], [0, r * .82], [.005, r]]; for (let i = 0; i < 6; i++) p.push([.012 + i * .0045, r], [.0135 + i * .0045, r * .93], [.015 + i * .0045, r * .93], [.0162 + i * .0045, r]); p.push([l - .006, r], [l, r * .84], [l, .008], [l - .02, .006]);
  q.torno(GM.preto, p, 0, y, z); q.tubo(GM.vao, .0062, .0062, .002, 0, y, z - l + .014);
}
function trilho(q, y, z0, z1, w = .02) { q.cx(GM.preto, w, .006, z0 - z1, 0, y, (z0 + z1) / 2); for (let z = z1 + .006; z < z0 - .004; z += .0105) q.cx(GM.preto, w + .002, .0045, .0055, 0, y + .004, z); }
function massaCobre(q, y, z) { q.cx(GM.ouro, .014, .016, .02, 0, y + .006, z); for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, .012, 0], [s * .009, .018, 0], [s * .0125, .028, 0], [s * .0105, .039, 0]].map(v => new THREE.Vector3(...v))); q.p(GM.cobre, new THREE.TubeGeometry(c, 12, .0028, 8), 0, y, z); } q.p(GM.preto, new THREE.CylinderGeometry(.0009, .0016, .018, 8), 0, y + .021, z); }
function alca(q, y, z) { q.cx(GM.preto, .024, .008, .016, 0, y + .004, z); for (const s of [-1, 1]) q.cx(GM.preto, .005, .022, .01, s * .0095, y + .015, z); }

const ARMAS = {
  pistola: { nome: 'Garrucha 9', tipo: 'Pistola', dano: 27, rpm: 330, pente: 12, reserva: Infinity, recarga: 1.15, abre: .011, mira: .003, coice: .03, preco: 0, som: 'pistola',
    cria() { const q = new Peca(), c = new Peca();
      q.perfil(GM.camo, [[-.15, .008], [-.155, .02], [-.155, .036], [-.148, .044], [.028, .044], [.036, .034], [.036, .008]], .027, .005); for (let i = 0; i < 7; i++) q.cx(GM.cobre, .0285, .026, .0028, 0, .026, .004 + i * .0052);
      q.perfil(GM.preto, [[-.14, -.012], [-.14, .009], [.036, .009], [.03, -.006], [-.03, -.012]], .024, .004); q.tubo(GM.aco, .0068, .0068, .02, 0, .027, -.152); q.tubo(GM.vao, .0045, .0045, .002, 0, .027, -.163);
      empunha(q, GM.ouro, .002, -.004); q.guarda(0, -.012, -.044, .024); q.perfil(GM.cobre, [[-.044, -.01], [-.036, -.01], [-.036, -.024], [-.044, -.032], [-.048, -.03]], .007, .002); q.pino(GM.aco, .004, .029, 0, 0, -.02);
      massaCobre(q, .034, -.14); alca(q, .042, .022);
      c.perfil(GM.preto, [[-.012, 0], [.018, 0], [.034, -.098], [.006, -.098]], .021, .003); c.cx(GM.cobre, .03, .008, .046, 0, -.105, .021);
      return { q, c, boca: [0, .027, -.17], mao: [0, -.05, .022, -.18], esq: [.012, -.07, .018, -.18, 0, -.15], pose: [.13, -.15, -.36], mira: [0, -.071, -.3], ejeta: [.015, .04, -.05] }; } },
  smg: { nome: 'Víbora .45', tipo: 'Submetralhadora', dano: 18, rpm: 780, pente: 32, reserva: 224, recarga: 1.7, abre: .022, mira: .009, coice: .017, auto: 1, preco: 300, som: 'smg',
    cria() { const q = new Peca(), c = new Peca();
      q.torno(GM.camo, [[0, 0], [0, .021], [.004, .0245], [.232, .0245], [.236, .022], [.236, 0]], 0, .038, .1); q.perfil(GM.camo, [[-.13, -.008], [-.13, .03], [.1, .03], [.1, -.002], [.06, -.014], [-.06, -.014]], .043, .006);
      q.perfil(GM.camo, [[-.33, .012], [-.335, .044], [-.32, .056], [-.13, .06], [-.13, -.004], [-.2, -.004]], .042, .008); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { q.cx(GM.vao, .002, .012, .036, s * .0208, .032, -.18 - i * .05); q.cx(GM.preto, .0015, .017, .041, s * .0203, .032, -.18 - i * .05); }
      q.perfil(GM.cobre, [[-.152, -.012], [-.162, .062], [-.136, .065], [-.128, .03], [-.112, -.02]], .0475, .004); for (let i = 0; i < 6; i++) q.cx(GM.cobre, .034, .004, .0028, 0, .0655, -.158 + i * .0045);
      q.tubo(GM.aco, .011, .011, .05, 0, .034, -.35); for (let i = 0; i < 4; i++) q.tubo(GM.preto, .0145, .0145, .004, 0, .034, -.34 - i * .008); supressor(q, .034, -.37, .023, .15);
      trilho(q, .064, .08, -.1); massaCobre(q, .058, -.305); q.cx(GM.preto, .03, .02, .034, 0, .073, .02); q.p(GM.preto, new THREE.TorusGeometry(.017, .0032, 10, 28), 0, .097, .02); q.p(GM.cobre, new THREE.TorusGeometry(.0172, .0014, 8, 28), 0, .097, .0235); q.p(GM.mira, new THREE.SphereGeometry(.0009, 8, 8), 0, .097, .02);
      q.perfil(GM.camo, [[-.105, -.05], [-.1, -.008], [-.045, -.008], [-.047, -.05]], .036, .005); empunha(q, GM.poli, .035, -.01); q.guarda(0, -.014, -.012, .026); q.perfil(GM.cobre, [[-.012, -.012], [-.003, -.012], [-.004, -.026], [-.013, -.036], [-.017, -.033]], .007, .002);
      for (const s of [-1, 1]) { q.pino(GM.aco, .0055, .003, s * .023, .004, -.03); q.pino(GM.preto, .009, .004, s * .0235, .002, .03); q.cx(GM.preto, .005, .007, .026, s * .026, .006, .02, .5); q.pino(GM.aco, .003, .004, s * .0235, -.004, .062); }
      q.pino(GM.cobre, .0135, .01, .029, .043, .088); q.pino(GM.preto, .017, .008, .025, .043, .088); q.pino(GM.aco, .005, .004, .035, .043, .088); q.torno(GM.cobre, [[0, .012], [.002, .02], [.02, .02], [.022, .012]], 0, .038, .124); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; q.cx(GM.cobre, .003, .003, .018, Math.cos(a) * .02, .038 + Math.sin(a) * .02, .113); }
      q.perfil(GM.ouro, [[.12, .02], [.12, .056], [.3, .05], [.312, .044], [.312, -.075], [.29, -.078], [.262, -.02], [.17, .012]], .036, .008); q.cx(GM.poli, .038, .122, .012, 0, -.016, .318);
      q.p(GM.poli, new THREE.CylinderGeometry(.0165, .0195, .092, 20), 0, -.058, -.236, .28); for (let i = 0; i < 6; i++) q.p(GM.preto, new THREE.TorusGeometry(.0188, .002, 6, 20), 0, -.045 - i * .01, -.239 - i * .003, Math.PI / 2 + .28); q.cx(GM.preto, .03, .018, .04, 0, -.008, -.226);
      pente(c, GM.preto, -.075, -.03, .15, .035, .025, .036); c.cx(GM.ouro, .03, .012, .044, 0, -.178, -.108, .3);
      return { q, c, boca: [0, .034, -.525], mao: [0, -.055, .052, -.2], esq: [0, -.052, -.238, .28, 0, 0], pose: [.135, -.155, -.3], mira: [0, -.097, -.24], ejeta: [.026, .035, -.04] }; } },
  escopeta: { nome: 'Coiceira 12', tipo: 'Espingarda', dano: 15, balins: 9, rpm: 78, pente: 6, reserva: 42, recarga: 2.3, abre: .062, mira: .046, coice: .095, preco: 240, som: 'escopeta', bomba: 1,
    cria() { const q = new Peca(), c = new Peca();
      q.perfil(GM.camo, [[-.12, -.016], [-.12, .036], [-.1, .046], [.06, .046], [.082, .03], [.082, -.016]], .042, .007); q.cx(GM.vao, .003, .016, .06, .0205, .022, -.03); q.cx(GM.aco, .003, .012, .05, .0203, .022, -.026);
      q.tubo(GM.preto, .0125, .0125, .44, 0, .03, -.32); q.tubo(GM.vao, .0095, .0095, .002, 0, .03, -.541); q.tubo(GM.aco, .0115, .0115, .36, 0, .002, -.28); q.tubo(GM.cobre, .013, .013, .02, 0, .002, -.465); q.cx(GM.preto, .02, .044, .014, 0, .016, -.44);
      trilho(q, .05, .055, -.09); massaCobre(q, .036, -.52); alca(q, .054, .03); q.perfil(GM.ouro, [[.08, -.014], [.08, .03], [.12, .024], [.32, .012], [.335, 0], [.33, -.1], [.3, -.104], [.17, -.05], [.14, -.095], [.115, -.1], [.1, -.05]], .037, .012); q.cx(GM.poli, .039, .11, .014, 0, -.045, .342);
      q.guarda(0, -.014, .03, .026); q.perfil(GM.cobre, [[.028, -.012], [.037, -.012], [.036, -.026], [.027, -.036], [.023, -.033]], .007, .002); q.cx(GM.preto, .008, .02, .13, -.025, .018, -.02); for (let i = 0; i < 5; i++) q.p(GM.cobre, new THREE.CylinderGeometry(.0085, .0085, .036, 14), -.034, .02, -.07 + i * .025), q.p(GM.lata, new THREE.CylinderGeometry(.009, .009, .008, 14), -.034, .0, -.07 + i * .025);
      c.torno(GM.poli, [[0, .012], [0, .021], [.006, .024], [.13, .023], [.136, .012]], 0, .002, -.2); for (let i = 0; i < 9; i++) c.p(GM.camo, new THREE.TorusGeometry(.0232, .0024, 6, 22), 0, .002, -.212 - i * .0135);
      return { q, c, bomba: 1, boca: [0, .03, -.55], mao: [0, -.05, .118, -.32], esq: [0, -.012, -.27, 1.45, 0, .25], pose: [.13, -.145, -.3], mira: [0, -.076, -.24], ejeta: [.024, .025, -.03] }; } },
  fuzil: { nome: 'Trovão 7.62', tipo: 'Fuzil', dano: 37, rpm: 560, pente: 30, reserva: 180, recarga: 2.05, abre: .02, mira: .004, coice: .028, auto: 1, preco: 650, som: 'fuzil',
    cria() { const q = new Peca(), c = new Peca();
      q.perfil(GM.camo, [[-.14, -.004], [-.14, .05], [-.12, .058], [.08, .058], [.1, .044], [.1, .006], [.05, -.012], [-.12, -.012]], .042, .007); q.perfil(GM.camo, [[-.42, .012], [-.42, .046], [-.405, .058], [-.14, .058], [-.14, -.004], [-.38, .002]], .044, .009);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { q.cx(GM.vao, .002, .011, .03, s * .0218, .03, -.18 - i * .046); q.cx(GM.preto, .0015, .016, .035, s * .0213, .03, -.18 - i * .046); }
      q.perfil(GM.cobre, [[-.158, -.012], [-.166, .063], [-.14, .063], [-.128, -.018]], .0475, .004); q.tubo(GM.aco, .0095, .0095, .1, 0, .032, -.46); supressor(q, .032, -.49, .0185, .11); trilho(q, .062, .08, -.4); massaCobre(q, .062, -.39);
      q.cx(GM.preto, .03, .016, .06, 0, .075, -.02); q.torno(GM.preto, [[0, .0135], [0, .0185], [.012, .0185], [.018, .0165], [.07, .0165], [.076, .0195], [.092, .0195], [.092, .015], [.02, .0132]], 0, .102, .03); q.p(GM.cobre, new THREE.TorusGeometry(.0188, .0018, 8, 28), 0, .102, .02); q.p(GM.mira, new THREE.SphereGeometry(.0008, 8, 8), 0, .102, -.04);
      q.perfil(GM.camo, [[-.108, -.045], [-.104, -.008], [-.036, -.008], [-.04, -.045]], .036, .005); empunha(q, GM.poli, .04, -.008); q.guarda(0, -.012, -.004, .027); q.perfil(GM.cobre, [[-.004, -.01], [.005, -.01], [.004, -.025], [-.005, -.034], [-.009, -.031]], .007, .002);
      q.cx(GM.vao, .003, .014, .05, .0205, .034, -.05); for (const s of [-1, 1]) q.pino(GM.aco, .005, .003, s * .0225, .002, .055); q.tubo(GM.aco, .014, .014, .1, 0, .036, .15); q.perfil(GM.ouro, [[.15, .012], [.15, .058], [.31, .058], [.32, .05], [.32, -.07], [.298, -.074], [.25, -.004]], .036, .009); q.cx(GM.poli, .038, .126, .014, 0, -.008, .326);
      pente(c, GM.preto, -.072, -.02, .165, .05, .026, .05); c.cx(GM.cobre, .031, .012, .056, 0, -.184, -.116, .35);
      return { q, c, boca: [0, .032, -.605], mao: [0, -.053, .058, -.2], esq: [0, -.004, -.28, 1.45, 0, .25], pose: [.135, -.16, -.3], mira: [0, -.102, -.22], ejeta: [.026, .034, -.05] }; } },
};
const MODELO = {};
function montaArma(id) {
  const d = ARMAS[id].cria(), g = new THREE.Group(), corpo = d.q.fim(), pen = d.c.fim(); g.add(corpo, pen);
  const mao = (geo, m) => { const o = new THREE.Mesh(geo, GM.pele); o.position.set(m[0], m[1], m[2]); o.rotation.set(m[3] || 0, m[4] || 0, m[5] || 0); o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; };
  const dir = mao(MAO_D, d.mao), esq = mao(MAO_E, d.esq); esq.userData.base = { p: esq.position.clone(), r: esq.rotation.clone() };
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), naFrente(new THREE.MeshBasicMaterial({ map: TEX.clarao, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: new THREE.Color(3, 2.2, 1.4) }))); fl.position.set(...d.boca); fl.visible = false; fl.frustumCulled = false; g.add(fl);
  MODELO[id] = { ...d, g, corpo, pen, dir, esq, fl }; g.visible = false; return MODELO[id];
}
