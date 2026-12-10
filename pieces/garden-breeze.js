/* garden-breeze: a meadow of grass blades with a stone cottage and well, a tall
 * gardener and a cat who wander it without ever overlapping each other, the
 * cottage or the well, drifting dandelion seeds, and a slow gust of wind.
 *
 * The grass is a field of thin strokes in a fixed, combed flow pattern. Nothing
 * in it sways on its own: the field is built once, and each frame only the cells
 * near a footstep (or inside a passing gust) are recomputed, so the motion is
 * local, smooth and cheap. The two walkers are a small simulation: they pick
 * destinations, route around obstacles and each other, and every stride they
 * take sends a ripple through the blades. */
import { Grid, palette, gradient, KEYS, fbm, noise2, clamp } from "../lib/kit.js";

const COLS = 240, ROWS = 120, N = COLS * ROWS;
const GN = 12; // grass colour steps, dark (shadow) to bright (sunlit)

const P = [];
const add = (c) => { const o = P.length; P.push(...c); return o; };

const GRASS = add(gradient(["#1a2c08", "#223a0c", "#2a4812", "#355a18", "#426e1e", "#508226", "#64982e", "#7cab3c", "#9bc050", "#c2d86c"], GN));
const HUM = add(["#e2c378", "#b08c44", "#ecc09a", "#c09068", "#7a5434", "#5a86c0", "#3f66a0", "#86aee0", "#dcae48", "#4a5a82", "#a07a44", "#c4b068", "#f2ecd8"]); // hat, skin, hair, kimono, obi, hakama, sandals, bamboo, tabi
const CATC = add(["#e0a060", "#c07c40", "#8a5428", "#f3d9b0", "#4a2f18"]);
const ROOF = add(["#5a2a1c", "#7e3a24", "#a24c2c", "#c4663a", "#dc8452"]);
const STONE = add(["#4a4640", "#6a645a", "#8a8274", "#aaa190", "#c8bfa8"]);
const WOOD = add(["#3a2614", "#5a3e22", "#7c5a34", "#a07a48"]);
const PAINT = add(["#2f5a3e", "#3f7550"]); // shutters
const GLASS = add(["#6a8fa8", "#a8cce0"]);
const FLOWER = add(["#d8484a", "#f0c844", "#e88ab0", "#3f8a3c"]); // red, yellow, pink, leaf
const SHADOW = add(["#152408", "#1b2c0a", "#21340c"]); // cast shadows, darker than any grass stop
const SMOKE = add(["#7c7c7c", "#a4a4a4", "#cfcfcf"]);
const SEED = add(["#ffffff", "#efe9c8"]); // dandelion fluff
const GKEY = Array.from({ length: GN }, (_, k) => KEYS[GRASS + k]);

export const meta = {
  slug: "garden-breeze",
  name: "Garden Breeze",
  category: "landscapes",
  note: "A grass meadow with a stone cottage and well, where a gardener and a cat wander around each other, every footstep rippling the blades, with drifting dandelion seeds and a slow gust of wind.",
  tags: ["garden", "meadow", "peaceful", "nature", "landscape", "zen"],
  cols: COLS,
  rows: ROWS,
  fps: 20,
  cell: "square",
  delta: true, // the meadow is static between frames: the player repaints only the cells that change
  palette: palette(P),
};

const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mod = (v, m) => ((v % m) + m) % m;

/** The stroke that best draws a blade whose tip points along (tx, ty). */
function glyphFor(tx, ty) {
  const n = Math.abs(tx), m = Math.abs(ty);
  if (n < 0.268 * m) return "|"; // within 15 degrees of upright
  if (n > 1.73 * m) return "-"; // pushed nearly flat
  return tx * ty < 0 ? "/" : "\\";
}

const SUNX = 0.6, SUNY = -0.8; // the low sun is up and to the right: blades leaning toward it catch light
const SHORT = ["'", ",", ".", ":", ";", "`"];

// === The cottage and the well ===
const HOUSE = { cx: 36, base: 74 }; // left, middle of the frame; base = bottom row of the front wall
const WELL = { cx: 73, base: 78 };
const BLOCK = { x0: -80, x1: WELL.cx + 8, y0: HOUSE.base - 29, y1: WELL.base + 2 }; // walkers keep out of this whole block

/** A band of cast shadow: dark at one end, fading to the other. */
function shade(put, x0, x1, y0, y1, seed) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const v = hash(x, y, seed), f = (x - x0) / Math.max(1, x1 - x0);
    put(x, y, v > 0.55 ? "!" : v > 0.25 ? ":" : ".", KEYS[SHADOW + (f > 0.66 ? 2 : f > 0.33 ? 1 : 0)]);
  }
}

