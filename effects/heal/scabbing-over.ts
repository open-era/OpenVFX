import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { healedSkin, scabCrust, scabWound } from '../../shapes/scabbing-over.ts';

const duration = 2.8;
const aspect = 0.72;

/**
 * Raised scab plate: a ragged, lumpy crust slab lying in ground space (right, away, up), built once per play from
 * the seed so two plays never wear the same crust. Local units: the gash runs along right.
 */
function crustSolid(rng: { range(a: number, b: number): number }) {
  const n = 36;
  const ph = [rng.range(0, TAU), rng.range(0, TAU), rng.range(0, TAU), rng.range(0, TAU)];
  const xs: number[] = [];
  const ys: number[] = [];
  const hs: number[] = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * TAU;
    const c = Math.cos(th), si = Math.sin(th);
    const base = 1 / Math.sqrt(c * c + (si / 0.78) * (si / 0.78));
    const mod = 1 + 0.09 * Math.sin(2 * th + ph[0]!) + 0.07 * Math.sin(3 * th + ph[1]!)
      + 0.06 * Math.sin(5 * th + ph[2]!) + 0.04 * Math.sin(8 * th + ph[3]!);
    xs.push(c * base * mod);
    ys.push(si * base * mod);
    hs.push(0.55 + 0.38 * (0.5 + 0.5 * Math.sin(4 * th + ph[3]!)) * (0.55 + 0.45 * Math.sin(7 * th + ph[0]!)));
  }
  const thick = 0.13;
  const positions: number[] = [0, 0, thick * 1.02];
  for (let i = 0; i < n; i++) positions.push(xs[i]! * 0.8, ys[i]! * 0.8, thick * hs[i]!);
  for (let i = 0; i < n; i++) positions.push(xs[i]!, ys[i]!, 0);
  const indices: number[] = [];
  const top = (i: number) => 1 + (i % n);
  const base = (i: number) => 1 + n + (i % n);
  for (let i = 0; i < n; i++) {
    const t0 = top(i), t1 = top(i + 1), b0 = base(i), b1 = base(i + 1);
    indices.push(0, t0, t1, t0, b0, b1, t0, b1, t1);
  }
  return { kind: 'custom' as const, positions, indices };
}

