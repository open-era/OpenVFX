import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Params =
  | 'sparks' | 'embers' | 'speed' | 'gravity'
  | 'arcReach' | 'arcBend' | 'glowSize' | 'holdTime' | 'pulse' | 'smoke';

const DUR = 2.9;
const GLOW_AT = 0.3;
const IGNITE = 0.28;
const FADE_T = 0.4;
const GLOW_DUR = DUR - GLOW_AT;
const SOCKET_OUT_START = 2.5;
const SOCKET_OUT_END = 2.8;
const FLASH_DUR = 0.3;
const PORT_Y = 0.84;
const PORT_Z = 0.28;

/** Rounded rectangle outline centred on [cx, cy], counterclockwise, for the solid charger body. */
function roundedRect(cx: number, cy: number, hw: number, hh: number, r: number, steps = 5): Vec2[] {
  const out: Vec2[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [cx + hw - r, cy + hh - r, 0],
    [cx - hw + r, cy + hh - r, Math.PI / 2],
    [cx - hw + r, cy - hh + r, Math.PI],
    [cx + hw - r, cy - hh + r, Math.PI * 1.5],
  ];
  for (const [ox, oy, a0] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      out.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
    }
  }
  return out;
}

/** Circle outline for the round port bezel. */
function circleOutline(cx: number, cy: number, r: number, n = 16): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

// Turned solid charger pieces in the mesh's right/away/up units: a low plinth on the floor, the rounded housing
// slab standing on it, and the round port bezel proud of the front face.
const PLINTH = { kind: 'extrude' as const, outline: roundedRect(0, 0.07, 0.58, 0.07, 0.045), depth: 0.48, bevel: 0.02 };
const BODY = { kind: 'extrude' as const, outline: roundedRect(0, 0.72, 0.5, 0.6, 0.16), depth: 0.34, bevel: 0.045 };
const BEZEL = { kind: 'extrude' as const, outline: circleOutline(0, PORT_Y, 0.3, 16), depth: 0.12, bevel: 0.028 };

/** Point at s along a 3D polyline. */
function along3(pts: readonly Vec3[], s: number): Vec3 {
  const place = Math.max(0, Math.min(1, s)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor(place)));
  const a = pts[i]!;
  const b = pts[i + 1]!;
  const t = place - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** A jagged 3D polyline from a to b with seeded kinks, a sideways bow and depth jitter. */
function jag3(fx: Fx<Params>, a: Vec3, b: Vec3, seg: number, amp: number, sway: number, zJit: number): Vec3[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Vec3[] = [a];
  for (let i = 1; i < seg; i++) {
    const s = i / seg;
    const env = Math.sin(Math.PI * s);
    const off = (fx.rand.range(-1, 1) * amp + sway * len * 0.2 * Math.sin(Math.PI * s)) * env;
    pts.push([
      a[0] + dx * s + nx * off,
      a[1] + dy * s + ny * off,
      a[2] + dz * s + fx.rand.range(-1, 1) * zJit * env,
    ]);
  }
  pts.push(b);
  return pts;
}

