/* Particle shapes. Every shape is the same number of points, so the scan can
   turn any one into the next. All procedural: nothing here is patient data
   or a manufacturer's model. Built in a worker (shapes.worker.js), because it
   is a few hundred milliseconds of work on a slow phone. */
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

/* Seeded, so the scene looks the same on every visit. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TUMOR = [0.36, 0.2, 0.36];

const gauss = (d2, w) => Math.exp(-d2 / w);

export function buildShapes(count) {
  const R = rng(20261222);
  const noise = new ImprovedNoise();
  const v3 = () => new Float32Array(count * 3);
  const out = {
    brain: v3(), brainN: v3(), net: v3(), table: v3(), car: v3(), carN: v3(), dot: v3(),
    hot: new Float32Array(count * 4), // tumor, net, table, car
    rnd: v3(),                        // seed, brain shade, car shade
  };
  const set = (arr, i, x, y, z) => { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; };

  for (let i = 0; i < count; i++) out.rnd[i * 3] = R();

  /* ---- Brain ---------------------------------------------------------- */
  // Zero crossings of warped noise make long, narrow, winding grooves.
  function groove(x, y, z) {
    const wx = noise.noise(x * 1.7 + 7, y * 1.7, z * 1.7) * 0.42;
    const wy = noise.noise(x * 1.7, y * 1.7 + 13, z * 1.7) * 0.42;
    const n = noise.noise((x + wx) * 3.5, (y + wy) * 3.5, z * 3.5 + 3);
    return gauss(n * n, 0.0085);
  }
  function cortex(dx, dy, dz) {
    const side = dz >= 0 ? 1 : -1;
    const az = Math.abs(dz);
    let r = 1;
    // temporal lobe, and the long groove above it
    r += 0.13 * gauss((dx - 0.3) ** 2 + (dy + 0.52) ** 2 + (az - 0.78) ** 2, 0.14);
    if (az > 0.25) {
      const line = dy - (-0.12 - 0.36 * (dx - 0.1));
      if (dx > -0.4 && dx < 0.8) r -= 0.15 * gauss(line * line, 0.003);
    }
    const g = groove(dx, dy, dz + side * 2);
    r -= 0.085 * g;
    let x = dx * r * 1.02;
    let y = dy * r * 0.8;
    let z = az * r * 0.66;
    if (y < 0) y *= 0.66;
    z *= 1 - 0.2 * Math.max(0, dx) - 0.08 * Math.max(0, -dx);
    y -= 0.07 * dx * dx;
    return [x, y + 0.12, side * (0.028 + z), g];
  }
  function randDir() {
    const u = R() * 2 - 1, t = R() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    return [q * Math.cos(t), q * Math.sin(t), u];
  }
  const nTumor = Math.floor(count * 0.05);
  const nStem = Math.floor(count * 0.025);
  const nCereb = Math.floor(count * 0.11);
  for (let i = 0; i < count; i++) {
    if (i < nTumor) {
      const [a, b, c] = randDir();
      const r = 0.15 * Math.cbrt(R()) * (1 + 0.35 * noise.noise(a * 2 + 5, b * 2, c * 2));
      set(out.brain, i, TUMOR[0] + a * r * 1.1, TUMOR[1] + b * r, TUMOR[2] + c * r);
      out.rnd[i * 3 + 1] = 0.05; // hidden until the scan finds it
      out.hot[i * 4] = 1;
    } else if (i < nTumor + nStem) {
      const t = R(), a = R() * Math.PI * 2, r = 0.095 - 0.03 * t;
      set(out.brain, i, -0.2 - 0.16 * t + Math.cos(a) * r, -0.32 - 0.56 * t, Math.sin(a) * r);
      set(out.brainN, i, Math.cos(a), 0, Math.sin(a));
      out.rnd[i * 3 + 1] = 0.6;
    } else if (i < nTumor + nStem + nCereb) {
      const [a, b, c] = randDir();
      const ridge = 0.5 + 0.5 * Math.sin(b * 34 + a * 3);
      const r = 1 - 0.04 * (1 - ridge);
      set(out.brain, i, -0.6 + a * 0.33 * r, -0.37 + b * 0.23 * r, c * 0.45 * r);
      set(out.brainN, i, a, b, c);
      out.rnd[i * 3 + 1] = 0.22 + 0.7 * ridge;
    } else {
      let d, p;
      do { d = randDir(); p = cortex(...d); } while (R() < p[3] * 0.93);
      // normal from two nearby points on the surface
      const e = 0.02;
      const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const tx = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
      const tl = Math.hypot(...tx);
      const t1 = tx.map((v) => v / tl);
      const t2 = [d[1] * t1[2] - d[2] * t1[1], d[2] * t1[0] - d[0] * t1[2], d[0] * t1[1] - d[1] * t1[0]];
      const near = (t) => {
        const q = [d[0] + t[0] * e, d[1] + t[1] * e, d[2] + t[2] * e];
        const l = Math.hypot(...q);
        if ((q[2] >= 0) !== (d[2] >= 0)) return null;
        return cortex(q[0] / l, q[1] / l, q[2] / l);
      };
      const a = near(t1), b = near(t2);
      let n = d;
      if (a && b) {
        const u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], v = [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const l = Math.hypot(...n) || 1;
        const s = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? -1 : 1;
        n = n.map((k) => (k / l) * s);
      }
      set(out.brain, i, p[0], p[1], p[2]);
      set(out.brainN, i, n[0], n[1], n[2]);
      out.rnd[i * 3 + 1] = 1 - 0.9 * p[3];
    }
  }

  /* ---- Page network (web crawler) -------------------------------------- */
  const nodes = [{ p: [-1.25, 0.05, 0], hot: true, parent: -1, size: 0.075 }];
  for (let i = 1; i < 64; i++) {
    // later pages hang off earlier ones, drifting right as the crawl goes deeper
    const parent = i < 7 ? 0 : Math.floor(R() * Math.min(i, 40));
    const b = nodes[parent].p;
    const a = (R() - 0.5) * 2.3, len = 0.32 + R() * 0.34, zed = (R() - 0.5) * 0.7;
    nodes.push({
      p: [Math.min(1.4, b[0] + Math.cos(a) * len), Math.max(-0.95, Math.min(0.95, b[1] + Math.sin(a) * len * 1.15)), Math.max(-0.7, Math.min(0.7, b[2] + zed * 0.6))],
      parent, size: 0.028 + R() * 0.022, hot: false,
    });
  }
  // the crawl's chosen route: the three pages furthest right, back to the start
  nodes.map((n, i) => [n.p[0], i]).sort((a, b) => b[0] - a[0]).slice(0, 4).forEach(([, i]) => {
    for (let k = i; k >= 0; k = nodes[k].parent) { nodes[k].hot = true; nodes[k].size = Math.max(nodes[k].size, 0.055); }
  });
  for (let i = 0; i < count; i++) {
    if (R() < 0.52) {
      const n = nodes[Math.floor(R() * nodes.length)];
      const [a, b, c] = randDir();
      const r = n.size * (0.85 + 0.15 * R());
      set(out.net, i, n.p[0] + a * r, n.p[1] + b * r, n.p[2] + c * r);
      out.hot[i * 4 + 1] = n.hot ? 1 : 0;
    } else {
      const n = nodes[1 + Math.floor(R() * (nodes.length - 1))];
      const m = nodes[n.parent].p, t = R();
      set(out.net, i, m[0] + (n.p[0] - m[0]) * t, m[1] + (n.p[1] - m[1]) * t, m[2] + (n.p[2] - m[2]) * t);
      out.hot[i * 4 + 1] = n.hot ? 1 : 0;
    }
  }

  /* ---- Table (SQL agent) ------------------------------------------------ */
  const cols = [[-1.3, 0.22], [-0.95, 0.62], [-0.2, 0.5], [0.42, 0.36], [0.9, 0.4]];
  const rows = 11, rowH = 0.165, top = 0.86;
  const fillOf = Array.from({ length: rows * cols.length }, () => 0.5 + R() * 0.5);
  for (let i = 0; i < count; i++) {
    if (R() < 0.16) {
      const r = Math.floor(R() * (rows + 1));
      set(out.table, i, -1.36 + R() * 2.72, top + rowH / 2 - r * rowH, 0);
      continue;
    }
    const r = Math.floor(R() * rows), c = Math.floor(R() * cols.length);
    const w = cols[c][1] * fillOf[r * cols.length + c];
    const h = r === 0 ? 0.034 : 0.026;
    set(out.table, i, cols[c][0] + R() * w, top - r * rowH + (R() - 0.5) * 2 * h, (R() - 0.5) * 0.015);
    out.hot[i * 4 + 2] = r === 3 || r === 6 || r === 7 ? 1 : 0;
  }

  /* ---- Car: a generic SUV, front towards +x ------------------------------ */
  const lerp = (a, b, t) => a + (b - a) * t;
  function along(pts, x) {
    for (let k = 1; k < pts.length; k++) if (x <= pts[k][0]) {
      const t = (x - pts[k - 1][0]) / (pts[k][0] - pts[k - 1][0]);
      return lerp(pts[k - 1][1], pts[k][1], t * t * (3 - 2 * t) * 0.5 + t * 0.5);
    }
    return pts[pts.length - 1][1];
  }
  const belt = [[-1.32, 0.1], [-1.2, 0.2], [-0.6, 0.2], [0.45, 0.17], [0.95, 0.13], [1.22, 0.04], [1.33, -0.08]];
  const roof = [[-1.2, 0.2], [-0.98, 0.5], [-0.7, 0.57], [-0.1, 0.59], [0.16, 0.54], [0.62, 0.17]];
  const halfW = [[-1.32, 0.4], [-1.15, 0.5], [-0.5, 0.535], [0.6, 0.53], [1.1, 0.47], [1.33, 0.34]];
  const sill = -0.36, wheelsX = [-0.8, 0.84], wheelY = -0.34, wheelR = 0.235;
  const inArch = (x, y) => wheelsX.some((w) => Math.hypot(x - w, y - wheelY) < wheelR + 0.045);
  const roofW = (x, t) => lerp(along(halfW, x) * 0.96, along(halfW, x) * 0.74, t);
  const windows = [[-1.02, -0.62], [-0.56, -0.06], [0.0, 0.46]];

  for (let i = 0; i < count; i++) {
    const s = R() < 0.5 ? -1 : 1, pick = R();
    let p, n = [0, 0, s], shade = 0.4, hot = 0;
    if (pick < 0.19) {
      // wheels: tyre, rim and five double spokes
      const wx = wheelsX[R() < 0.5 ? 0 : 1], k = R();
      let a = R() * Math.PI * 2, r, z = along(halfW, wx) + 0.005;
      if (k < 0.42) { r = wheelR - R() * 0.035; z -= R() * 0.15; shade = 0.65; }
      else if (k < 0.62) { r = wheelR * 0.76 + R() * 0.008; shade = 1; }
      else if (k < 0.94) { a = (Math.floor(R() * 5) / 5) * Math.PI * 2 + (R() < 0.5 ? 0.11 : -0.11) + 0.3; r = 0.03 + R() * wheelR * 0.72; shade = 0.85; }
      else { r = R() * 0.035; shade = 1; }
      p = [wx + Math.cos(a) * r, wheelY + Math.sin(a) * r, s * z];
    } else if (pick < 0.47) {
      // outlines: the lines that make it read as a car
      const k = R(); shade = 1;
      if (k < 0.2) { const x = lerp(-1.32, 1.33, R()); p = [x, along(belt, x), s * along(halfW, x)]; }
      else if (k < 0.38) { const x = lerp(-1.2, 0.62, R()); p = [x, along(roof, x), s * roofW(x, 1)]; n = [0, 0.7, s * 0.7]; }
      else if (k < 0.5) { const w = wheelsX[R() < 0.5 ? 0 : 1], a = R() * Math.PI - 0.12; p = [w + Math.cos(a) * (wheelR + 0.05), wheelY + Math.sin(a) * (wheelR + 0.05), s * along(halfW, w)]; }
      else if (k < 0.6) { const x = lerp(-0.5, 0.55, R()); p = [x, sill + 0.02, s * along(halfW, x)]; }
      else if (k < 0.84) {
        const w = windows[Math.floor(R() * 3)], e = R(), x = lerp(w[0], w[1], R());
        const at = (xx, f) => { const y0 = along(belt, xx) + 0.035, y1 = along(roof, xx) - 0.05; return [xx, lerp(y0, Math.max(y0, y1), f), s * roofW(xx, f * 0.85)]; };
        p = e < 0.36 ? at(x, 0) : e < 0.72 ? at(x, 1) : at(e < 0.86 ? w[0] : w[1], R());
      } else if (k < 0.92) { // headlights and tail lights
        const f = R() < 0.55; hot = 1;
        const x = f ? 1.26 - R() * 0.17 : -1.29 + R() * 0.06;
        p = [x, f ? 0.015 - (1.26 - x) * -0.12 + (R() - 0.5) * 0.035 : 0.09 + (R() - 0.5) * 0.04, s * (along(halfW, x) - (f ? R() * 0.1 : R() * 0.22))];
        n = [f ? 0.8 : -0.8, 0, s * 0.6];
      } else { // rear glass and windscreen frame
        const f = R() < 0.5, t = R(), x = f ? lerp(0.62, 0.16, t) : lerp(-1.2, -0.98, t);
        const w = roofW(x, t); p = [x, along(roof, x), R() < 0.55 ? s * w : (R() * 2 - 1) * w]; if (Math.abs(p[2]) < w) { const y = R() < 0.5; const xx = f ? (y ? 0.62 : 0.16) : (y ? -1.2 : -0.98); p[0] = xx; p[1] = along(roof, xx); }
        n = [f ? 0.6 : -0.6, 0.7, 0];
      }
    } else if (pick < 0.68) {
      let x, y; do { x = lerp(-1.3, 1.31, R()); y = lerp(sill, along(belt, x), R()); } while (inArch(x, y));
      p = [x, y, s * along(halfW, x) * (1 - 0.05 * (1 - (y - sill) / 0.55))]; shade = 0.26 + 0.3 * Math.max(0, (y + 0.05) / 0.25);
    } else if (pick < 0.79) {
      const x = lerp(0.55, 1.33, Math.sqrt(R())); p = [x, along(belt, x) + 0.012, (R() * 2 - 1) * along(halfW, x)]; n = [0.2, 1, 0]; shade = 0.42;
    } else if (pick < 0.88) {
      const x = lerp(-0.98, 0.16, R()); p = [x, along(roof, x), (R() * 2 - 1) * roofW(x, 1)]; n = [0, 1, 0]; shade = 0.4;
    } else {
      const f = R() < 0.5, y = lerp(-0.34, f ? -0.02 : 0.18, R()), z = (R() * 2 - 1);
      const x = f ? 1.33 - 0.07 * z * z : -1.32 + 0.06 * z * z;
      const slat = f && y > -0.2 && y < -0.05 && Math.abs(z) < 0.5;
      p = [x, slat ? Math.round(y / 0.03) * 0.03 : y, z * along(halfW, x) * 1.05]; n = [f ? 1 : -1, 0, 0]; shade = slat ? 0.95 : 0.4;
    }
    set(out.car, i, p[0], p[1] - 0.03, p[2]);
    set(out.carN, i, n[0], n[1], n[2]);
    out.rnd[i * 3 + 2] = shade;
    out.hot[i * 4 + 3] = hot;
  }

  /* ---- Full stop --------------------------------------------------------- */
  for (let i = 0; i < count; i++) {
    const [a, b, c] = randDir();
    const r = 0.62 * (R() < 0.86 ? 1 : 1 + R() * R() * 0.5);
    set(out.dot, i, a * r, b * r, c * r);
  }
  return out;
}