function bush(put, xc, base, seed) {
  for (let dy = 0; dy <= 2; dy++) {
    const hw = [2, 3, 3][dy];
    for (let x = xc - hw; x <= xc + hw; x++) {
      const h = hash(x, base - 2 + dy, seed);
      if (h < 0.1) put(x, base - 2 + dy, "*", KEYS[FLOWER + (h < 0.04 ? 0 : h < 0.07 ? 2 : 1)]);
      else put(x, base - 2 + dy, "@&%o"[Math.floor(h * 4) % 4], KEYS[GRASS + 3 + Math.floor(hash(x, dy, seed + 1) * 5)]);
    }
  }
}

function drawHouse(put, cx, base) {
  const W = (i) => KEYS[WOOD + i], ST = (i) => KEYS[STONE + i], RF = (i) => KEYS[ROOF + i];
  const tone = (s, n) => clamp(Math.floor(s * n), 0, n - 1);

  // the cottage's shadow falls down and to the left, away from the sun
  shade(put, cx - 36, cx + 18, base + 1, base + 3, 71);
  shade(put, cx - 40, cx - 19, base - 4, base, 72);

  // front wall: stone courses with mortar lines, ivy, shaded under the eave
  for (let y = base - 10; y <= base; y++) for (let x = cx - 15; x <= cx + 15; x++) {
    const h = hash(x, y, 61), mortar = ((x + (y & 1) * 2) & 3) === 0;
    let ch = h < 0.1 ? "#" : mortar ? "|" : "=";
    let sh = 0.62 + 0.3 * ((x - cx) / 30 + 0.5) + (h - 0.5) * 0.4;
    if (y === base - 10) { ch = x & 1 ? "'" : ","; sh = 0.04; }
    else if (y === base - 9) sh *= 0.6;
    if ((x <= cx - 13 || x >= cx + 14) && y > base - 9 && hash(x, y, 62) < 0.45) {
      put(x, y, "%&@"[Math.floor(hash(x, y, 64) * 3)], KEYS[GRASS + 4 + Math.floor(hash(x, y, 65) * 4)]);
    } else put(x, y, ch, ST(tone(sh, 5)));
  }

  // door: lintel, frame, planks, handle, hanging lantern, steps
  for (let y = base - 8; y <= base; y++) for (let x = cx - 3; x <= cx + 3; x++) {
    if (y === base - 8) put(x, y, "=", W(1));
    else if (x === cx - 3 || x === cx + 3) put(x, y, "|", W(0));
    else put(x, y, x & 1 ? ":" : "|", W(2 + ((x + y) & 1)));
  }
  put(cx + 2, base - 4, "o", ST(4));
  put(cx - 2, base - 6, "=", ST(1)); put(cx - 2, base - 2, "=", ST(1));
  put(cx, base - 9, "O", KEYS[FLOWER + 1]);
  for (let x = cx - 5; x <= cx + 5; x++) put(x, base + 1, "_", ST(3));
  for (let x = cx - 7; x <= cx + 7; x++) put(x, base + 2, "_", ST(2));

  // two windows with panes, shutters, sills and flower boxes
  const WIN = ["+----+", "|.||.|", "|'||'|", "|.||.|"];
  for (const x0 of [cx - 12, cx + 7]) {
    WIN.forEach((row, r) => [...row].forEach((c, k) => {
      const glass = c === "." || c === "'";
      put(x0 + k, base - 9 + r, c, glass ? KEYS[GLASS + (hash(x0 + k, r, 66) < 0.5 ? 1 : 0)] : W(c === "|" && (k === 2 || k === 3) ? 2 : 3));
    }));
    for (let x = x0 - 1; x <= x0 + 6; x++) {
      put(x, base - 5, "=", W(1));
      put(x, base - 3, x === x0 - 1 ? "[" : x === x0 + 6 ? "]" : "_", W(0));
    }
    for (let x = x0; x <= x0 + 5; x++) {
      const h = hash(x, 5, 67);
      put(x, base - 4, h < 0.5 ? "*" : h < 0.8 ? "v" : ",", KEYS[FLOWER + (h < 0.5 ? Math.floor(h * 6) % 3 : 3)]);
    }
  }
  for (const sx of [cx - 14, cx - 6, cx + 5, cx + 13]) {
    for (let y = base - 9; y <= base - 6; y++) for (let k = 0; k < 2; k++) put(sx + k, y, y & 1 ? "=" : "#", KEYS[PAINT + (k & 1)]);
  }

  // hipped tile roof: a lattice of tiles that narrows to the ridge, with a dark eave line
  for (let r = 0; r <= 10; r++) {
    const y = base - 11 - r, hw = Math.round(20.5 - 0.9 * r);
    for (let x = cx - hw; x <= cx + hw; x++) {
      const h = hash(x, y, 63), edge = x === cx - hw || x === cx + hw;
      const sh = 0.35 + 0.35 * (x - cx + 20) / 40 + (h - 0.5) * 0.35;
      if (r === 0) put(x, y, "=", W(1));
      else if (edge) put(x, y, x < cx ? "/" : "\\", RF(0));
      else put(x, y, (x + r) & 1 ? "/" : "\\", RF(tone(sh, 5)));
    }
  }
  for (let x = cx - 12; x <= cx + 12; x++) put(x, base - 22, "=", RF(4));

  // dormer window in the roof
  put(cx - 1, base - 17, "/", RF(3)); put(cx, base - 17, "^", RF(4)); put(cx + 1, base - 17, "\\", RF(3));
  for (const y of [base - 16, base - 15]) {
    put(cx - 2, y, "|", W(3)); put(cx + 2, y, "|", W(3));
    for (let x = cx - 1; x <= cx + 1; x++) put(x, y, ":", KEYS[GLASS + 1]);
  }
  for (let x = cx - 2; x <= cx + 2; x++) put(x, base - 14, "=", W(1));

  // stone chimney
  for (let y = base - 26; y <= base - 13; y++) for (let x = cx + 8; x <= cx + 12; x++) {
    const h = hash(x, y, 68);
    put(x, y, ((x + (y & 1) * 2) & 3) === 0 ? "|" : "=", ST(clamp(Math.floor(2 + 2 * (x - cx - 8) / 5 + h * 1.5), 0, 4)));
  }
  for (let x = cx + 7; x <= cx + 13; x++) put(x, base - 27, "=", ST(3));

  bush(put, cx - 19, base, 81);
  bush(put, cx + 19, base, 82);
}

