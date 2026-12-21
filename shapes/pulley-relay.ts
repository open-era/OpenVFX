import { defineShape } from '../core/index.ts';

/** A point of a flat outline or a wheel centre on the vertical wheel plane: [right, up]. */
export type WheelPoint = readonly [number, number];
/** One pulley centre in local spacing units (1 = one axle pitch). */
export interface PulleyWheel { readonly x: number; readonly z: number; }

const TAU = Math.PI * 2;

function arc(out: WheelPoint[], cx: number, cz: number, r: number, from: number, to: number, n: number, skipStart = false): void {
  for (let j = skipStart ? 1 : 0; j <= n; j++) {
    const a = from + (to - from) * (j / n);
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
}

/** Drop repeated points and a closing duplicate so ear clipping sees a strict polygon. */
function tidy(pts: WheelPoint[]): WheelPoint[] {
  const out: WheelPoint[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-9) out.push(p);
  }
  if (out.length > 1) {
    const a = out[0]!; const b = out[out.length - 1]!;
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-9) out.pop();
  }
  return out;
}

/**
 * Grooved rims of the whole train as one extruded plate: each wheel is a slotted ring, opened at the top and
 * carried on a hairline rail below the row so the whole shape stays one simple polygon (one draw item).
 */
export function rimGeometry(wheels: readonly PulleyWheel[], radius: number): { kind: 'extrude'; outline: readonly WheelPoint[]; depth: number } {
  const n = wheels.length;
  const Ri = 0.64 * radius;
  const Ro = 0.985 * radius;
  const gap = 0.035;
  const s = 0.003;
  const alpha = Math.acos(Math.min(0.999, s / Ro));
  const thL = Math.PI + alpha;
  const thR = TAU - alpha;
  const a0 = Math.PI / 2 + gap / 2;
  const a1 = 5 * Math.PI / 2 - gap / 2;
  const sin = Math.sqrt(Ro * Ro - s * s);
  const zt = Math.min(...wheels.map(w => w.z - Ro)) - 0.04 * radius - s;
  const zb = zt - 2 * s;
  const cx = (i: number): number => wheels[i]!.x;
  const cz = (i: number): number => wheels[i]!.z;
  const build = (nA: number, nB: number, nI: number): WheelPoint[] => {
    const p: WheelPoint[] = [];
    arc(p, cx(0), cz(0), Ro, a0, thL, nA);
    p.push([cx(0) - s, zb]);
    p.push([cx(n - 1) + s, zb]);
    for (let k = n - 1; k >= 0; k--) {
      if (k === n - 1) p.push([cx(k) + s, cz(k) - sin]);
      else { p.push([cx(k) + s, zt]); p.push([cx(k) + s, cz(k) - sin]); }
      arc(p, cx(k), cz(k), Ro, thR, a1, nB, true);
      p.push([cx(k) + Math.cos(a1) * Ri, cz(k) + Math.sin(a1) * Ri]);
      arc(p, cx(k), cz(k), Ri, a1, a0, nI, true);
      if (k > 0) {
        p.push([cx(k) + Math.cos(a0) * Ro, cz(k) + Math.sin(a0) * Ro]);
        arc(p, cx(k), cz(k), Ro, a0, thL, nA, true);
        p.push([cx(k) - s, zt]);
      }
    }
    return tidy(p);
  };
  const room = 244;
  const budget = Math.max(18, Math.floor((room - 2 * n - 4) / n) - 4);
  let nA = Math.max(4, Math.round(budget * 0.32));
  let nB = nA;
  let nI = Math.max(4, budget - nA - nB);
  let pts = build(nA, nB, nI);
  while (pts.length > room - 2 && nI > 4) { nI -= 1; pts = build(nA, nB, nI); }
  while (pts.length > room - 2 && nA > 4) { nA -= 1; nB = nA; pts = build(nA, nB, nI); }
  while (pts.length > room - 2 && nI > 3) { nI -= 1; pts = build(nA, nB, nI); }
  return { kind: 'extrude', outline: pts, depth: 0.08 };
}