/* Two mouse pointers, one above the other. The upper one leaves a mark at each
   place it was seen; the lower one a continuous line. nor[0] tells the shader
   which points travel: + in steps, - smoothly. */
export const CURSOR = { reach: 0.86, steps: 8 };
function cursors(count) {
  const R = rng(11), pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), hot = new Float32Array(count), shade = new Float32Array(count);
  const arrow = [[0, 0], [0, -1], [0.23, -0.79], [0.38, -1.13], [0.53, -1.06], [0.385, -0.73], [0.69, -0.71]];
  const edges = arrow.map((p, i) => { const q = arrow[(i + 1) % arrow.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; });
  const around = edges.reduce((n, e) => n + e[2], 0);
  const inside = (x, y) => edges.reduce((c, [p, q]) => ((p[1] > y) !== (q[1] > y) && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0] ? !c : c), false);
  const size = 0.66, deep = 0.075;
  for (let i = 0; i < count; i++) {
    const low = R() < 0.5, top = low ? -0.12 : 0.82, pick = R();
    let x, y, z = 0, bright = 1, moves = 1;
    if (pick < 0.8) {
      if (pick < 0.46) { // outline, and the sides that give it depth
        let d = R() * around, k = 0;
        while (d > edges[k][2]) d -= edges[k++][2];
        const [p, q, l] = edges[k]; x = p[0] + ((q[0] - p[0]) * d) / l; y = p[1] + ((q[1] - p[1]) * d) / l;
        const side = R() < 0.35; z = side ? (R() * 2 - 1) * deep : (R() < 0.6 ? deep : -deep); bright = side ? 0.4 : 1;
      } else { do { x = R() * 0.69; y = -R() * 1.13; } while (!inside(x, y)); z = R() < 0.7 ? deep : -deep; bright = 0.42; }
      x *= size; y = top + y * size;
    } else {
      moves = 0; y = top - 1.13 * size - 0.1;
      if (low) { x = (R() * 2 - 1) * CURSOR.reach; y += (R() - 0.5) * 0.012; bright = 0.8; }
      else {
        const a = R() * Math.PI * 2, r = 0.026 * Math.sqrt(R());
        x = (Math.floor(R() * (CURSOR.steps + 1)) / CURSOR.steps * 2 - 1) * CURSOR.reach + Math.cos(a) * r; y += Math.sin(a) * r;
      }
    }
    x -= 0.2; // the tips start and stop at the ends of their trails; this centres the lot
    pos.set([x, y, z], i * 3); nor[i * 3] = moves ? (low ? -0.12 : 0.12) : 0; hot[i] = low ? 1 : 0; shade[i] = bright;
  }
  return { pos, nor, hot, shade };
}

