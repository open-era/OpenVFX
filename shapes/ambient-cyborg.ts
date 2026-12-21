// A prosthetic limb waking up: the circuit that current races along, and the outline of the hand it ends in.
// Both shapes work in effect units with the wrist at the origin, the forearm running left along -x to the elbow and
// the fingers fanning out along +x. The quad is placed at [cx, 0] and sized to hold the whole arm; `cx` is passed as a
// parameter so the shader can put the wrist back at the origin. Fingers are numbered from the lowest, evenly spread,
// longest in the middle; `handPoints` below gives the same positions to the effect (for sparks at the fingertips).
import { defineShape } from '../core/define.ts';
import type { Vec2 } from '../core/types.ts';

export interface FingerPoint {
  /** Where the finger leaves the palm, in effect units from the wrist. */
  readonly knuckle: readonly [number, number];
  /** The fingertip. */
  readonly tip: readonly [number, number];
  /** Which way the finger points, in radians. */
  readonly angle: number;
}

/** The knuckles and fingertips the two shapes draw for `fingers` fingers (1 to 5). Mirrors the GLSL below. */
export function handPoints(fingers: number, palm: number, length: number, spread: number): FingerPoint[] {
  const n = Math.max(1, Math.min(5, Math.round(fingers)));
  const out: FingerPoint[] = [];
  for (let i = 0; i < n; i += 1) {
    const f = n < 2 ? 0.5 : i / (n - 1);
    const a = (f - 0.5) * spread;
    const l = length * (0.8 + 0.2 * (1 - Math.abs(f - 0.5) * 2));
    const kx = palm;
    const ky = (f - 0.5) * palm * 1.6;
    out.push({ knuckle: [kx, ky], tip: [kx + Math.cos(a) * l, ky + Math.sin(a) * l], angle: a });
  }
  return out;
}

/** Signed distance to a capsule from a to b of radius r. */
function capSd(x: number, y: number, ax: number, ay: number, bx: number, by: number, r: number): number {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t) - r;
}

/** True when no two non-adjacent edges of the closed polygon touch or cross. */
function simpleRing(p: Vec2[]): boolean {
  const n = p.length;
  const cross = (a: Vec2, b: Vec2, c: Vec2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i += 1) {
    const a = p[i]!, b = p[(i + 1) % n]!;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) return false;
    for (let j = i + 2; j < n; j += 1) {
      const c = p[j]!, d = p[(j + 1) % n]!;
      const adjacent = i === 0 && j === n - 1;
      const apart = cross(a, b, c) * cross(a, b, d) > 0 || cross(c, d, a) * cross(c, d, b) > 0
        || ([0, 1] as const).some((k) => Math.max(a[k], b[k]) < Math.min(c[k], d[k]) || Math.max(c[k], d[k]) < Math.min(a[k], b[k]));
      if (!adjacent && !apart) return false;
    }
  }
  return true;
}

/** Douglas-Peucker over an open polyline. */
function dpLine(pts: Vec2[], tol: number): Vec2[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = 1; keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const a = pts[i]!, b = pts[j]!;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    let far = -1, md = tol;
    for (let k = i + 1; k < j; k += 1) {
      const q = pts[k]!;
      const d = l > 1e-9 ? Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l : Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (d > md) { md = d; far = k; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([i, far], [far, j]); }
  }
  return pts.filter((_, k) => keep[k] === 1);
}

/**
 * Solid outline of the forearm for the extruded mesh: a bar from a rounded elbow cap to a flat wrist end, in effect
 * units with the elbow at -x and the wrist edge at x = 0 (where the palm plate meets it).
 */
export function forearmOutline(arm: number): Vec2[] {
  const rE = 0.21, rW = 0.15;
  const out: Vec2[] = [[0, rW], [0, -rW]];
  const steps = 10;
  for (let j = 0; j <= steps; j += 1) {
    const a = -Math.PI / 2 - (j * Math.PI) / steps;
    out.push([-arm + Math.cos(a) * rE, Math.sin(a) * rE]);
  }
  return out;
}

