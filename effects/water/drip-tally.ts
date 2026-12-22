import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { tallyPanel } from '../../shapes/drip-tally.ts';

type Params = 'drips' | 'height' | 'dropSize' | 'counterSize' | 'ripple' | 'spray' | 'pulse' | 'drift';

const PERIOD = 3;
const GRAVITY = 12;
const FIRST_LAND = 0.72;
const LAST_LAND = 2.65;
const FORM = 0.3;
const RING_LIFE = 0.26;
const SPLASH_LIFE = 0.28;
const PANEL_X = 0.92;
const PANEL_Y = 1.0;
const PANEL_HW = 0.46;
const PANEL_HH = 0.37;
const PANEL_DEPTH = 0.2;
const FRONT_Z = PANEL_DEPTH / 2 + 0.008;

/** Rounded rectangle outline in [right, up] units, counter-clockwise. */
function roundRect(hw: number, hh: number, r: number, n = 3): [number, number][] {
  const out: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-(hw - r), hh - r, Math.PI / 2],
    [-(hw - r), -(hh - r), Math.PI],
    [hw - r, -(hh - r), 1.5 * Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + i * (Math.PI / 2) / n;
      out.push([+(cx + Math.cos(a) * r).toFixed(5), +(cy + Math.sin(a) * r).toFixed(5)]);
    }
  }
  return out;
}