/** Axle caps of the whole row as one extruded plate, joined under the row by a hairline bar. */
export function axleGeometry(wheels: readonly PulleyWheel[], radius: number): { kind: 'extrude'; outline: readonly WheelPoint[]; depth: number } {
  const n = wheels.length;
  const Ra = 0.334 * radius;
  const s = 0.003;
  const alpha = Math.acos(Math.min(0.999, s / Ra));
  const thL = Math.PI + alpha;
  const thR = TAU - alpha;
  const sin = Math.sqrt(Ra * Ra - s * s);
  const zt = Math.min(...wheels.map(w => w.z - Ra)) - 0.02 * radius - s;
  const zb = zt - 2 * s;
  const cx = (i: number): number => wheels[i]!.x;
  const cz = (i: number): number => wheels[i]!.z;
  const build = (nT: number): WheelPoint[] => {
    const p: WheelPoint[] = [];
    arc(p, cx(0), cz(0), Ra, thR, thL + TAU, nT);
    p.push([cx(0) - s, zb]);
    p.push([cx(n - 1) + s, zb]);
    for (let k = n - 1; k >= 1; k--) {
      if (k < n - 1) p.push([cx(k) + s, zt]);
      p.push([cx(k) + s, cz(k) - sin]);
      arc(p, cx(k), cz(k), Ra, thR, thL + TAU, nT, true);
      p.push([cx(k) - s, zt]);
    }
    p.push([cx(0) + s, zt]);
    return tidy(p);
  };
  let nT = Math.max(6, Math.min(10, Math.floor((252 - 4 * n) / n) - 4));
  let pts = build(nT);
  while (pts.length > 244 && nT > 4) { nT -= 1; pts = build(nT); }
  return { kind: 'extrude', outline: pts, depth: 0.22 };
}

/** One spoked pulley face: radial bars and a hub disc as a star outline, spun by the layer's tilt. */
export function spokeGeometry(arms: number, radius: number): { kind: 'extrude'; outline: readonly WheelPoint[]; depth: number } {
  const w = 0.155 * radius;
  const Rarm = 0.76 * radius;
  const dArm = TAU / arms;
  const Rv = Math.min(Rarm, w / Math.sin(Math.PI / arms));
  const delta = Math.asin(Math.min(0.99, w / Rarm));
  const pts: WheelPoint[] = [];
  for (let k = 0; k < arms; k++) {
    const a = k * dArm;
    const av = a - dArm / 2;
    pts.push([Math.cos(av) * Rv, Math.sin(av) * Rv]);
    pts.push([Math.cos(a - delta) * Rarm, Math.sin(a - delta) * Rarm]);
    pts.push([Math.cos(a) * Rarm, Math.sin(a) * Rarm]);
    pts.push([Math.cos(a + delta) * Rarm, Math.sin(a + delta) * Rarm]);
  }
  return { kind: 'extrude', outline: tidy(pts), depth: 0.06 };
}