/**
 * Solid outline of the hand for the extruded mesh: the palm stadium and one capsule per finger, traced around the
 * union boundary, in the same effect units as `handPoints` (wrist at the origin, fingers along +x). Every solid
 * finger reaches back into the palm so the plate is one piece.
 */
export function handOutline(fingers: number, palm: number, length: number, spread: number, fw: number): Vec2[] {
  const pts = handPoints(fingers, palm, length, spread);
  const fr = Math.max(fw * 1.05, 0.045);
  const caps: [number, number, number, number, number][] = [[palm * 0.5, -palm * 0.45, palm * 0.5, palm * 0.45, palm * 0.5]];
  for (const f of pts) {
    const dx = Math.cos(f.angle), dy = Math.sin(f.angle);
    const back = palm * 0.45;
    caps.push([f.knuckle[0] - dx * back, f.knuckle[1] - dy * back, f.tip[0], f.tip[1], fr]);
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [ax, ay, bx, by, r] of caps) {
    minX = Math.min(minX, ax - r, bx - r); maxX = Math.max(maxX, ax + r, bx + r);
    minY = Math.min(minY, ay - r, by - r); maxY = Math.max(maxY, ay + r, by + r);
  }
  const pad = 0.05;
  minX -= pad; maxX += pad; minY -= pad; maxY += pad;
  const cell = Math.max(0.014, Math.max(maxX - minX, maxY - minY) / 108);
  const nx = Math.max(8, Math.ceil((maxX - minX) / cell));
  const ny = Math.max(8, Math.ceil((maxY - minY) / cell));
  const field = (x: number, y: number): number => {
    let d = Infinity;
    for (const [ax, ay, bx, by, r] of caps) d = Math.min(d, capSd(x, y, ax, ay, bx, by, r));
    return d;
  };
  const val = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j += 1) {
    for (let i = 0; i <= nx; i += 1) val[j * (nx + 1) + i] = field(minX + i * cell, minY + j * cell);
  }
  const inside = (i: number, j: number): boolean => val[j * (nx + 1) + i]! < 0;
  const pointOf = new Map<string, Vec2>();
  const at = (key: string): Vec2 => {
    let p = pointOf.get(key);
    if (!p) {
      const [kind, si, sj] = key.split(',');
      const i = Number(si), j = Number(sj);
      const a = val[j * (nx + 1) + i]!;
      const b = kind === 'h' ? val[j * (nx + 1) + i + 1]! : val[(j + 1) * (nx + 1) + i]!;
      const t = a / (a - b);
      p = kind === 'h' ? [minX + (i + t) * cell, minY + j * cell] : [minX + i * cell, minY + (j + t) * cell];
      pointOf.set(key, p);
    }
    return p;
  };
  // Marching squares: directed pairs of crossed cell edges (loops chain at shared edge keys).
  const segs: [string, string][] = [];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const b0 = inside(i, j), b1 = inside(i + 1, j), b2 = inside(i + 1, j + 1), b3 = inside(i, j + 1);
      if (!(b0 === b1 && b1 === b2 && b2 === b3)) {
        const edges = ['h,' + i + ',' + j, 'v,' + (i + 1) + ',' + j, 'h,' + i + ',' + (j + 1), 'v,' + i + ',' + j] as const;
        const crossed = [b0 !== b1, b1 !== b2, b3 !== b2, b0 !== b3];
        const hit = edges.filter((_, k) => crossed[k]);
        if (hit.length === 2) segs.push([hit[0]!, hit[1]!]);
        else if (hit.length === 4) {
          const centreIn = field(minX + (i + 0.5) * cell, minY + (j + 0.5) * cell) < 0;
          const around: readonly (readonly [boolean, string, string])[] = [
            [b0, edges[3], edges[0]], [b1, edges[0], edges[1]], [b2, edges[1], edges[2]], [b3, edges[2], edges[3]],
          ];
          for (const [bin, a, b] of around) if (centreIn ? !bin : bin) segs.push([a, b]);
        }
      }
    }
  }
  const adj = new Map<string, number[]>();
  segs.forEach(([a, b], idx) => {
    for (const key of [a, b]) {
      const list = adj.get(key);
      if (list) list.push(idx); else adj.set(key, [idx]);
    }
  });
  const used = new Array<boolean>(segs.length).fill(false);
  let best: Vec2[] = [];
  let bestArea = 0;
  for (let s = 0; s < segs.length; s += 1) {
    if (!used[s]) {
      used[s] = true;
      const startKey = segs[s]![0]!;
      const keys: string[] = [startKey];
      let exit = segs[s]![1]!;
      let guard = segs.length + 2;
      let next = exit === startKey ? undefined : (adj.get(exit) ?? []).find((k) => !used[k]);
      while (exit !== startKey && next !== undefined && guard > 0) {
        guard -= 1;
        keys.push(exit);
        used[next] = true;
        const [a, b] = segs[next]!;
        exit = a === exit ? b : a;
        next = exit === startKey ? undefined : (adj.get(exit) ?? []).find((k) => !used[k]);
      }
      if (exit === startKey && keys.length >= 4) {
        const poly = keys.map(at);
        let area = 0;
        for (let i = 0; i < poly.length; i += 1) {
          const q = poly[i]!, r = poly[(i + 1) % poly.length]!;
          area += q[0] * r[1] - r[0] * q[1];
        }
        if (Math.abs(area) > Math.abs(bestArea)) { bestArea = area; best = poly; }
      }
    }
  }
  if (best.length < 3) return [[0, 0], [palm, 0], [palm, palm]];
  // Start at the leftmost point, then thin the dense contour until it is compact and still a simple polygon.
  let si = 0;
  for (let i = 1; i < best.length; i += 1) {
    if (best[i]![0] < best[si]![0] || (best[i]![0] === best[si]![0] && best[i]![1] < best[si]![1])) si = i;
  }
  const ring = best.slice(si).concat(best.slice(0, si));
  const closed = ring.concat([ring[0]!]);
  let tol = 0.006;
  let out = dpLine(closed, tol).slice(0, -1);
  while ((out.length > 150 || !simpleRing(out)) && tol < 0.25) {
    tol *= 1.4;
    out = dpLine(closed, tol).slice(0, -1);
  }
  return out;
}

