import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import {
  dialArc,
  dialBezel,
  dialFace,
  dialHalo,
  dialHub,
  dialNeedle,
  dialPool,
  dialTicks,
} from '../../shapes/dial-needle-amber-green.ts';

type Params = 'radius' | 'needleLength' | 'needleWidth' | 'swing' | 'ticks' | 'greenShare' | 'arcWidth' | 'halo';

/** Gauge arc in radians, measured clockwise from straight up: -110 deg to +110 deg. */
const GAUGE = (220 * Math.PI) / 180;
/** The fallback shapes draw the dial rim at this uv radius, so their quad is 1/0.86 dial radii. */
const QUAD_RIM = 0.86;
const QUAD = 1 / QUAD_RIM;
/** Halo quad half-size in dial radii; its rim parameter maps uv back to dial radii. */
const HALO_QUAD = 1.3;
/** Dial centre height above the play point, in dial radii. */
const HEIGHT = 1.45;
/** Radial layout of the coloured zone bands and ticks, as fractions of the dial radius. */
const ZONE_IN = 0.56;
const TICK_MISS = 0.005;

/** Closed round outline for an extruded solid, counterclockwise in [right, up]. */
function circleOutline(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Closed ring outline for an extruded solid: outer arc, hairline slit, inner arc back. */
function ringOutline(outer: number, inner: number, n: number): Vec2[] {
  const gap = 0.02;
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = -Math.PI + gap / 2 + (i / n) * (TAU - gap);
    pts.push([Math.cos(a) * outer, Math.sin(a) * outer]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = -Math.PI + gap / 2 + (i / n) * (TAU - gap);
    pts.push([Math.cos(a) * inner, Math.sin(a) * inner]);
  }
  return pts;
}

/** Closed annular-sector outline for a zone arc solid, angles clockwise from up. */
function arcBandOutline(a0: number, a1: number, inner: number, outer: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (a1 - a0) * (i / n);
    pts.push([Math.sin(a) * outer, Math.cos(a) * outer]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (a1 - a0) * (i / n);
    pts.push([Math.sin(a) * inner, Math.cos(a) * inner]);
  }
  return pts;
}

/** Tapered gauge pointer outline for an extruded solid, pivot at the origin, pointing up. */
function needleOutline(len: number, width: number): Vec2[] {
  const y0 = -0.1;
  const rT = 0.085;
  const yT = -0.165;
  const right: Vec2[] = [];
  for (const t of [0, 0.34, 0.68, 1]) {
    const w = width * (1 - Math.pow(t, 1.5)) + 0.007 * Math.pow(t, 1.5);
    right.push([w, y0 + (len - y0) * t]);
  }
  const left = right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as Vec2);
  const tail: Vec2[] = [];
  for (let deg = 150; deg <= 390; deg += 30) {
    const a = (deg * Math.PI) / 180;
    tail.push([Math.cos(a) * rT, yT + Math.sin(a) * rT]);
  }
  return [...right, ...left, ...tail];
}

/** Push a closed box from four corners [right, up] wound counterclockwise, depth half-height h along away. */
function pushBox(positions: number[], indices: number[], pts: [number, number][], h: number): void {
  const area = pts.reduce((sum, a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0);
  const ccw = area >= 0 ? pts : pts.slice().reverse();
  const base = positions.length / 3;
  for (const [right, up] of ccw) positions.push(right, -h, up);
  for (const [right, up] of ccw) positions.push(right, h, up);
  const quad = (a: number, b: number, c: number, d: number) => indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
  quad(0, 1, 2, 3);
  quad(4, 6, 5, 7);
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    indices.push(base + i, base + 4 + i, base + 4 + j, base + i, base + 4 + j, base + j);
  }
}

