import { defineEffect, keys, TAU } from '../../core/index.ts';
import { zipGlint, zipLeak, zipTrack } from '../../shapes/zip-seam-flicker.ts';

export default defineEffect({
  id: 'light.zip-seam-flicker', category: 'light', title: 'Zipper seam light flicker',
  use: 'Centre on a closed zip to hint at light flickering inside a bag or suit, with the pull at the right end.',
  find: {
    en: ['thin zip seam light flicker', 'light leaking between zipper teeth', 'flickering zipper glow', 'glint along a closed zip'],
    zh: ['拉链细缝闪光', '拉链齿间透光', '背包拉链忽明忽暗', '拉链上的微光'],
  },
  kind: 'rim', objects: ['zipper'], events: ['objective'], elemental: true,
  timing: 'loop', duration: 3, release: 0.45, extent: 2.1, extentMax: 2.9,
  params: {
    length: { default: 4, min: 2.6, max: 5.6, about: 'Full length of the zip including its pull in units.' },
    teeth: { default: 14, min: 8, max: 20, about: 'Pairs of interlocking teeth along the seam.' },
    gauge: { default: 1, min: 0.72, max: 1.45, about: 'Width of the toothed track and slider.' },
    slit: { default: 0.068, min: 0.036, max: 0.115, about: 'Half-width of the light between the teeth relative to the track.' },
    bow: { default: 0.22, min: -0.46, max: 0.52, about: 'Curve of the seam along the fabric, negative for a sag.' },
    flicker: { default: 0.82, min: 0.25, max: 0.94, about: 'How much the line dims when the light falters.' },
    passes: { default: 2, min: 1, max: 3, about: 'Number of return trips the reflection makes in three seconds.' },
    flecks: { default: 15, min: 5, max: 30, about: 'Bright specks escaping from the opening per second.' },
  },
  variants: {
    pocket: { about: 'A short curved pocket zip with chunky brass teeth and a soft amber glimmer.',
      params: { length: 3.15, teeth: 8, gauge: 1.3, flicker: 0.36, passes: 1, bow: -0.43 }, colors: ['#d67918','#72381f','#ffad36','#fff4cd'] },
    coldSeal: { about: 'A long straight silver zip lets out a sharp, erratic blue light.',
      params: { length: 5.4, teeth: 20, bow: 0, gauge: 0.84, passes: 3, flicker: 0.94, flecks: 26 }, colors: ['#51aeff','#36489a','#70faff','#f3ffff'] },
    hidden: { about: 'Use just the leaking violet thread and its glint over a zipper already drawn on the garment.',
      parts: { zipper: { off: true } }, params: { length: 4.65, slit: 0.115, bow: 0.45, flecks: 8 }, colors: ['#893ce2','#532ab7','#c43dba','#ffbefc'] },
    phoneSeam: { about: 'A straight hairline seam under a loose phone back panel leaks a thin cold blue-white flicker with a few stray motes.',
      parts: { zipper: { off: true } }, params: { length: 5.2, teeth: 18, gauge: 0.9, slit: 0.095, bow: 0, flicker: 0.62, passes: 1, flecks: 14 }, colors: ['#1f7cc0','#0f3a55','#46b4ea','#b9ebff'] },
  },
  build(fx) {
    const { length, teeth, gauge, slit, bow, flicker, passes, flecks } = fx.p as Record<
      'length' | 'teeth' | 'gauge' | 'slit' | 'bow' | 'flicker' | 'passes' | 'flecks', number>;
    const half = length * Math.sqrt(fx.intensity) / 2;
    const height = half / 3.6;
    const phase = fx.rand.angle();
    const grain = fx.rand.range(0.2, 15);
    const offset = fx.rand.range(0.04, 0.96);
    const spot = (u: number) => (fx.reduced ? 0.15 : 0.74) * Math.sin(phase + TAU * u * (fx.reduced ? 1 : Math.round(passes)));
    const shine = (u: number) => {
      if (fx.reduced) return 0.72 + 0.08 * Math.sin(phase + TAU * u);
      const t = (u + offset) % 1;
      const dip = (a: number, b: number) => Math.max(0, 1 - Math.abs(t-a)/b) ** 1.35;
      return 1 - flicker * (dip(0.1,0.068) + 0.67*dip(0.22,0.047) + dip(0.54,0.105) + 0.86*dip(0.83,0.055));
    };
    const close = { size: keys([0,1], [0.22,0.92], [0.72,0]) };
    const size = [half,height] as const;
    fx.shape(zipTrack, { name: 'zipper', size, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { pairs: Math.round(teeth), bow, gauge, shine, spot } });
    fx.shape(zipLeak, { name: 'seam', size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.65,
      p: { bow, slit, shine, spot, grain, spill: 0.35*gauge } });
    const ray = (u: number) => height * shine(u) * (0.54 + 0.26*gauge);
    fx.shape(zipGlint, { name: 'glint', color: 'core', color2: 'accent', glow: 0.9,
      size: [u => ray(u)*0.6,ray], rot: -0.18, p: { waist: 0.115 + slit },
      close: { size: keys([0,1],[0.22,0]) },
      pos: u => [half*spot(u),height*bow*(0.5-spot(u)**2)] });
    // Flecks emerge from the gap in front of and behind the chain, not from the slider.
    for (const x of [-0.54, -0.16, 0.22, 0.6]) {
      const y = height * bow * (0.5 - x*x);
      fx.sprites({ name: 'flecks', sprite: 'mote', rate: flecks * fx.intensity / 4, life: [0.26,0.5],
        from: { shape: 'point', at: [x*half,y] },
        flight: { from3d: { shape: 'sphere', r: height*slit, at: [x*half,y,0] }, tilt: x*0.75, dragZ: 0.85 },
        speed: [height*1.25,height*2.55], spread: TAU, dir: 0, drag: 1.4,
        size: [height*0.072,height*0.135], sizeOver: keys([0,0.35],[0.24,1],[0.92,0]),
        color: ['core','accent','primary'], glow: 0.86, close: { size: keys([0,1],[0.32,0]) } });
    }
    fx.sound('chime', { volume: 0.12, pitch: 1.35 });
  },
});