function drawWell(put, cx, base) {
  const ST = (i) => KEYS[STONE + i], W = (i) => KEYS[WOOD + i];
  shade(put, cx - 18, cx + 6, base + 1, base + 2, 73);
  const ROWS_W = [
    String.raw`    __^__    `,
    String.raw`   /#####\   `,
    String.raw`  /=======\  `,
    String.raw`  |   |   |  `,
    String.raw`  |   |   |  `,
    String.raw`  |  [_]  |  `,
    String.raw`  |       |  `,
    String.raw` ,|-------|, `,
    String.raw` |#|_|#|_|#| `,
    String.raw` |_|#|_|#|_| `,
    String.raw` '-.-.-.-.-' `,
  ];
  ROWS_W.forEach((row, r) => [...row].forEach((c, k) => {
    if (c === " ") return;
    const y = base - 10 + r, x = cx - 6 + k, h = hash(x, y, 74);
    if (r <= 2) put(x, y, c, r === 0 ? KEYS[ROOF + 3] : c === "=" ? W(1) : KEYS[ROOF + 1 + Math.floor(h * 3)]);
    else if (r <= 6) put(x, y, c, c === "[" || c === "]" || c === "_" ? W(3) : c === "|" && k === 6 ? KEYS[HUM + 11] : W(2)); // posts, rope, bucket
    else put(x, y, c, ST(clamp(Math.floor(1 + h * 4), 0, 4)));
  }));
}

/** Everything that never changes, built once: the meadow's blade lean, brightness
 * and stroke type for every cell, with the cottage and well stamped on top. */
let SCENE = null;
function buildScene() {
  if (SCENE) return SCENE;
  const g = new Grid(COLS, ROWS);
  const t0x = new Float32Array(N), t0y = new Float32Array(N), baseL = new Float32Array(N);
  const long = new Uint8Array(N), live = new Uint8Array(N).fill(1);

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const i = x + y * COLS, d = y / (ROWS - 1); // 0 at the far edge, 1 in the foreground
    // Blade lean: a slow combed flow with a finer swirl and a little per-blade jitter.
    const phi = (fbm(x / 30, y / 20, 3, 11) - 0.5) * 4.6 + (fbm(x / 10, y / 7, 2, 23) - 0.5) * 1.6 + (hash(x, y, 1) - 0.5) * 0.7;
    const tx = Math.sin(phi), ty = -Math.cos(phi);
    // Sunlit folds in the land, darker clumps, a little lighter toward the far edge.
    const broad = clamp((fbm(x / 75, y / 48, 3, 5) - 0.5) * 2.4 + 0.5, 0, 1);
    const clump = fbm(x / 7, y / 9, 2, 31);
    const face = tx * SUNX + ty * SUNY;
    const L = 0.3 + 0.55 * broad + 0.1 * (1 - d) - 0.16 * clump + 0.35 * (face - 0.8) + (hash(x, y, 2) - 0.5) * 0.14;
    t0x[i] = tx; t0y[i] = ty; baseL[i] = L;
    // Far blades are fine specks, near blades are long strokes.
    long[i] = hash(x, y, 3) < 0.55 + 0.43 * Math.sqrt(d) ? 1 : 0;
    g.ch[i] = long[i] ? glyphFor(tx, ty) : SHORT[Math.floor(hash(x, y, 4) * SHORT.length)];
    g.co[i] = GKEY[clamp(Math.floor(L * GN), 0, GN - 1)];
  }

  // Anything stamped on top is no longer bendable grass.
  const put = (x, y, ch, co) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
    const i = x + y * COLS;
    g.ch[i] = ch; g.co[i] = co; live[i] = 0;
  };
  drawHouse(put, HOUSE.cx, HOUSE.base);
  drawWell(put, WELL.cx, WELL.base);

  SCENE = { ch: g.ch, co: g.co, t0x, t0y, baseL, long, live };
  return SCENE;
}

