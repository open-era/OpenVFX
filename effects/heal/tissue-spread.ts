import { defineEffect, ease, fall, fade, TAU } from '../../core/index.ts';
import { tissueBloom, woundTear } from '../../shapes/tissue-spread.ts';

const duration = 2.8;

export default defineEffect({
  id: 'heal.tissue-spread',
  title: 'Pink tissue spreading around a wound',
  category: 'heal',
  use: 'Play over a wound when new pink tissue creeps outward around its ragged margin and knits the gash shut.',
  find: {
    en: ['pink tissue spreading around wound', 'granulation tissue growing over a wound', 'flesh creeping around a gash', 'wound healing tissue spread', 'new tissue knitting a wound shut'],
    zh: ['粉色肉芽组织在伤口周围蔓延', '伤口愈合组织生长', '创口肉芽扩散'],
  },
  events: ['pickup.health', 'debuff.clear'],
  timing: 'once',
  duration,
  extent: 1.8,
  extentMax: 2.4,
  kind: 'creep',
  objects: ['wound'],
  params: {
    radius: { default: 1.75, min: 1.25, max: 2.35, about: 'Half-size of the tissue patch in units: 1.75 covers a gash about two units long.' },
    spreadTime: { default: 1.9, min: 1.1, max: 2.3, about: 'Seconds the tissue takes to creep from the wound lip to its outer edge.' },
    reach: { default: 0.33, min: 0.2, max: 0.4, about: 'How far the new tissue spreads beyond the wound lip, in half-widths of the patch.' },
    gashLength: { default: 0.36, min: 0.26, max: 0.4, about: 'Half-length of the wound in half-widths of the patch.' },
    gap: { default: 0.12, min: 0.07, max: 0.19, about: 'Half-height of the open gash at the start, in half-widths of the patch.' },
    lobes: { default: 7, min: 3, max: 11, about: 'Number of rounded lobes around the spreading margin; rounded to a whole number.' },
    ragged: { default: 0.26, min: 0.08, max: 0.36, about: 'How ragged and uneven the advancing tissue edge is.' },
    fronds: { default: 7, min: 3, max: 12, about: 'Number of creeping veins that reach ahead over the new tissue.' },
    rim: { default: 0.09, min: 0.045, max: 0.13, about: 'Width of the bright young growth rim along the outer edge.' },
    dew: { default: 18, min: 5, max: 34, about: 'Number of wet droplets and glints thrown off as the tissue spreads.' },
  },
  variants: {
    rose: {
      about: 'Fresh rose-pink granulation tissue with a wide shining rim and more veins; pick for a healthy, vivid heal.',
      colors: ['#ff4f8b', '#9c1745', '#ffb3c8', '#fff0f4'],
      params: { fronds: 10, rim: 0.095, reach: 0.37, dew: 22 },
    },
    ashenScar: {
      about: 'A slow, narrow grey-violet scar that creeps quietly closed with few veins and no droplets.',
      colors: ['#9b8ea6', '#4a3c5c', '#c9bdd6', '#f2eef5'],
      glow: 0.5,
      params: { reach: 0.22, spreadTime: 2.3, fronds: 4, lobes: 5, ragged: 0.12, dew: 5 },
      parts: { dew: { off: true } },
    },
    wildBloom: {
      about: 'A fast, ragged crimson bloom that surges outward with many veins and flying droplets.',
      colors: ['#ff3d5c', '#7a0a22', '#ff8fa6', '#ffe3e6'],
      speed: 1.3,
      params: { reach: 0.4, ragged: 0.36, lobes: 11, fronds: 12, dew: 34, rim: 0.11, spreadTime: 1.1 },
    },
    tinyPatch: {
      about: 'A small, tidy pastel patch for a minor scratch: soft rim, short spread and few veins.',
      colors: ['#ff9db5', '#c25470', '#ffd9e3', '#fff5f8'],
      scale: 0.78,
      params: { radius: 1.35, reach: 0.24, lobes: 5, fronds: 4, dew: 8, spreadTime: 1.3, gap: 0.08 },
    },
  },
  build(fx) {
    const { radius, spreadTime, reach, gashLength: length, gap, lobes, ragged, fronds, rim, dew } = fx.p as Record<
      'radius' | 'spreadTime' | 'reach' | 'gashLength' | 'gap' | 'lobes' | 'ragged' | 'fronds' | 'rim' | 'dew', number>;
    const sizeBase = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next();
    const tilt = -0.34 + fx.rand.range(-0.14, 0.14);
    const smooth = (x: number) => {
      const t = Math.max(0, Math.min(1, x));
      return t * t * (3 - 2 * t);
    };
    // Whole patch draws in quickly, holds while it spreads and shrinks to nothing cleanly in any flat theme.
    const env = (u: number) => smooth(Math.min(1, u / 0.08)) * (1 - smooth((u - 0.86) / 0.13));
    const grow = (u: number) => {
      const t = Math.max(0, Math.min(1, (u * duration - 0.06) / spreadTime));
      return 0.25 * ease.out(t) + 0.75 * ease.smooth(t);
    };
    const open = (u: number) => 1 - 0.76 * ease.inOut(Math.max(0, Math.min(1, (u * duration - 0.12) / (spreadTime * 0.8))));
    const S = (u: number) => sizeBase * env(u);
    const lip = 0.055;
    const shared = { length, gap, lip, tilt, phase };
    const woundPaint = fx.recoloured('wound');
    const lift = (h: number) => (u: number): [number, number, number] => [0, 0, h * S(u)];
    fx.shape(woundTear, {
      name: 'wound', space: 'ground', pos: lift(0.015), dur: duration, size: S, glow: 0.12,
      color: woundPaint ? 'primary' : 'bad',
      color2: woundPaint ? 'secondary' : 'bad',
      color3: woundPaint ? 'accent' : 'bad',
      p: { ...shared, open },
    });
    const tissuePaint = fx.recoloured('tissue');
    const tissueP = { ...shared, front: (u: number) => reach * grow(u), open, lobes, ragged, rim };
    fx.shape(tissueBloom, {
      name: 'tissue', space: 'ground', pos: lift(0.036), dur: duration, size: S, glow: 0.05,
      color: tissuePaint ? 'primary' : 'bad',
      color2: tissuePaint ? 'secondary' : 'bad',
      color3: tissuePaint ? 'accent' : 'bad',
      p: { ...tissueP, pass: 0 },
    });
    const edgePaint = fx.recoloured('growthEdge');
    fx.shape(tissueBloom, {
      name: 'growthEdge', space: 'ground', pos: lift(0.05), dur: duration, size: S, glow: 0.55,
      color: edgePaint ? 'accent' : 'bad',
      color2: edgePaint ? 'primary' : 'bad',
      p: { ...tissueP, pass: 1 },
    });
    // Creeping veins: thin fronds that crawl outward from the wound lip over the advancing tissue.
    const n = Math.max(1, Math.round(fronds * Math.min(2.2, 0.45 + 0.55 * fx.intensity)));
    const ribDur = duration * 0.9;
    const veinW = 0.058 * sizeBase;
    const veinPaint = fx.recoloured('veins');
    const ct = Math.cos(-tilt);
    const st = Math.sin(-tilt);
    const rx = length * 0.92 + 0.04;
    for (let i = 0; i < n; i++) {
      const ang = ((i + 0.5) / n) * TAU + fx.rand.range(-0.28, 0.28) * (TAU / n);
      const curl = fx.rand.range(-0.5, 0.5);
      const lenK = fx.rand.range(0.78, 1.05);
      const lag = 0.06 + (i / n) * 0.34;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const wx = dx * ct - dy * st;
      const wy = dx * st + dy * ct;
      const r0 = (u: number) => {
        const ry = gap * open(u) * 0.85 + 0.065;
        return 1 / Math.sqrt((wx / rx) * (wx / rx) + (wy / ry) * (wy / ry));
      };
      const head = (u: number) => smooth((u * ribDur - lag) / (spreadTime * 0.58));
      const path = (s: number, u: number): [number, number, number] => {
        const q = u * 0.9;
        const dist = r0(q) + s * (0.025 + reach * grow(q) * lenK * 0.9);
        const side = curl * 0.07 * Math.sin(Math.PI * s) * s + 0.024 * Math.sin(5.2 * s + i * 1.9 + u * 5.0) * s;
        const sz = S(q);
        const arch = (0.048 + 0.028 * Math.sin(Math.PI * s)) * sz;
        return [(dx * dist - dy * side) * sz, (dy * dist + dx * side) * sz, arch];
      };
      const veinEnv = (u: number) => smooth(Math.min(1, u / 0.08)) * (1 - smooth((u - 0.82) / 0.16));
      fx.ribbon({
        name: 'veins', space: 'ground', dur: ribDur, segments: 12, head, taper: s => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55),
        path, width: u => veinW * veinEnv(u) * env(u * 0.9), glow: 0.36,
        color: veinPaint ? ['secondary', 'primary', 'accent'] : ['bad', 'bad', 'bad'],
      });
    }
    const dewPaint = fx.recoloured('dew');
    fx.sprites({
      name: 'dew', sprite: 'mote', at: 0.08, count: Math.max(1, Math.round(dew * fx.intensity)), emit: spreadTime * 0.82,
      from: { shape: 'ring', r: 0.34 * sizeBase },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * sizeBase * Math.sqrt(p.u),
      life: [0.34, 0.62], speed: [0.3, 1.0], drag: 2.6, gravity: 2.4,
      size: [0.06, 0.12], sizeOver: fall(0.3), alphaOver: fade(0.08, 0.35),
      color: dewPaint ? ['core', 'accent', 'primary'] : ['bad', 'bad', 'bad'], glow: 0.8,
    });
    fx.sound('heal', { at: 0.06, volume: 0.42, pitch: 1.04 });
    fx.sound('drip', { at: 0.7, volume: 0.24, pitch: 0.95 });
  },
});
