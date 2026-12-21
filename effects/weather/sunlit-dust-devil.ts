import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';

const duration = 3.2;

export default defineEffect({
  id: 'weather.sunlit-dust-devil',
  title: 'Sunlit dust devil',
  category: 'weather',
  use: 'Place midway along a dry stretch of ground for a backlit funnel of dust that travels from left to right.',
  find: {
    en: ['sunlit dust devil drifting sideways', 'moving dust devil', 'golden sand whirlwind', 'backlit dust twister', 'drifting desert funnel'],
    zh: ['阳光下横向飘移的尘卷风', '移动的沙尘旋风', '金色沙旋风', '逆光尘柱'],
  },
  events: ['spawn'],
  timing: 'once', duration, center: [0, 1.68], extent: 2.65, extentMax: 3.55,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    travel: { default: 3.1, min: 1.4, max: 4.2, about: 'Sideways distance covered by the foot of the whirlwind.' },
    height: { default: 3.45, min: 2.4, max: 4.15, about: 'Height at which the funnel frays into loose dust.' },
    radius: { default: 0.87, min: 0.52, max: 1.14, about: 'Radius of the flared mouth of the vortex.' },
    turns: { default: 3.6, min: 1.7, max: 5, about: 'Revolutions made by the lifted curls during the crossing.' },
    curl: { default: 0.19, min: 0.05, max: 0.32, about: 'Sideways bow of the column between its foot and its mouth.' },
    count: { default: 240, min: 95, max: 380, about: 'Number of loose grains carried up in the sunlit air.' },
    thickness: { default: 0.115, min: 0.07, max: 0.17, about: 'Thickness of the winding ridges of dust.' },
    skirt: { default: 0.56, min: 0.34, max: 0.85, about: 'Radius swept clean by the ground eddy.' },
  },
  variants: {
    redDunes: { about: 'A broad copper whirlwind with a dense skirt sweeps across red sand.',
      colors: ['#ea984c', '#9f4534', '#ffce80', '#fff7be'], params: { radius: 1.12, skirt: 0.81, count: 365, height: 2.8 } },
    highNoon: { about: 'A tall thin twist of pale dust spins quickly over a sunbaked road.',
      colors: ['#f9ce75', '#b67938', '#fff19c', '#fff9e6'], speed: 1.23, params: { radius: 0.55, turns: 4.9, height: 4.1, curl: 0.09 } },
    moonDust: { about: 'A slow silver eddy wanders a short distance in the moonlight.',
      colors: ['#adc2ef', '#675593', '#81e0ff', '#f4f6ff'], speed: 0.76, params: { travel: 1.7, turns: 2, thickness: 0.08, count: 120 } },
  },
  build(fx) {
    const { travel, height, radius, turns, curl, count, thickness, skirt } = fx.p as
      Record<'travel' | 'height' | 'radius' | 'turns' | 'curl' | 'count' | 'thickness' | 'skirt', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const spin = TAU * turns * (calm ? 0.14 : 1);
    const k = Math.sqrt(fx.intensity);
    const body = (u: number) => ease.smooth(clamp01((u - 0.035) / 0.17)) * ease.smooth(clamp01((0.9 - u) / 0.2));
    const foot = (u: number) => ease.smooth(clamp01(u / 0.09)) * ease.smooth(clamp01((0.91 - u) / 0.23));
    const lit = fx.recoloured('curls') ? 'accent' : 'gold';
    const sand = fx.recoloured('funnel') ? 'primary' : 'gold';
    const shade = fx.recoloured('funnel') ? 'secondary' : 'gold';
    const drift = travel * (calm ? 0.24 : 1);
    // Carry the contact patch, column and loose grains on one moving origin.
    fx.motion(age => {
      const u = clamp01(age / duration);
      return [drift * (0.72 * u + 0.28 * ease.smooth(u) - 0.5), 0];
    });

    for (let i = 0; i < 3; i++) {
      const offset = phase + TAU * i / 3;
      const r = skirt * (1 - 0.22 * i);
      fx.ribbon({ name: 'scour', space: 'ground', segments: 22, dur: 2.98,
        path(s, u) {
          const a = offset + spin * u + s * 3.8;
          const reach = r * (1.22 - 0.55 * s) * (0.45 + 0.55 * foot(u));
          return [reach * Math.cos(a), reach * Math.sin(a) * 0.42];
        },
        taper: s => Math.sin(s * Math.PI), width: u => foot(u) * skirt * 0.19 * k,
        color: fx.recoloured('scour') ? ['secondary', 'primary', 'accent'] : ['gold', 'gold', 'core'],
        alpha: flat ? 1 : 0.68, glow: 0.08,
      });
    }
    fx.sprites({ name: 'skirt', sprite: 'puff', count: 126 * fx.intensity, emit: 2.24, life: [0.36, 0.74],
      from: { shape: 'disc', at: [0, 0.08], r: skirt * 0.34 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.08, 0], r: skirt * 0.34 }, dragZ: 3 },
      speed: [0.45 * skirt, 2.8 * skirt], drag: 3, gravity: -0.75,
      size: [0.15 * skirt, 0.4 * skirt], sizeOver: keys([0, 0.2], [0.36, 1], [1, 0]),
      color: fx.recoloured('skirt') ? ['secondary', 'primary', 'accent'] : ['gold', 'gold', 'core'],
      alpha: flat ? 0.54 : 0.46, alphaOver: fade(0.14, 0.55), glow: 0.04 });

    // Stagger small 3D clouds up the spine. Each cloud's planar footprint is
    // explicit so flat hosts retain the same narrow throat and open crown.
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.45) / 13;
      const y = height * t;
      const x = curl * Math.sin(t * TAU - 0.95) * Math.sin(t * Math.PI);
      const r = radius * (0.1 + 0.68 * t ** 1.6);
      const puff = (0.13 + 0.42 * r) * (flat ? 0.87 : 1.18);
      const at = 0.035 + t * 0.34;
      fx.sprites({ name: 'funnel', sprite: 'puff', count: (23 + 16 * t) * fx.intensity,
        at, emit: 1.97, life: [0.45, 0.81],
        from: { shape: 'disc', at: [x, y], r },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0], r }, dragZ: 1.3, flowZ: 0.12 },
        speed: [0.04, 0.22], gravity: -0.93, drag: 1.35,
        size: [puff * 0.48, puff * 1.27], sizeOver: fade(0.24, 0.54), rot: [-0.6, 0.6],
        color: [shade, shade, sand, 'core'], alpha: flat ? 0.38 : 0.48, alphaOver: fade(0.18, 0.48), glow: 0.04,
        each(p) {
          const light = 0.59 + 0.41 * p.r[1];
          p.rgb[0] *= light; p.rgb[1] *= light; p.rgb[2] *= light;
        } });
      fx.sprites({ name: 'grit', sprite: 'mote', at, count: count * fx.intensity * (0.5 + t) / 13,
        emit: 2.08, life: [0.31, 0.69],
        from: { shape: 'disc', at: [x, y], r: r * 1.47 },
        flight: { from3d: { shape: 'sphere', at: [x, y, 0], r: r * 1.47 }, flowZ: 0.18 },
        speed: [0.22, 0.69], gravity: -0.84, drag: 1.2, wobble: { amp: 0.08, freq: calm ? 1 : 6 },
        size: [0.026, 0.061], sizeOver: fade(0.16, 0.42), alphaOver: fade(0.13, 0.27),
        color: fx.recoloured('grit') ? ['accent', 'core', 'primary'] : ['gold', 'core', 'gold'], glow: 0.5 });
    }

    // Project short helical strips around the updraft, with the near lip below the far one.
    for (let i = 0; i < 12; i++) {
      const start = (i + fx.rand.range(0.02, 0.32)) / 13;
      const offset = phase + i * 2.43 + fx.rand.range(-0.91, 0.91);
      const arc = fx.rand.range(2.85, 4.8);
      const breadth = fx.rand.range(0.7, 1.45) * (0.91 + start * 0.55);
      fx.ribbon({ name: 'curls', segments: 30, dur: 3.04,
        path(s, u) {
          const t = start + 0.14 * s + 0.046 * u;
          const a = offset + u * spin + s * arc;
          const r = radius * (0.135 + 0.84 * t ** 1.6) * (0.58 + 0.42 * body(u));
          const bow = curl * Math.sin(t * TAU - 0.95 + Math.sin(phase + u * spin * 0.3) * 0.65) * Math.sin(t * Math.PI);
          const z = r * Math.sin(a);
          return [bow + r * Math.cos(a), height * t * (0.56 + 0.44 * body(u)) - z * 0.21];
        },
        width: u => thickness * k * breadth * body(u) * (0.86 + 0.14 * Math.sin(offset + u * spin)),
        taper: s => Math.sin(Math.PI * s) ** 0.72 * (0.82 + 0.18 * Math.sin(s * 14 + offset)),
        color: fx.recoloured('curls') ? ['secondary', 'primary', lit, 'core', lit] : ['gold', lit, lit, 'core', lit],
        alpha: flat ? 1 : 0.62, glow: 0.14,
      });
    }
    fx.sound('wind', { volume: 0.46, pitch: 0.88 });
    fx.sound('whoosh', { at: 1.23, volume: 0.26, pitch: 0.68 });
  },
});