/** Shared builder for the full and reduced-motion versions so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sparks, embers, speed, gravity, arcReach, arcBend, glowSize, holdTime, pulse, smoke } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const py = PORT_Y * k;
  const pz = PORT_Z * k;

  // ---- 1. The held charge glow, part A: the light pool it throws on the floor around the socket base. It is
  // registered before the socket solids so flat hosts draw the socket in front of the pool.
  // Work in seconds since the glow starts so the hold time is a real duration, not a share of the layer.
  const holdEnd = IGNITE + holdTime;
  const glowT = (u: number): number => u * GLOW_DUR;
  const rise = (u: number): number => ease.outCubic(clamp01(glowT(u) / (IGNITE * 1.25)));
  const level = (u: number): number => {
    const t = glowT(u);
    if (t <= 0 || t >= holdEnd + FADE_T) return 0;
    let a = ease.outCubic(clamp01(t / IGNITE));
    // A brief catch flicker as the glow ignites (kept subtle in reduced motion).
    if (!calm && t < IGNITE) a *= 1 - 0.34 * Math.sin((t / IGNITE) * Math.PI * 3) ** 2 * (1 - t / IGNITE);
    a *= 1 - ease.in(clamp01((t - holdEnd) / FADE_T));
    const depth = calm ? pulse * 0.35 : pulse;
    const breathe = 1 - depth * 0.5 * (1 - Math.cos(Math.max(0, t - IGNITE) * (TAU / 0.86))) * clamp01((t - IGNITE) / 0.22);
    return clamp01(a * breathe);
  };
  fx.shape(soft ? glow : ring, {
    name: 'charge', space: 'ground', pos: [0, 0, 0.012], at: GLOW_AT, dur: GLOW_DUR,
    size: (u) => (soft ? 1.35 : 1.15) * glowSize * k * (0.72 + 0.28 * rise(u)),
    color: 'secondary', color2: 'primary', glow: soft ? 0.6 : 0.12,
    alpha: (u) => (soft ? 0.72 : 0.92) * level(u),
    p: soft ? { radius: 1, power: 2 } : { radius: 0.72, width: 0.12, bloom: 0.8 },
  });

  // ---- 2. The charger socket: a solid plinth, rounded housing and round port bezel standing on the floor.
  const socketFade = (u: number): number => 1 - ease.in(clamp01((u * DUR - SOCKET_OUT_START) / (SOCKET_OUT_END - SOCKET_OUT_START)));
  const socketSize = flat ? (u: number): number => k * socketFade(u) : k;
  const socketAlpha = flat ? 1 : socketFade;
  fx.mesh({
    name: 'socket', dur: DUR, geometry: PLINTH, size: socketSize, alpha: socketAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.6, emissive: soft ? 0.12 : 0.05,
    fallback: 'none',
  });
  fx.mesh({
    name: 'socket', dur: DUR, geometry: BODY, size: socketSize, alpha: socketAlpha,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.66, emissive: soft ? 0.16 : 0.08,
    fallback: 'none',
  });
  fx.mesh({
    name: 'socket', dur: DUR, geometry: BEZEL, pos: [0, -0.21 * k, 0], size: socketSize, alpha: socketAlpha,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.8, emissive: soft ? 0.24 : 0.12,
    fallback: 'none',
  });

  // ---- 3. The single electrical pop when the plug seats: a short flash, burst and light at the port.
  const flashCurve = keys([0, 0], [0.1, 1], [0.34, 0.72], [0.66, 0.36], [1, 0]);
  fx.shape(burst, {
    name: 'flash', at: 0, dur: FLASH_DUR, pos: [0, py, pz + 0.015 * k], facing: 'upright',
    size: (u) => 0.58 * k * flashCurve(u), rot: fx.rand.angle(),
    color: 'accent', color2: 'core', glow: 0.92,
    alpha: soft ? (u) => clamp01(0.25 + 0.75 * flashCurve(u)) : 1,
    p: { radius: 0.88, spikes: 7, sharp: 1.7, inner: 0.22, jitter: 0.45 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: 0, dur: FLASH_DUR, pos: [0, py, pz + 0.03 * k],
      size: (u) => 0.95 * k * (0.45 + 0.55 * flashCurve(u)),
      color: 'primary', color2: 'core', glow: 0.95,
      alpha: (u) => 0.78 * flashCurve(u),
      p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'flash', at: 0, dur: 0.32, color: 'accent', pos: [0, py + 0.04 * k, pz + 0.08 * k],
    intensity: (u) => 1.15 * flashCurve(u), radius: 2.5 * k,
  });

  // ---- 4. A couple of jagged arcs lashing out of the port for the pop, in space around the socket face.
  const wob = calm ? 0.35 : 1;
  const jag = arcBend * (calm ? 0.6 : 1);
  const arcW = 0.085 * (1 + 0.34 * fx.look.solid) * k;
  const arc = (pts: Vec3[], at: number, dur: number, width: number, colors: readonly Role[], segs: number) => {
    const ph = fx.rand.range(0, TAU);
    fx.ribbon({
      name: 'sparks', at, dur, segments: segs,
      path: (s, u) => {
        const q = along3(pts, s);
        const qa = along3(pts, Math.max(0, s - 0.03));
        const qb = along3(pts, Math.min(1, s + 0.03));
        const tx = qb[0] - qa[0];
        const ty = qb[1] - qa[1];
        const l = Math.hypot(tx, ty) || 1;
        const o = Math.sin(Math.PI * s) * Math.sin(s * 14 + u * 44 + ph) * width * 2.6 * wob * arcBend;
        return [
          q[0] - (ty / l) * o,
          q[1] + (tx / l) * o,
          q[2] + Math.sin(s * 9 + u * 30 + ph) * width * 0.8 * wob * arcBend,
        ];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.28)),
      tail: (u) => keys([0, 0], [0.42, 0], [0.88, 0.78], [1, 1])(u),
      width: (u) => width * keys([0, 0.42], [0.08, 1], [0.55, 0.85], [0.88, 0.28], [1, 0])(u),
      taper: (s) => 1 - 0.42 * s,
      color: colors,
      alpha: soft ? (u) => 0.84 + 0.16 * Math.sin(u * 48 + ph) : 1,
      glow: 0.95,
    });
  };
  const reachK = arcReach * k * (calm ? 0.8 : 1);
  const p0: Vec3 = [0.02 * k, py, pz + 0.01 * k];
  const pA: Vec3 = [0.78 * reachK, py + 0.52 * reachK, pz + 0.04 * k];
  const pB: Vec3 = [-0.7 * reachK, py - 0.48 * reachK, pz + 0.04 * k];
  arc(jag3(fx, p0, pA, 8, 0.15 * arcReach * jag, 1, 0.02 * k), 0.02, 0.26, arcW, ['core', 'accent', 'accent', 'primary'], 14);
  arc(jag3(fx, p0, pB, 8, 0.14 * arcReach * jag, -1, 0.02 * k), 0.09, 0.24, arcW * 0.92, ['core', 'accent', 'accent', 'primary'], 12);

  // ---- 5. Spatial spark burst: young streaks flung up and out of the port in 3D, falling under gravity.
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0.01, emit: 0.24,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.3, 0.85], size: [0.05, 0.095], aspect: [2.4, 4.4], rot: 'velocity',
    from: { shape: 'disc', at: [0, PORT_Y], r: 0.12 },
    from3d: { shape: 'cone', at: [0, py, pz], r: 0.24, h: 0.26 },
    dir: Math.PI / 2, spread: calm ? 1.5 : 2.3,
    speed: [2.2, speed], drag: 2.2, dragZ: 2.0, gravity,
    sizeOver: fall(0.32), alphaOver: fade(0.04, 0.42),
    color: ['core', 'accent', 'accent', 'primary', 'secondary'], glow: 0.94,
  });

  // ---- 6. Slower embers spitting out of the port in every direction, cooling as they drop.
  fx.field({
    name: 'sparks', sprite: 'mote', at: 0.05, emit: 0.28,
    count: Math.max(1, Math.round(embers * fx.intensity)),
    life: [0.25, 0.55], size: [0.045, 0.08],
    from: { shape: 'disc', at: [0, PORT_Y], r: 0.12 },
    from3d: { shape: 'sphere', at: [0, py, pz], r: 0.2 },
    speed: [0.5, 1.5], drag: 2.0, dragZ: 1.8, gravity: gravity * 0.5,
    sizeOver: fall(0.25), alphaOver: fade(0.04, 0.35),
    color: ['accent', 'accent', 'primary', 'secondary'], glow: 0.85,
  });

  // ---- 7. Thin smoke curling up off the port after the pop (skipped at 0).
  if (smoke > 0) {
    const smokePaint: readonly Role[] = own('smoke')
      ? ['secondary', 'primary', 'accent']
      : soft ? ['secondary', 'primary', 'dark'] : ['secondary', 'primary', 'secondary'];
    fx.field({
      name: 'smoke', sprite: 'puff', at: 0.08, emit: 0.45,
      count: Math.max(1, Math.round(smoke * fx.intensity)),
      life: [0.85, 1.6], size: [0.15, 0.28],
      from: { shape: 'disc', at: [0, PORT_Y + 0.04], r: 0.12 },
      from3d: { shape: 'box', at: [0, py + 0.1 * k, pz - 0.02 * k], w: 0.3, h: 0.28, d: 0.18 },
      dir: Math.PI / 2, spread: 1.0, tilt: 0.18,
      speed: [0.3, 0.85], drag: 1.4, dragZ: 1.6, gravity: -0.9,
      sizeOver: keys([0, 0.32], [0.3, 1], [0.7, 1.32], [1, 1.55]),
      alphaOver: keys([0, 0], [0.16, 0.88], [0.6, 0.5], [1, 0]),
      rot: [0, TAU], spin: [-0.6, 0.6], color: smokePaint, glow: 0.2,
    });
  }

  // ---- 8. The held charge glow, part B: ring around the port bezel, hot port core and soft halo on the face.
  fx.shape(ring, {
    name: 'charge', at: GLOW_AT, dur: GLOW_DUR, pos: [0, py, pz + 0.004 * k], facing: 'upright',
    size: 0.44 * glowSize * k,
    color: 'accent', color2: 'core', glow: 0.92,
    alpha: (u) => level(u),
    p: {
      radius: (u) => 0.54 + 0.16 * ease.outCubic(clamp01(glowT(u) / 0.34)) + 0.015 * (calm ? 0.4 : 1) * pulse * Math.sin(Math.max(0, glowT(u) - IGNITE) * (TAU / 0.86)),
      width: (u) => 0.11 * (0.55 + 0.45 * ease.out(clamp01(glowT(u) / 0.3))),
      bloom: 1,
    },
  });
  fx.shape(disc, {
    name: 'charge', at: GLOW_AT, dur: GLOW_DUR, pos: [0, py, pz], facing: 'upright',
    size: (u) => 0.25 * glowSize * k * (0.7 + 0.3 * rise(u)),
    color: 'primary', color2: 'core', glow: 0.95,
    alpha: (u) => level(u),
    p: { radius: 0.84, hole: -0.1, bloom: 1 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'charge', at: GLOW_AT, dur: GLOW_DUR, pos: [0, py, pz + 0.03 * k],
      size: (u) => 0.78 * glowSize * k * (0.72 + 0.28 * rise(u)),
      color: 'secondary', color2: 'core', glow: 0.85,
      alpha: (u) => 0.58 * level(u),
      p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'charge', at: GLOW_AT, dur: GLOW_DUR, color: 'accent', pos: [0, py + 0.02 * k, pz + 0.04 * k],
    intensity: (u) => 1.25 * level(u), radius: 2.6 * k,
  });

  if (!calm) fx.feel({ shake: 0.12 });
  fx.sound('zap', { at: 0.02, volume: 0.85, pitch: 1.1 });
  fx.sound('charge', { at: 0.24, volume: 0.36, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.36, volume: 0.42, pitch: 1.3 });
}

export default defineEffect({
  id: 'tech.charger-socket-glow',
  title: 'Charger socket glow',
  category: 'tech',
  use: 'Play at a single charger port or socket when a plug seats: it sparks once, then the port ignites and holds a steady charging glow.',
  find: {
    en: ['charger socket sparks then glows', 'charging port spark glow', 'charger port sparks', 'socket sparks then glows',
      'phone charger socket glow', 'charger indicator lights up', 'charging dock powers on'],
    zh: ['充电插座打火后发光', '充电口火花后常亮', '充电口冒火花', '充电座指示灯亮起', '插座充电后发光'],
  },
  events: ['pickup.powerup', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 1.9,
  extentMax: 2.3,
  center: [0, 0.9],
  kind: 'glow',
  objects: ['socket'],
  elemental: true,
  params: {
    sparks: { default: 44, min: 12, max: 110, about: 'Bright sparks flung up and out of the port for the first pop.' },
    embers: { default: 14, min: 4, max: 40, about: 'Slower glowing embers spitting out and falling around the socket.' },
    speed: { default: 4.8, min: 3.0, max: 6.6, about: 'Launch speed of the fastest sparks, in units per second.' },
    gravity: { default: 10, min: 5, max: 16, about: 'Downward pull on the sparks and embers.' },
    arcReach: { default: 1, min: 0.6, max: 1.5, about: 'How far the jagged arcs lash out of the port, in units.' },
    arcBend: { default: 1, min: 0.5, max: 1.5, about: 'Jaggedness and crackle wobble of the arcs.' },
    glowSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the held charging glow: ring, port core, halo and floor pool.' },
    holdTime: { default: 1.55, min: 1.15, max: 1.8, about: 'Seconds the charging glow holds before it dims away.' },
    pulse: { default: 0.18, min: 0, max: 0.4, about: 'Depth of the charging pulse while the glow holds; 0 for a flat steady glow.' },
    smoke: { default: 2, min: 0, max: 6, about: 'Thin wisps of burnt smoke curling up after the spark; 0 for none.' },
  },
  variants: {
    surge: {
      about: 'A violent overcharge: dense fast blue-white sparks, long whipping arcs and a huge bright glow that holds.',
      colors: ['#8fe8ff', '#2f63ff', '#ffe58a', '#ffffff'],
      params: { sparks: 104, embers: 34, speed: 6.2, gravity: 12, arcReach: 1.45, arcBend: 1.42, glowSize: 1.44, holdTime: 1.78, pulse: 0.36, smoke: 4 },
      volume: 1.15,
    },
    trickle: {
      about: 'A weak amber trickle: a few short sparks and a small dim glow that flares briefly before dying.',
      colors: ['#ffb347', '#b3541e', '#ffe9a8', '#fff6d8'],
      params: { sparks: 16, embers: 5, speed: 3.0, gravity: 8, arcReach: 0.66, arcBend: 0.62, glowSize: 0.66, holdTime: 1.25, pulse: 0.12, smoke: 1 },
      volume: 0.7,
    },
    smoky: {
      about: 'A burnt smoky charge: fewer dimmer sparks under heavy curling smoke, with a modest steady glow.',
      params: { sparks: 26, embers: 10, speed: 3.6, gravity: 9, arcReach: 0.85, arcBend: 0.9, glowSize: 1.12, holdTime: 1.4, pulse: 0.24, smoke: 6 },
    },
    steady: {
      about: 'A clean quiet charge: a flat steady glow with no pulse that holds long after a light spark.',
      params: { sparks: 38, embers: 12, arcReach: 0.9, arcBend: 0.7, glowSize: 1.05, holdTime: 1.8, pulse: 0, smoke: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