/** All graduation tick bars in one solid batch, in dial-local units. */
function tickGeometry(
  count: number, a0: number, a1: number, inner: number, outer: number, width: number, major: number, h: number,
): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const steps = Math.max(1, count - 1);
  for (let i = 0; i < count; i += 1) {
    const phi = a0 + ((a1 - a0) * i) / steps;
    const isMajor = i % major === 0;
    const r0 = isMajor ? inner : inner + 0.055;
    const w = width * (isMajor ? 1 : 0.72);
    const dx = Math.sin(phi), dz = Math.cos(phi);
    const px = Math.cos(phi), pz = -Math.sin(phi);
    const corner = (r: number, s: number): [number, number] => [dx * r + px * s, dz * r + pz * s];
    pushBox(positions, indices, [corner(r0, w), corner(outer, w), corner(outer, -w), corner(r0, -w)], h);
  }
  return { positions, indices };
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const H = R * HEIGHT;
  const S = R * QUAD;
  const L = p.needleLength;
  const W = p.needleWidth;
  const nTicks = Math.max(3, Math.min(32, Math.round(p.ticks)));
  const share = Math.max(0.08, Math.min(0.92, p.greenShare));
  const arcW = p.arcWidth;
  const haloAmount = p.halo;
  const arcStart = -GAUGE / 2;
  const arcEnd = GAUGE / 2;
  const split = arcStart + share * GAUGE;
  const zoneOut = ZONE_IN + arcW;
  const tickOut = zoneOut - TICK_MISS;
  const tickIn = tickOut - Math.min(0.145, arcW * 0.72);

  // Seeded phase: every play starts with the needle at its own place on the sweep.
  const phase = fx.rand.range(-0.7, 0.7);
  const wave = (u: number): number => Math.sin(TAU * u + phase);
  const needlePhi = (u: number): number => (calm ? 0.14 : 1) * p.swing * wave(u);
  const warm = (u: number): number => {
    const w = wave(u);
    return calm ? 0.5 - 0.06 * w : 0.5 - 0.5 * w;
  };
  const pulse = (u: number): number => {
    const s = 0.5 + 0.5 * Math.sin(TAU * 2 * u + phase * 1.7);
    return calm ? 0.45 + 0.2 * s : 0.12 + 0.88 * s;
  };
  const close = { size: (u: number): number => Math.pow(Math.max(0, 1 - u * 1.18), 1.15) };

  // Roles: green and amber by default; recoloured, they become the game's colours.
  const greenRole: Role = fx.recoloured('greenZone') ? 'primary' : 'good';
  const amberRole: Role = fx.recoloured('amberZone') ? 'secondary' : 'gold';
  const haloGreen: Role = fx.recoloured('glow') ? 'primary' : 'good';
  const haloAmber: Role = fx.recoloured('glow') ? 'secondary' : 'gold';

  // ---- Ground pool of light beneath the floating dial (`glow`) ----
  fx.shape(dialPool, {
    name: 'glow', space: 'ground', pos: [0, 0, 0], size: R * (0.62 + 0.28 * haloAmount), close,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.4,
    alpha: calm ? 0.8 : 0.9,
    p: { rim: 0.95, warm: (u: number): number => warm(u) },
  });

  // ---- Halo behind the dial (`glow`) ----
  fx.shape(dialHalo, {
    name: 'glow', pos: [0, H, -0.45 * R], size: R * HALO_QUAD, close,
    color: haloGreen, color2: haloAmber, color3: 'core', glow: 0.75,
    p: { rim: 1 / HALO_QUAD, warm: (u: number): number => warm(u), pulse: (u: number): number => pulse(u), amount: haloAmount },
  });

  // ---- 1. Shaded dial face (`dialFace`, object part) ----
  fx.mesh({
    name: 'dialFace', geometry: { kind: 'extrude', outline: circleOutline(28, 0.82), depth: 0.16 },
    pos: [0, 0, H], size: R, variation: 0, close,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.35, emissive: 0.1,
    fallback: {
      shape: dialFace,
      spec: {
        size: S, pos: [0, H], close,
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0.15,
        p: { rim: QUAD_RIM, inner: 0.82 },
      },
    },
  });

  // ---- 2. Green safe-zone band (`greenZone`, object part) ----
  fx.mesh({
    name: 'greenZone', geometry: { kind: 'extrude', outline: arcBandOutline(arcStart, split, ZONE_IN, zoneOut, 14), depth: 0.08 },
    pos: [0, -0.1 * R, H], size: R, variation: 0, close,
    color: greenRole, color2: greenRole, color3: greenRole, rim: 0.25, emissive: 0.3,
    fallback: {
      shape: dialArc,
      spec: {
        size: S, pos: [0, H], close,
        color: greenRole, color2: greenRole, color3: 'core', glow: 0.6,
        p: { a0: arcStart, a1: split, inner: ZONE_IN, outer: zoneOut, rim: QUAD_RIM, glow: 0.6 },
      },
    },
  });

  // ---- 3. Amber warning-zone band (`amberZone`, object part) ----
  fx.mesh({
    name: 'amberZone', geometry: { kind: 'extrude', outline: arcBandOutline(split, arcEnd, ZONE_IN, zoneOut, 14), depth: 0.08 },
    pos: [0, -0.1 * R, H], size: R, variation: 0, close,
    color: amberRole, color2: amberRole, color3: amberRole, rim: 0.25, emissive: 0.3,
    fallback: {
      shape: dialArc,
      spec: {
        size: S, pos: [0, H], close,
        color: amberRole, color2: amberRole, color3: 'core', glow: 0.6,
        p: { a0: split, a1: arcEnd, inner: ZONE_IN, outer: zoneOut, rim: QUAD_RIM, glow: 0.6 },
      },
    },
  });

  // ---- 4. Graduation ticks (`ticks`, object part) ----
  fx.mesh({
    name: 'ticks', geometry: { kind: 'custom', ...tickGeometry(nTicks, arcStart, arcEnd, tickIn, tickOut, 0.022, 3, 0.02) },
    pos: [0, -0.13 * R, H], size: R, variation: 0, close,
    color: 'core', color2: 'accent', color3: 'primary', rim: 0.8, emissive: 0.65,
    fallback: {
      shape: dialTicks,
      spec: {
        size: S, pos: [0, H], close,
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.55,
        p: { count: nTicks, a0: arcStart, a1: arcEnd, inner: tickIn, outer: tickOut, rim: QUAD_RIM, major: 3, width: 0.022 },
      },
    },
  });

  // ---- 5. Polished bezel (`bezel`, object part) ----
  fx.mesh({
    name: 'bezel', geometry: { kind: 'extrude', outline: ringOutline(1.0, 0.795, 36), depth: 0.26 },
    pos: [0, 0, H], size: R, variation: 0, close,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.75, emissive: 0.12,
    fallback: {
      shape: dialBezel,
      spec: {
        size: S, pos: [0, H], close,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.2,
        p: { rim: QUAD_RIM, inner: 0.795 },
      },
    },
  });

  // ---- 6. Sweeping needle (`needle`) ----
  fx.mesh({
    name: 'needle', geometry: { kind: 'extrude', outline: needleOutline(L, W), depth: 0.1 },
    pos: [0, -0.17 * R, H], size: R, variation: 0, close,
    tilt: (u: number): number => needlePhi(u),
    color: 'core', color2: 'accent', color3: 'primary', rim: 0.7, emissive: 0.35,
    fallback: {
      shape: dialNeedle,
      spec: {
        size: R, pos: [0, H], close,
        rot: (u: number): number => -needlePhi(u),
        color: 'core', color2: 'accent', color3: 'primary', glow: 0.5,
        p: { len: L, width: W },
      },
    },
  });

  // ---- 7. Hub cap over the needle pivot (`hub`, object part) ----
  fx.mesh({
    name: 'hub', geometry: { kind: 'extrude', outline: circleOutline(18, 0.16), depth: 0.12 },
    pos: [0, -0.24 * R, H], size: R, variation: 0, close,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.8, emissive: 0.3,
    fallback: {
      shape: dialHub,
      spec: {
        size: R, pos: [0, H], close,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.35,
        p: { size: 0.16 },
      },
    },
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 1.15 });
  fx.sound('tick', { at: 0.5, pitch: 1.25, volume: 0.14 });
}

