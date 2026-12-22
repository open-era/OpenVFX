import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { metalBowl, metalFroth, metalSpill } from '../../shapes/metallic-froth-spill.ts';

type Params = 'width' | 'mound' | 'reach' | 'froth' | 'sheen' | 'surge' | 'sway' | 'beads' | 'glints';

export default defineEffect({
  id: 'liquid.metallic-froth-spill',
  title: 'Metallic froth spilling over a bowl',
  category: 'liquid',
  use: 'Place on a bowl of frothing brew as shiny silver foam heaps over the rim and pours down the front.',
  find: {
    en: ['metallic froth spilling over bowl', 'silver foam overflowing a bowl', 'chrome suds spilling over rim', 'shiny froth pouring over bowl', 'metal lather spill'],
    zh: ['金属泡沫溢出碗', '银色泡沫漫过碗沿', '金属光泽泡沫溢出', '碗边溢出的银色泡泡', '闪亮泡沫从碗中溢出'],
  },
  events: ['spell.cast', 'water.splash'],
  timing: 'once',
  duration: 2.2,
  extent: 1.28,
  extentMax: 1.5,
  center: [0, -0.24],
  kind: 'bubbles',
  objects: ['bowl'],
  params: {
    width: { default: 1.12, min: 0.88, max: 1.3, about: 'Half-width of the bowl rim and the froth heap on it.' },
    mound: { default: 0.4, min: 0.26, max: 0.55, about: 'Height of the froth heap above the rim.' },
    reach: { default: 0.95, min: 0.55, max: 1.25, about: 'How far the longest rope of froth hangs below the lip.' },
    froth: { default: 0.2, min: 0.16, max: 0.26, about: 'Radius of one chrome bubble in the froth.' },
    sheen: { default: 1, min: 0.35, max: 1.75, about: 'Strength of the bright reflections and glints on the metal.' },
    surge: { default: 0.72, min: 0.42, max: 1.05, about: 'Seconds the froth takes to push over the rim and run down.' },
    sway: { default: 0.14, min: 0.05, max: 0.28, about: 'Sideways curl of the hanging ropes and the heap.' },
    beads: { default: 16, min: 6, max: 26, about: 'Loose bubbles shed from the lip and dripping front.' },
    glints: { default: 12, min: 4, max: 22, about: 'Metallic sparkles flashing across the froth and the pour.' },
  },
  variants: {
    chrome: { about: 'Cool mirror-silver froth with a tall heap and sharp, hard glints.', colors: ['#f0faff', '#63819f', '#bfe9ff', '#ffffff'],
      params: { sheen: 1.55, froth: 0.19, mound: 0.5 } },
    goldFoam: { about: 'Warm golden lather pours over a broad bowl with plenty of loose beads.', colors: ['#ffd66b', '#8f4c16', '#ffefb0', '#fffbe8'],
      params: { sheen: 1.35, froth: 0.25, reach: 1.15, beads: 22 }, speed: 1.1 },
    slowDrip: { about: 'A thick, slow pour creeps over the lip with one long heavy drip and few sparkles.', params: { surge: 1, reach: 1.22, froth: 0.26, beads: 8, glints: 6, mound: 0.36 }, speed: 0.78 },
    roseCup: { about: 'A small rose-tinted cup heaped high with fine sparkling froth and a short drip.', colors: ['#ffb7d5', '#8e3a66', '#ffe2ef', '#fff7fb'],
      params: { width: 0.9, mound: 0.52, reach: 0.62, froth: 0.18, beads: 24, glints: 20 }, speed: 1.12 },
    meniscusCreep: { about: 'A thin silver film creeps slowly over a small cup lip with a shallow, short spill and few bubbles.', colors: ['#f6fbff', '#6b8299', '#d4ecf9', '#ffffff'],
      params: { width: 0.9, mound: 0.26, reach: 0.58, froth: 0.16, sheen: 1.3, surge: 1.05, sway: 0.06, beads: 6, glints: 4 }, speed: 0.7 },
  },
  build(fx) {
    const { width, mound, reach, froth, sheen, surge, sway, beads, glints } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const calm = fx.reduced ? 0.55 : 1;
    const phase = fx.rand.range(0, Math.PI * 2);
    const W = width * k;
    const fr = froth * k;
    const moundH = mound * k;
    const reachL = reach * k;
    const swayW = sway * k;
    const rimY = 0.1 * k;
    const H = 0.82 * W;
    const bowlY = rimY - 0.4 * H;

    const appear = (u: number): number => ease.outCubic(clamp01(u / 0.2));
    const vanish = (u: number): number => 1 - ease.inOut(clamp01((u - 0.76) / 0.2));
    const env = (u: number): number => appear(u) * vanish(u);
    const lipAt = (x: number): number => {
      const t = Math.min(1, Math.abs(x) / (0.94 * W));
      return rimY - 0.24 * H * Math.sqrt(Math.max(0, 1 - t * t));
    };

    // Polished bowl under the froth; the bowl is the named object part.
    fx.shape(metalBowl, {
      name: 'bowl', dur: D, pos: u => [0, bowlY * env(u)],
      size: [u => W * env(u), u => H * env(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { sheen },
    });

    // Heap of packed chrome bubbles in three arching rows, back to front.
    const rows = [
      { span: 0.3, lift: 1, cell: 1.0, base: 0.02, delay: 0.0, ph: 0.0 },
      { span: 0.42, lift: 0.5, cell: 0.96, base: 0.015, delay: 0.05, ph: 1.7 },
      { span: 0.48, lift: 0.14, cell: 0.9, base: 0.0, delay: 0.1, ph: 3.1 },
    ];
    for (const row of rows) {
      const span = row.span * W;
      const lift = row.lift * moundH;
      const cell = row.cell * fr;
      const swayAmp = swayW * 0.35;
      fx.shape(metalFroth, {
        name: 'froth', dur: D, pos: u => [0, (rimY + row.base * k + 0.5 * lift) * env(u)],
        size: [u => (span + 1.8 * cell + 0.05) * env(u), u => (0.5 * lift + 1.8 * cell + 0.35 * swayW + 0.05) * env(u)],
        color: 'core', color2: 'accent', color3: 'primary', glow: 0,
        p: {
          span: u => span * env(u),
          lift: u => lift * env(u),
          cell: u => cell * env(u),
          sway: u => swayAmp * env(u),
          phase: u => phase + row.ph + 2.6 * calm * u,
          sheen,
          swell: u => ease.outCubic(clamp01((u * D - 0.03 - row.delay) / 0.36)),
        },
      });
    }

    // Three hanging ropes of froth pouring over the front lip at different lengths.
    const ropes = [
      { xf: -0.46, len: 0.72, thick: 1.05, delay: 0.12, ph: 2.4 },
      { xf: 0.2, len: 0.6, thick: 0.95, delay: 0.08, ph: 4.5 },
      { xf: -0.14, len: 1, thick: 1.05, delay: 0, ph: 0.3 },
    ];
    for (const rope of ropes) {
      const x = rope.xf * W;
      const len = reachL * rope.len;
      const cell = fr * rope.thick;
      const swayAmp = swayW * (0.55 + 0.45 * rope.len);
      const lipY = lipAt(x);
      fx.shape(metalSpill, {
        name: 'spill', dur: D,
        pos: u => [x * env(u), (lipY - 0.5 * len) * env(u)],
        size: [u => (swayAmp + 1.8 * cell + 0.05) * env(u), u => (0.5 * len + 1.8 * cell + 0.05) * env(u)],
        color: 'core', color2: 'accent', color3: 'primary', glow: 0,
        p: {
          reach: u => len * env(u),
          cell: u => cell * env(u),
          sway: u => swayAmp * env(u),
          phase: u => phase + rope.ph + 2.2 * calm * u,
          sheen,
          front: u => ease.outCubic(clamp01((u * D - 0.14 - rope.delay) / surge)),
        },
      });
    }

    // Loose bubbles shed from the lip and dripping front, falling under gravity.
    const beadCount = Math.max(1, Math.round(beads * fx.intensity));
    fx.sprites({
      name: 'bubbles', sprite: 'mote', at: 0.34, count: beadCount, emit: 0.86,
      from: { shape: 'line', from: [-0.68 * W, lipAt(-0.68 * W) + 0.02], to: [0.68 * W, lipAt(0.68 * W) + 0.02] },
      dir: -Math.PI / 2, spread: 1.15, speed: [0.14 * k, 0.8 * k], gravity: 5.4, drag: 0.55,
      life: [0.32, 0.58], size: [0.05 * k, 0.115 * k], aspect: [1, 1.2],
      sizeOver: keys([0, 0], [0.14, 1], [0.72, 0.92], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.28,
    });

    // Bright metallic glints on the heap and along the pour.
    const glintTotal = Math.max(2, Math.round(glints * fx.intensity));
    const gTop = Math.max(1, Math.round(glintTotal * 0.55));
    const gLow = Math.max(1, glintTotal - gTop);
    const glintLife = [0.16, 0.3] as const;
    const twinkle = keys([0, 0], [0.26, 1], [0.5, 0.55], [0.74, 0.92], [1, 0]);
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.24, count: gTop, emit: 1,
      from: { shape: 'line', from: [-0.74 * W, rimY + 0.15 * moundH], to: [0.74 * W, rimY + 0.55 * moundH] },
      dir: 0, spread: Math.PI * 2, speed: [0.02 * k, 0.22 * k], gravity: 0, drag: 1.6,
      life: glintLife, size: [0.045 * k, 0.105 * k], aspect: 1, sizeOver: twinkle,
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.34, count: gLow, emit: 0.86,
      from: { shape: 'box', w: 1.35 * W, h: 0.78 * k, at: [0, -0.4 * k] },
      dir: 0, spread: Math.PI * 2, speed: [0.02 * k, 0.2 * k], gravity: 0, drag: 1.6,
      life: glintLife, size: [0.04 * k, 0.095 * k], aspect: 1, sizeOver: twinkle,
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    fx.sound('bubble', { at: 0.14, volume: 0.42, pitch: 0.86 });
    fx.sound('drip', { at: 0.3 + surge * 0.5, volume: 0.36, pitch: 1.08 });
    fx.sound('shimmer', { at: 0.48, volume: 0.22, pitch: 1.25 });
  },
});