// === The walkers ===
// Sprite boxes relative to the feet (x centre, y = the row they stand on).
const HB = { x0: -8, x1: 8, y0: -19, y1: 0 };
const CB = { x0: -4, x1: 11, y0: -5, y1: 1 }; // includes the tail
const MARGIN = 2; // clear air kept around everything

const absBox = (b, x, y) => ({ x0: x + b.x0, x1: x + b.x1, y0: y + b.y0, y1: y + b.y1 });
/** The feet positions at which a sprite with box `mb` would touch the box `ob`. */
const forbid = (mb, ob) => ({ x0: ob.x0 - MARGIN - mb.x1, x1: ob.x1 + MARGIN - mb.x0, y0: ob.y0 - MARGIN - mb.y1, y1: ob.y1 + MARGIN - mb.y0 });
const grow = (r, e) => ({ x0: r.x0 - e, x1: r.x1 + e, y0: r.y0 - e, y1: r.y1 + e });
const inside = (x, y, r, e = 0) => x > r.x0 - e && x < r.x1 + e && y > r.y0 - e && y < r.y1 + e;

/** Where the open segment p-q first enters rect r (0..1), or -1 when it misses. */
function segHit(p, q, r) {
  let t0 = 0, t1 = 1;
  for (const [d, lo, hi, s] of [[q.x - p.x, r.x0, r.x1, p.x], [q.y - p.y, r.y0, r.y1, p.y]]) {
    if (Math.abs(d) < 1e-9) { if (s <= lo || s >= hi) return -1; continue; }
    let a = (lo - s) / d, b = (hi - s) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
    if (t0 >= t1 - 1e-6) return -1;
  }
  return t0;
}

/** The next point to head for on the shortest route from e to q that stays out of every rect.
 * The route is searched over a small graph of the start, the goal and the corners of each
 * rect (pushed slightly outward), so a walker rounds a corner and then keeps going to the
 * next one rather than aiming straight back at a goal that is still hidden behind it.
 * Returns null when q cannot be reached. */
function waypoint(e, q, rects) {
  const pts = [{ x: e.x, y: e.y }, q], out = (x, y) => !rects.some((r) => inside(x, y, r));
  for (const r of rects) {
    const R = grow(r, 0.8);
    for (const [cx, cy] of [[R.x0, R.y0], [R.x1, R.y0], [R.x0, R.y1], [R.x1, R.y1]]) {
      if (cx < e.lo[0] || cx > e.hi[0] || cy < e.lo[1] || cy > e.hi[1] || !out(cx, cy)) continue;
      if (Math.hypot(cx - e.x, cy - e.y) < 0.3 || Math.hypot(cx - q.x, cy - q.y) < 0.3) continue;
      pts.push({ x: cx, y: cy });
    }
  }
  const n = pts.length, free = (a, b) => rects.every((r) => segHit(a, b, r) < 0);
  const d = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  d[0] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0 || d[u] === Infinity || u === 1) break;
    done[u] = true;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const w = d[u] + Math.hypot(pts[u].x - pts[v].x, pts[u].y - pts[v].y);
      if (w < d[v] && free(pts[u], pts[v])) { d[v] = w; prev[v] = u; }
    }
  }
  if (d[1] === Infinity) return null;
  let k = 1;
  while (prev[k] > 0) k = prev[k];
  return pts[k];
}

function pushOut(e, r) {
  if (!inside(e.x, e.y, r)) return;
  const l = e.x - r.x0, rr = r.x1 - e.x, tp = e.y - r.y0, bt = r.y1 - e.y, m = Math.min(l, rr, tp, bt);
  if (m === l) e.x = r.x0; else if (m === rr) e.x = r.x1; else if (m === tp) e.y = r.y0; else e.y = r.y1;
}