const COMMON = `
float cySeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0));
}
// Distance to the first share \`frac\` of the segment a to b; far away when that share is nothing.
float cyLit(vec2 p, vec2 a, vec2 b, float frac) {
  if (frac <= 0.0) return 1e3;
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, frac));
}
float cyFinger(float i) { return p_nf < 1.5 ? 0.5 : i / (p_nf - 1.0); }
vec2 cyKnuckle(float f) { return vec2(p_palm, (f - 0.5) * p_palm * 1.6); }
vec2 cyTip(float f) {
  float a = (f - 0.5) * p_spread;
  float l = p_flen * (0.8 + 0.2 * (1.0 - abs(f - 0.5) * 2.0));
  return cyKnuckle(f) + vec2(cos(a), sin(a)) * l;
}
vec4 cyOver(vec4 top, vec4 bot) {
  float a = top.a + bot.a * (1.0 - top.a);
  return vec4((top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / max(a, 1e-4), a);
}
`;

/**
 * The circuit: a ladder of two rails and rungs along the forearm with a bright conductor down the middle, a ring at
 * the elbow and the wrist, five channels fanning from the wrist to the knuckles and on to the fingertips. `pre` 0..1
 * wakes the elbow, `reach` 0..1 sends the current from elbow to wrist, `fing` runs 0..fingers and lights finger i
 * over the span `span` after it passes i. `flash` 0..1 brightens it all, `fade` 1..0 shrinks it away. c0 is the hot
 * core, c1 the lit line, c2 the dim track and the outer glow.
 */