/** Loop points around the row at `dist` from the axle polyline: straight runs with mitred bends and round end caps. */
function beltLoop(wheels: readonly PulleyWheel[], dist: number): WheelPoint[] {
  const n = wheels.length;
  const segN: WheelPoint[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = wheels[i + 1]!.x - wheels[i]!.x;
    const dz = wheels[i + 1]!.z - wheels[i]!.z;
    const l = Math.hypot(dx, dz) || 1;
    segN.push([-dz / l, dx / l]);
  }
  const normals: WheelPoint[] = wheels.map((_, i) => {
    if (i === 0) return segN[0]!;
    if (i === n - 1) return segN[n - 2]!;
    const a = segN[i - 1]!; const b = segN[i]!;
    const k = 1 / Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) * k, (a[1] + b[1]) * k];
  });
  const capN = 6;
  const p: WheelPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const w = wheels[i]!; const m = normals[i]!;
    p.push([w.x + m[0] * dist, w.z + m[1] * dist]);
  }
  const aL = Math.atan2(normals[0]![1], normals[0]![0]);
  for (let j = 1; j < capN; j++) {
    const a = aL + Math.PI * j / capN;
    p.push([wheels[0]!.x + Math.cos(a) * dist, wheels[0]!.z + Math.sin(a) * dist]);
  }
  for (let i = 0; i < n; i++) {
    const w = wheels[i]!; const m = normals[i]!;
    p.push([w.x - m[0] * dist, w.z - m[1] * dist]);
  }
  const aR = Math.atan2(-normals[n - 1]![1], -normals[n - 1]![0]);
  for (let j = 1; j < capN; j++) {
    const a = aR + Math.PI * j / capN;
    p.push([wheels[n - 1]!.x + Math.cos(a) * dist, wheels[n - 1]!.z + Math.sin(a) * dist]);
  }
  const d = tidy(p);
  let m0 = 0;
  for (let i = 1; i < d.length; i++) if (d[i]![0] < d[m0]![0] - 1e-9) m0 = i;
  return [...d.slice(m0), ...d.slice(0, m0)];
}