const DT = 1 / 30, HN = 96; // simulation step, and how many steps of history are kept (3.2 s)

function makeSim() {
  const mk = (o) => ({ v: 0, idle: 0.4, dist: 0, acc: 0, step: 0, face: 1, wd: 0, wx0: o.x, wy0: o.y, n: 0, tx: 0, ty: 0, ox: 0, oy: 0, rx: 0, ry: 0, hx: new Float32Array(HN), hy: new Float32Array(HN), ...o });
  let human, cat, feet, simT, head;

  const init = () => {
    human = mk({ box: HB, x: 150, y: 74, speed: 5.2, stride: 3.6, idleMin: 0.8, idleVar: 3, lo: [9, 21], hi: [230, 118], seed: 3, ringAmp: 1.3, ringRate: 7.5, ringLife: 1.4 });
    cat = mk({ box: CB, x: 200, y: 100, speed: 8.5, stride: 2.4, idleMin: 0.4, idleVar: 2.2, lo: [6, 8], hi: [222, 118], seed: 9, ringAmp: 0.85, ringRate: 5.5, ringLife: 1.1 });
    for (const e of [human, cat]) { e.ox = e.x; e.oy = e.y; e.rx = e.x; e.ry = e.y; e.hx.fill(e.x); e.hy.fill(e.y); }
    feet = []; simT = 0; head = 0;
  };
  init();

  const rnd = (e) => hash(e.n++, e.seed, 41);
  function pickTarget(e, rects) {
    for (let k = 0; k < 40; k++) {
      const x = e.lo[0] + rnd(e) * (e.hi[0] - e.lo[0]), y = e.lo[1] + rnd(e) * (e.hi[1] - e.lo[1]);
      if (Math.hypot(x - e.x, y - e.y) < 28 || rects.some((r) => inside(x, y, r, 1))) continue;
      e.tx = x; e.ty = y;
      return true;
    }
    return false;
  }

  /** Move walker e one step; `o` is the other walker. Obstacles are planned around and also enforced. */
  function advance(e, o, isCat) {
    e.ox = e.x; e.oy = e.y;
    const bR = forbid(e.box, BLOCK), oR = forbid(e.box, absBox(o.box, o.x, o.y)), plan = [bR, oR];
    if (e.idle > 0) {
      e.idle -= DT; e.v = 0; e.wd = 0;
      if (e.idle <= 0 && !pickTarget(e, plan)) e.idle = 0.6;
      return;
    }
    const dd = Math.hypot(e.tx - e.x, e.ty - e.y);
    if (dd < 1.2) { e.idle = e.idleMin + rnd(e) * e.idleVar; e.v = 0; return; }
    // Stepped inside a no-go zone (the other walker closed in): get out before routing.
    for (let k = 0; k < 2; k++) { if (isCat) pushOut(e, oR); pushOut(e, bR); }
    const wp = plan.some((r) => inside(e.tx, e.ty, r)) ? null : waypoint(e, { x: e.tx, y: e.ty }, plan);
    if (!wp) { // the target is blocked or cannot be reached right now: choose another
      e.v = 0;
      if (!pickTarget(e, plan)) e.idle = 0.5;
      return;
    }
    const wx = wp.x - e.x, wy = wp.y - e.y, wl = Math.hypot(wx, wy) || 1;
    e.v += (e.speed - e.v) * Math.min(1, DT * 5);
    const mv = Math.min(e.v * DT, wl);
    e.x += (wx / wl) * mv; e.y += (wy / wl) * mv;
    for (let k = 0; k < 2; k++) { if (isCat) pushOut(e, oR); pushOut(e, bR); } // the cat yields to the gardener
    e.x = clamp(e.x, e.lo[0], e.hi[0]); e.y = clamp(e.y, e.lo[1], e.hi[1]);
    const moved = Math.hypot(e.x - e.ox, e.y - e.oy);
    // Watchdog: a walker that has not got anywhere in a few seconds gives up and picks a new destination.
    e.wd += DT;
    if (e.wd > 4) {
      if (Math.hypot(e.x - e.wx0, e.y - e.wy0) < 3) { e.v = 0; pickTarget(e, plan); }
      e.wd = 0; e.wx0 = e.x; e.wy0 = e.y;
    }
    if (Math.abs(e.x - e.ox) > 0.02) e.face = e.x > e.ox ? 1 : -1;
    e.dist += moved; e.acc += moved;
    while (e.acc >= e.stride) { // a footfall
      e.acc -= e.stride; e.step++;
      feet.push({ x: e.x + (e.step & 1 ? 2 : -2), y: e.y, t0: simT, amp: e.ringAmp, rate: e.ringRate, life: e.ringLife });
    }
  }

  function update(t) {
    if (t < simT - DT - 1e-6) { init(); simT = Math.max(0, t - 6); } // time went backwards: start over
    if (t - simT > 8) simT = t - 8;
    while (simT < t - 1e-9) {
      simT += DT;
      advance(human, cat, false);
      advance(cat, human, true);
      head = (head + 1) % HN;
      for (const e of [human, cat]) { e.hx[head] = e.x; e.hy[head] = e.y; }
    }
    const a = clamp(1 - (simT - t) / DT, 0, 1); // draw between the last two steps
    for (const e of [human, cat]) { e.rx = e.ox + (e.x - e.ox) * a; e.ry = e.oy + (e.y - e.oy) * a; }
    for (let i = feet.length - 1; i >= 0; i--) if (t - feet[i].t0 > feet[i].life + 0.1) feet.splice(i, 1);
  }
  const posAt = (e, s) => { const k = (head - Math.round(s / DT) + HN * 4) % HN; return [e.hx[k], e.hy[k]]; };

  return { update, posAt, get human() { return human; }, get cat() { return cat; }, get feet() { return feet; } };
}

