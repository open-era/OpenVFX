import { TAU, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Param = 'cones' | 'reach' | 'spread' | 'sweep' | 'sway' | 'shimmer' | 'glint' | 'air';

/** The loop's length in seconds: two whole seconds, so the stepped themes close it on a whole drawing. */
const PERIOD = 2;
/** How long one cone's glint and ripple last; the last cone starts at most PERIOD - RIPPLE after the loop begins. */
const RIPPLE = 0.7;
const GLINT = 0.24;

/**
 * Cone chime ripple. The origin is the middle of a dancer's skirt hem; a row of rolled metal cones hangs along it. As the
 * dancer steps in time, each cone catches the light in turn, left to right: a small star of light on the cone and a soft
 * ring of chime that spreads out from it and fades, while a haze brightens the air along the hem and a few bright
 * specks lift off it. `calm` is the reduced-motion version: the same sweep of glints in the same order, with a slower,
 * gentler ring, a steady hem and no specks.
 */
function chiming(fx: Fx<Param>, calm: boolean): void {
  const n = Math.round(fx.p.cones);
  const { reach, spread, sweep, glint } = fx.p;
  const sway = calm ? 0 : fx.p.sway;
  const soft = fx.look.edge > 0.2;
  const gap = sweep / n;
  const ending = { size: keys([0, 1], [0.7, 0]) };
  /** Where cone i hangs when time is t: along a 3D semicircular skirt hem rocking with two steps a period. */
  const cone = (i: number, t: number): [number, number, number] => {
    const x = n === 1 ? 0 : -spread + (2 * spread * i) / (n - 1);
    const nx = spread > 0 ? x / spread : 0;
    return [
      x + sway * Math.sin((TAU * 2 * t) / PERIOD),
      0.07 * Math.sin((TAU * 2 * t) / PERIOD + i * 1.3) - 0.12 * nx * nx,
      0.45 * Math.min(1.6, spread * 0.72) * (1 - 2 * nx * nx),
    ];
  };
  const arcZ = (nx: number) => 0.45 * Math.min(1.6, spread * 0.72) * (1 - 2 * nx * nx);

  // The haze along the hem: a long, low pool of soft light plus a delicate curved hem sheen following the 3D skirt arc.
  if (soft) {
    fx.shape(glow, {
      name: 'air', size: [spread + reach * 0.9, 0.5 + reach * 0.5], pos: (u) => [sway * Math.sin(TAU * 2 * u), 0, 0.12], facing: 'camera',
      color: 'secondary', color2: 'accent',
      alpha: (u) => fx.p.air * (0.35 + 0.65 * Math.max(0, Math.sin(Math.PI * Math.min(1, u / Math.max(0.2, (sweep + 0.4) / PERIOD))))), glow: 1,
      p: { radius: 1, power: 1.6 }, close: ending,
    });
  }
  fx.ribbon({
    name: 'air', dur: PERIOD, segments: 24,
    path: (s, u) => {
      const nx = 2 * s - 1;
      return [
        nx * spread + sway * Math.sin(TAU * 2 * u),
        0.04 * Math.sin(TAU * 2 * u + s * 5) - 0.12 * nx * nx,
        arcZ(nx),
      ];
    },
    width: (u) => (soft ? 0.065 : 0.085) * (0.65 + 0.35 * Math.sin(Math.PI * Math.min(1, u / Math.max(0.2, (sweep + 0.4) / PERIOD)))),
    taper: (s) => Math.sin(Math.PI * s) ** 0.45,
    color: ['secondary', 'accent', 'secondary'],
    glow: soft ? 0.6 : 0,
    alpha: (u) => fx.p.air * (0.35 + 0.65 * Math.max(0, Math.sin(Math.PI * Math.min(1, u / Math.max(0.2, (sweep + 0.4) / PERIOD))))),
    close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
  });

  // Delicate hanging rolled-metal cone chimes along the 3D hem curve that flash as the sweep passes.
  const ripple = RIPPLE * (calm ? 1 : 0.8);
  /** How far cone i is into its own glint or ring at time t, in seconds, or -1 before it starts and after it ends. */
  const into = (i: number, t: number, life: number): number => {
    const a = (((t % PERIOD) + PERIOD) % PERIOD) - i * gap;
    return a >= 0 && a < life ? a : -1;
  };
  for (let i = 0; i < n; i += 1) {
    fx.ribbon({
      name: 'glint', dur: PERIOD, segments: 1,
      path: (s, u) => {
        const [x, y, z] = cone(i, u * PERIOD);
        return [x, y + 0.02 - s * 0.14, z];
      },
      width: (u) => {
        const a = into(i, u * PERIOD, GLINT);
        const lit = a >= 0 ? Math.sin(Math.PI * Math.min(1, (a / GLINT) * 1.1)) : 0;
        return (soft ? 0.04 : 0.074) + 0.035 * lit;
      },
      taper: (s) => 0.35 + 0.65 * s,
      color: 'accent', glow: 0.45,
      alpha: (u) => {
        const a = into(i, u * PERIOD, GLINT);
        return a >= 0 ? 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, (a / GLINT) * 1.1)) : soft ? 0.32 : 0.85;
      },
      close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) },
    });
  }

  // The cones' star glints and chime rings use shared 3D particle origins (non-zero z only in spatial hosts,
  // so gl2 keeps z=0 and never clips while three.js curves the whole sweep around the semicircular hem).
  // Use += in each() so game forces (wind, gravity, lift, jitter) continue to move every particle.
  const arcOrigin = {
    dur: PERIOD,
    from: { shape: 'point' as const, at: [0, 0] as Vec2 },
    flight: { from3d: { shape: 'sphere' as const, at: [0, 0, 0.001] as [number, number, number], r: 0 } },
    life: PERIOD, speed: 0, gravity: 0, drag: 3, alphaOver: 1, close: { size: keys([0, 1], [0.7, 0]) },
  };
  const glintSpecs = [
    { sprite: 'star' as const, color: 'accent' as const, mul: soft ? 1.3 : 1.45, lo: 0.3, amp: 0.9, rotOff: 0, rotU: 1 },
    { sprite: 'flare' as const, color: 'core' as const, mul: 0.55, lo: 0, amp: 1, rotOff: 0.8, rotU: 0 },
  ];
  for (const g of glintSpecs) {
    fx.sprites({
      ...arcOrigin, name: 'glint', sprite: g.sprite, color: g.color, count: n, size: glint * g.mul, glow: 1,
      each(p) {
        const i = p.i;
        const a = into(i, p.age, GLINT);
        if (a < 0) { p.size = 0; return; }
        const u = a / GLINT;
        const [x, y, z] = cone(i, p.age);
        const open = Math.sin(Math.PI * Math.min(1, u * 1.1));
        p.x += x; p.y += y;
        if (p.z !== 0) p.z += z + 0.025;
        p.size *= g.lo + g.amp * open;
        p.rot = i * 0.5 + g.rotOff + g.rotU * u;
      },
    });
  }
  const rings = [{ lag: 0, color: 'primary' as const, scale: 1, weight: 1 }, { lag: 0.08, color: 'secondary' as const, scale: 0.7, weight: 0.6 }];
  for (const ringSpec of rings) {
    const dots = soft ? 1 : 12;
    fx.sprites({
      ...arcOrigin, name: 'ripple', sprite: soft ? 'ring' : 'mote', color: ringSpec.color, count: n * dots,
      size: soft ? reach * ringSpec.scale : 0.056 * (ringSpec.lag > 0 ? 1.2 : 1), glow: soft ? 0.8 : 0.6,
      each(p) {
        const i = Math.floor(p.i / dots);
        const k = p.i % dots;
        const a = into(i, p.age - ringSpec.lag, ripple);
        if (a < 0) { p.size = 0; return; }
        const [x, y, z] = cone(i, p.age);
        const u = a / ripple;
        const curve = 0.1 + 0.9 * ease.outCubic(u);
        const radius = reach * ringSpec.scale * curve;
        if (soft) {
          p.x += x; p.y += y;
          if (p.z !== 0) p.z += z;
          p.size *= Math.max(0.01 / Math.max(0.01, reach * ringSpec.scale), curve);
          p.alpha = ringSpec.weight * (1 - u) ** 1.3;
        } else {
          const shrink = 1 - ease.in(Math.max(0, (u - 0.6) / 0.4));
          const ang = (TAU * (k + 0.5 * i)) / dots;
          p.x += x + Math.cos(ang) * radius;
          p.y += y + Math.sin(ang) * radius * 0.8;
          if (p.z !== 0) p.z += z;
          p.size *= shrink + 0.015;
          p.alpha = 1;
        }
      },
    });
  }

  // Bright specks that lift off the hem as the cones ring, then drift out. They rise on their own light weight.
  if (!calm && fx.p.shimmer >= 1) {
    fx.sprites({
      name: 'shimmer', sprite: 'mote', rate: fx.p.shimmer * fx.intensity, life: [0.5, 1],
      from: { shape: 'line', from: [-spread, -0.05], to: [spread, -0.05] },
      depthOffset: 0.42 * Math.min(1.6, spread * 0.72),
      dir: Math.PI / 2, spread: 1.2, speed: [0.2, 0.8], drag: 1.5, gravity: -0.9, size: [0.05, 0.09], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [1, 1]), color: ['accent', 'accent', 'core', 'secondary', 'primary'], glow: 1, close: ending,
    });
  }

  fx.light({ name: 'air', dur: PERIOD, pos: [0, 0], color: 'primary', radius: 1.5 * (spread + reach), intensity: keys([0, 0.5], [0.4, 0.9], [0.7, 0.6], [1, 0.5]) });
  fx.sound('sparkle', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.powwow',
  title: 'Cone chime ripple',
  category: 'ambient',
  kind: 'glints',
  objects: [],
  use: 'A dancer\'s skirt of rolled metal cones catches the light as they step: each cone glints in turn and sends a soft chime ring out across the air. Place it at the hem and stop it when the dance ends.',
  find: {
    en: ['jingle', 'cone chime', 'chime ripple', 'skirt shimmer', 'dance shimmer', 'metal cones', 'jingle dress', 'light on metal', 'powwow'],
    zh: ['铃铛涟漪', '舞裙闪光', '金属锥铃', '舞蹈微光', '叮当声波'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.4,
  extent: 2.1,
  extentMax: 4.4,
  center: [0, 0.1],
  elemental: true,
  params: {
    cones: { default: 9, min: 4, max: 14, about: 'How many cones hang along the hem; each glints and rings in turn.' },
    reach: { default: 0.6, min: 0.3, max: 1.2, about: 'How far each chime ring spreads from its cone, in units.' },
    spread: { default: 1.4, min: 0.8, max: 2.4, about: 'Half-width of the row of cones: the width of the skirt, in units.' },
    sweep: { default: 1.1, min: 0.5, max: 1.2, about: 'Seconds the glints take to pass along the whole hem: short is a quick rattle, long is a slow, even step.' },
    sway: { default: 0.15, min: 0, max: 0.4, about: 'How far the hem rocks from side to side with the dancer\'s steps; 0 holds it still.' },
    shimmer: { default: 10, min: 0, max: 24, about: 'Bright specks per second that lift off the hem; 0 for none.' },
    glint: { default: 0.32, min: 0.15, max: 0.5, about: 'Half-width of the small star of light on each cone, in units.' },
    air: { default: 0.5, min: 0.15, max: 0.9, about: 'How bright the haze along the hem gets as the cones ring.' },
  },
  variants: {
    jingle: { about: 'A busy, quick jingle: many cones rattling fast with small, tight rings.', params: { cones: 14, sweep: 0.6, reach: 0.5, shimmer: 18 } },
    slow: { about: 'A slow, solemn step: few cones ringing wide, soft rings one after another.', speed: 0.7, params: { cones: 6, reach: 1.1, sweep: 1.2, sway: 0.3 } },
    gold: { about: 'Warm gold cones in lamplight, ringing without any specks.', colors: ['#ffc93d', '#c9791c', '#fff1b0'], params: { shimmer: 0, air: 0.8 } },
    frost: { about: 'Cold silver cones on a winter night: pale blue rings, a wide skirt and a still hem.', colors: ['#9fd8ff', '#4f7fd6', '#ffffff'], params: { spread: 2.2, sway: 0 } },
    metalWave: {
      about: 'A gleaming wave of light sweeping across brushed steel, with crisp glints and sleek overlapping ripples.',
      colors: ['#cdd9e6', '#647b91', '#fff8ee'],
      glow: 1.1,
      params: { cones: 14, spread: 1.5, sweep: 1.15, reach: 0.65, sway: 0, shimmer: 0, glint: 0.28, air: 0.85 },
      parts: {
        air: { stretch: [1.0, 0.34] },
        ripple: { stretch: [0.95, 0.42] },
        glint: { stretch: [1.15, 0.52] },
      },
    },
  },
  source: 'powwow/cone-chime-ripple',
  build(fx) {
    chiming(fx, false);
  },
  reduced(fx) {
    chiming(fx, true);
  },
});
