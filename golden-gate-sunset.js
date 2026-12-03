/* golden-gate-sunset: the Golden Gate Bridge at sunset, hand-built.
 * A static scene (blue-to-pink sky, the Marin headlands, the hazy far bay hills and island,
 * the bay, both red towers with their cables, the deck and approach trestle, and the dark
 * cypress bluff in front) is painted once; each frame adds pink-lit clouds drifting across
 * the sky, a low fog wisp rolling under the bridge, shimmering water with the tower's red
 * reflection, surf on the shore, traffic and lamps on the deck, blinking tower beacons,
 * twinkling far-shore lights, a few gulls, and a little dino cheering on the grass. */
import { fbm, noise2, clamp, lerp, KEYS } from "../lib/kit.js";

const W = 192, H = 108;
const HX = new Map();
const hex = (h) => { let v = HX.get(h); if (!v) { v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); HX.set(h, v); } return v; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ramp = (stops, t) => {
  t = clamp(t);
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(hex(stops[i - 1][1]), hex(stops[i][1]), (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1));
  return hex(stops[stops.length - 1][1]);
};
const toHex = (c) => "#" + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
// Palette: hand-picked anchors, filled in with steps between.
function buildPalette(anchors) {
  const pal = [];
  for (const a of anchors) {
    const n = a[a.length - 1], cs = a.slice(0, -1).map(hex);
    for (let i = 0; i < n; i++) { const t = (i / Math.max(1, n - 1)) * (cs.length - 1), k = Math.min(cs.length - 2, Math.floor(t)); pal.push(cs.length === 1 ? cs[0] : mix(cs[k], cs[k + 1], t - k)); }
  }
  return pal;
}
const LEVELS = "▁▂▃▄▅▆▇█";
// The painted picture: rgb plus a layer id per cell (0 = sky, larger = nearer).
function makeCanvas() {
  const rgb = new Float32Array(W * H * 3), layer = new Uint8Array(W * H);
  const put = (x, y, c, L) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2]; layer[i] = L; };
  const blend = (x, y, c, a, L) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; rgb[i * 3] = lerp(rgb[i * 3], c[0], a); rgb[i * 3 + 1] = lerp(rgb[i * 3 + 1], c[1], a); rgb[i * 3 + 2] = lerp(rgb[i * 3 + 2], c[2], a); if (L !== undefined) layer[i] = L; };
  return { rgb, layer, put, blend };
}
// Per frame: a working copy, a depth-aware blend, and the conversion to text.
function makeFrame(rgb, layer, PAL) {
  const out = new Float32Array(W * H * 3), cache = new Map();
  const LUM = PAL.map((c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255);
  const nearest = (r, g, b) => {
    const k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let hit = cache.get(k);
    if (hit !== undefined) return hit;
    let best = 0, bd = 1e9;
    for (let i = 0; i < PAL.length; i++) { const p = PAL[i], d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } }
    cache.set(k, best);
    return best;
  };
  // add: blend colour c by a at x,y, only where the painted layer is at or behind `upTo`
  const add = (x, y, c, a, upTo = 255) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = y * W + x;
    if (layer[i] > upTo) return;
    out[i * 3] = lerp(out[i * 3], c[0], a); out[i * 3 + 1] = lerp(out[i * 3 + 1], c[1], a); out[i * 3 + 2] = lerp(out[i * 3 + 2], c[2], a);
  };
  const begin = () => out.set(rgb);
  const finish = () => {
    const text = [], color = [];
    for (let y = 0; y < H; y++) {
      let tr = "", cr = "";
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 3, r = clamp(out[i], 0, 255), g = clamp(out[i + 1], 0, 255), b = clamp(out[i + 2], 0, 255);
        const k = nearest(r, g, b), Y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const lv = Y > 0.86 ? 7 : clamp(Math.round(5 + (Y - LUM[k]) * 12), 3, 6);
        tr += LEVELS[lv]; cr += KEYS[k];
      }
      text.push(tr); color.push(cr);
    }
    return { text: text.join("\n"), color: color.join("\n") };
  };
  return { out, add, begin, finish };
}