// === Sprites ===
// The gardener: a tall figure in a straw kasa, kimono, obi and hakama, 13 wide x 18 rows above the legs.
const HUMAN = [
  String.raw`      ^      `,
  String.raw`     /#\     `,
  String.raw`    /#.#\    `,
  String.raw`   /#####\   `,
  String.raw` .-=======-. `,
  String.raw`   '.---.'   `,
  String.raw`    (o.o)    `,
  String.raw`     \_/     `,
  String.raw`    /\|/\    `,
  String.raw`  ./ \|/ \.  `,
  String.raw` /|  \|/  |\ `,
  String.raw` ||  |#|  || `,
  String.raw` || =###= || `,
  String.raw` '/ |\#/| \' `,
  String.raw`   /|:::|\   `,
  String.raw`  /||:|:||\  `,
  String.raw` /||:|:|:||\ `,
  "/_|_|___|_|_\\",
];
const LEGS = {
  stand: [String.raw`    |   |    `, String.raw`   _|_ _|_   `],
  L: [String.raw`   /|    |   `, String.raw`  _/    _|_  `],
  R: [String.raw`   |    |\   `, String.raw`  _|_    \_  `],
};
const POSES = [LEGS.L, LEGS.stand, LEGS.R, LEGS.stand];

function humanColor(r, ch, k) {
  if (r <= 3) return ch === "#" ? 1 : 0; // kasa
  if (r === 4) return ch === "=" ? 0 : 1; // brim
  if (r === 5) return 1;
  if (r === 6) return ch === "o" ? 4 : 2; // face
  if (r === 7) return 3;
  if (r === 12) return ch === "#" || ch === "=" ? 8 : 6; // obi
  if (r <= 13) return k >= 5 && k <= 7 && ch === "|" ? 12 : ch === "." || ch === "'" ? 7 : ch === "/" || ch === "\\" ? 6 : 5; // kimono
  if (r <= 17) return ch === ":" ? 6 : 9; // hakama
  return r === 18 ? 12 : 10; // tabi, sandals
}

const CATR = [
  String.raw`  /\_/\  `,
  String.raw` ( o.o ) `,
  String.raw`  > ^ <  `,
  String.raw` /(   )\ `,
];
const CPAWS = [String.raw` _/   \_ `, String.raw`  |_ _|  `, String.raw`  |   |  `];
const catColor = (ch) => (ch === "o" || ch === "." ? 4 : ch === "^" ? 3 : ch === ">" || ch === "<" || ch === "_" || ch === "|" ? 2 : ch === "(" || ch === ")" ? 1 : 0);

const WL = 170, WW = 30, WV = 8, WA = 0.55; // gust spacing, half-width, speed (cells/s), lean
const gustAmt = (x, y, t) => {
  const q = (mod(0.94 * x + 0.34 * y - WV * t + WL / 2, WL) - WL / 2) / WW;
  return Math.abs(q) < 1 ? (1 - q * q) ** 2 : 0;
};