export default defineEffect({
  id: 'heal.scabbing-over',
  title: 'Skin scabbing over',
  category: 'heal',
  use: 'Play over a cut on skin when it begins healing: blood clots into a scab that creeps across the gash, dries, cracks and flakes away to leave smooth new skin.',
  find: {
    en: [
      'healing skin scabbing over',
      'wound scabbing over and healing',
      'scab forming on a cut',
      'blood clotting into a scab',
      'skin healing under a scab',
      'scab flaking off healed skin',
    ],
    zh: ['伤口结痂愈合', '皮肤结痂', '伤口结痂脱落', '伤口愈合结痂', '创口结痂'],
  },
  events: ['pickup.health', 'debuff.clear'],
  timing: 'once',
  duration,
  extent: 1.8,
  extentMax: 2.4,
  kind: 'creep',
  objects: ['wound'],
  params: {
    radius: { default: 1.75, min: 1.25, max: 2.35, about: 'Half-width of the wound patch in units; the whole scab scales with it.' },
    length: { default: 0.56, min: 0.42, max: 0.68, about: 'Half-length of the gash along the skin in patch radii.' },
    gap: { default: 0.17, min: 0.11, max: 0.24, about: 'Half-height of the open gash at the start, in patch radii.' },
    bulge: { default: 0.46, min: 0.34, max: 0.58, about: 'How far the scab and new skin spread to either side of the gash, in patch radii.' },
    spread: { default: 1.0, min: 0.65, max: 1.35, about: 'Seconds the scab crust takes to creep across the whole wound.' },
    dry: { default: 0.8, min: 0, max: 1, about: 'How dry and matte the scab gets: 0 leaves a fresh glossy wet clot.' },
    crack: { default: 0.75, min: 0, max: 1, about: 'How deeply the crust cracks open before peeling; 0 leaves it uncracked.' },
    peel: { default: 1.05, min: 0.7, max: 1.35, about: 'Seconds the scab takes to lift away and leave new skin.' },
    chips: { default: 14, min: 6, max: 26, about: 'Number of crust flakes that lift off as the scab breaks up.' },
    motes: { default: 16, min: 6, max: 28, about: 'Number of healing motes that drift up from the closing wound.' },
    ragged: { default: 0.6, min: 0.25, max: 0.95, about: 'How ragged and lobed the advancing scab edge is.' },
  },
  variants: {
    freshClot: {
      about: 'A quick, wet dark-red clot that stays glossy and never fully dries; pick for an immediate fresh bleed stopp.',
      colors: ['#e0303c', '#6b1220', '#ff9a86', '#ffe8dc'],
      speed: 1.15,
      params: { dry: 0.12, spread: 0.7, peel: 0.8, crack: 0.25, chips: 9 },
    },
    driedScab: {
      about: 'A pale tan dried scab that creeps slowly and cracks heavily, shedding many crumbs; pick for a long-healing wound.',
      colors: ['#c98c4a', '#5c3a1c', '#f2d79a', '#fff4d6'],
      speed: 0.85,
      params: { dry: 1, crack: 1, spread: 1.2, peel: 1.3, chips: 24, bulge: 0.52, ragged: 0.8 },
    },
    swiftMend: {
      about: 'A small, tidy green-healing scab that forms and peels off fast with a burst of bright motes; pick for minor scratches.',
      colors: ['#5ff2b4', '#167a5c', '#d9ffe9', '#ffffff'],
      scale: 0.82,
      params: { radius: 1.45, bulge: 0.38, spread: 0.65, peel: 0.7, dry: 0.55, crack: 0.5, chips: 7, motes: 26 },
    },
    radiant: {
      about: 'A warm golden scab lifted by lots of glowing healing motes; pick for a blessed or magical heal.',
      colors: ['#ffb84d', '#b35a10', '#fff0b8', '#ffffff'],
      glow: 0.85,
      params: { motes: 28, peel: 1.3, dry: 0.6, spread: 0.9, crack: 0.6 },
    },
  },
  build(fx) {
    const { radius, length, gap, bulge, spread, dry: dryP, crack: crackP, peel, chips, motes, ragged } = fx.p as Record<
      'radius' | 'length' | 'gap' | 'bulge' | 'spread' | 'dry' | 'crack' | 'peel' | 'chips' | 'motes' | 'ragged', number>;
    const T = duration;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const phase = fx.rand.range(0.2, 6.0);
    const tilt = fx.rand.range(-0.12, 0.12);
    const peelStart = T - 0.14 - peel;
    const woundDur = peelStart + peel * 0.5 + 0.12;
    const dryStart = 0.16 + spread * 0.55;
    const dryEnd = Math.max(dryStart + 0.3, Math.min(peelStart + peel * 0.35, 0.16 + spread + 0.55));
    const s = (t: number) => Math.max(0, Math.min(1, t / T));
    const baseSize: [number, number] = [R, R * aspect];
    const shared = { len: length, tilt, phase, aspect };

    // 1. The open cut itself, closing under the scab and drawn away as the heal completes.
    fx.shape(scabWound, {
      name: 'wound', dur: woundDur, space: 'ground', size: baseSize,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.15,
      alpha: keys([0, 1], [0.82, 1], [0.96, 0], [1, 0]),
      p: {
        ...shared, gap, lip: 0.075,
        open: keys([0, 1], [0.1, 1], [0.55, 0.62], [0.85, 0.22], [1, 0.06]),
        seal: keys([0, 0], [0.72, 0], [1, 1]),
      },
    });

    // 2. Smooth new skin revealed under the crust as it lifts, gone cleanly before the end.
    fx.shape(healedSkin, {
      name: 'healed', dur: T, space: 'ground', size: baseSize,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.22,
      alpha: keys([0, 1], [0.88, 1], [0.96, 0], [1, 0]),
      p: {
        ...shared, bulge: bulge * 0.96,
        reveal: keys([0, 0], [s(peelStart - 0.05), 0], [s(peelStart + peel * 0.35), 0.78], [s(peelStart + peel * 0.62), 1], [1, 1]),
        shrink: keys([0, 0], [s(T - 0.55), 0], [s(T - 0.3), 0.2], [s(T - 0.08), 0.78], [1, 0.88]),
      },
    });

    // 3. The scab crust: wet clot spreading over the cut, drying, cracking and crumbling off in its islands.
    fx.shape(scabCrust, {
      name: 'scab', dur: T, space: 'ground', size: baseSize,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      alpha: keys([0, 1], [0.88, 1], [0.96, 0], [1, 0]),
      p: {
        ...shared, bulge, rag: ragged,
        front: keys([0, 0], [s(0.06), 0.04], [s(0.14 + spread * 0.35), 0.42], [s(0.14 + spread), 1], [1, 1]),
        dry: (u: number) => dryP * keys([0, 0], [s(dryStart), 0], [s(dryEnd), 1], [1, 1])(u),
        crack: (u: number) => crackP * keys(
          [0, 0], [s(Math.max(0, peelStart - peel * 0.32)), 0], [s(peelStart + peel * 0.25), 0.6],
          [s(peelStart + peel * 0.7), 1], [1, 1],
        )(u),
        lift: keys(
          [0, 0], [s(peelStart), 0], [s(peelStart + peel * 0.14), 0.06], [s(peelStart + peel * 0.55), 0.45],
          [s(peelStart + peel * 0.88), 0.86], [s(T - 0.04), 1], [1, 1],
        ),
      },
    });

    // 4. Raised three-dimensional crust slab swelling over the wound, then eroding and sinking back to the floor.
    fx.mesh({
      name: 'crust', geometry: crustSolid(fx.rand), space: 'ground', dur: T,
      size: (u: number) => R * 0.46 * keys(
        [0, 0], [s(0.1), 0], [s(0.1 + spread * 0.35), 0.35], [s(0.12 + spread), 0.98],
        [s(peelStart), 1], [s(peelStart + peel * 0.4), 0.94], [s(peelStart + peel * 0.8), 0.55], [s(T - 0.12), 0], [1, 0],
      )(u),
      erode: keys([0, 0], [s(peelStart + peel * 0.15), 0], [s(peelStart + peel * 0.6), 0.35], [s(peelStart + peel * 0.95), 1], [1, 1]),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.75, emissive: 0.14,
      variation: 0, fallback: 'none',
    });

    // 5. Crust chips lifting and tumbling off the peeling scab in space, then shrinking away.
    const flakeStart = peelStart + peel * 0.16;
    const flakeDur = Math.min(peel * 0.62, 0.66, T - 0.12 - flakeStart);
    fx.mesh({
      name: 'flakes', geometry: 'shards', space: 'ground', at: flakeStart, dur: flakeDur,
      count: Math.max(2, Math.round(chips * fx.intensity)),
      size: (u: number) => R * 0.085 * keys([0, 0], [0.1, 1], [0.66, 0.85], [0.92, 0.42], [1, 0])(u),
      pos: [0, 0, 0.06], radius: R * 0.32, variation: 0.55,
      speed: R * 0.42, lift: 2.8, gravity: 8, drag: 0.8, spin: 8,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.14, fallback: 'none',
    });

    // 6. Healing motes drifting up from the closing cut, spread through depth around the scab.
    const moteStart = peelStart * 0.86;
    const moteEmit = Math.min(0.55, Math.max(0.18, T - 0.16 - moteStart - 0.72));
    fx.sprites({
      name: 'motes', sprite: 'mote', at: moteStart, emit: moteEmit,
      count: Math.max(2, Math.round(motes * fx.intensity)),
      life: [0.42, 0.72],
      from: { shape: 'line', from: [-R * 0.52, R * 0.03], to: [R * 0.52, R * 0.03] },
      speed: [0.05, 0.34], gravity: -0.9, drag: 1.6, wobble: { amp: 0.06, freq: 2.2 },
      size: [0.045 * (R / 1.75), 0.1 * (R / 1.75)],
      sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.35]),
      color: ['core', 'accent', 'primary'], alphaOver: fade(0.14, 0.42), glow: 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.55 * R * (0.15 + 0.85 * p.u),
    });

    fx.sound('drip', { at: 0.05, pitch: 0.82, volume: 0.45 });
    fx.sound('hiss', { at: 0.35, pitch: 0.72, volume: 0.3 });
    fx.sound('click', { at: peelStart, pitch: 0.68, volume: 0.32 });
    fx.sound('sparkle', { at: peelStart + peel * 0.35, pitch: 1.08, volume: 0.42 });
    fx.sound('tick', { at: peelStart + peel * 0.5, pitch: 0.9, volume: 0.28 });
  },
});