const PANEL_SOLID = {
  kind: 'extrude' as const,
  outline: roundRect(PANEL_HW, PANEL_HH, 0.095),
  depth: PANEL_DEPTH,
  bevel: 0.022,
};
const CLOSE = keys([0, 1], [0.4, 0]);
const CLOSE_PARTICLE = keys([0, 1], [0.35, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.solid <= 0;
  const n = Math.max(3, Math.round(p.drips));
  const H = p.height;
  const dropR = p.dropSize * Math.min(1.25, k);
  const cap = p.counterSize * Math.min(1.2, k);
  const rippleR = p.ripple * Math.min(1.2, k);
  const pulseAmt = p.pulse * (calm ? 0.45 : 1);
  const sprayN = Math.max(2, Math.round(p.spray * fx.intensity * (calm ? 0.55 : 1)));
  const drift = p.drift;
  const formTime = FORM;
  const fallTime = Math.sqrt((2 * H) / GRAVITY);

  const lands: number[] = [];
  for (let i = 0; i < n; i++) lands.push(FIRST_LAND + (i * (LAST_LAND - FIRST_LAND)) / (n - 1));

  const xs: number[] = [];
  const zs: number[] = [];
  const drops: number[] = [];
  for (let i = 0; i < n; i++) {
    xs.push(fx.rand.range(-drift, drift) * (i === 0 ? 0.5 : 1));
    zs.push(fx.rand.range(-drift * 1.25, drift * 1.25));
    drops.push(dropR * fx.rand.range(0.88, 1.12));
  }

  // A pulse after every landing, wrapped over the period so the loop closes cleanly.
  const pulseAt = (t: number): number => {
    let s = 0;
    for (const ti of lands) {
      const d = (((t - ti) % PERIOD) + PERIOD) % PERIOD;
      if (d < 0.9) s += Math.exp(-d / 0.13);
    }
    return Math.min(1.3, s);
  };
  const pu = (u: number): number => clamp01(pulseAt(u * PERIOD) * pulseAmt);

  const sinceLand = (t: number, land: number): number => (((t - land) % PERIOD) + PERIOD) % PERIOD;
  const form = (t: number, release: number): number => {
    const ph = (((t - release) % PERIOD) + PERIOD) % PERIOD;
    if (ph < PERIOD - formTime) return 0;
    return ease.out(clamp01((ph - (PERIOD - formTime)) / formTime));
  };

  for (let i = 0; i < n; i++) {
    const x = xs[i]!;
    const z = zs[i]!;
    const size = drops[i]!;
    const land = lands[i]!;
    const release = land - fallTime;

    // ---- 1. A bead swells at the nozzle, then breaks free and falls to the floor under gravity.
    fx.shape(disc, {
      name: 'drips',
      pos: [x, H, z],
      size: (u: number): number => size * 1.42 * form(u * PERIOD, release),
      color: 'primary', color2: 'core',
      glow: soft ? 0.55 : 0.1,
      p: { radius: 0.68, hole: -0.2, bloom: 0.3 },
      close: { size: CLOSE },
    });
    fx.sprites({
      name: 'drips', sprite: 'drop', at: release, count: 1, life: fallTime,
      from: { shape: 'point', at: [x, H] },
      flight: { from3d: { shape: 'sphere', at: [x, H, z], r: 0.012 } },
      speed: 0, gravity: GRAVITY, rot: -Math.PI / 2,
      size, aspect: 1.34,
      sizeOver: keys([0, 0.1], [0.3, 0.9], [0.82, 1], [0.97, 0.85], [1, 0.35]),
      alphaOver: 1,
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.62 : 0.28,
      close: { size: CLOSE_PARTICLE },
    });
    if (soft) fx.sprites({
      name: 'drips', sprite: 'glow', at: release, count: 1, life: fallTime,
      from: { shape: 'point', at: [x, H] },
      flight: { from3d: { shape: 'sphere', at: [x, H, z], r: 0.012 } },
      speed: 0, gravity: GRAVITY, size: size * 2.8,
      sizeOver: keys([0, 0.9], [0.85, 0.95], [1, 0.35]),
      alpha: 0.55, alphaOver: keys([0, 0.6], [0.7, 0.55], [1, 0]),
      color: 'primary', glow: 1,
      close: { size: CLOSE_PARTICLE },
    });

    // ---- 2. The landing: an expanding ripple ring and pool of light on the floor, plus a spray of droplets.
    fx.shape(ring, {
      name: 'splash', space: 'ground', pos: [x, -z, 0.012],
      size: (u: number): number => {
        const age = sinceLand(u * PERIOD, land);
        if (age >= RING_LIFE) return 0;
        return (rippleR / 0.92) * (0.22 + 0.78 * ease.outCubic(age / RING_LIFE));
      },
      color: 'primary', color2: 'accent',
      alpha: (u: number): number => {
        const age = sinceLand(u * PERIOD, land);
        return soft ? (age >= RING_LIFE ? 0 : 1 - 0.8 * ease.in(clamp01(age / RING_LIFE))) : 1;
      },
      glow: soft ? 0.6 : 0.06,
      p: {
        radius: 0.84,
        width: (u: number): number => 0.16 * (1 - 0.35 * clamp01(sinceLand(u * PERIOD, land) / RING_LIFE)),
        bloom: 0.2,
      },
      close: { size: CLOSE },
    });
    if (soft) fx.shape(glow, {
      name: 'splash', space: 'ground', pos: [x, -z, 0.016],
      size: (u: number): number => {
        const age = sinceLand(u * PERIOD, land);
        if (age >= RING_LIFE) return 0;
        return rippleR * (0.5 + 0.55 * ease.outCubic(age / RING_LIFE));
      },
      color: 'accent', color2: 'primary',
      alpha: (u: number): number => {
        const age = sinceLand(u * PERIOD, land);
        return age >= RING_LIFE ? 0 : 0.55 * (1 - age / RING_LIFE) ** 2;
      },
      glow: 1, p: { radius: 1, power: 1.7 },
      close: { size: CLOSE },
    });
    fx.field({
      name: 'splash', sprite: 'mote', at: land, count: sprayN, emit: 0.03,
      life: [0.2, SPLASH_LIFE],
      from3d: { shape: 'sphere', at: [x, 0.04, z], r: 0.055 },
      from: { shape: 'box', at: [x, 0.04], w: 0.12, h: 0.04 },
      dir: Math.PI / 2, spread: 2.1, tilt: 0.85,
      speed: [0.75 * k, 1.95 * k],
      gravity: 6.2, drag: 1.0,
      size: [0.05 * k, 0.085 * k],
      sizeOver: keys([0, 0.3], [0.18, 1], [0.7, 0.86], [1, 0]),
      alphaOver: soft ? keys([0, 0.25], [0.12, 1], [1, 0]) : 1,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0.05,
      close: { size: CLOSE_PARTICLE },
    });
  }

  // ---- 3. The register: a solid glowing plate standing beside the drip line, with glowing digits that tick up.
  fx.mesh({
    name: 'panel', geometry: PANEL_SOLID, size: 1, count: 1, variation: 0,
    pos: [PANEL_X, 0, PANEL_Y],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.72, emissive: 0.2,
    close: { size: CLOSE },
    fallback: {
      shape: tallyPanel,
      spec: {
        pos: [PANEL_X, PANEL_Y],
        size: [PANEL_HW / 0.86, PANEL_HH / 0.86],
        color: 'secondary', color2: 'primary', color3: 'accent',
        glow: soft ? 0.25 : 0.05,
        p: { pulse: pu },
        close: { size: CLOSE },
      },
    },
  });
  if (soft) fx.shape(glow, {
    name: 'count', facing: 'upright', pos: [PANEL_X, PANEL_Y, FRONT_Z - 0.012],
    size: [
      (u: number): number => cap * 1.15 * (1 + 0.18 * pu(u)),
      (u: number): number => cap * 0.92 * (1 + 0.18 * pu(u)),
    ],
    color: 'primary', color2: 'accent',
    alpha: (u: number): number => 0.4 + 0.4 * pu(u),
    glow: 1, p: { radius: 1, power: 1.8 },
    close: { size: CLOSE },
  });
  for (let d = 0; d <= n; d++) {
    const start = d === 0 ? 0 : lands[d - 1]!;
    const end = d === n ? PERIOD : lands[d]!;
    fx.text({
      name: 'count', text: String(d),
      pos: [PANEL_X, PANEL_Y + 0.01, FRONT_Z],
      facing: 'upright',
      color: 'core',
      size: (u: number): number => {
        const t = u * PERIOD;
        if (t < start || t >= end) return 0;
        const age = t - start;
        const pop = ease.outBack(clamp01(age / 0.16));
        const out = d === n ? clamp01((end - t) / 0.1) : 1;
        return cap * pop * ease.outCubic(out);
      },
      close: { size: CLOSE },
    });
  }
  fx.light({
    name: 'count', pos: [PANEL_X, PANEL_Y, 0.35], color: 'primary', radius: 1.5,
    intensity: (u: number): number => 0.35 + 0.5 * pu(u),
  });

  // ---- 4. Sound: a soft looping water sound carries the whole cycle.
  fx.sound('drip', { loop: true, volume: calm ? 0.16 : 0.22, pitch: 1.08 });
}

/** Shared builder for the normal and reduced-motion versions, so parts, colours and timing never drift apart. */
function buildEffect(fx: Fx<Params>, calm: boolean): void {
  make(fx, calm);
}

export default defineEffect({
  id: 'water.drip-tally',
  title: 'Glowing drip tally',
  category: 'water',
  use: 'Place at the floor spot under a leak to let drops fall one by one and tick a glowing register up for every landing.',
  find: {
    en: ['glowing counter increments per drip', 'drip counter', 'dripping tally', 'each drop raises a glowing count', 'water drip score register'],
    zh: ['每滴水计数', '滴水发光计数器', '水滴计数', '滴落增加计数', '发光计数滴落'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  kind: 'drops',
  objects: ['panel'],
  center: [0.33, 0.59],
  extent: 1.36,
  extentMax: 2.0,
  needs: ['text'],
  params: {
    drips: { default: 5, min: 3, max: 6, about: 'Drips that land in each cycle before the register resets to zero.' },
    height: { default: 1.5, min: 0.95, max: 2.2, about: 'Height the drops fall from to the floor.' },
    dropSize: { default: 0.12, min: 0.085, max: 0.15, about: 'Half-width of each falling drop.' },
    counterSize: { default: 0.34, min: 0.24, max: 0.44, about: 'Cap height of the glowing digits on the register.' },
    ripple: { default: 0.55, min: 0.32, max: 0.75, about: 'Radius the floor ripple spreads to from each landing.' },
    spray: { default: 8, min: 3, max: 14, about: 'Droplets thrown up by each landing splash.' },
    pulse: { default: 0.5, min: 0.15, max: 1, about: 'Brightness of the glow pulse each landing gives the register.' },
    drift: { default: 0.14, min: 0, max: 0.3, about: 'Sideways and depth spread of the drip line in units, 0 for a straight fall.' },
  },
  variants: {
    trickle: {
      about: 'Three heavy slow drops fall from high above and the register resets at three.',
      colors: ['#8fd8ff', '#2a5fa8', '#c8f6ff'],
      params: { drips: 3, height: 2.05, dropSize: 0.14, counterSize: 0.36, ripple: 0.46, spray: 5, pulse: 0.35, drift: 0.09 },
    },
    downpour: {
      about: 'Six small quick drops splash wide while the bright register climbs quickly to six.',
      colors: ['#6ff5d2', '#1f7d86', '#d8fff4'],
      params: { drips: 6, height: 1.08, dropSize: 0.09, counterSize: 0.3, ripple: 0.72, spray: 14, pulse: 0.85, drift: 0.22 },
    },
    golden: {
      about: 'Warm gold drops tick a large amber register with a wide glow.',
      colors: ['#ffc247', '#bf5a10', '#ffe9a8', '#fffbe8'],
      params: { drips: 5, height: 1.5, dropSize: 0.12, counterSize: 0.42, ripple: 0.58, spray: 10, pulse: 0.95, drift: 0.14 },
    },
    bare: {
      about: 'Only the falling drips and the glowing digits count up, with no board behind them.',
      colors: ['#0d86ad', '#1c3f8a', '#e08418'],
      parts: { panel: { off: true } },
      params: { drips: 6, height: 1.85, dropSize: 0.15, counterSize: 0.44, ripple: 0.75, spray: 14, pulse: 0.9, drift: 0.2 },
    },
  },
  build(fx) { buildEffect(fx, false); },
  reduced(fx) { buildEffect(fx, true); },
});