function drawHuman(g, e, t) {
  const x = Math.round(e.rx), y = Math.round(e.ry), top = y - 19, f = e.face;
  for (let k = -9; k <= 1; k++) g.set(x + k, y + 1, k & 1 ? ":" : ";", KEYS[SHADOW + (k > -4 ? 0 : 1)]);
  // bamboo rake on the side the gardener is walking toward
  const sx = x + f * 6;
  for (let yy = y - 15; yy <= y - 2; yy++) g.set(sx, yy, "|", KEYS[HUM + 11]);
  g.set(sx - 1, y - 1, "/", KEYS[HUM + 11]); g.set(sx, y - 1, "#", KEYS[HUM + 10]); g.set(sx + 1, y - 1, "\\", KEYS[HUM + 11]);
  g.set(sx - 2, y, "/", KEYS[HUM + 11]); g.set(sx - 1, y, "#", KEYS[HUM + 10]); g.set(sx, y, "#", KEYS[HUM + 10]); g.set(sx + 1, y, "#", KEYS[HUM + 10]); g.set(sx + 2, y, "\\", KEYS[HUM + 11]);
  g.set(sx, y - 8, "o", KEYS[HUM + 2]); // the hand on the shaft
  HUMAN.forEach((row, r) => {
    for (let k = 0; k < 13; k++) if (row[k] !== " ") g.set(x - 6 + k, top + r, row[k], KEYS[HUM + humanColor(r, row[k], k)]);
  });
  const legs = e.v > 0.4 ? POSES[Math.floor(e.dist / (e.stride / 2)) & 3] : LEGS.stand;
  legs.forEach((row, r) => {
    for (let k = 0; k < 13; k++) if (row[k] !== " ") g.set(x - 6 + k, top + 18 + r, row[k], KEYS[HUM + humanColor(18 + r, row[k], k)]);
  });
  // a ponytail that streams in the wind
  const gz = gustAmt(x, y - 13, t);
  for (let k = 1; k <= 6; k++) {
    g.set(x + 5 + k * 1.1 + gz * k * 0.7, y - 13 + k * 0.45 + Math.sin(t * 3.2 + k * 0.8) * (0.3 + k * 0.1), k < 5 ? "~" : ",", KEYS[HUM + 4]);
  }
}

function drawCat(g, e, t) {
  const x = Math.round(e.rx), y = Math.round(e.ry);
  for (let k = -4; k <= 4; k++) g.set(x + k, y + 1, k & 1 ? ":" : ";", KEYS[SHADOW + (k > 0 ? 0 : 1)]);
  CATR.forEach((row, r) => {
    for (let k = 0; k < 9; k++) if (row[k] !== " ") g.set(x - 4 + k, y - 4 + r, row[k], KEYS[CATC + catColor(row[k])]);
  });
  const paws = CPAWS[e.v > 0.4 ? Math.floor(e.dist / 1.2) & 1 : 2];
  for (let k = 0; k < 9; k++) if (paws[k] !== " ") g.set(x - 4 + k, y, paws[k], KEYS[CATC + 2]);
  for (let s = 0; s < 6; s++) {
    g.set(x + 4 + s * 1.1, y - 1 - s * 0.35 + Math.sin(t * 2.8 + s * 0.5) * 1.4, "~", KEYS[CATC + (s & 1)]);
  }
}

