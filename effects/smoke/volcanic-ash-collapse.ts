import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'smoke.volcanic-ash-collapse',
  title: 'Volcanic ash column collapse',
  category: 'smoke',
  use: 'Place at a volcanic vent when the eruption column loses lift and pours back down into a ground-hugging ash surge.',
  find: {
    en: ['volcanic ash plume collapsing', 'eruption column collapse', 'pyroclastic density current', 'volcano ash cloud rolling along the ground'],
    zh: ['火山灰柱坍塌', '喷发柱崩塌', '火山碎屑流', '火山灰云贴地扩散'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 4.2, extent: 4.35, extentMax: 5.55, center: [0, 1.55],
  kind: 'vapour', objects: [],
  params: {
    height: { default: 3.75, min: 2.6, max: 4.7, about: 'Height reached by the crown above the vent.' },
    radius: { default: 1.25, min: 0.95, max: 1.55, about: 'Width of the boiling heads of ash.' },
    buckle: { default: 0.64, min: 0.12, max: 1.12, about: 'Sideways displacement as the column folds over.' },
    collapse: { default: 1.15, min: 0.8, max: 1.45, about: 'Seconds of upward thrust before the crown starts to fall.' },
    spread: { default: 3.05, min: 2.1, max: 3.9, about: 'Reach of the ground current from the vent.' },
    count: { default: 115, min: 35, max: 210, about: 'Number of coarse ash grains ejected through the column.' },
    rollers: { default: 5, min: 4, max: 6, about: 'Number of tumbling lobes along the advancing front.' },
  },
  variants: {
    caldera: { about: 'A broad, low column collapses almost immediately across a caldera floor.',
      colors: ['#94897e', '#322f33', '#eadfc7'], params: { height: 2.7, radius: 1.5, spread: 3.9, collapse: 0.84, rollers: 6 } },
    incandescent: { about: 'A tall dark jet sheds hot fragments from a glowing vent.',
      colors: ['#ab5241', '#321f29', '#ffab46'], params: { height: 4.65, radius: 1, count: 205, collapse: 1.42 } },
    flank: { about: 'A cool, lopsided avalanche folds over one flank in slow motion.',
      colors: ['#7a899a', '#263146', '#c6d6db'], speed: 0.78, params: { buckle: 1.1, spread: 2.45, count: 48, rollers: 6 } },
  },
  build(fx) {
    const { height, radius, buckle, collapse, spread, count, rollers } = fx.p as Record<
      'height' | 'radius' | 'buckle' | 'collapse' | 'spread' | 'count' | 'rollers', number>;
    const calm = fx.reduced;
    const h = height * (calm ? 0.76 : 1);
    const r = radius * Math.pow(fx.intensity, 0.2);
    const reach = spread * (calm ? 0.8 : 1);
    const lean = buckle * (fx.rand.angle() < Math.PI ? -1 : 1) * (calm ? 0.6 : 1);
    const impact = collapse + 0.93;
    const base = impact - 0.27;
    const cloud = { material: 'smoke', fallback: billow, color: 'accent', color2: 'primary', color3: 'secondary' } as const;

    // The deposit on the ground widens only when the first falling lobes touch down.
    const footprint = (u: number) => 0.54 * r + reach * ease.outCubic(unit((u * 3.95 - base) / 1.65));
    fx.shape(billow, { name: 'deposit', space: 'ground', dur: 3.95, material: 'smoke',
      size: [footprint, u => footprint(u) * 0.29], color: 'primary', color2: 'secondary', color3: 'dark',
      alpha: u => 0.68 * fade(0.04, 0.39)(u), p: { age: u => 0.16 + 0.82 * u * u, relief: 0.6 } });

    // The lower knots lose pressure first. The top overruns the neck, then drops faster
    // than it spreads, leaving a pocket of clear air above the returning mass.
    for (let i = 0; i < 5; i++) {
      const level = i / 4;
      const at = 0.16 * level;
      const dur = impact + 0.52 + 0.24 * level - at;
      const phase = fx.rand.angle();
      const width = r * (0.66 + 0.82 * level ** 2);
      const rise = (u: number) => ease.out(unit(u * dur / (collapse - at)));
      const drop = (u: number) => unit((u * dur + at - collapse + 0.29 * (1 - level)) / (0.88 + 0.1 * level));
      const swell = (u: number) => (0.3 + 0.7 * rise(u) + 0.25 * drop(u)) * fall(0.78)(u);
      fx.volume({ ...cloud, name: i < 3 ? 'column' : 'crown', at, dur,
        pos: u => {
          const d = drop(u), lift = rise(u);
          const fold = (level - 0.45) * 2 * ease.inOut(d) + level ** 2 * 0.46;
          return [lift * (lean * fold + 0.14 * r * Math.sin(phase + 3 * u)),
            0.32 * r + (h - 0.32 * r) * level * lift * (1 - d * d)];
        },
        size: [u => width * swell(u), u => (width * 0.72 + 0.16 * h) * swell(u) * (1 - 0.44 * drop(u) ** 2)],
        thickness: 0.94, density: 1.45, turbulence: 0.54, flow: u => 0.95 - 1.6 * drop(u),
        rot: u => 0.22 * Math.sin(phase + 3 * u), alpha: fade(0.085, 0.24),
        p: { age: u => 0.07 + 0.42 * u + 0.5 * u ** 5, light: 2.1 + 0.26 * Math.sin(phase), relief: 1.28 } });
    }

    // A ballistic veil exposes the change in direction before the dense head hits.
    const flight = 2 * collapse;
    fx.field({ name: 'cinders', sprite: 'shard', material: 'embers', count: count * fx.intensity,
      emit: 0.24, life: [flight * 0.56, flight * 0.91], from3d: { shape: 'sphere', r: 0.21 * r, at: [0, 0.28 * r, 0] },
      dir: Math.PI / 2, spread: 0.52, speed: [1.85 * h / collapse, 2.28 * h / collapse], gravity: 2 * h / collapse ** 2,
      flow: { strength: 0.16, scale: 0.42, z: 0.49 }, size: [0.023, 0.065], sizeOver: fall(0.51),
      spin: [-5, 5], color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fade(0.04, 0.36), glow: 0.1 });

    // The front rolls over its own leading edge. Stagger both sides instead of
    // mirroring them so a few heads break ahead of the rest of the current.
    const n = Math.round(rollers);
    for (let i = 0; i < n; i++) {
      const ray = 2 * i / (n - 1) - 1;
      const phase = fx.rand.angle();
      const at = base + 0.1 * (1 + Math.sin(phase)) + 0.1 * Math.abs(ray);
      const dur = 4.12 - at - 0.19 * (1 + Math.cos(phase));
      const width = r * (0.7 + 0.14 * Math.sin(phase)) + reach / (n - 1) * (0.9 - 0.52 * Math.abs(ray));
      const roll = (u: number) => ease.outCubic(u);
      const scale = (u: number) => width * (0.28 + 0.83 * roll(u)) * fall(0.65)(u);
      fx.volume({ ...cloud, name: 'surge', at, dur, density: 1.46, thickness: 1.1 + (1 - Math.abs(ray)) * reach / r, turbulence: 0.64, flow: 0.43,
        pos: u => [ray * reach * (0.12 + 0.88 * roll(u)) + 0.2 * lean,
          scale(u) * (0.31 + 0.11 * Math.sin(phase + TAU * u))],
        size: [scale, u => scale(u) * (0.72 + 0.15 * Math.cos(phase + 5 * u))],
        rot: u => -ray * 0.68 * roll(u), alpha: fade(0.13, 0.38),
        p: { age: u => 0.06 + 0.93 * u ** 1.7, relief: 1.4, light: u => 2.25 + ray * u } });
    }

    // Two sheets of loose ash peel away from opposite sides of the vent.
    for (const side of [-1, 1]) {
      fx.field({ name: 'outrush', at: base + 0.12, sprite: 'puff', count: (32 + 7 * n) * fx.intensity, emit: 0.34,
        from3d: { shape: 'box', w: 0.56 * r, h: 0.34 * r, d: 0.62 * reach, at: [0, 0.3 * r, 0] }, life: [0.65, 1.37],
        dir: side < 0 ? Math.PI : 0, tilt: side * 0.24, spread: 0.24,
        speed: [0.67 * reach, 1.48 * reach], drag: 1.32, gravity: -0.18,
        flow: { strength: 0.22, z: 0.23, scale: 0.37 }, size: [0.09 * r, 0.32 * r],
        sizeOver: keys([0, 0.2], [0.4, 1], [0.72, 0.89], [1, 0]), alphaOver: fade(0.12, 0.54),
        material: 'smoke', color: ['secondary', 'primary', 'accent'], spin: [-2, 2] });
    }
    fx.sound('hit', { pitch: 0.48, volume: 0.68 });
    fx.sound('hit', { at: impact, pitch: 0.33, volume: 0.86 });
    fx.feel({ at: impact, shake: 0.22 });
  },
});
