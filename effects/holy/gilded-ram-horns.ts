import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { ramHornSilhouette } from '../../shapes/gilded-ram-horns.ts';

type Params = 'size' | 'curl' | 'girth' | 'spread' | 'lineWidth' | 'halo' | 'traceSpeed' | 'hold' | 'pulse' | 'motes';

const PERIOD = 2;
const RELEASE = 0.6;
/** Height of the horn curl centre above the character's feet. */
const HORN_Y = 1.48;
/** Local frame of one right horn before spacing: spiral centre, start angle and radii, in effect units. */
const BCX = 0.72;
const BCY = -0.06;
const TH0 = 2.6;
const R0 = 0.54;
const R1 = 0.11;
const W0 = 0.2;
const WTIP = 0.024;
/** Points sampled along each edge of the horn outline. */
const STEPS = 18;
/** Half the thickness of the horn solid, along depth toward the viewer. */
const HZ = 0.12;
/** Square domain of the flat fallback shape, in the same local units: centre and half-size. */
const FALL_CX = 0.62;
const FALL_CY = 0.17;
const FALL_R = 0.64;

const radiusAt = (t: number): number => R0 + (R1 - R0) * t;
const girthAt = (t: number, girth: number): number => W0 * girth * Math.pow(1 - t, 1.1) + WTIP;

/** Closed outline of one curled horn in its local right/up plane; `side` -1 mirrors it for the left horn. */
function hornOutline(side: 1 | -1, curl: number, girth: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const th = TH0 - curl * t;
    const rr = radiusAt(t) + girthAt(t, girth);
    pts.push([side * (BCX + rr * Math.cos(th)), BCY + rr * Math.sin(th)]);
  }
  for (let i = STEPS; i >= 0; i--) {
    const t = i / STEPS;
    const th = TH0 - curl * t;
    const rr = Math.max(0.04, radiusAt(t) - girthAt(t, girth));
    pts.push([side * (BCX + rr * Math.cos(th)), BCY + rr * Math.sin(th)]);
  }
  return pts;
}

const cross2 = (a: Vec2, b: Vec2, c: Vec2): number =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

function polyArea(poly: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    area += p[0] * q[1] - q[0] * p[1];
  }
  return area / 2;
}

/** Ear-clip a counterclockwise simple polygon into triangles. */
function triangulate(poly: readonly Vec2[]): number[] {
  const ring: number[] = [];
  for (let i = 0; i < poly.length; i++) ring.push(i);
  const tris: number[] = [];
  let guard = poly.length * poly.length + 4;
  while (ring.length > 2 && guard > 0) {
    guard -= 1;
    let ear = -1;
    for (let i = 0; i < ring.length && ear < 0; i++) {
      const ia = ring[(i + ring.length - 1) % ring.length]!;
      const ib = ring[i]!;
      const ic = ring[(i + 1) % ring.length]!;
      const a = poly[ia]!, b = poly[ib]!, c = poly[ic]!;
      if (cross2(a, b, c) > 1e-9) {
        let inside = false;
        for (const j of ring) {
          if (j !== ia && j !== ib && j !== ic) {
            const p = poly[j]!;
            if (cross2(a, b, p) > 1e-9 && cross2(b, c, p) > 1e-9 && cross2(c, a, p) > 1e-9) inside = true;
          }
        }
        if (!inside) ear = i;
      }
    }
    if (ear >= 0) {
      const ia = ring[(ear + ring.length - 1) % ring.length]!;
      const ib = ring[ear]!;
      const ic = ring[(ear + 1) % ring.length]!;
      tris.push(ia, ib, ic);
      ring.splice(ear, 1);
    } else {
      guard = 0;
    }
  }
  return tris;
}

/** Solid prism of one horn: the outline in right/up, thickness along depth toward the viewer. */
function hornSolid(side: 1 | -1, curl: number, girth: number): { positions: number[]; indices: number[] } {
  const poly = hornOutline(side, curl, girth);
  if (polyArea(poly) < 0) poly.reverse();
  const tris = triangulate(poly);
  const n = poly.length;
  const positions: number[] = [];
  for (const p of poly) positions.push(p[0], p[1], HZ);
  for (const p of poly) positions.push(p[0], p[1], -HZ);
  const indices: number[] = [];
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i]!, b = tris[i + 1]!, c = tris[i + 2]!;
    indices.push(a, b, c);
    indices.push(n + a, n + c, n + b);
  }
  for (let i = 0; i < n; i++) {
    const a = i;
    const b = (i + 1) % n;
    indices.push(a, n + a, n + b);
    indices.push(a, n + b, b);
  }
  return { positions, indices };
}