export default function create() {
  const S = buildScene();
  const g = new Grid(COLS, ROWS);
  const sim = makeSim();

  // Per-frame bend of each blade (tip offset, and how flattened it is). Only
  // cells listed in `dirty` ever hold non-zero values; they are cleared again
  // after being drawn, so a frame costs only as much as the action in it.
  const DX = new Float32Array(N), DY = new Float32Array(N), PR = new Float32Array(N);
  const mark = new Uint8Array(N), dirty = new Int32Array(N);
  let nd = 0;
  const touch = (i) => { if (!mark[i]) { mark[i] = 1; dirty[nd++] = i; } };

  function splat(cx, cy, R, fn) {
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(COLS - 1, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(ROWS - 1, Math.ceil(cy + R));
    const R2 = R * R;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = x + y * COLS;
      if (!S.live[i]) continue;
      const dx = x - cx, dy = y - cy, r2 = dx * dx + dy * dy;
      if (r2 < R2) fn(i, dx, dy, Math.sqrt(r2));
    }
  }

  /** A body parts the grass out of the way (and lays it along the walking direction). */
  function body(px, py, R, w, push, vx, vy, drag) {
    splat(px, py, R, (i, dx, dy, r) => {
      const f = 1 - r / R, k = f * f * w, inv = r > 0.01 ? 1 / r : 0;
      touch(i);
      DX[i] += dx * inv * k * push + vx * k * drag;
      DY[i] += dy * inv * k * push + vy * k * drag;
      PR[i] += k * 0.6;
    });
  }

  /** A footfall: the blades are stamped flat, and a ring of bend spreads out and fades. */
  function ring(px, py, s, amp, rate, life) {
    if (s < 0 || s > life) return;
    const rr = 1.2 + rate * s, sg = 2, a = amp * Math.exp(-2.4 * s), dent = Math.exp(-4 * s) * 1.6;
    splat(px, py, rr + 3 * sg, (i, dx, dy, r) => {
      const q = (r - rr) / sg, f = Math.exp(-q * q) * a, inv = r > 0.01 ? 1 / r : 0;
      touch(i);
      DX[i] += dx * inv * f;
      DY[i] += dy * inv * f;
      if (r < 3.4) PR[i] += (1 - r / 3.4) * dent;
    });
  }

  /** A slow diagonal gust leans the blades it passes over as it sweeps across the field. */
  function gust(t) {
    for (let y = 0; y < ROWS; y++) {
      const a = 0.34 * y - WV * t;
      const m0 = Math.ceil((-WW - a) / WL), m1 = Math.floor((0.94 * COLS + WW - a) / WL);
      for (let m = m0; m <= m1; m++) {
        const xc = (m * WL - a) / 0.94, hw = WW / 0.94;
        const x0 = Math.max(0, Math.ceil(xc - hw)), x1 = Math.min(COLS - 1, Math.floor(xc + hw));
        for (let x = x0; x <= x1; x++) {
          const i = x + y * COLS;
          if (!S.live[i]) continue;
          const q = (0.94 * x + a - m * WL) / WW, e = 1 - q * q;
          touch(i);
          DX[i] += WA * e * e;
        }
      }
    }
  }

  const seeds = Array.from({ length: 44 }, (_, i) => ({
    x0: hash(i, 1, 91) * COLS, y0: hash(i, 2, 91) * ROWS, vx: 2.5 + hash(i, 3, 91) * 4.5,
    vy: -0.4 + hash(i, 4, 91) * 1.4, ph: hash(i, 5, 91) * 6.28, big: hash(i, 6, 91) < 0.25,
  }));

  return (t) => {
    g.ch = S.ch.slice();
    g.co = S.co.slice();
    sim.update(t);
    const { human, cat } = sim;

    // === Everything that bends the grass ===
    gust(t);
    for (let j = 0; j < 14; j++) {
      const s = j * 0.14, w = Math.exp(-s / 0.75);
      for (const [e, R, push, drag] of [[human, 7, 1.25, 0.55], [cat, 5, 0.9, 0.45]]) {
        const [px, py] = sim.posAt(e, s), [qx, qy] = sim.posAt(e, s + 0.2), vl = Math.hypot(px - qx, py - qy) || 1;
        body(px, py, R, w, push, (px - qx) / vl, (py - qy) / vl, drag);
      }
    }
    for (const f of sim.feet) ring(f.x, f.y, Math.max(0, t - f.t0), f.amp, f.rate, f.life);

    // === Redraw only the blades that were bent ===
    for (let k = 0; k < nd; k++) {
      const i = dirty[k];
      const tx0 = S.t0x[i], ty0 = S.t0y[i], tx = tx0 + DX[i], ty = ty0 + DY[i], pr = PR[i];
      const len = Math.sqrt(tx * tx + ty * ty) || 1e-4;
      if (S.long[i]) g.ch[i] = pr > 1.5 ? "." : pr > 0.95 ? "," : glyphFor(tx, ty); // flattened blades read as short marks
      const L = S.baseL[i] + 0.35 * ((tx * SUNX + ty * SUNY) / len - (tx0 * SUNX + ty0 * SUNY)) - 0.13 * Math.min(pr, 1.4);
      g.co[i] = GKEY[clamp(Math.floor(L * GN), 0, GN - 1)];
      DX[i] = 0; DY[i] = 0; PR[i] = 0; mark[i] = 0;
    }
    nd = 0;

    // === Chimney smoke, drifting on the wind ===
    for (let k = 0; k < 7; k++) {
      const age = mod(t * 0.22 + k / 7, 1);
      const sx = HOUSE.cx + 10 + age * 16 + Math.sin(age * 7 + k * 2) * 1.6, sy = HOUSE.base - 28 - age * 15;
      g.set(sx, sy, age < 0.25 ? "O" : age < 0.5 ? "o" : age < 0.75 ? "." : "'", KEYS[SMOKE + (age < 0.35 ? 0 : age < 0.7 ? 1 : 2)]);
    }

    // === The walkers, the nearer one drawn on top ===
    for (const e of [human, cat].sort((a, b) => a.ry - b.ry)) (e === human ? drawHuman : drawCat)(g, e, t);

    // === Dandelion seeds: float steadily on the breeze, no jumps ===
    seeds.forEach((d, i) => {
      const x = mod(d.x0 + d.vx * t + 3 * Math.sin(0.5 * t + d.ph), COLS);
      const y = mod(d.y0 + d.vy * t + 2.5 * Math.sin(0.7 * t + d.ph * 1.3), ROWS);
      g.set(x, y, d.big ? "*" : ["'", ".", "`", "·"][i % 4], KEYS[SEED + (i & 1)]);
    });

    return g.frame();
  };
}
