import { defineEffect, fade } from '../../core/index.ts';
import { driftingQuill, marshRush, reedGleam } from '../../shapes/reed-feather-glint.ts';

export default defineEffect({
  id: 'light.reed-feather-glint',
  title: 'White feather glint across reeds',
  category: 'light', kind: 'glints', objects: ['reeds', 'feather'],
  use: 'Place at the centre of a reed bed as a passing feather catches the sun and leaves a few pinpricks of light.',
  find: {
    en: ['white feather glint across reeds', 'sunlit feather floating through cattails', 'marsh reed sparkle', 'gliding quill shine'],
    zh: ['白羽掠过芦苇闪光', '芦苇丛中的白羽毛', '香蒲微光', '羽毛反光'],
  },
  events: ['level.start'], timing: 'once', duration: 1.65, extent: 1.92, extentMax: 2.48,
  params: {
    reach: { default: 1.24, min: 0.7, max: 1.62, about: 'Half the distance swept across the reeds.' },
    length: { default: 0.76, min: 0.5, max: 0.96, about: 'Half the feather length, including its stem.' },
    bob: { default: 0.22, min: 0.06, max: 0.39, about: 'Height of each dipping turn along the flight path.' },
    reeds: { default: 7, min: 4, max: 10, about: 'Number of stalks in the marsh clump.' },
    height: { default: 1.65, min: 1.1, max: 2.08, about: 'Height of the tallest seed heads above the roots.' },
    count: { default: 8, min: 4, max: 14, about: 'Number of glints left behind the passing quill.' },
    radius: { default: 0.27, min: 0.16, max: 0.4, about: 'Length of the bright rays on the reflections.' },
    sheen: { default: 0.14, min: 0.04, max: 1, about: 'Spread of the coloured reflection around each pinpoint.' },
    linger: { default: 0.36, min: 0.22, max: 0.51, about: 'Lifetime in seconds of each small reflection.' },
  },
  variants: {
    skinGlints: {
      about: 'Lay tiny pearl-white highlights over a cheek or shoulder without drawing the marsh scene.',
      parts: { reeds: { off: true }, feather: { off: true }, shine: { off: true } },
      colors: { primary: '#fffdf6', secondary: '#bb837a', accent: '#f4bfa0', core: '#ffffff' },
      params: { count: 14, reach: 1.22, radius: 0.38, bob: 0.09, linger: 0.51, sheen: 0.94 },
    },
    moonlit: {
      about: 'A long silver plume coasts slowly over tall blue reeds in moonlight.',
      colors: ['#93c5ea', '#465c9a', '#c9bffa', '#f4fdff'], speed: 0.73,
      params: { height: 2.02, length: 0.93, count: 5, bob: 0.1, radius: 0.35 },
    },
    goldenDown: {
      about: 'A short golden feather skips briskly through sparse rushes with a shower of glints.',
      colors: ['#ffcb58', '#b56336', '#fff09e', '#fffde8'], speed: 1.27,
      params: { length: 0.54, reeds: 4, height: 1.29, bob: 0.36, count: 12, reach: 1.47 },
    },
    greyGust: {
      about: 'A grey feather drives low and fast across wind-bent reeds on a cold gust.',
      colors: ['#697178', '#3a4147', '#8f979e', '#b3bac0'], speed: 1.5, glow: 0.7,
      params: { reach: 1.6, length: 0.56, bob: 0.08, reeds: 5, height: 1.42, count: 5, radius: 0.18, sheen: 0.05, linger: 0.24 },
      parts: { shine: { off: true } },
    },
  },
  build(fx) {
    const { reach, length, bob, reeds, height, count, radius, linger, sheen } = fx.p as Record<
      'reach' | 'length' | 'bob' | 'reeds' | 'height' | 'count' | 'radius' | 'linger' | 'sheen', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.49, 0.49);
    const driftZ = fx.rand.range(0.5, 0.78) * fx.rand.sign();
    const travel = reach * (calm ? 0.32 : 1);
    const lift = bob * (calm ? 0.25 : 1);
    const ride = (u: number) => Math.sin(2.45 * Math.PI * u + phase);
    const x = (u: number) => travel * (2*u - 1 + 0.05 * Math.sin(Math.PI*2*u));
    const y = (u: number) => 0.34 + lift * ride(u) + 0.22*(0.5-u);
    const z = (u: number) => driftZ * Math.sin(1.8 * Math.PI * u + phase) * (calm ? 0.45 : 1);
    const turn = (u: number) => 0.26 + (calm ? 0.06 : 0.34) * Math.cos(2.45*Math.PI*u + phase);
    const flight = 1.43;
    const show = fade(0.15, 0.22);
    const stalks = Math.max(3, Math.round(reeds*k));
    for (let i = 0; i < stalks; i++) {
      const s = 2*i/(stalks-1) - 1;
      const root = s * (0.62 + reach*0.54) + fx.rand.range(-0.075, 0.075);
      const rz = fx.rand.range(-0.62, 0.62);
      const h = height * fx.rand.range(0.66, 1.07);
      const lean = s*0.17 + fx.rand.range(-0.14, 0.14);
      const bow = fx.rand.range(-0.21, 0.21);
      const grow = fade(0.16, 0.28);
      fx.shape(marshRush, {
        name: 'reeds', facing: 'upright', at: 0.055 * (1+s), dur: 1.4,
        pos: u => [root + lean*grow(u), -1.03 + 0.5*h*grow(u), rz],
        size: [u => 0.31*grow(u), u => 0.54*h*grow(u)],
        rot: u => -lean + (calm ? 0 : 0.054*ride(u - s*0.08)),
        color: 'secondary', color2: i%2 ? 'accent' : 'primary', color3: 'primary',
        p: { bend: bow, head: i%3 === 1 ? 0 : 1 },
      });
    }
    const span = (u: number) => length * show(u) * Math.sqrt(k);
    fx.shape(driftingQuill, {
      name: 'feather', facing: 'upright', dur: flight, pos: u => [x(u), y(u), z(u)], rot: turn,
      size: [span, u => span(u)*(0.42 + 0.08*ride(u))],
      color: 'core', color2: 'primary', color3: 'accent',
      p: { curl: u => 0.19 + 0.13*ride(u), sweep: u => 2.4*u - 1.12 },
    });
    const sweep = (u: number) => 2.4*u - 1.12;
    fx.shape(reedGleam, {
      name: 'shine', facing: 'upright', dur: flight,
      pos: u => [x(u) + Math.cos(turn(u))*span(u)*sweep(u), y(u) + Math.sin(turn(u))*span(u)*sweep(u) + 0.16*show(u), z(u) + 0.05],
      size: u => radius*k * (calm ? 1.25 : 2.08) * Math.pow(Math.sin(Math.PI*u), 4),
      rot: u => turn(u)*0.58, color: 'core', color2: 'primary', glow: 0.65, p: { waist: 0.26 },
    });
    const glints = Math.max(3, Math.round(count * k));
    for (let i = 0; i < glints; i++) {
      const t = (i + fx.rand.range(0.12, 0.88))/glints;
      const age = 0.07 + t*0.65;
      const px = x(age) + fx.rand.range(-0.11, 0.11);
      const py = y(age) + fx.rand.range(-0.46, 0.13);
      const pz = z(age) + fx.rand.range(-0.18, 0.18);
      const r = radius * k * fx.rand.range(0.49, 1.04);
      const angle = fx.rand.range(-0.37, 0.37);
      fx.shape(reedGleam, {
        name: 'glints', facing: 'upright', at: age*flight, dur: linger * fx.rand.range(0.79, 1),
        pos: [px, py, pz], rot: angle, size: u => r * (1 + 0.75*sheen) * Math.sin(Math.PI*Math.pow(u, 0.83)) ** 1.3,
        color: 'core', color2: 'accent', color3: 'secondary', glow: 0.55*(1-sheen), p: { waist: 0.24, sheen },
      });
    }
    fx.sound('sparkle', { at: 0.44*flight, volume: 0.23, pitch: 1.16 });
  },
});