// Colours picked from the photo: bright blue zenith fading to lavender-pink at the horizon,
// mauve headlands, hazy violet far hills, deep bay blue, International Orange steel,
// sunlit concrete, black-green cypress and warm brown cliff.
const ANCHORS = [
  ["#3a6ab8", "#4f84cc", "#76a0d8", "#a0acd8", "#c0a8cc", "#dcaac4", "#e8bccc", 8],
  ["#b8a0c8", "#dab6d2", "#eed4e2", "#faf2f6", 4],
  ["#12346a", "#1e4a8a", "#2c5c9e", "#4472b2", "#6a8ec4", "#8ea8d2", 6],
  ["#3a2c48", "#5a4062", "#7a5878", "#9a6c88", "#b8849a", 5],
  ["#4e5274", "#7c7ca0", "#9890b4", "#b0a4c4", 3],
  ["#5e201c", "#8a2c24", "#b03c2a", "#d0502e", "#e8683a", "#f8885a", 7],
  ["#a87048", "#d09858", "#ecc490", 3],
  ["#0a0e12", "#141c20", "#22302e", 3],
  ["#2e2622", "#4a3c34", "#6c5848", 3],
  ["#ffe4a0", "#fffaee", "#ff4a32", 3],
  ["#e4ecf8", 1],
  ["#123a16", "#4c9c3c", "#8cd05a", 3],
  ["#f4dc8c", 1],
];
const PAL = buildPalette(ANCHORS);

export const meta = {
  slug: "golden-gate-sunset", name: "Golden Gate Sunset", category: "landscapes",
  note: "Pink-lit clouds drift over the Golden Gate Bridge at sunset while fog rolls under the deck, traffic crosses and the bay shimmers.",
  tags: ["golden-gate", "dino", "bridge", "san-francisco", "sunset", "bay", "clouds", "fog", "halftone", "wallpaper"],
  cols: W, rows: H, fps: 15, cell: "square", look: "dots",
  dots: { tone: { gamma: 0.62, floor: 0.03, sat: 0.86 } },
  palette: Object.fromEntries(PAL.map((c, i) => [KEYS[i], toHex(c)])),
};

const SKY = 0, FAR = 1, HILL = 2, WATER = 3, BRIDGE = 4, FORE = 5;
// piecewise-linear profile through [x, y] points
const pl = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
  return pts[pts.length - 1][1];
};
const bump = (x, c, w) => Math.max(0, 1 - Math.abs(x - c) / w);

// The little dino: left halves of each row (mirrored to 18 wide).
// O outline, G green, L light green, B belly, s belly stripe, K black, P blush, R tongue.
const DINO = {
  O: hex("#123a16"), G: hex("#4c9c3c"), L: hex("#8cd05a"), W: hex("#fffaee"),
  rest: [
    "........L", "....OL.OL", "...OOOOOO", "..OGGGGGG", ".OGGGGGGG", ".OGGGGGGG", ".OGGKKGGG", ".OGGKKGGG",
    ".OGPPGGKG", ".OGGGGGGK", "..OGGGGGG", "...OGGGBB", "..OGGGBBB", "..OGGBBss", "..OGGBBBB", "..OGGBBss",
    "...OGGBBB", "....OGGGG", "....OGGO.", "....OLLO.",
  ],
  cheer: [
    "........L", "....OL.OL", "...OOOOOO", "..OGGGGGG", ".OGGGGGGG", ".OGGGGGGG", ".OGGKKGGG", ".OGGKKGGG",
    ".OGPPGGKK", ".OGGGGGKR", "..OGGGGGK", "...OGGGBB", "..OGGGBBB", "..OGGBBss", "..OGGBBBB", "..OGGBBss",
    "...OGGBBB", "....OGGGG", "....OGGO.", "....OLLO.",
  ],
};
DINO.c = { ".": null, O: DINO.O, G: DINO.G, L: DINO.L, B: hex("#f4dc8c"), s: hex("#d09858"), K: hex("#0a0e12"), P: hex("#f0a0b4"), R: hex("#ff4a32"), W: DINO.W };