/** The drive belt as one extruded band around the row, with a hairline mouth at its left end. */
export function beltGeometry(wheels: readonly PulleyWheel[], radius: number): { kind: 'extrude'; outline: readonly WheelPoint[]; depth: number } {
  const Rc = 1.015 * radius;
  const hb = 0.111 * radius;
  const outer = beltLoop(wheels, Rc + hb);
  const inner = beltLoop(wheels, Rc - hb);
  const perimeter = outer.reduce((sum, p, i) => {
    const q = outer[(i + 1) % outer.length]!;
    return sum + Math.hypot(q[0] - p[0], q[1] - p[1]);
  }, 0);
  const M = outer.length;
  const per = perimeter / Math.max(1, M);
  const g = Math.min(0.05, 0.006 / per);
  const sample = (loop: WheelPoint[], s: number): WheelPoint => {
    const i = Math.floor(s);
    const f = s - i;
    const a = loop[((i % M) + M) % M]!;
    const b = loop[(((i + 1) % M) + M) % M]!;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const Ns = 18;
  const pts: WheelPoint[] = [];
  for (let j = 0; j < Ns; j++) {
    const t = g / 2 + (M - g) * (j / (Ns - 1));
    pts.push(sample(outer, t));
  }
  for (let j = Ns - 1; j >= 0; j--) {
    const t = g / 2 + (M - g) * (j / (Ns - 1));
    pts.push(sample(inner, t));
  }
  return { kind: 'extrude', outline: tidy(pts), depth: 0.10 };
}

// One local coordinate system per sheave. The same displacement is sampled by
// the belt at each axle, so both runs stay attached as a turn travels down it.
export const pulleyRelay = defineShape({
  name: 'pulley-relay',
  about: 'Grooved rims, keyed spokes, axle caps and the leading arc of a turning pulley train.',
  params: { count: 5, radius: 0.4, arms: 3, travel: 1, lag: 0.46, bend: 0, part: 0, phase: 0, rise: 0, aspect: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float phase = p_phase;
    float halfRow = (p_count - 1.0) * 0.5;
    float frame = halfRow + 0.72 + 0.9 * p_bend;
    vec2 q = vec2(uv.x * frame, uv.y * frame * p_aspect);
    // Artwork lifted inside its quad to cancel the layer's depth-preserving placement offset.
    float close = clamp((0.956 - U) / 0.121, 0.0, 1.0);
    q.y -= p_rise / max(close * close, 0.001);
    q.x -= p_bend * (U - 0.5) * 1.7;
    float i = clamp(floor(q.x + halfRow + 0.5), 0.0, p_count - 1.0);
    q.x -= i - halfRow;
    q.y -= p_bend * sin(1.14 * i - U * 8.0 + phase);
    float local = clamp((U - 0.085 - i * p_lag / (p_count - 1.0)) / (0.83 - p_lag), 0.0, 1.0);
    float spin = local * local * (3.0 - 2.0 * local);
    float drive = sin(3.14159265 * local);
    float grow = smoothstep(0.0, 0.09, U);
    float r = p_radius * grow;
    float d = length(q);
    float a = atan(q.y, q.x + 0.00001) + 6.2831853 * p_travel * spin + phase + 0.38 * i;
    float edge = abs(d - 0.81 * r) - 0.172 * r;
    vec3 paint = mix(c1, c0, smoothstep(-0.8, 0.7, (q.y - 0.42*q.x) / p_radius));
    if (p_part > 3.5) {
      float along = clamp(q.x + i, 0.0, p_count - 1.0);
      float joint = min(floor(along), p_count - 2.0);
      float wave = phase - U * 8.0;
      float start = sin(1.14 * joint + wave);
      float slope = p_bend * (sin(1.14 * (joint + 1.0) + wave) - start);
      float offset = p_bend * (sin(1.14 * i + wave) - start) - slope * (along - joint);
      vec2 delta = vec2(q.x + i - along, q.y + offset);
      float stretch = abs(delta.x) > 0.0001 ? 1.0 : sqrt(1.0 + slope * slope);
      edge = abs(length(delta) / stretch - 1.015 * r) - 0.111 * r;
      float stripe = cos(12.56637 * (along - 3.0 * U * sign(delta.y) * p_travel));
      paint = mix(c0, c1, smoothstep(0.38, 0.56, stripe));
    } else if (p_part < 0.5) {
      paint = mix(paint, c2, 0.65 * drive + 0.3 * smoothstep(0.88 * r, 0.96 * r + 0.0001, d));
    } else if (p_part < 1.5) {
      float sector = 6.2831853 / p_arms;
      float angle = mod(a + sector * 0.5, sector) - sector * 0.5;
      edge = max(abs(sin(angle)) * d - 0.155 * r, d - 0.76 * r);
      paint = mix(c0, c1, smoothstep(0.16, 0.28, cos(a)));
      paint = mix(paint, c2, drive * 0.38);
    } else if (p_part < 2.5) {
      edge = d - 0.334 * r;
      paint = mix(c0, c1, smoothstep(0.18 * r, 0.22 * r + 0.0001, d));
      paint = mix(paint, c2, 0.65 * drive);
    } else {
      float lead = cos(a - 0.6);
      edge = max(abs(d - r * 1.085) - r * 0.145 * drive, (0.98 - 1.12 * drive - lead) * r);
      paint = mix(c0, c1, smoothstep(0.28, 0.93, lead));
      if (drive < 0.015) return vec4(0.0);
    }
    if (grow < 0.025) return vec4(0.0);
    float dist = edge / frame;
    return vec4(inked(paint, dist * frame / p_radius), fillw(dist, p_radius / frame * 0.26));
  }`,
});

/** The glowing leading arc of a turning wheel as a solid curved band, centred at local angle 0.6 rad. */
export function arcGeometry(radius: number): { kind: 'extrude'; outline: readonly WheelPoint[]; depth: number } {
  const r1 = 0.985 * radius;
  const r2 = 1.19 * radius;
  const mid = 0.6;
  const half = 1.0;
  const pts: WheelPoint[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = mid - half + (2 * half) * (i / 6);
    pts.push([Math.cos(a) * r2, Math.sin(a) * r2]);
  }
  for (let i = 6; i >= 0; i--) {
    const a = mid - half + (2 * half) * (i / 6);
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
  }
  return { kind: 'extrude', outline: tidy(pts), depth: 0.18 };
}
