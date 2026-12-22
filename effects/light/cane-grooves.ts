import { defineEffect, keys } from '../../core/index.ts';
import { buildCaneGlintMesh, buildCaneGrooveMesh, buildCaneMesh, caneInlay } from '../../shapes/cane-grooves.ts';

export default defineEffect({
  id: 'light.cane-grooves',
  title: 'Gold pulse in carved cane grooves',
  category: 'light',
  use: 'Place at the middle of a walking cane when an enchantment sends warm light up the shaft and around the crook.',
  find: {
    en: ['cane grooves pulsing warm gold', 'enchanted walking stick', 'glowing grooves in a hooked cane', 'gold light running through carved inlay'],
    zh: ['手杖凹槽脉动金光', '发光的拐杖', '暖金色雕纹', '魔法手杖流光'],
  },
  events: ['buff.luck'],
  timing: 'loop', duration: 2, attack: 0.12, release: 0.42,
  extent: 2, extentMax: 2.4,
  kind: 'pathpulse', objects: ['cane'],
  params: {
    length: { default: 2, min: 1.45, max: 2.4, about: 'Half-size of the cane and its light in effect units.' },
    thickness: { default: 0.098, min: 0.075, max: 0.125, about: 'Shaft radius as a share of the half-size.' },
    hook: { default: 0.245, min: 0.2, max: 0.32, about: 'Bend radius of the crook relative to the half-size.' },
    leaves: { default: 6, min: 4, max: 9, about: 'Number of leaf-shaped cuts from the foot to the handle.' },
    cut: { default: 0.17, min: 0.11, max: 0.25, about: 'Width of the two engraved paths relative to the wood.' },
    travel: { default: 0.79, min: 0.12, max: 1.6, about: 'Delay from foot to handle in pulse cycles.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of golden pulses every two seconds.' },
    spill: { default: 0.82, min: 0.32, max: 1.25, about: 'Reach of the light at each crossing of the grooves.' },
  },
  variants: {
    heirloom: { about: 'A stout crook with four deep carvings that brighten almost together.', params: { leaves: 4, travel: 0.18, thickness: 0.123, hook: 0.31, beats: 1 } },
    frost: { about: 'Fine silver-blue engraving races up a slender ice cane.', colors: ['#56caff', '#243978', '#b8fbff'], params: { beats: 3, leaves: 8, thickness: 0.083, cut: 0.14 } },
    ember: { about: 'Slow copper embers kindle in broad cuts and cast wide reflections.', colors: ['#ff861d', '#a32820', '#ffe484'], params: { cut: 0.24, beats: 1, spill: 1.2, travel: 1.4 } },
  },
  build(fx) {
    const { length, thickness, hook, leaves, cut, travel, beats, spill } = fx.p as Record<
      'length' | 'thickness' | 'hook' | 'leaves' | 'cut' | 'travel' | 'beats' | 'spill', number>;
    const start = fx.rand.next() * 0.22;
    const grain = 6.28 * fx.rand.next();
    const count = fx.reduced ? 1 : Math.round(beats);
    const leafCount = Math.round(leaves);
    const p = {
      radius: thickness, bend: hook, leaves: leafCount, cut, spread: spill,
      phase: (u: number) => count * u + start, wave: travel, grain,
      power: Math.sqrt(fx.intensity), calm: fx.reduced ? 1 : 0,
    };
    const close = { size: keys([0, 1], [0.15, 0.94], [0.63, 0.12], [0.8, 0]) };
    const spec = { size: length, dur: fx.duration, close, rot: -0.32 };
    const meshBase = { dur: fx.duration, size: length, close, tilt: 0.32, variation: 0 };
    const waveAt = (u: number, mid: number) => {
      const w = 0.5 + 0.5 * Math.cos(Math.PI * 2 * (count * u + start - mid * travel));
      return fx.reduced ? 0.46 + 0.12 * w : w * w;
    };

    const caneRec = fx.recoloured('cane');
    const grooveRec = fx.recoloured('grooves');
    const glintRec = fx.recoloured('glints');

    fx.mesh({
      ...meshBase, name: 'cane', geometry: buildCaneMesh(thickness, hook, leafCount),
      color: caneRec ? 'secondary' : 'gold', color2: caneRec ? 'gold' : 'secondary', color3: caneRec ? 'accent' : 'gold',
      emissive: 0.04, rim: 0.22,
      fallback: {
        shape: caneInlay,
        spec: { ...spec, name: 'cane', p: { ...p, pass: 0, tinted: caneRec ? 1 : 0 }, glow: 0,
          color: 'secondary', color2: 'gold', color3: 'accent' },
      },
    });
    for (const band of [0, 1] as const) {
      const mid = band === 0 ? 0.34 : 0.8;
      fx.mesh({
        ...meshBase, name: 'grooves',
        geometry: buildCaneGrooveMesh(thickness, hook, leafCount, cut, grain, band),
        color: 'gold', color2: grooveRec ? 'secondary' : 'gold', color3: grooveRec ? 'accent' : 'gold',
        emissive: 0.52, rim: 0.18,
        alpha: u => 0.32 + 0.68 * waveAt(u, mid),
        fallback: {
          shape: caneInlay,
          spec: { ...spec, name: 'grooves', p: { ...p, pass: 1, band, tinted: grooveRec ? 1 : 0 }, glow: 0.12,
            color: 'gold', color2: 'secondary', color3: 'accent' },
        },
      });
    }
    for (const band of [0, 1] as const) {
      const mid = band === 0 ? 0.34 : 0.8;
      fx.mesh({
        ...meshBase, name: 'glints',
        geometry: buildCaneGlintMesh(thickness, hook, leafCount, spill, grain, band),
        color: glintRec ? 'accent' : 'gold', color2: 'gold', color3: 'gold',
        emissive: 0.82, rim: 0.22,
        alpha: u => Math.min(1, 0.18 + 0.82 * Math.pow(waveAt(u, mid), 1.4)),
        fallback: {
          shape: caneInlay,
          spec: { ...spec, name: 'glints', p: { ...p, pass: 2, band, tinted: glintRec ? 1 : 0 }, glow: 0.62,
            color: 'accent', color2: 'gold' },
        },
      });
    }
    fx.sound('hum', { loop: true, volume: 0.12, pitch: 1.2 });
  },
});
