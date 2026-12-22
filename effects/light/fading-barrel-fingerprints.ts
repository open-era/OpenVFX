import { defineEffect, keys } from '../../core/index.ts';
import { latentPrint, printCask } from '../../shapes/fading-barrel-fingerprints.ts';

export default defineEffect({
  id: 'light.fading-barrel-fingerprints',
  title: 'Fading amber fingerprints on a barrel',
  category: 'light',
  use: 'Play at the centre of a recently handled barrel to reveal warm fingertip traces that cool and disappear.',
  find: {
    en: ['fading amber fingerprints on barrel', 'glowing fingertip marks', 'vanishing fingerprints', 'latent prints on a wooden cask', 'warm touch residue'],
    zh: ['木桶上渐隐的琥珀色指纹', '指尖余温', '发光指纹', '消失的指印', '木桶上的痕迹'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.6, extent: 2.05, extentMax: 2.55,
  kind: 'creep', objects: ['barrel'],
  params: {
    radius: { default: 2, min: 1.45, max: 2.5, about: 'Scale of the barrel and its surface marks in units.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of separate fingertip impressions.' },
    pad: { default: 0.31, min: 0.23, max: 0.36, about: 'Half height of a fingertip relative to the barrel radius.' },
    spread: { default: 0.92, min: 0.75, max: 1.06, about: 'Span of the grip across the bowed staves.' },
    ridges: { default: 4.25, min: 3.25, max: 6.5, about: 'Density of the fine ridges on each pad.' },
    hold: { default: 0.36, min: 0.18, max: 0.54, about: 'Fraction of the impression lifetime before it starts cooling.' },
    band: { default: 0.059, min: 0.033, max: 0.085, about: 'Half width of the two riveted hoops.' },
  },
  variants: {
    fleeting: { about: 'A brief two-finger touch leaves large, widely spaced whorls.', speed: 1.65, params: { count: 2, pad: 0.36, spread: 1.02, hold: 0.2, ridges: 4 } },
    coldGrip: { about: 'Four narrow blue prints linger where a cold hand gripped the cask.', colors: ['#65dfff', '#283b68', '#8faac7'], params: { count: 4, pad: 0.24, hold: 0.53, spread: 1.05 }, speed: 0.8 },
    evidence: { about: 'Show only the amber marks over a prop already in the scene.', objects: false, params: { pad: 0.34, ridges: 6.5, hold: 0.49 } },
    rakingLight: {
      about: 'A pale cool raking sidelight picks out four finely ridged thumbprints held long across the dark cask.',
      colors: { primary: '#dfeaff', secondary: '#2a2014', accent: '#b9cde8', core: '#ffffff', gold: '#eef6ff' },
      glow: 0.25, speed: 0.8,
      params: { count: 4, pad: 0.35, spread: 1.04, ridges: 6.5, hold: 0.54 },
      parts: {
        warmth: { off: true },
        barrel: { colors: { primary: '#8a6a3a', secondary: '#24180d', accent: '#e2cda0' }, brightness: 1.15 },
        firstPrint: { colors: { primary: '#f2f8ff', gold: '#f2f8ff', accent: '#a9c0de', core: '#ffffff' } },
        followingPrints: { colors: { primary: '#dfeaff', gold: '#dfeaff', accent: '#9cb4d2', core: '#f6fbff' } },
      },
    },
  },
  build(fx) {
    const { radius, count, pad, spread, ridges, hold, band } = fx.p as Record<'radius' | 'count' | 'pad' | 'spread' | 'ridges' | 'hold' | 'band', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const n = Math.round(count);
    const wAt = (yy: number) => 0.84 - 0.155 * yy * yy;
    const appear = keys([0, 0], [0.066, 1], [0.72, 1], [0.95, 0]);
    const caskAlpha = flat ? keys([0, 1], [0.92, 1], [0.96, 0]) : appear;
    // Keep the stave card camera-facing with zero extra draw items; the fingerprints wrap in 3D across its bowed front.
    fx.shape(printCask, {
      name: 'barrel', pos: [0, 0, 0], facing: 'camera', size, dur: 2.6, glow: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: caskAlpha,
      p: { band, show: flat ? keys([0, 0], [0.066, 1], [0.72, 1], [0.923, 0]) : 1 },
    });
    const tilt = fx.rand.range(-0.13, 0.13);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const x = t * spread * (n === 2 ? 0.72 : n === 4 ? 1.18 : 1);
      const y = 0.02 - 0.48*t*t + tilt*x + fx.rand.range(-0.035, 0.035);
      const w = wAt(y);
      const nx = Math.max(-0.92, Math.min(0.92, x / w));
      const arch = Math.sqrt(Math.max(0.08, 1 - nx * nx));
      const fxNorm = nx * 0.52;
      const fzNorm = Math.sqrt(Math.max(0.08, 1 - fxNorm * fxNorm));
      const z = arch * w * 0.42 * size;
      const pos: [number, number, number] = [x * size, y * size, z];
      const warmthPos: [number, number, number] = [x * size, y * size, z - 0.014 * size];
      const facing: [number, number, number] = [fxNorm, 0, fzNorm];
      const rot = tilt - t*0.61 + fx.rand.range(-0.13, 0.13);
      const r = size * pad * (1 - Math.abs(t)*0.26) * (n === 4 ? 0.83 : 1);
      const at = 0.075 + 0.065*i;
      const dur = 1.82 + 0.22*(t+0.5);
      const phase = fx.rand.range(0, 6);
      const lean = fx.rand.range(-0.34, 0.34);
      const pressure = keys([0, 0], [0.09, 1], [hold, 1], [0.84, 0.36], [0.98, 0]);
      const name = i === 0 ? 'firstPrint' : 'followingPrints';
      const gold = fx.recoloured(name) ? (i === 0 && !fx.recoloured(name, true) ? 'secondary' : 'primary') : 'gold';
      if (!flat) {
        fx.shape(latentPrint, {
          name: 'warmth', pos: warmthPos, facing, rot, size: r*1.23, at, dur: dur*0.81, glow: 0.8,
          color: fx.recoloured('warmth') ? 'primary' : 'gold', color2: 'secondary',
          alpha: keys([0, 0], [0.12, 0.6], [0.44, 0.29], [1, 0]),
          p: { heat: 1, phase, pressure },
        });
      }
      fx.shape(latentPrint, {
        name, pos, facing, rot, size: r, at, dur, glow: 0.25,
        color: gold, color2: 'core', color3: 'accent',
        alpha: flat ? keys([0, 1], [0.93, 1], [1, 0]) : keys([0, 0], [0.1, 1], [hold, 1], [0.78, 0.38], [1, 0]),
        p: { phase, lean, ridges, pressure },
      });
    }
    fx.sound('hit', { at: 0.08, volume: 0.16, pitch: 0.91 });
  },
});
