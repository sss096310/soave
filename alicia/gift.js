// The parcel: crumpled paper, a satin bow you pull undone, four flaps that peel open.
// One world unit is one CSS pixel; the origin is the knot.
import * as T from './three.module.min.js';
import { reveal, scatter } from './wall.js';

const canvas = document.getElementById('gift'), label = document.getElementById('pull');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t), PI = Math.PI;
const finish = () => { reveal(); scatter(); document.body.classList.add('busy', 'done'); };

let gl;
try { gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { finish(); }
if (gl) start();

async function start() {
  const touch = matchMedia('(pointer:coarse)').matches, still = Math.min(devicePixelRatio, 2), moving = touch ? Math.min(still, 1.5) : still;
  gl.setPixelRatio(still);
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 20000);

  // softbox studio, so the satin has something to reflect
  {
    const env = new T.Scene(); env.background = new T.Color(.32, .32, .34);
    const lamp = (w, h, x, y, z, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
    lamp(9, 2, -3, 7, 5, 9); lamp(2, 8, -8, 0, 4, 5); lamp(1.4, 9, 8, 1, 3, 6); lamp(8, 1, 1, -7, 4, 2);
    const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(env, .03).texture; p.dispose();
  }
  const sun = new T.DirectionalLight(0xffffff, 2.1); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.radius = touch ? 4 : 7;
  scene.add(sun, sun.target);

  await Promise.race([document.fonts.load('400 expanded 100px Archivo', 'Alicia'), new Promise(r => setTimeout(r, 2500))]);

  // ---------- strips
  // The Soave mark, outline taken as is from the brand book, printed white along the ribbon. One tile is TILE ribbon widths long.
  const MARK = new Path2D('M 0.000 19.953 L 67.078 19.953 C 67.168 19.953 67.395 19.953 67.688 19.957 C 68.977 19.973 73.520 20.035 76.656 20.719 C 79.270 21.285 82.863 22.059 84.270 24.492 C 86.043 27.555 84.094 32.824 79.570 37.367 C 88.562 30.859 97.555 24.352 106.551 17.848 L 40.324 17.820 L 36.242 17.820 C 31.734 17.820 24.008 17.812 21.723 13.863 C 20.492 11.727 21.250 9.141 21.824 7.188 C 23.000 3.188 25.734 0.859 26.875 0.000 C 17.914 6.648 8.957 13.301 0.000 19.953 '), MW = 106.551, MH = 37.367, TILE = 1.75;
  const cloth = (() => {
    const c = document.createElement('canvas'), h = 512; c.width = Math.round(h * TILE); c.height = h; const g = c.getContext('2d');
    g.fillStyle = '#ba304c'; g.fillRect(0, 0, c.width, h); g.fillStyle = '#fff';
    const k = h * 1.02 / MW; g.translate((c.width - MW * k) / 2, (h - MH * k) / 2); g.scale(k, k); g.fill(MARK);
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const weave = { roughness: .4, anisotropy: .7, anisotropyRotation: PI / 2, side: T.DoubleSide, envMapIntensity: .75 };
  const satin = new T.MeshPhysicalMaterial({ ...weave, map: cloth }), plain = new T.MeshPhysicalMaterial({ ...weave, color: 0xba304c });
  const V = 12;
  function strip(n) {
    const g = new T.BufferGeometry(), idx = [], uv = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= V; j++) { uv.push(i / n * 6, j / V); if (i < n && j < V) { const a = i * (V + 1) + j; idx.push(a, a + V + 1, a + 1, a + 1, a + V + 1, a + V + 2); } }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array((n + 1) * (V + 1) * 3), 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, satin); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.n = n; scene.add(m);
    return m;
  }
  function shape(m, fn) { // fn(t, v -1..1) => [x, y, z, distance along the ribbon in ribbon widths, 0..1 across]
    const p = m.geometry.attributes.position, c = m.geometry.attributes.uv; let k = 0;
    for (let i = 0; i <= m.n; i++) for (let j = 0; j <= V; j++) { const q = fn(i / m.n, j / V * 2 - 1); p.setXYZ(k, q[0], q[1], q[2]); if (q.length > 3) c.setXY(k, q[3] / TILE, q[4]); k++; }
    p.needsUpdate = c.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  const bandL = strip(40), bandR = strip(40), loopL = strip(48), loopR = strip(48), knot = strip(20);
  knot.material = plain;
  const N = 24, tails = [-1, 1].map(side => ({ side, mesh: strip((N - 1) * 3), p: [], free: false, len: 0, ext: 0 }));

  // ---------- size dependent parts
  let W, H, B, R, D, flaps = [];

  function print() { // the greeting: one quiet line above the bow
    const c = document.createElement('canvas'), k = still; c.width = W * k; c.height = H * k;
    const g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, W, H);
    const a = Math.min(34, W * .056); g.fillStyle = '#0d0d0d'; g.textAlign = 'center'; g.font = `400 expanded ${a}px Archivo, sans-serif`;
    g.fillText('Merry Christmas, Alicia', W / 2, (H / 2 - B * .62) * .52 + a * .35);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  function size() {
    W = innerWidth; H = innerHeight; B = Math.min(W * .37, H * .31); R = B * .22;
    D = H / 2 / Math.tan(PI / 12); cam.aspect = W / H; cam.position.set(0, 0, D); cam.far = D * 3; cam.updateProjectionMatrix();
    gl.setSize(W, H, false);
    const S = Math.hypot(W, H) * .62; sun.position.set(-.45 * S, .8 * S, 1.5 * S);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: S * 4 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 2;
    for (const f of flaps) { scene.remove(f.a, f.b); f.g.dispose(); f.a.material.map?.dispose(); }
    const map = print();
    const face = new T.MeshStandardMaterial({ map, roughness: .8, envMapIntensity: .55 });
    const back = new T.MeshStandardMaterial({ color: 0xc93756, roughness: .6, side: T.BackSide, envMapIntensity: .7 });
    // corners in order; each flap is a triangle: screen edge to the centre
    const C = [[-W / 2, H / 2], [W / 2, H / 2], [W / 2, -H / 2], [-W / 2, -H / 2]], K = 20;
    flaps = C.map((a, i) => {
      const b = C[(i + 1) % 4], g = new T.BufferGeometry(), pos = [], uv = [], idx = [], rest = [];
      const h = i % 2 ? W / 2 : H / 2, nx = [0, -1, 0, 1][i], ny = [-1, 0, 1, 0][i];
      const pad = 1.03; // bleed past the screen so no edge shows
      for (let r = 0; r <= K; r++) for (let s = 0; s <= K; s++) {
        const q = r / K, w = s / K, px = (a[0] + (b[0] - a[0]) * w) * (1 - q) * pad, py = (a[1] + (b[1] - a[1]) * w) * (1 - q) * pad;
        pos.push(px, py, 0); rest.push(px, py); uv.push(px / W + .5, py / H + .5);
        if (r < K && s < K) { const o = r * (K + 1) + s; idx.push(o, o + K + 1, o + 1, o + 1, o + K + 1, o + K + 2); }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const A = new T.Mesh(g, face), Bk = new T.Mesh(g, back); A.receiveShadow = Bk.receiveShadow = true; Bk.castShadow = true; A.frustumCulled = Bk.frustumCulled = false; scene.add(A, Bk);
      return { g, a: A, b: Bk, rest, h: h * pad, nx, ny };
    });
    for (const t of tails) { t.p = Array.from({ length: N }, (_, i) => { const q = pose(t, i / (N - 1)); return { x: q[0], y: q[1], ox: q[0], oy: q[1] }; }); t.len = 0; for (let i = 1; i < N; i++) t.len += Math.hypot(t.p[i].x - t.p[i - 1].x, t.p[i].y - t.p[i - 1].y); }
  }
  const pose = (t, u) => [t.side * B * (.05 + 1.0 * u + .06 * Math.sin(u * 5.6)) * (t.side < 0 ? .86 : 1), -B * (.04 + (t.side < 0 ? 1 : .86) * u ** 1.12 - .05 * Math.sin(u * 5))];

  function flapTo(f, o) { // o 0 closed, 1 gone: the tip lifts first, the sheet curls, then swings out
    const p = f.g.attributes.position, curl = Math.sin(clamp(o * 1.15) * PI / 2) * 2.1 / f.h, w = smooth(clamp((o - .12) / .88)) * 2.0;
    const c = Math.cos(w), s = Math.sin(w);
    for (let i = 0; i < p.count; i++) {
      const x = f.rest[i * 2], y = f.rest[i * 2 + 1], d = f.h + (x * -f.nx + y * -f.ny) * -1; // distance from the hinge
      let l = d, z = 0; if (curl > 1e-6) { l = Math.sin(curl * d) / curl; z = (1 - Math.cos(curl * d)) / curl; }
      const L = l * c - z * s, Z = l * s + z * c;
      p.setXYZ(i, x + f.nx * (L - d), y + f.ny * (L - d), Z);
    }
    p.needsUpdate = true; f.g.computeVertexNormals();
  }

  // ---------- bow
  let pull = 0, who = tails[1], state = 'tied', tFree = 0, time = 0, sway = 0;
  const lift = () => B * .3;
  function drawLoop(m, side, s, puff) {
    m.visible = s > .03; if (!m.visible) return;
    const L = B * 1.2 * s, Hh = B * .46 * (.35 + .65 * s) * puff, ph = .2 + Math.sin(time * .9 + side) * .012, tl = .62, z0 = lift();
    const cx = side * Math.cos(ph), cy = Math.sin(ph), ct = Math.cos(tl), st = Math.sin(tl);
    shape(m, (t, v0) => {
      const v = v0 * -side, q = 1 - t, a = 3 * q * q * t, b = 3 * q * t * t, u = (a + b) * 1.24 * L, h = (a - b) * Hh * 1.5;
      const open = smooth(clamp(Math.sin(PI * t) * 1.25)), w = B * (.1 + .27 * open) * (.55 + .45 * s);
      const pinch = (1 - open * .82) * B * .034, rip = Math.cos(v * 7.5 + side) * pinch + Math.sin(t * 9 + v * 2) * B * .008;
      const hy = h + rip, wv = v * w;
      return [cx * u - cy * side * (hy * st + wv * ct) * .6, cy * u + hy * st + wv * ct, z0 + hy * ct - wv * st * .55, side * (((t < .5 ? u : L * 1.86 - u) + (1 - s) * B * 1.2) / (B * .74) + .07), (wv / w + 1) / 2];
    });
  }
  function drawBand(m, side, gone) {
    m.visible = gone < 1; const x1 = side * (W / 2 + 60), w = R * .8, off = gone * (W / 2 + 160);
    shape(m, (t, v0) => { const v = v0 * side, x = t * x1 + side * off, near = Math.exp(-Math.abs(t * x1) / (B * .16)) * (1 - clamp(gone * 6)), f = gone * Math.exp(-t * 5);
      return [x, v * w * (1 - near * .35) + f * Math.sin(t * 14 + gone * 16) * B * .3, 3 + near * B * .12 + (1 - v * v) * 2 + Math.cos(v * 8) * near * B * .02 + f * B * .5 * (1 + Math.sin(t * 11 + gone * 12)), x / (2 * w), (v + 1) / 2]; });
  }
  function drawKnot(k) {
    knot.visible = k > .02; const w = B * .125 * (1 + pull * .25), r = B * .185 * k;
    shape(knot, (t, v) => { const a = (t - .5) * PI * 1.12; return [v * w * (1 + .16 * Math.sin(a) ** 2) + Math.sin(a * 2) * B * .012 + sway, Math.sin(a) * r, lift() * k * (.55 + .72 * Math.cos(a)) + Math.cos(v * 6 + a) * B * .014 + (1 - v * v) * B * .035]; });
  }
  function drawTail(t) {
    const P = t.p, M = N - 1, wd = B * .2;
    const at = u => { const f = clamp(u) * M, i = Math.min(M - 1, f | 0), k = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(M, i + 2)];
      const cr = (a, b, c, d) => .5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k); return [cr(a.x, b.x, c.x, d.x), cr(a.y, b.y, c.y, d.y)]; };
    shape(t.mesh, (u0, v) => {
      const u = u0 * (.885 + .115 * Math.abs(v)), c = at(u), a = at(u - .03), b = at(u + .03); let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const grow = smooth(clamp(u * 3.4 + (t.free ? 1 : 0))), w = wd * (.42 + .58 * grow), tw = Math.sin(u * 5.6 + t.side + time * .7) * .5 * (t === who ? 1 - pull * .7 : 1);
      const e = v * w * Math.cos(tw), z = B * .05 + (t.free ? B * .25 : lift() * .55 * (1 - grow)) + Math.sqrt(Math.sin(tw) ** 2 + .06) * w + v * w * Math.sin(tw) + (1 + Math.sin(u * 8 + t.side * 2)) * B * .03 + Math.cos(v * 6) * (1 - grow) * B * .018;
      const far = (u - 1) * (t.len + t.ext) / (wd * 2); return [c[0] - ty * e, c[1] + tx * e, z, t.side * (far + .325), (t.side * v + 1) / 2];
    });
  }

  // ---------- pull
  const need = () => B * .95;
  let grab = null, auto = false, dir = [.75, -.66];
  const pt = e => [e.clientX - W / 2, H / 2 - e.clientY];
  const nearest = (x, y) => { let b = null; for (const t of tails) t.p.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (!b || d < b.d) b = { t, i, d }; }); return b; };
  const onBow = (x, y) => Math.abs(x) < B * 1.3 && Math.abs(y) < B * .55;
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'tied' || auto) return; const [x, y] = pt(e), n = nearest(x, y);
    if (n.d > Math.max(46, B * .24) && !onBow(x, y)) return;
    if (pull > .02 && n.t !== who) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    who = onBow(x, y) && n.d > B * .24 ? tails[x < 0 ? 0 : 1] : n.t; const q = who.p[N - 1];
    grab = { x, y, dx: q.x - x, dy: q.y - y }; wake(); canvas.classList.add('held'); document.body.classList.add('busy');
  });
  canvas.addEventListener('pointermove', e => { const [x, y] = pt(e); if (grab) { grab.x = x; grab.y = y; } else if (state === 'tied') canvas.classList.toggle('near', onBow(x, y) || nearest(x, y).d < B * .24); });
  const let_go = () => { if (!grab) return; grab = null; canvas.classList.remove('held'); if (state !== 'tied') return; if (pull > .4) auto = true; else document.body.classList.remove('busy'); };
  canvas.addEventListener('pointerup', let_go); canvas.addEventListener('pointercancel', let_go);
  label.addEventListener('click', () => { if (state === 'tied') { auto = true; wake(); document.body.classList.add('busy'); } });

  function untie() {
    state = 'loose'; tFree = time; canvas.classList.remove('near', 'held');
    who.free = true; navigator.vibrate?.(18);
    const q = who.p[N - 1], l = Math.hypot(q.x, q.y) || 1; dir = [q.x / l, q.y / l];
    for (const p of who.p) { p.ox = p.x - dir[0] * B * .06; p.oy = p.y - dir[1] * B * .06; }
  }
  function stepTail(t, dt) {
    const P = t.p, active = t === who && (grab || auto || pull > .01) && !t.free, seg = (t.len + t.ext) / (N - 1), M = N - 1;
    for (let i = 0; i < N; i++) {
      const q = P[i];
      if (!t.free && !active) {
        const r = pose(t, i / M), g = 0;
        q.ox = q.x; q.oy = q.y; q.x += (r[0] + g - q.x) * .12; q.y += (r[1] + g * .6 - q.y) * .12; continue;
      }
      const vx = (q.x - q.ox) * .9, vy = (q.y - q.oy) * .9; q.ox = q.x; q.oy = q.y;
      q.x += vx; q.y += vy;
      if (t.free) q.y -= B * .0052;
    }
    if (active) {
      const e = P[M]; let gx, gy;
      if (grab) { gx = grab.x + grab.dx; gy = grab.y + grab.dy; grab.dx *= .9; grab.dy *= .9; }
      else if (auto) { const l = Math.hypot(e.x, e.y) || 1, r = t.len + need() * 1.15; let ax = e.x / l, ay = e.y / l; gx = ax * r; gy = ay * r; }
      else { const r = pose(t, 1); gx = r[0]; gy = r[1]; }
      const l = Math.hypot(gx, gy) || 1, want = clamp((l - t.len * .97) / need(), 0, 1.05);
      pull += (want - pull) * (want > pull ? (auto && !grab ? .06 : .3) : .12); t.ext = pull * need();
      const reach = Math.min(1, (t.len + t.ext) / l); e.x += (gx * reach - e.x) * .5; e.y += (gy * reach - e.y) * .5;
      if (pull > .97) untie();
    }
    if (t.free || active) for (let k = 0; k < 14; k++) {
      if (!t.free) { P[0].x = t.side * B * .04; P[0].y = -B * .04; }
      const pin = active ? P[M] : null, hx = pin?.x, hy = pin?.y;
      for (let i = 0; i < M; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - seg) / d * .5; a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f; }
      if (pin && grab) { pin.x = hx; pin.y = hy; }
    }
  }

  size();
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (state === 'tied') { pull = 0; tails.forEach(t => t.ext = 0); size(); wake(); } }, 120); });

  let awake = false, rest = 0;
  const ratio = r => { if (gl.getPixelRatio() !== r) gl.setPixelRatio(r); };
  function wake() { rest = 0; if (!awake) { awake = true; last = 0; requestAnimationFrame(frame); } if (grab || auto) ratio(moving); }
  let last = 0, acc = 0, shown = false, thrown = false;
  function frame(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; time += dt; acc += dt;
    while (acc >= 1 / 60) { acc -= 1 / 60; for (const t of tails) stepTail(t); }
    const f = state === 'loose' ? time - tFree : -1, other = tails[who === tails[0] ? 1 : 0];
    sway = who.side * pull * B * .05;
    const gone = f < 0 ? 0 : smooth(clamp(f / .32)), sPull = 1 - clamp(pull), sOther = (1 - pull * .22) * (1 - gone);
    drawLoop(loopL, -1, who.side < 0 ? sPull : sOther, 1 - pull * .15); drawLoop(loopR, 1, who.side > 0 ? sPull : sOther, 1 - pull * .15);
    drawKnot(1 - gone);
    if (f > .22 && !other.free) { other.free = true; for (const p of other.p) { p.ox = p.x - other.side * B * .012; p.oy = p.y - B * .02; } }
    for (const t of tails) drawTail(t);
    const slide = f < 0 ? 0 : clamp((f - .2) / .75) ** 2.2; drawBand(bandL, -1, slide); drawBand(bandR, 1, slide);
    if (f > .5) {
      if (!shown) { shown = true; reveal(); }
      flaps.forEach((p, i) => { const o = clamp((f - .55 - [0, .16, .08, .24][i]) / 1.5); p.o = o; flapTo(p, o ** 1.55); p.a.visible = p.b.visible = o < 1; });
      if (f > 1.75 && !thrown) { thrown = true; scatter(); }
      if (f > 3) { document.body.classList.add('done'); gl.dispose(); return; }
    }
    if (state === 'tied') {
      label.style.transform = `translate(${W / 2 - label.offsetWidth / 2}px,${H - label.offsetHeight - Math.max(10, H * .03)}px)`;
    }
    // at rest the picture is a still: one last sharp frame, then nothing runs until the ribbon is touched
    rest = state === 'tied' && !grab && !auto && pull < .002 ? rest + 1 : 0;
    if (rest > 40) { ratio(still); awake = false; }
    gl.render(scene, cam);
    if (awake) requestAnimationFrame(frame);
  }
  if (calm) label.addEventListener('click', finish);
  wake();
}
