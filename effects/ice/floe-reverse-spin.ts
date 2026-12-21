import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floeReversePlate, floeReverseWake } from '../../shapes/floe-reverse-spin.ts';

type Params = 'count' | 'radius' | 'size' | 'turn' | 'tilt' | 'scatter' | 'wake' | 'chips' | 'bob';

// Four seconds: a whole number of drawings in every stepped theme (60 at 15 fps, 48 at 12 fps).
const PERIOD = 4;
const RELEASE = 0.7;

interface FloePlan {
  baseAng: number;
  radMul: number;
  yBias: number;
  phase: number;
  rot0: number;
  sizeMul: number;
  seed: number;
  facet: number;
}

/** Shared builder for the normal and the calm reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, size, turn, tilt, scatter, wake, chips, bob } = fx.p as Record<Params, number>;
  const N = Math.max(2, Math.min(6, Math.round(count)));
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = radius * k;
  const S = size * k;
  const phase = fx.rand.angle();
  const wakeSeed = fx.rand.next();

  // Smooth reversal: the ring turns one way, slows to a stop halfway through the period and
  // sweeps back the other way, returning to its start so the loop closes cleanly.
  const swing = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * u);
  const turns = turn * (calm ? 0.32 : 1);
  const angle = (u: number): number => turns * TAU * swing(u);
  const sway = calm ? 0.45 : 1;

  const plates: FloePlan[] = [];
  let sumMul = 0;
  for (let i = 0; i < N; i += 1) {
    const radMul = 1 + scatter * fx.rand.range(-0.45, 0.45);
    sumMul += radMul;
    plates.push({
      baseAng: phase + (i / N) * TAU + scatter * fx.rand.range(-0.6, 0.6),
      radMul,
      yBias: fx.rand.range(-0.5, 0.5) * radius * scatter,
      phase: fx.rand.next() * TAU,
      rot0: fx.rand.angle(),
      sizeMul: 0.84 + 0.26 * fx.rand.next(),
      seed: fx.rand.next(),
      facet: 0.2 + 0.6 * fx.rand.next(),
    });
  }
  const meanMul = sumMul / N;
  const wakeSpan = R * 1.32 + S * 0.8 + 0.26 * k;
  const orbitFrac = Math.min(0.82, (R * meanMul) / wakeSpan);

  const plateClose = {
    size: keys([0, 1], [0.12, 1.02], [0.55, 0.55], [0.74, 0]),
    alpha: soft ? keys([0, 1], [0.45, 1], [0.74, 0]) : 1,
  };
  const wakeClose = {
    size: keys([0, 1], [0.1, 1.02], [0.5, 0.3], [0.64, 0]),
    alpha: soft ? keys([0, 1], [0.25, 1], [0.64, 0]) : 1,
  };
  const particleClose = { size: keys([0, 1], [0.32, 0]) };

  // ---- 1. Broken water wake: fragmented ripple rings and inner swirl arcs that turn with the ring of floes.
  if (wake > 0) {
    fx.shape(floeReverseWake, {
      name: 'wake',
      size: wakeSpan,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.7 : 0.2,
      close: wakeClose,
      p: {
        orbit: orbitFrac,
        squash: tilt,
        turn: (u: number) => angle(u) * 0.9 + phase * 0.2,
        phase: (u: number) => phase + angle(u) * 1.6,
        strength: wake * (calm ? 0.8 : 1),
        thick: (0.075 * k) / wakeSpan,
        arms: 3,
        seed: wakeSeed,
      },
    });
  }

  // ---- 2. Drifting ice floes: thick faceted plates that spin one way, slow down and reverse together.
  plates.forEach((sp: FloePlan, i: number) => {
    const theta = (u: number): number => sp.baseAng + angle(u);
    const orbitR = (u: number): number => R * sp.radMul * (1 + 0.04 * Math.sin(TAU * u * 2 + sp.phase));
    fx.shape(floeReversePlate, {
      name: 'floes',
      pos: (u: number) => {
        const th = theta(u);
        const rr = orbitR(u);
        const y = Math.sin(th) * rr * tilt + sp.yBias * k + bob * k * sway * Math.sin(TAU * u + sp.phase);
        return [Math.cos(th) * rr, y];
      },
      size: S * sp.sizeMul,
      rot: (u: number) => sp.rot0 + angle(u) * 1.55 + 0.1 * sway * Math.sin(TAU * u + sp.phase),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.35 : 0.12,
      close: plateClose,
      p: {
        seed: sp.seed,
        thick: 0.17,
        glint: (u: number) => 0.85 * Math.sin(TAU * u + sp.phase),
        crack: 1,
        facet: sp.facet,
      },
    });
    // A brighter inner glint plate on alternate floes keeps facets lively without adding a part.
    if (i === 0 && soft) {
      fx.light({
        name: 'floes',
        color: 'accent',
        intensity: (u: number) => 0.55 + 0.25 * swing(u),
        radius: R * 2.4 + S,
        close: { alpha: keys([0, 1], [0.35, 0]) },
      });
    }
  });

  // ---- 3. Shed ice chips: small angular shards breaking off the floes and drifting outward.
  if (chips > 0) {
    fx.sprites({
      name: 'chips',
      sprite: 'shard',
      rate: chips * (calm ? 0.45 : 1) * fx.intensity,
      life: [0.55, 1.05],
      from: { shape: 'ring', r: R * 0.98 },
      speed: calm ? [0.16, 0.42] : [0.3, 0.9],
      drag: 1.7,
      gravity: 0.9,
      size: [0.05, 0.095],
      aspect: [1.4, 2.5],
      rot: [0, TAU],
      spin: calm ? 0 : [-4.5, 4.5],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.72, 0.78], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.08, 1], [0.7, 0.85], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.8,
      close: particleClose,
    });
  }

  // ---- 4. Frost motes and sparkle flares: cold dust and twinkling glints on the water around the floes.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: (6 + N * 1.1) * (calm ? 0.4 : 1) * fx.intensity,
    life: [0.5, 1.0],
    from: { shape: 'box', w: R * 1.85, h: Math.max(0.4, R * 1.45 * tilt) },
    speed: calm ? [0.08, 0.2] : [0.12, 0.36],
    gravity: 0.5,
    drag: 1.8,
    size: [0.05, 0.085],
    sizeOver: keys([0, 0.25], [0.22, 1], [1, 0.2]),
    alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.65, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 1,
    close: particleClose,
  });
  fx.sprites({
    name: 'motes',
    sprite: 'flare',
    rate: (2.5 + N * 0.55) * (calm ? 0.4 : 1) * fx.intensity,
    life: [0.3, 0.6],
    from: { shape: 'box', w: R * 1.75, h: Math.max(0.35, R * 1.35 * tilt) },
    speed: [0.04, 0.16],
    gravity: 0.35,
    drag: 2.4,
    size: [0.07, 0.12],
    sizeOver: keys([0, 0.22], [0.35, 1], [0.76, 0.55], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
    color: ['core', 'accent'],
    glow: 1,
    close: particleClose,
  });

  // ---- Sound: cold wind under the turn, and a soft chime as the floes reach the reversal.
  fx.sound('wind', { loop: true, volume: 0.26, pitch: 1.1 });
  fx.sound('chime', { at: PERIOD * 0.5, volume: 0.3, pitch: 1.45 });
}

export default defineEffect({
  id: 'ice.floe-reverse-spin',
  title: 'Ice floe reverse spin',
  category: 'ice',
  use: 'Place over water around a frozen or warded target: broken ice floes drift in a ring, spin one way, slow to a stop and turn back the other way.',
  find: {
    en: ['ice floe reverses rotation', 'spinning ice floes reversing', 'ice plates slow and turn back', 'floating ice ring reversing spin', 'drifting ice floe whirl'],
    zh: ['浮冰反转旋转', '冰块减速反向旋转', '浮冰逆转', '冰盘旋转反向'],
  },
  events: ['debuff.freeze', 'buff.defense'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 2.45,
  extentMax: 3.5,
  elemental: true,
  kind: 'orbit',
  objects: [],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of ice floes drifting round the ring; rounded to a whole number.' },
    radius: { default: 1.2, min: 0.85, max: 1.65, about: 'Radius of the ring the floes drift around in units.' },
    size: { default: 0.68, min: 0.46, max: 0.86, about: 'Half-size of each ice floe in units.' },
    turn: { default: 1, min: 0.5, max: 2.5, about: 'Full turns the floes and ring sweep in each direction before slowing to reverse.' },
    tilt: { default: 0.72, min: 0.35, max: 1, about: 'Flatness of the ring: 0.35 is a steep edge-on ellipse, 1 is a round top-down ring.' },
    scatter: { default: 0.25, min: 0, max: 0.6, about: 'How loosely the floes scatter off an even ring; 0 for a perfectly even ring.' },
    wake: { default: 1, min: 0, max: 1.5, about: 'Strength of the swirling water ripples around the floes; 0 for none.' },
    chips: { default: 14, min: 0, max: 30, about: 'Ice chips shed from the floes per second; 0 for none.' },
    bob: { default: 0.06, min: 0.015, max: 0.14, about: 'How far each floe bobs up and down on the swell, in units.' },
  },
  variants: {
    glacier: {
      about: 'Six broad pale-blue floes turn slowly in a wide ring with heavy ripple wakes.',
      colors: ['#9be7ff', '#1b3f8b', '#e9fbff'],
      speed: 0.75,
      params: { count: 6, radius: 1.45, size: 0.8, turn: 0.75, tilt: 0.85, scatter: 0.18, wake: 1.25, chips: 22, bob: 0.05 },
    },
    mini: {
      about: 'A tight three-floe ring for a small target, with a quiet wake and few chips.',
      speed: 1.1,
      volume: 0.7,
      params: { count: 3, radius: 0.85, size: 0.52, turn: 1.5, tilt: 0.8, scatter: 0.12, wake: 0.85, chips: 6, bob: 0.04 },
    },
    slow: {
      about: 'A long heavy reversal of four large deep-blue floes with thick ripple rings and almost no chips.',
      colors: ['#5cb8ff', '#12306e', '#cdefff'],
      speed: 0.6,
      params: { count: 4, radius: 1.35, size: 0.84, turn: 1.4, tilt: 0.55, scatter: 0.32, wake: 1.4, chips: 4, bob: 0.09 },
    },
    brisk: {
      about: 'A fast, tightly scattered pinwheel of six small floes throwing plenty of ice chips.',
      colors: ['#b8f4ff', '#2a6fb0', '#ffffff'],
      speed: 1.3,
      params: { count: 6, radius: 1.05, size: 0.58, turn: 2.2, tilt: 0.92, scatter: 0.42, wake: 0.95, chips: 30, bob: 0.08 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