export default function create() {
  const { rgb, layer, put, blend } = makeCanvas();
  let sd = 23;
  const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);

  // 1. sky: blue overhead, lavender then pink toward the horizon, pinker on the left
  const SKYR = [[0, "#3a6ab8"], [0.22, "#4f84cc"], [0.45, "#76a0d8"], [0.62, "#a0acd8"], [0.78, "#c0a8cc"], [0.9, "#dcaac4"], [1, "#e8bccc"]];
  for (let y = 0; y < 74; y++) for (let x = 0; x < W; x++) put(x, y, ramp(SKYR, y / 66 + (1 - x / W) * 0.1), SKY);

  // 2. the bay, pale and hazy far off, deep blue close in
  for (let y = 62; y < H; y++) for (let x = 0; x < W; x++) {
    const k = (y - 62) / 46;
    let c = ramp([[0, "#8ea8d2"], [0.1, "#6a8ec4"], [0.3, "#4472b2"], [0.65, "#2c5c9e"], [1, "#1e4a8a"]], k);
    if (Math.sin(x / 9 + y * 0.7 + fbm(x / 14, y / 4, 2, 3) * 4) > 0.82) c = mix(c, hex("#6a8ec4"), 0.35);
    put(x, y, c, WATER);
  }

  // 3. far hills across the bay (Sausalito and beyond), soft violet haze, and the dark island
  const farR = (x) => 62.5 - 3.5 * bump(x, 142, 34) - 2.5 * bump(x, 178, 22) - 1.5 * bump(x, 96, 18) + 1.6 * fbm(x / 5, 2, 3, 5);
  const cityLights = [];
  for (let x = 60; x < W; x++) for (let y = Math.floor(farR(x)); y < 68; y++) {
    const k = (y - farR(x)) / 6;
    put(x, y, mix(hex("#9890b4"), hex("#7c7ca0"), clamp(k)), FAR);
  }
  for (let i = 0; i < 26; i++) {
    const x = 66 + Math.floor(r() * (W - 68)), y = Math.round(farR(x) + 1.5 + r() * 3);
    if (y < 67) cityLights.push([x, y, r() * 6.28, 0.6 + r() * 1.4]);
  }
  const isle = (x) => 67.5 - 2.6 * bump(x, 128, 12) - 0.8 * fbm(x / 3, 9, 2, 6);
  for (let x = 114; x < 144; x++) for (let y = Math.floor(isle(x)); y < 69; y++) put(x, y, y < isle(x) + 1 ? hex("#7c7ca0") : hex("#4e5274"), FAR);

  // 4. the Marin headlands on the left: a hazy back ridge, then lit gullies dropping to the water
  const back = (x) => pl([[0, 47], [10, 45], [22, 48], [34, 50], [44, 56], [52, 63], [58, 68], [62, 71]], x) + 1.4 * fbm(x / 4, 3, 3, 8);
  const front = (x) => pl([[0, 55], [9, 54], [19, 57], [30, 61], [41, 66], [49, 70], [56, 73]], x) + 1.2 * fbm(x / 3, 5, 3, 9);
  for (let x = 0; x < 64; x++) for (let y = Math.floor(back(x)); y < 74; y++) {
    if (y < front(x)) {
      const lit = fbm(x / 3 + y / 5, y / 3, 2, 12) > 0.5;
      put(x, y, lit ? mix(hex("#b8849a"), hex("#a0acd8"), 0.25) : hex("#9a6c88"), HILL);
    } else {
      const k = (y - front(x)) / 18, g = Math.sin(x * 0.55 - y * 0.4 + fbm(x / 6, y / 4, 3, 14) * 5);
      let c = g > 0.35 ? hex("#9a6c88") : g > -0.3 ? hex("#7a5878") : hex("#5a4062");
      c = mix(c, hex("#3a2c48"), clamp(k * 0.9));
      put(x, y, c, HILL);
    }
  }

  // 5. the bridge: International Orange steel
  const R_TOP = hex("#f8885a"), R_LIT = hex("#e8683a"), R_MID = hex("#d0502e"), R_DK = hex("#b03c2a"), R_SH = hex("#8a2c24"), R_DEEP = hex("#5e201c");
  const C_LIT = hex("#e0b07a"), C_MID = hex("#d09858"), C_DK = hex("#a87048");
  const deckY = (x) => (x < 82 ? lerp(63, 62, (x - 47) / 35) : 62 + ((x - 82) / 58) * 10);
  const deckT = (x) => (x < 82 ? 1 + (x - 47) / 30 : 2 + (x - 82) / 26);
  const line = (x0, y0, x1, y1, c, L = BRIDGE) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 || 1; for (let i = 0; i <= n; i++) put(lerp(x0, x1, i / n), lerp(y0, y1, i / n), c, L); };
  // main cables (quadratic curves); remember the cable height per column for the suspenders
  const cable = (p0, p1, p2, c) => {
    const ys = new Map();
    for (let i = 0; i <= 600; i++) {
      const s = i / 600, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), d = s * s;
      const x = a * p0[0] + b * p1[0] + d * p2[0], y = a * p0[1] + b * p1[1] + d * p2[1];
      put(x, y, c, BRIDGE);
      const xi = Math.round(x);
      if (!ys.has(xi) || ys.get(xi) > y) ys.set(xi, y);
    }
    return ys;
  };
  const mainA = cable([70, 16], [59, 73], [51, 42], R_MID);
  cable([81, 16], [62, 73], [57, 42], R_DK);
  cable([70, 16], [88, 42], [100, 64], R_DK);
  const sideD = cable([81, 16], [92, 40], [104, 64], R_MID);
  // suspender ropes, faint against the sky
  for (let x = 53; x <= 68; x += 2) if (mainA.has(x)) for (let y = Math.round(mainA.get(x)) + 1; y < deckY(x); y++) blend(x, y, R_DK, 0.3, BRIDGE);
  for (let x = 84; x <= 103; x += 2) if (sideD.has(x)) for (let y = Math.round(sideD.get(x)) + 1; y < deckY(x); y++) blend(x, y, R_DK, 0.3, BRIDGE);

  // approach trestle under the deck, and sunlit concrete pylons
  for (let x = 83; x < 150; x++) {
    const top = Math.round(deckY(x) + deckT(x)), h = Math.round(3 + (x - 83) / 14);
    for (let y = top; y < top + h; y++) if ((x + y) % 4 === 0 || (x - y + 400) % 4 === 0 || y === top + h - 1) put(x, y, y === top + h - 1 ? R_SH : R_DK, BRIDGE);
  }
  for (const [x0, x1, bottomY] of [[86, 90, 104], [99, 103, 98], [112, 115, 92], [124, 127, 86]]) {
    const top = Math.round(deckY(x0) + deckT(x0));
    for (let y = top; y <= bottomY; y++) for (let x = x0; x <= x1; x++) put(x, y, x <= x0 + 1 ? C_LIT : x === x1 ? C_DK : C_MID, BRIDGE);
  }
  // red steel bents between the pylons
  for (const [x0, x1, bottomY] of [[91, 98, 94], [104, 111, 89], [116, 123, 84]]) {
    const top = Math.round(deckY(x0) + deckT(x0) + 3);
    for (let y = top; y <= bottomY; y++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1, cross = (x - x0 + y) % 5 === 0 || (x1 - x + y) % 5 === 0, rung = (y - top) % 5 === 0;
      if (edge || cross || rung) put(x, y, edge ? R_MID : R_DK, BRIDGE);
    }
  }
  // the deck, thicker as it comes toward us
  const lamps = [];
  for (let x = 47; x < 152; x++) {
    const y0 = Math.round(deckY(x)), th = Math.round(deckT(x));
    for (let j = 0; j <= th; j++) put(x, y0 + j, j === 0 ? R_TOP : j === th ? R_SH : j === 1 ? R_LIT : R_MID, BRIDGE);
    if (x > 84 && (x - 84) % 6 === 0) { put(x, y0 - 1, R_SH, BRIDGE); put(x, y0 - 2, R_SH, BRIDGE); lamps.push([x, y0 - 3]); }
  }
  // far tower: slender, a little hazy
  const haze = (c) => mix(c, hex("#c0a8cc"), 0.18);
  for (let y = 42; y <= 73; y++) {
    put(51, y, haze(R_LIT), BRIDGE); put(52, y, haze(R_DK), BRIDGE);
    put(56, y, haze(R_LIT), BRIDGE); put(57, y, haze(R_DK), BRIDGE);
  }
  for (const y of [42, 43, 49, 55, 60]) for (let x = 53; x <= 55; x++) put(x, y, haze(R_MID), BRIDGE);
  line(52, 65, 56, 72, haze(R_DK)); line(56, 65, 52, 72, haze(R_DK));
  for (let x = 49; x <= 59; x++) put(x, 74, C_MID, BRIDGE);
  // near tower: two stepped legs, portal beams, X-bracing below the deck
  for (let y = 15; y <= 83; y++) {
    put(69, y, R_LIT, BRIDGE); put(70, y, R_TOP, BRIDGE); put(71, y, R_MID, BRIDGE); put(72, y, R_DK, BRIDGE);
    put(79, y, R_MID, BRIDGE); put(80, y, R_LIT, BRIDGE); put(81, y, R_LIT, BRIDGE); put(82, y, R_DK, BRIDGE);
  }
  for (const [y0, y1] of [[15, 19], [28, 29], [38, 39], [49, 50], [59, 61]])
    for (let y = y0; y <= y1; y++) for (let x = 73; x <= 78; x++) put(x, y, y === y1 ? R_SH : y === y0 ? R_LIT : R_MID, BRIDGE);
  for (let x = 69; x <= 82; x++) put(x, 14, x === 69 || x === 82 ? R_MID : R_TOP, BRIDGE);
  line(73, 65, 78, 73, R_DK); line(78, 65, 73, 73, R_DK); line(73, 74, 78, 82, R_DK); line(78, 74, 73, 82, R_DK);
  for (let x = 73; x <= 78; x++) { put(x, 73, R_MID, BRIDGE); put(x, 64, R_SH, BRIDGE); }
  // pier and fender ring at the waterline
  for (let y = 83; y <= 86; y++) for (let x = 66; x <= 85; x++) put(x, y, y === 83 ? C_LIT : x < 74 ? C_MID : C_DK, BRIDGE);
  for (let x = 59; x <= 88; x++) put(x, 86, x < 66 ? C_LIT : C_MID, BRIDGE);

  // 6. the dark cypress bluff in the right foreground, warm brown cliff below the trees
  const topEdge = (x) => pl([[70, 109], [84, 100], [96, 92], [110, 86], [124, 79], [138, 73], [152, 68], [166, 65], [180, 62], [192, 60]], x) - 3 * fbm(x / 2.5, 3, 3, 11) - 2 * Math.max(0, noise2(x / 4, 7, 2) - 0.5) * 4;
  for (let x = 66; x < W; x++) {
    const te = topEdge(x), ct = 9 + 8 * fbm(x / 9, 1, 2, 15) + (x - 66) * 0.06;
    for (let y = Math.max(0, Math.floor(te)); y < H; y++) {
      const d = y - te;
      let c;
      if (d < ct) {
        const n = fbm(x / 2, y / 2, 3, 13);
        c = d < 1 && n > 0.5 ? hex("#22302e") : n > 0.6 ? hex("#22302e") : n > 0.44 ? hex("#141c20") : hex("#0a0e12");
      } else {
        const n = fbm(x / 3, y / 2, 3, 17), s = Math.sin(x * 0.3 + y * 0.5 + n * 6);
        c = fbm(x / 4, y / 3, 2, 19) > 0.62 ? hex("#141c20") : n > 0.56 || s > 0.8 ? hex("#6c5848") : n > 0.43 ? hex("#4a3c34") : hex("#2e2622");
      }
      put(x, y, c, FORE);
    }
  }
  // where the bluff meets the water, for the surf
  const shoreX = new Int16Array(H).fill(-1);
  for (let y = 86; y < H; y++) for (let x = 60; x < W; x++) if (layer[y * W + x] === FORE) { shoreX[y] = x; break; }

  // tileable cloud maps, so the drift can run forever
  const CW = 384;
  const tile = (f) => (u, y) => ((CW - u) * f(u, y) + u * f(u - CW, y)) / CW;
  const upper = tile((u, y) => fbm(u / 20, y / 4.5, 4, 31)), streak = tile((u, y) => fbm(u / 32, y / 2, 4, 37));
  const cloudA = new Float32Array(CW * 40), cloudB = new Float32Array(CW * 24);
  for (let y = 0; y < 40; y++) for (let u = 0; u < CW; u++) {
    const env = clamp(1 - Math.abs(y - 14) / 22) * (0.7 + 0.5 * bump(u, 250, 140));
    cloudA[y * CW + u] = clamp((upper(u, y) - 0.46) * 7) * env;
  }
  for (let y = 0; y < 24; y++) for (let u = 0; u < CW; u++) cloudB[y * CW + u] = clamp((streak(u, y) - 0.5) * 7) * clamp(1 - Math.abs(y - 11) / 12);

  const F = makeFrame(rgb, layer, PAL);
  const { add } = F;
  const CL_SH = hex("#b8a0c8"), CL_BODY = hex("#dab6d2"), CL_LIT = hex("#eed4e2"), CL_HI = hex("#faf2f6");
  const W_HI = hex("#8ea8d2"), W_DK = hex("#12346a"), FOAM = hex("#e4ecf8"), FOG = hex("#b0a4c4");
  const LAMP = hex("#ffe4a0"), HEAD = hex("#fffaee"), RED = hex("#ff4a32"), GULL = hex("#faf2f6");
  const cars = Array.from({ length: 16 }, (_, i) => ({ off: (i * 0.618) % 1, v: 0.05 + (i % 4) * 0.008, toward: i % 2 === 0 }));
  const gulls = [{ x: 20, y: 26, v: 4.2, f: 2.1, p: 0 }, { x: 110, y: 33, v: 3.4, f: 1.7, p: 2 }, { x: 160, y: 22, v: 5, f: 2.6, p: 4 }];
  const isLeg = (x) => (x >= 69 && x <= 72) || (x >= 79 && x <= 82) || (x >= 51 && x <= 57);

  return (t) => {
    F.begin();
    // high wispy clouds, pink underneath, drifting left to right
    const ua = t * 1.1, ub = t * 0.6;
    for (let y = 0; y < 40; y++) for (let x = 0; x < W; x++) {
      const u = (((x - ua) % CW) + CW) % CW, d = cloudA[y * CW + Math.floor(u)];
      if (d < 0.05) continue;
      const below = y < 39 ? cloudA[(y + 1) * CW + Math.floor(u)] : 0;
      const c = d > 0.7 ? CL_HI : below < d - 0.15 && y > 8 ? CL_BODY : mix(CL_LIT, CL_HI, d);
      add(x, y, c, clamp(d * 1.5) * 0.95, SKY);
    }
    // long pink streaks low over the horizon
    for (let y = 0; y < 24; y++) for (let x = 0; x < W; x++) {
      const u = (((x - ub) % CW) + CW) % CW, d = cloudB[y * CW + Math.floor(u)];
      if (d < 0.05) continue;
      add(x, 30 + y, mix(CL_BODY, CL_HI, d), clamp(d * 1.4) * 0.85, SKY);
    }
    // far-shore lights coming on
    cityLights.forEach(([x, y, p, s]) => { const b = 0.5 + 0.5 * Math.sin(t * s + p); if (b > 0.25) add(x, y, LAMP, 0.35 + 0.45 * b, FAR); });
    // the bay shimmers
    for (let y = 63; y < H; y++) {
      const k = (y - 62) / 46;
      for (let x = 0; x < W; x++) {
        if (layer[y * W + x] !== WATER) continue;
        const w = fbm(x / (3 + k * 7) + t * 0.18, y * 0.75 - t * 0.5, 2, 51);
        if (w > 0.6) add(x, y, W_HI, clamp((w - 0.6) * 4) * (0.45 + 0.3 * (1 - k)), WATER);
        else if (w < 0.36) add(x, y, W_DK, clamp((0.36 - w) * 3) * 0.5, WATER);
      }
    }
    // the towers' red reflection, wobbling
    for (let y = 87; y < H; y++) {
      const fade = clamp(1 - (y - 87) / 19), wob = Math.sin(y * 0.9 - t * 2.6) * 1.2;
      for (let x = 64; x <= 88; x++) {
        if (layer[y * W + x] !== WATER) continue;
        const rx = x - wob, leg = (rx >= 69 && rx <= 72.5) || (rx >= 79 && rx <= 82.5);
        if (leg && noise2(x * 0.5, y * 1.4 - t * 2, 61) > 0.35) add(x, y, R_DK, 0.6 * fade, WATER);
        else if (y < 90 && x >= 60 && x <= 87) add(x, y, C_MID, 0.25 * (1 - (y - 87) / 3), WATER);
      }
    }
    for (let y = 75; y < 81; y++) { const wob = Math.sin(y * 1.1 - t * 2.3); for (const lx of [51, 56]) add(lx + wob, y, R_DK, 0.35 * (1 - (y - 75) / 6), WATER); }
    // fog creeping in under the bridge at the foot of the headlands
    for (let y = 60; y < 78; y++) {
      const env = clamp(1 - Math.abs(y - 69) / 8);
      for (let x = 0; x < W; x++) {
        const d = clamp((fbm((x - t * 1.4) / 13, y / 3 + t * 0.05, 3, 41) - 0.45) * 3) * env * clamp(1.4 - x / 120);
        if (d > 0.03) add(x, y, FOG, d * 0.75, WATER);
      }
    }
    // surf breaking on the shore
    for (let y = 88; y < H; y++) {
      const sx = shoreX[y];
      if (sx < 0) continue;
      const ph = (t * 0.3 - y * 0.035) % 1, wv = 1 + 3.5 * Math.sin(Math.PI * ((ph + 1) % 1)) * noise2(y * 0.4, t * 0.6, 71);
      for (let dx = 1; dx <= wv + 1; dx++) if (layer[y * W + sx - dx] === WATER) add(sx - dx, y, FOAM, clamp(1 - dx / (wv + 1.5)) * 0.85, WATER);
    }
    // deck lamps, and traffic crossing in both directions
    lamps.forEach(([x, y], i) => { const f = 0.8 + 0.2 * Math.sin(t * 3 + i * 1.7); add(x, y, LAMP, f, BRIDGE); add(x - 1, y, LAMP, 0.25 * f, BRIDGE); add(x + 1, y, LAMP, 0.25 * f, BRIDGE); });
    for (const c of cars) {
      let s = (c.off + t * c.v) % 1;
      if (!c.toward) s = 1 - s;
      const x = 47 + 103 * Math.pow(s, 1.35);
      if (isLeg(Math.round(x))) continue;
      const y = Math.round(deckY(x)) - 1;
      add(x, y, c.toward ? HEAD : RED, 0.95, BRIDGE);
      if (x > 95) add(x + (c.toward ? -1 : 1), y, c.toward ? HEAD : RED, 0.5, BRIDGE);
    }
    // aircraft-warning beacons on the tower tops
    const on = (t % 2.4) < 0.5, on2 = ((t + 1.2) % 2.4) < 0.5;
    if (on) { add(69, 13, RED, 1); add(82, 13, RED, 1); }
    if (on2) { add(51, 41, RED, 0.9); add(57, 41, RED, 0.9); }
    // gulls gliding past
    for (const g of gulls) {
      const x = ((g.x + t * g.v) % (W + 24)) - 12, y = g.y + 2 * Math.sin(t * 0.6 + g.p), up = Math.sin(t * g.f * 6.283 + g.p) > 0;
      const pts = up ? [[-2, -1], [-1, 0], [0, 0], [1, 0], [2, -1]] : [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]];
      for (const [dx, dy] of pts) add(x + dx, y + dy, GULL, 0.85, BRIDGE);
    }
    // a little green dino on the grass, hopping and cheering with both arms up.
    // Pixel art: left halves mirrored into an 18-wide sprite, then the one-sided details.
    const beat = (t / 0.8) % 1, hop = beat < 0.5 ? Math.round(Math.sin(beat * 2 * Math.PI) * 2) : 0, cheer = beat < 0.55;
    const ox = 151, oy = 85 - hop;
    const SP = (x, y, c) => { if (c) add(ox + x, oy + y, c, 1); };
    // grass tufts swaying around his feet, and his shadow
    for (let x = 144; x <= 178; x++) { const h = 1 + ((x * 7) % 3), sw = Math.round(Math.sin(t * 2 + x * 0.6) * 0.6); for (let j = 0; j < h; j++) add(x + (j ? sw : 0), 105 - j, j ? DINO.L : DINO.G, 0.9); }
    for (let x = 153 + hop; x <= 167 - hop; x++) add(x, 105, hex("#0a0e12"), 0.4);
    // tail, wagging out to the right behind him
    const wag = Math.sin(t * 5);
    for (let i = 0; i < 6; i++) { const ty = 15 - Math.round(i * 0.55 + (i > 2 ? wag * (i - 2) * 0.5 : 0)); SP(15 + i, ty, i === 5 ? DINO.L : DINO.G); SP(15 + i, ty + 1, DINO.O); if (i < 3) SP(15 + i, ty - 1, DINO.O); }
    const rows = cheer ? DINO.cheer : DINO.rest;
    rows.forEach((half, y) => { const row = half + [...half].reverse().join(""); [...row].forEach((ch, x) => SP(x, y, DINO.c[ch])); });
    // one-sided touches: shine on the head, sparkle in both eyes, legs taking turns
    SP(4, 3, DINO.L); SP(5, 3, DINO.L); SP(3, 4, DINO.L);
    SP(4, 6, DINO.W); SP(12, 6, DINO.W);
    const step = Math.sin(t * 7.85) > 0;
    if (hop === 0) { if (step) { SP(5, 19, null); SP(4, 18, DINO.O); SP(5, 18, DINO.L); SP(6, 18, DINO.L); SP(7, 18, DINO.O); } else { SP(11, 18, DINO.O); SP(12, 18, DINO.L); SP(13, 18, DINO.L); SP(10, 18, DINO.O); } }
    // chunky arms: up and waving when cheering, little hands on the belly otherwise
    for (const side of [0, 1]) {
      const m = (x) => (side ? 17 - x : x), wave = Math.round(Math.sin(t * 9 + side * 2) * 0.7);
      const arm = cheer ? [[1, 12], [0, 11], [-1, 10], [-2, 9], [-2, 8], [-2 - wave, 7]] : [[1, 12], [1, 13], [2, 14]];
      arm.forEach(([x, y], i) => { const last = i === arm.length - 1; SP(m(x), y, last ? DINO.L : DINO.G); if (!last) SP(m(x - 1), y, DINO.O); });
    }
    return F.finish();
  };
}