export default defineEffect({
  id: 'ui.amber-green-dial',
  title: 'Amber green dial needle',
  category: 'ui',
  use: 'Place on a gauge or HUD dial when a needle sweeps across a green safe zone and an amber warning zone.',
  find: {
    en: ['dial needle amber green', 'amber green gauge', 'amber green dial needle', 'green safe zone amber warning dial', 'gauge needle sweep', 'amber warning gauge'],
    zh: ['琥珀绿表盘指针', '黄绿仪表盘', '绿区琥珀区指针', '仪表指针扫动', '琥珀色警告表盘'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  center: [0, 0.85],
  extent: 1.54,
  extentMax: 2.25,
  kind: 'hud',
  objects: ['dialFace', 'greenZone', 'amberZone', 'ticks', 'bezel', 'hub'],
  params: {
    radius: { default: 0.86, min: 0.64, max: 1.08, about: 'Radius of the round dial face in units.' },
    needleLength: { default: 0.76, min: 0.48, max: 0.84, about: 'Needle length from hub to tip as a fraction of the dial radius.' },
    needleWidth: { default: 0.07, min: 0.045, max: 0.11, about: 'Width of the needle base as a fraction of the dial radius.' },
    swing: { default: 0.95, min: 0.3, max: 1.35, about: 'How far in radians the needle sweeps to either side of the top mark.' },
    ticks: { default: 12, min: 6, max: 18, about: 'Number of graduation ticks along the gauge arc; rounded to a whole number.' },
    greenShare: { default: 0.62, min: 0.38, max: 0.8, about: 'Share of the gauge arc covered by the green safe zone before amber begins.' },
    arcWidth: { default: 0.2, min: 0.11, max: 0.23, about: 'Radial thickness of the coloured zone bands as a fraction of the dial radius.' },
    halo: { default: 0.55, min: 0.2, max: 0.95, about: 'Size and brightness of the halo and floor pool around the dial.' },
  },
  variants: {
    amberAlert: {
      about: 'A blazing amber warning gauge with a short green zone and a wide, urgent needle swing.',
      colors: ['#ffb000', '#7a2c00', '#ff5a00', '#fff0a8'],
      params: { greenShare: 0.38, swing: 1.25, needleWidth: 0.085, ticks: 15, arcWidth: 0.22 },
    },
    safeGreen: {
      about: 'A calm green-safe gauge with a long green zone and a narrow, gentle sweep.',
      colors: ['#35e06a', '#0b5a2c', '#b6ff9a', '#eaffd8'],
      params: { greenShare: 0.8, swing: 0.55, needleLength: 0.68, ticks: 10, arcWidth: 0.16 },
    },
    pocket: {
      about: 'A compact pocket gauge ticking quickly for a corner HUD widget.',
      scale: 0.72, speed: 1.35,
      params: { radius: 0.68, needleWidth: 0.05, ticks: 8, arcWidth: 0.15, halo: 0.35 },
    },
    warmBrass: {
      about: 'A warm brass instrument dial with broad amber and gold arcs and a slow halo.',
      colors: ['#ffd470', '#6d3d10', '#ff8a2a', '#fff5c8'],
      speed: 0.82,
      params: { arcWidth: 0.22, ticks: 14, halo: 0.85, greenShare: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
