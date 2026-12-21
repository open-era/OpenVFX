import { defineEffect, fade, keys } from '../../core/index.ts';
import { foamPocket, prismQuill } from '../../shapes/prismatic-feather-foam.ts';

export default defineEffect({
  id: 'liquid.prismatic-feather-foam',
  title: 'Prismatic feathers through foam',
  category: 'liquid', kind: 'spray', objects: [], elemental: true,
  use: 'Place at the waterline when a shower of iridescent feathers slips through a bank of bubbling surf.',
  find: {
    en: ['prismatic feathers cascading through foam', 'rainbow plumes falling through froth', 'iridescent quill shower in sea spray', 'feathers sinking through bubbles'],
    zh: ['棱彩羽毛穿过泡沫飘落', '七彩羽毛雨', '羽毛落入浪花', '虹彩羽毛与气泡'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.35, extent: 2.05, extentMax: 2.63,
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Number of feathers in the shower.' },
    length: { default: 0.61, min: 0.44, max: 0.78, about: 'Half length of each feather before it rolls.' },
    spread: { default: 1.15, min: 0.72, max: 1.52, about: 'Half width of the shower and its band of foam.' },
    flutter: { default: 0.23, min: 0.06, max: 0.39, about: 'Sideways sweep of the turning tips.' },
    flight: { default: 1.26, min: 1.02, max: 1.52, about: 'Seconds each feather takes to pass through the surf.' },
    froth: { default: 0.39, min: 0.26, max: 0.51, about: 'Radius of the largest clusters of foam.' },
    bubbles: { default: 24, min: 10, max: 42, about: 'Number of loose bubbles shed by the foam.' },
  },
  variants: {
    pearlDown: {
      about: 'A few long pearl feathers dip slowly through a low line of sea glass suds.',
      colors: ['#72dacd', '#4965ad', '#ffe0b3', '#f3ffff'], speed: 0.8,
      params: { count: 4, length: 0.77, flutter: 0.12, froth: 0.28, flight: 1.47 },
    },
    breaker: {
      about: 'A broad breaking wave throws up dense bubbles around a fast shower of short quills.',
      params: { count: 9, length: 0.47, spread: 1.48, froth: 0.51, bubbles: 42, flight: 1.04 },
      speed: 1.2,
    },
    sunset: {
      about: 'A tight cascade of rose and gold plumes rocks from side to side in warm foam.',
      colors: ['#ff8157', '#902789', '#ffd653', '#fff1d9'],
      params: { spread: 0.79, flutter: 0.38, count: 5, length: 0.68, bubbles: 13 },
    },
  },
  build(fx) {
    const { count, length, spread, flutter, flight, froth, bubbles } = fx.p as Record<
      'count' | 'length' | 'spread' | 'flutter' | 'flight' | 'froth' | 'bubbles', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const travel = calm ? 0.38 : 1;
    const { wind, gravity, lift } = fx.look;
    const n = Math.max(3, Math.round(count * k * (calm ? 0.65 : 1)));
    const phase = fx.rand.range(0, 6.28);
    const foamLife = fade(0.17, 0.27);
    const emerge = keys([0, 0], [0.14, 1], [0.77, 1], [0.92, 0.67], [1, 0]);

    // Stagger two banks so the shafts cross the back lip and disappear behind the front one.
    for (let row = 0; row < 2; row++) {
      const start = 0.16 + row*0.12;
      const radius = froth * (row ? 0.84 : 1.1) * k;
      fx.shape(foamPocket, {
        name: row ? 'foam' : 'surf', at: start, dur: 2.19 - start - row*0.09,
        pos: [0, row ? -0.14 : 0.09], size: [spread + 1.5*radius, 1.65*radius],
        color: row ? 'primary' : 'secondary', color2: row ? 'secondary' : 'accent', color3: 'core',
        p: { span: spread/radius, cells: row ? 6 : 5, radius: foamLife, churn: u => phase + row + 10*u*travel },
      });
      if (row === 0) for (let i = 0; i < n; i++) {
        const at = (2.21 - flight)*i/(n-1);
        const offset = phase + i*2.4;
        const x = spread * (i % 2 ? -1 : 1) * fx.rand.range(0.22, 0.93);
        const r = length*k*fx.rand.range(0.87, 1.12);
        const tilt = fx.rand.range(-0.46, 0.46);
        const sway = (u: number) => Math.sin(offset + 7.7*u*travel);
        // A broad vane catches the current but resists vertical acceleration.
        const descent = 2.96*gravity - 0.12*lift*flight*flight;
        if (descent > 1.32) {
          const crossing = Math.sqrt(1.32/descent);
          const entry = x + flutter*travel*sway(crossing) + 0.5*wind*(crossing*flight)**2;
          if (Math.abs(entry) < spread + froth) {
            const contact = at + crossing*flight;
            const sprayLife = Math.min(0.37, 2.26 - contact);
            fx.sprites({
              name: 'bubbles', at: contact, count: 5*k, sprite: 'mote',
              from: { shape: 'point', at: [entry, 0.08] }, dir: Math.PI/2, spread: 2.35,
              speed: [1.6*travel, 3.7*travel], gravity: 10, life: [0.49*sprayLife, sprayLife],
              size: [froth*0.12, froth*0.23], sizeOver: fade(0.07, 0.46), color: ['core', 'primary', 'accent'],
            });
          }
        }
        fx.shape(prismQuill, {
          name: 'feathers', at, dur: flight,
          pos: u => [x + flutter*travel*sway(u) + 0.5*wind*(u*flight)**2,
            travel*(1.32 - descent*u*u) + 0.08*sway(u)],
          size: u => r * emerge(u), rot: u => tilt + travel*(0.4 + flutter)*Math.cos(offset + 7.7*u),
          color: i%2 ? 'primary' : 'accent', color2: 'secondary', color3: i%2 ? 'accent' : 'primary',
          p: { roll: u => 0.82 + 0.21*sway(u), sheen: u => 0.18*i + 0.49*u*travel },
        });
      }
    }
    fx.sprites({
      name: 'bubbles', at: 0.32, emit: 1.16, count: bubbles*fx.intensity, sprite: 'ring',
      from: { shape: 'line', from: [-spread, 0.06], to: [spread, -0.08] },
      life: [0.38, 0.67], speed: [0.35*travel, 1.25*travel], dir: Math.PI/2, spread: 1.7,
      gravity: -1.85*travel, drag: 1.1, color: ['primary', 'core', 'accent'],
      size: [0.09*froth, 0.23*froth], sizeOver: fade(0.14, 0.3),
    });
    fx.sound('hit', { at: 0.33, pitch: 1.43, volume: 0.09 });
  },
});
