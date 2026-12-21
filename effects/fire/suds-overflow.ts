import { clamp01, defineEffect, ease, keys, materialShape } from '../../core/index.ts';
import { suds, wick } from '../../shapes/suds-overflow.ts';

export default defineEffect({
  id: 'fire.suds-overflow', title: 'Flaming soap foam spilling over', category: 'fire',
  use: 'Place at the lip of a basin when the suds catch fire and foam pours over the front.',
  find: {
    en: ['flaming soap foam spilling over', 'burning suds overflowing', 'soap bubbles on fire', 'foaming cauldron boiling over', 'blazing lather spill'],
    zh: ['燃烧的肥皂泡沫溢出', '着火的泡泡', '火焰泡沫', '泡沫翻滚溢出', '药锅沸腾'],
  },
  events: ['water.splash', 'spell.cast'], kind: 'bubbles', objects: ['rim'], elemental: true,
  timing: 'once', duration: 2.2, extent: 2.1, extentMax: 2.85, center: [0, 0.14],
  params: {
    span: { default: 1.16, min: 0.85, max: 1.48, about: 'Half the width of the foaming lip.' },
    cell: { default: 0.26, min: 0.2, max: 0.34, about: 'Radius of a large soap bubble in the crest.' },
    spill: { default: 1.4, min: 0.78, max: 1.96, about: 'Reach of the longest rope of suds below the rim.' },
    surge: { default: 0.78, min: 0.45, max: 1.17, about: 'Seconds for the overflow to reach its full length.' },
    height: { default: 1.42, min: 0.95, max: 1.96, about: 'Height of the central tongue of fire above the foam.' },
    curl: { default: 0.93, min: 0.28, max: 1.55, about: 'Sideways curl of the flames and the wet strands.' },
    count: { default: 23, min: 9, max: 40, about: 'Loose soap beads shed from the lip as the foam pours over.' },
  },
  variants: {
    witchBrew: { about: 'Violet fire licks a slow, deep spill of mint froth.', colors: ['#9effcc', '#14736e', '#37ecac', '#efffff'],
      parts: { flames: { colors: ['#d167ff', '#7720cd', '#ffb0fc', '#fff4d2'] } }, params: { spill: 1.9, surge: 1.1, cell: 0.32 } },
    flashBoil: { about: 'A narrow rush of sparks and tall fire races over fine bubbles.',
      params: { span: 0.91, height: 1.94, cell: 0.21, surge: 0.47, curl: 1.47, count: 37 }, speed: 1.3 },
    simmer: { about: 'Low flames creep along a wide bank with only a short dribble.',
      params: { span: 1.44, height: 0.97, spill: 0.81, curl: 0.37, count: 10 }, speed: 0.81 },
    edgePush: { about: 'Small clear bubbles tumble off a curved lip as a low bank of suds presses forward.',
      colors: ['#63cce6', '#266483', '#a3f6ff', '#f4ffff'], scale: 0.8, speed: 1.24, density: 1.6,
      parts: { flames: { off: true }, cinders: { off: true }, lather: { size: 0.83 },
        overflow: { off: true }, beads: { size: 2.65, colors: ['#43add4', '#286685', '#69e6ff', '#edffff'] } },
      params: { span: 1.34, cell: 0.2, spill: 1.7, surge: 0.5, count: 39 } },
    glowingCoals: {
      about: 'A heap of glowing coals spills slowly over a dark rim, shedding hot lumps and sparks.',
      colors: ['#b33212', '#2e0d08', '#ff6a1a', '#ffdf7a'],
      glow: 0.72, speed: 0.88,
      parts: {
        flames: { off: true },
        lather: { colors: ['#b33212', '#2e0d08', '#ff6a1a', '#ffdf7a'] },
        overflow: { colors: ['#b33212', '#2e0d08', '#ff6a1a', '#ffdf7a'] },
        rim: { colors: ['#7a3c1e', '#24110c', '#e0702a'] },
        beads: { sprite: 'disc', size: 2.1, colors: ['#c2340e', '#ff8a2a', '#ffe9a0'], glow: 0.9 },
        cinders: { colors: ['#ff8a2a', '#c2340e', '#fff2b0'], glow: 1.05, density: 1.3 },
      },
      params: { span: 1.25, cell: 0.34, spill: 1.85, surge: 0.95, curl: 0.55, count: 40 },
    },
  },
  build(fx) {
    const { span, cell, spill, surge, height, curl, count } = fx.p as Record<
      'span' | 'cell' | 'spill' | 'surge' | 'height' | 'curl' | 'count', number>;
    const calm = fx.reduced ? 0.38 : 1;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const bank = keys([0, 0], [0.14, 0.86], [0.28, 1], [0.72, 1], [0.85, 0.75], [1, 0]);
    const burn = keys([0, 0], [0.13, 0.88], [0.24, 1], [0.66, 0.95], [0.8, 0.73], [1, 0]);
    // Keep each flame rooted behind the rising bank as it flares and goes out.
    for (const n of [0, -1, 1, -2, 2]) {
      const x = n * span * 0.4;
      const h = height * (1 - Math.abs(n) * 0.17) * fx.rand.range(0.88, 1.04);
      const tongue = (u: number) => burn(u) * (1 + 0.09 * calm * Math.sin(19 * u + phase + n * 2.2));
      fx.shape(wick, { name: 'flames', at: 0.08 + Math.abs(n) * 0.088, dur: 1.69 - Math.abs(n) * 0.1,
        pos: u => [k * x, k * (cell * (1.18 - 0.35 * Math.abs(n)) + h * 0.54 * tongue(u))],
        size: [u => k * span * 0.69 * tongue(u), u => k * h * 0.68 * tongue(u)],
        ...materialShape('fire'), glow: 0.44, p: { width: u => 0.32 + 0.16 * burn(u), speed: calm * (1.3 + 0.13 * n), sway: 0.78 * calm * curl } });
    }
    for (let row = 2; row >= 0; row--) {
      const reach = span * (1 - row * 0.19);
      const r = cell * (1 - 0.074 * row);
      const swell = (u: number) => k * bank(u);
      fx.shape(suds, { name: 'lather', at: row * 0.037, dur: 1.96 - row * 0.07,
        pos: u => [0.1 * span * Math.sin(phase + row) * swell(u), (0.36 + row * 0.82) * cell * swell(u)],
        size: [u => (reach + 1.65 * r) * swell(u), u => r * 1.65 * swell(u)],
        color: 'core', color2: row === 1 ? 'accent' : 'primary', color3: 'secondary',
        p: { reach, cell: r, phase: u => phase + 2.1 * row + u * 9 * calm, sway: r * 0.32 } });
    }
    // A shallow curved lip sits between the foam in the basin and the spill on its near side.
    for (const trim of [false, true]) {
      fx.ribbon({ name: 'rim', dur: 2.04, segments: 32,
        path: (s, u) => [k * (2 * s - 1) * (span + cell * 1.3) * bank(u),
          k * (0.12 * (2 * s - 1) ** 2 - 0.15 + (trim ? 0.07 : 0)) * bank(u)],
        width: u => k * bank(u) * cell * (trim ? 0.18 : 0.83), taper: s => Math.min(1, 24 * s, 24 * (1 - s)),
        color: trim ? 'accent' : ['secondary', 'primary', 'secondary'] });
    }
    for (const [side, length, thickness, delay] of [[-0.55, 1, 0.97, 0.23], [0.69, 0.7, 0.8, 0.37], [0.04, 0.44, 0.68, 0.49]] as const) {
      const reach = 0.5 * spill * length * (fx.reduced ? 0.74 : 1);
      const r = cell * thickness;
      const dur = 1.85 + 0.23 * length - delay;
      const x = side * span + fx.rand.range(-0.07, 0.07);
      const flow = (u: number) => ease.smooth(clamp01(u * dur / (surge * (0.52 + 0.48 * length))));
      const bead = (u: number) => k * Math.min(1, 10 * u, (1 - u) * 4.7);
      fx.shape(suds, { name: 'overflow', at: delay, dur,
        pos: u => [x * k, -reach * k * (1 + ease.smooth(clamp01(4.7 * (u - 1) + 1)) - Math.max(0, 1 - 10 * u))],
        size: [u => 2.12 * r * bead(u), u => (reach + 1.65 * r) * bead(u)],
        color: 'core', color2: 'accent', color3: 'primary',
        p: { reach, cell: r, phase: u => phase + 7 * side + 7 * u * calm, sway: (0.28 + 0.15 * side) * curl * r, down: 1, front: flow } });
      fx.sprites({ name: 'beads', sprite: 'ring', at: delay + 0.3 * surge, count: count * thickness * 0.43 * fx.intensity,
        emit: 0.68, life: [0.32, 0.55], from: { shape: 'disc', r: r * 0.8, at: [x * k, -0.13 * k] },
        gravity: 6.8 * spill * calm, speed: [0.08, 0.54], drag: 0.85, size: [0.21 * r, 0.48 * r],
        sizeOver: keys([0, 0], [0.15, 1], [0.61, 0.96], [1, 0]), color: ['core', 'accent', 'primary'] });
    }
    fx.sprites({ name: 'cinders', at: 0.26, count: 1.4 * count * fx.intensity, emit: 1.02, life: [0.26, 0.58],
      from: { shape: 'line', from: [-span * k, cell * k], to: [span * k, cell * k] },
      sprite: 'spark', size: [0.04, 0.078], aspect: [1.2, 2.3], speed: [0.35, 1.2], dir: 1.57, spread: 1.85,
      gravity: -5.9 * height * calm, drag: 1.2, sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.68 });
    fx.sound('pop', { at: 0.09, volume: 0.48, pitch: 0.76 });
    fx.sound('pop', { at: 0.23 + surge * 0.48, volume: 0.35, pitch: 1.18 });
    fx.sound('pop', { at: 0.38 + surge, volume: 0.24, pitch: 1.56 });
  },
});