export const limbCircuit = defineShape({
  name: 'limb-circuit',
  about: 'A prosthetic forearm circuit that current races along from the elbow (part 0), or the lit fingers it ends in (part 1).',
  params: {
    cx: -0.3, arm: 1.8, palm: 0.5, flen: 0.7, spread: 0.9, nf: 5, width: 0.05, reach: 0, pre: 0, fing: 0,
    span: 2.5, rungs: 4, flash: 0, fade: 1, nr: 0.05, part: 0,
  },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  if (p_fade < 0.03) return vec4(0.0);
  float S = SIZE.y;
  vec2 p = uv * SIZE + vec2(p_cx, 0.0);
  float nr = p_nr * p_fade;
  float w = p_width * p_fade * (1.0 + 0.5 * p_flash);
  bool fore = p_part < 0.5;
  vec2 E = vec2(-p_arm, 0.0);
  vec2 O = vec2(0.0);
  float rE = 0.17;
  float rW = 0.10;
  float dl = 1e3;   // the lit conductor (the middle line, or the fingers)
  float dr = 1e3;   // the lit rails, rungs and sockets
  float dt = 1e3;   // the whole dim track
  float dn = 1e3;   // bright nodes and heads, as a distance to their edge

  if (fore) {
    dt = min(dt, cySeg(p, E, O));
    dl = min(dl, cyLit(p, E, O, p_reach));
    // The two rails follow a little behind the conductor.
    float lag = clamp(p_reach - 0.1, 0.0, 1.0);
    dt = min(dt, min(cySeg(p, E + vec2(0.0, rE), O + vec2(0.0, rW)), cySeg(p, E - vec2(0.0, rE), O - vec2(0.0, rW))) / 0.7);
    dr = min(dr, min(cyLit(p, E + vec2(0.0, rE), O + vec2(0.0, rW), lag), cyLit(p, E - vec2(0.0, rE), O - vec2(0.0, rW), lag)) / 0.85);
    // Rungs between the rails, each lighting as the current passes.
    for (int k = 0; k < 6; k++) {
      if (float(k) < p_rungs) {
        float t = (float(k) + 1.0) / (p_rungs + 1.0);
        float x = -p_arm * (1.0 - t);
        float r = mix(rE, rW, t);
        vec2 a = vec2(x, -r);
        vec2 b = vec2(x, r);
        dt = min(dt, cySeg(p, a, b) / 0.55);
        if (p_reach > t) {
          dr = min(dr, cySeg(p, a, b) / 0.75);
          dn = min(dn, min(length(p - a), length(p - b)) - nr * 1.3);
        }
      }
    }
    // The sockets at the elbow and the wrist.
    float de = abs(length(p - E) - 0.2);
    float dw = abs(length(p - O) - 0.14);
    dt = min(dt, min(de, dw) / 0.7);
    if (p_pre > 0.4) dr = min(dr, de / 0.9);
    if (p_reach >= 1.0) dr = min(dr, dw / 0.9);
    // The head of the current.
    float rh = nr * 2.2 * p_pre * (1.0 - smoothstep(0.96, 1.0, p_reach));
    if (rh > 0.0) dn = min(dn, length(p - (E + (O - E) * p_reach)) - rh);
  } else {
    // Palm channels and fingers, lit in turn.
    for (int i = 0; i < 5; i++) {
      if (float(i) < p_nf) {
        float f = cyFinger(float(i));
        vec2 K = cyKnuckle(f);
        vec2 Tp = cyTip(f);
        float la = length(K);
        float lb = length(Tp - K);
        float lit = clamp((p_fing - float(i)) / max(p_span, 0.01), 0.0, 1.0);
        float s = lit * (la + lb);
        float fa = clamp(s / la, 0.0, 1.0);
        float fb = clamp((s - la) / lb, 0.0, 1.0);
        dt = min(dt, min(cySeg(p, O, K), cySeg(p, K, Tp)) / 0.7);
        dl = min(dl, min(cyLit(p, O, K, fa), cyLit(p, K, Tp, fb)));
        if (lit > 0.0 && s >= la) dn = min(dn, length(p - K) - nr * 1.3);
        if (lit >= 1.0) dn = min(dn, length(p - Tp) - nr * 1.6);
        if (lit > 0.0 && lit < 1.0) {
          vec2 H = s < la ? K * (s / la) : K + (Tp - K) * fb;
          dn = min(dn, length(p - H) - nr * 2.0);
        }
      }
    }
  }

  float dg = min(min(dl, dr), dn + w);
  float glowK = EDGE * (1.0 + p_flash);
  vec4 col = vec4(fore ? c2 : c1, 0.4 * glowK * halo(max(dg - w, 0.0), nr * 10.0));
  col = cyOver(vec4(c1, 0.55 * glowK * halo(max(dg - w, 0.0), nr * 4.0)), col);
  col = cyOver(vec4(c2, stroke(dt / S, w * 0.5 / S)), col);
  col = cyOver(vec4(mix(c2, c0, PIXEL > 0.0 ? 0.0 : stroke(dr / S, w * 0.3 / S)), stroke(dr / S, w / S)), col);
  col = cyOver(vec4(mix(c1, c0, PIXEL > 0.0 ? 0.0 : stroke(dl / S, w * 0.4 / S)), stroke(dl / S, w * 1.2 / S)), col);
  col = cyOver(vec4(c0, fill(dn / S)), col);
  return col;
}`,
});

/**
 * The hand the current settles into: a contour round the palm and each finger, with a node at every knuckle and
 * fingertip. `click` 0..1 inflates it from the spine of each finger (it may overshoot a little), `flash` thickens
 * the line, `fade` 1..0 thins it away. c0 is the contour, c1 the hot line inside it and the fingertips, c2 the
 * knuckles and the outer glow.
 */
export const limbHand = defineShape({
  name: 'limb-hand',
  about: 'The outline of a prosthetic hand with lit knuckles and fingertips, inflating from the finger spines.',
  params: { cx: -0.3, palm: 0.5, flen: 0.7, spread: 0.9, nf: 5, fw: 0.04, cw: 0.035, nr: 0.05, click: 0, flash: 0, halo: 1, fade: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  if (p_fade < 0.03 || p_click < 0.03) return vec4(0.0);
  float S = SIZE.y;
  vec2 p = uv * SIZE + vec2(p_cx, 0.0);
  float cw = p_cw * p_fade * p_click * (1.0 + 0.6 * p_flash);
  float nr = p_nr * p_fade * p_click;
  float fr = p_fw * p_click;
  float pr = p_palm * 0.5 * p_click;
  float d = cySeg(p, vec2(p_palm * 0.5, -p_palm * 0.45), vec2(p_palm * 0.5, p_palm * 0.45)) - pr;
  d = min(d, cySeg(p, vec2(-0.12, -0.17), vec2(-0.12, 0.17)) - 0.04 * p_click);
  float dk = 1e3;
  float dtp = 1e3;
  float dsp = 1e3;
  for (int i = 0; i < 5; i++) {
    if (float(i) < p_nf) {
      float f = cyFinger(float(i));
      vec2 K = cyKnuckle(f);
      vec2 Tp = cyTip(f);
      d = min(d, cySeg(p, K, Tp) - fr);
      dsp = min(dsp, cySeg(p, K, Tp));
      dk = min(dk, length(p - K) - nr * 1.2);
      dtp = min(dtp, length(p - Tp) - nr * 1.6);
    }
  }
  vec4 col = vec4(c2, 0.5 * EDGE * p_halo * (1.0 + p_flash) * halo(abs(d), 0.24));
  col = cyOver(vec4(c0, 0.16 * EDGE * fill(d / S)), col);
  col = cyOver(vec4(c0, stroke(dsp / S, cw * 0.9 / S)), col);
  vec3 line = mix(c0, c1, PIXEL > 0.0 ? 0.0 : stroke(d / S, cw * 0.4 / S));
  col = cyOver(vec4(line, stroke(d / S, cw / S)), col);
  col = cyOver(vec4(c2, fill(dk / S)), col);
  col = cyOver(vec4(c1, fill(dtp / S)), col);
  return col;
}`,
});