/* Positions are stored as 16-bit fractions of this. */
export const RANGE = 2.4;

/* The shapes in the compact form the graphics card reads: for each, position +
   brightness and normal + highlight, 12 bytes a point. Points are shuffled so
   that drawing only the first n still gives the whole shape, just sparser. */
export function packShapes(count) {
  const s = buildShapes(count), R = rng(7);
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
  const i16 = (v) => Math.round(Math.min(1, Math.max(-1, v)) * 32767), i8 = (v) => Math.round(Math.min(1, Math.max(-1, v)) * 127);
  const pack = (pos, nor, shade, hot) => {
    const a = new Int16Array(count * 4), b = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) {
      const k = order[i];
      for (let c = 0; c < 3; c++) { a[i * 4 + c] = i16(pos[k * 3 + c] / RANGE); if (nor) b[i * 4 + c] = i8(nor[k * 3 + c]); }
      a[i * 4 + 3] = i16(shade(k)); b[i * 4 + 3] = i8(hot(k));
    }
    return { pos: a, nor: b };
  };
  const cur = cursors(count);
  const ballN = s.dot.map((v, i) => { const k = i - (i % 3); return v / Math.hypot(s.dot[k], s.dot[k + 1], s.dot[k + 2]); });
  const seed = new Uint16Array(count * 4);
  for (let i = 0; i < count; i++) seed[i * 4] = s.rnd[order[i] * 3] * 65535;
  return {
    seed,
    shapes: [
      pack(s.brain, s.brainN, (k) => s.rnd[k * 3 + 1], (k) => s.hot[k * 4]),
      pack(s.net, null, () => 0.62, (k) => s.hot[k * 4 + 1]),
      pack(s.table, null, () => 0.7, (k) => s.hot[k * 4 + 2]),
      pack(s.car, s.carN, (k) => s.rnd[k * 3 + 2], (k) => s.hot[k * 4 + 3]),
      pack(cur.pos, cur.nor, (k) => cur.shade[k], (k) => cur.hot[k]),
      pack(s.dot, ballN, () => 1, () => 1),
    ],
  };
}