/** Shared builder for the normal and the reduced-motion plays so parts, parameters and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, curl, girth, spread, lineWidth, halo, traceSpeed, hold, pulse, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = size * k;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, TAU);
  const trem = calm ? 0.35 : 1;
  const wave = (u: number): number => Math.sin(TAU * 2 * u + phase) * trem;
  // One cycle: the gold contour runs root to tip, holds while it breathes, then retracts; nothing is drawn at the seam.
  const uIn = Math.min(0.9, 0.36 / traceSpeed);
  const uOut = Math.min(0.93, uIn + hold * (0.95 - uIn));
  const uRet = Math.min(0.99, uOut + 0.2);
  const head: Curve = calm ? 1 : (u) => ease.outCubic(clamp01(u / uIn));
  const tail: Curve = calm ? 0 : (u) => ease.inOut(clamp01((u - uOut) / Math.max(0.03, uRet - uOut)));
  const frontZ = HZ * S + 0.014;
  const lineW = lineWidth * S;
  const closeSize = keys([0, 1], [0.35, 0.92], [0.72, 0], [1, 0]);
  const closeAlpha = keys([0, 1], [0.3, 1], [0.82, 0], [1, 0]);
  const hornClose = { size: keys([0, 1], [0.4, 0.94], [0.86, 0], [1, 0]) };

  // ---- 1. The two curled horns: solid tinted prisms, with the matching flat silhouette for 2D hosts.
  for (const side of [1, -1] as const) {
    const solid = hornSolid(side, curl, girth);
    fx.mesh({
      name: 'horns', space: 'view',
      geometry: { kind: 'custom', positions: solid.positions, indices: solid.indices },
      size: S, pos: [side * spread, HORN_Y, 0],
      color: 'secondary', color2: 'accent', color3: 'primary',
      rim: 0.64, emissive: 0.07,
      close: hornClose,
      fallback: {
        shape: ramHornSilhouette,
        spec: {
          name: 'horns',
          pos: [side * (spread + FALL_CX * S), HORN_Y + FALL_CY * S],
          size: [FALL_R * S, FALL_R * S],
          color: 'secondary', color2: 'accent', color3: 'primary',
          glow: soft ? 0.32 : 0.05,
          p: { curl, girth, mirror: side, glow: soft ? 0.5 : 0 },
          close: hornClose,
        },
      },
    });
  }

  // ---- 2. The gold contour and its soft aura, tracing the outer edge of each curled horn in space.
  for (const side of [1, -1] as const) {
    const path = (s: number): Vec3 => {
      const th = TH0 - curl * s;
      const rr = radiusAt(s) + girthAt(s, girth) * 0.985;
      const lx = BCX + rr * Math.cos(th);
      const ly = BCY + rr * Math.sin(th);
      return [side * (spread + lx * S), HORN_Y + ly * S, frontZ];
    };
    fx.ribbon({
      name: 'aura', segments: 30, path, head, tail,
      width: (u) => lineW * halo * (1.65 + 0.5 * pulse * wave(u)),
      taper: (s) => 0.55 + 0.6 * Math.sin(Math.PI * s),
      color: soft ? 'gold' : 'primary',
      alpha: soft ? (u) => 0.32 + 0.1 * pulse * wave(u) : (u) => 0.84 + 0.16 * pulse * wave(u),
      glow: soft ? 0.6 : 0.32,
      close: { size: closeSize, alpha: closeAlpha },
    });
    fx.ribbon({
      name: 'contour', segments: 34, path, head, tail,
      width: (u) => lineW * (1 + 0.32 * pulse * wave(u)),
      taper: (s) => 0.78 + 0.3 * Math.sin(Math.PI * s),
      color: 'gold',
      alpha: 1,
      glow: soft ? 0.42 : 0.26,
      close: { size: closeSize, alpha: closeAlpha },
    });
  }

  // ---- 3. Gold motes glinting in the volume around the horns, with a planar disc fallback for 2D hosts.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from: { shape: 'disc', r: 0.58 * S, at: [0, HORN_Y + 0.04 * S] },
    flight: { from3d: { shape: 'sphere', at: [0, HORN_Y + 0.04 * S, 0.02], r: 0.62 * S }, tilt: 0.25, dragZ: 0.9, flowZ: 0.12 },
    speed: [0.04 * S, 0.24 * S],
    gravity: -0.34,
    drag: 0.9,
    size: [0.03, 0.068],
    sizeOver: fade(0.14, 0.42),
    alphaOver: fade(0.12, 0.45),
    color: ['core', 'gold', 'accent'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
  });

  // ---- 4. Gold light spilled on the floor under the horned figure.
  const spill = 0.9 * S;
  if (soft) {
    fx.shape(glow, {
      name: 'spill', space: 'ground', pos: [0, 0.02 * S, 0.01],
      size: [u => spill * (1.12 + 0.1 * pulse * wave(u)), u => spill * (0.7 + 0.08 * pulse * wave(u))],
      color: 'gold', color2: 'gold',
      alpha: u => 0.42 * (0.82 + 0.18 * pulse * (0.5 + 0.5 * wave(u))),
      glow: 0.62, p: { radius: 0.95, power: 1.45 }, close: { size: closeSize },
    });
  } else {
    fx.shape(ring, {
      name: 'spill', space: 'ground', pos: [0, 0.02 * S, 0.01],
      size: [u => spill * (1.04 + 0.08 * pulse * wave(u)), u => spill * (0.65 + 0.06 * pulse * wave(u))],
      color: 'gold', color2: 'gold', alpha: 1, glow: 0.14,
      p: { radius: 0.86, width: u => 0.2 * (1 + 0.2 * pulse * wave(u)), bloom: 0.2 }, close: { size: closeSize },
    });
  }

  // ---- 5. Warm light for hosts that light the scene, pulsing with the gilding.
  fx.light({
    name: 'aura', color: 'gold', pos: [0, HORN_Y + 0.05, 0.35],
    radius: 2.4 * S,
    intensity: (u) => (0.55 + 0.3 * pulse * (0.5 + 0.5 * wave(u))) * k,
  });

  fx.sound('sparkle', { at: 0.02, volume: 0.42, pitch: 1.28 });
  fx.sound('shimmer', { loop: true, volume: 0.26, pitch: 1.34 });
  fx.sound('chime', { when: 'stop', volume: 0.4, pitch: 1.12 });
}

export default defineEffect({
  id: 'holy.gilded-ram-horns',
  title: 'Gilded Ram Horns',
  category: 'holy',
  use: 'Play on a horned character at their feet as a golden contour traces and breathes along each curled ram horn.',
  find: {
    en: ['gold outline on ram horns', 'gilded ram horns', 'golden horn contour', 'gold rim on curled horns', 'ram horn gold trim'],
    zh: ['公羊角金色描边', '金边羊角', '金色羊角轮廓', '金线盘羊角'],
  },
  events: ['buff.defense', 'buff.luck'],
  timing: 'sustained', duration: PERIOD, release: RELEASE,
  extent: 1.6, center: [0, 0.92], extentMax: 1.95,
  kind: 'rim', objects: ['horns'],
  params: {
    size: { default: 0.98, min: 0.72, max: 1.24, about: 'Size of the curled horns and the gilded rim around them.' },
    curl: { default: 5.35, min: 4.6, max: 5.7, about: 'How far each horn winds around its spiral; larger curls tighter.' },
    girth: { default: 1, min: 0.72, max: 1.28, about: 'Thickness of each horn body.' },
    spread: { default: 0.06, min: 0, max: 0.24, about: 'How far apart the two horns sit; 0 roots them together at the crown.' },
    lineWidth: { default: 0.085, min: 0.05, max: 0.15, about: 'Width of the gold contour tracing each horn.' },
    halo: { default: 1, min: 0.5, max: 1.7, about: 'Width and softness of the golden aura around the contour.' },
    traceSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the gold contour runs from root to tip each cycle.' },
    hold: { default: 0.62, min: 0.15, max: 0.85, about: 'How long the finished contour holds before it retracts.' },
    pulse: { default: 0.55, min: 0, max: 1, about: 'How strongly the gilding breathes and gleams; 0 for a steady glow.' },
    motes: { default: 44, min: 16, max: 110, about: 'Number of gold motes glinting around the horns.' },
  },
  variants: {
    gilded: {
      about: 'A rich ceremonial gilding: a thick contour, wide warm aura, strong breathing and a shower of gold motes.',
      colors: ['#ffd54a', '#b06a12', '#fff2b8'],
      params: { lineWidth: 0.115, halo: 1.55, motes: 84, pulse: 0.85, traceSpeed: 0.78, hold: 0.78 },
      glow: 1.4,
    },
    fierce: {
      about: 'Tight heavy horns with a bold fast gold contour, a short hold and only a few scattered motes.',
      params: { curl: 5.7, girth: 1.28, spread: 0.14, lineWidth: 0.105, halo: 0.6, traceSpeed: 1.8, hold: 0.2, pulse: 0.8, motes: 22 },
    },
    spectral: {
      about: 'Cold silver-blue spectral gilding: a slim lingering contour, wide pale aura and slow drifting motes.',
      colors: ['#bfe9ff', '#3a4fd6', '#eefaff'],
      params: { lineWidth: 0.065, halo: 1.35, motes: 62, traceSpeed: 1.35, hold: 0.4, pulse: 0.35 },
      glow: 1.2,
    },
    ancient: {
      about: 'Huge weathered horns with a broad soft halo, slow heavy breathing and drifting gold dust.',
      params: { size: 1.1, girth: 1.24, curl: 4.85, spread: 0.18, lineWidth: 0.095, halo: 1.7, traceSpeed: 0.62, hold: 0.82, pulse: 0.3, motes: 96 },
      scale: 1.06, speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
