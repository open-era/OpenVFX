import { defineEffect, ease, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { watchLamp, watchEyes } from '../../shapes/watchful-lanterns.ts';

type Controls = 'count' | 'radius' | 'size' | 'tilt' | 'eyes' | 'dust' | 'turns' | 'tassel';
const period = 6;

function procession(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count);
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.52, 0.24], [0.74, 0], [1, 0]) };
  const flat = fx.look.solid > 0;
  const eyeColor = flat ? 'accent' : 'primary';

  fx.sprites({
    name: 'dust', sprite: 'mote', rate: p.dust * fx.intensity, life: [0.85, 1.5],
    from: { shape: 'disc', r: p.radius * 0.94 }, speed: [0.03, calm ? 0.07 : 0.23],
    gravity: calm ? -0.08 : -0.29, size: [0.032, 0.077], alphaOver: fade(0.17, 0.46),
    color: ['secondary', eyeColor, 'core'], glow: 0.68,
    close: { size: keys([0, 1], [0.31, 0], [1, 0]), alpha: keys([0, 1], [0.37, 0], [1, 0]) },
  });

  for (let i = 0; i < count; i++) {
    const start = phase + TAU * i / count;
    const blink = fx.rand.angle();
    const angle = (u: number) => start + (calm ? 0.035 * Math.sin(TAU * u) : TAU * Math.round(p.turns) * u);
    const bob = (u: number) => Math.sin(blink + TAU * u * (calm ? 1 : 3));
    const pos = (u: number): [number, number] => [
      p.radius * Math.cos(angle(u)),
      p.radius * p.tilt * Math.sin(angle(u)) + (calm ? 0.026 : 0.09) * bob(u),
    ];
    const rot = (u: number) => calm ? 0 : 0.19 * Math.sin(angle(u)) + 0.075 * bob(u);
    const size = (u: number) => p.size * k * (1 - 0.13 * Math.sin(angle(u)));
    const common = { pos, rot, close, dur: period };

    fx.shape(watchLamp, {
      ...common, name: 'lanterns', size,
      color: flat ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
      p: {
        braid: p.tassel,
        heat: u => 0.93 + 0.07 * Math.sin(TAU * u * 4 + blink),
        swing: u => calm ? 0 : 0.52 * Math.cos(angle(u)) - 0.24 * bob(u),
      },
    });
    fx.shape(watchEyes, {
      ...common, name: 'eyes', size: u => size(u) * p.eyes,
      color: eyeColor, color2: 'core', color3: 'secondary',
      p: {
        open: u => 1 - 0.88 * ease.smooth(Math.max(0, 1 - 34 * (1 - Math.cos(TAU * u * 2 + blink)))),
        glance: u => -0.038 * Math.cos(angle(u)),
      },
    });
  }
  fx.sound('sparkle', { volume: 0.26, pitch: 0.83 });
  fx.sound('sweep', { when: 'stop', volume: 0.15, pitch: 1.25 });
}

export default defineEffect({
  id: 'ambient.watchful-lanterns',
  title: 'Circling lanterns with blue eyes',
  category: 'ambient',
  use: 'Place a ring of watchful paper lanterns around a shrine or a guarded character.',
  find: {
    en: ['circling lanterns with blue eyes', 'orbiting paper lamps', 'blinking lantern spirits'],
    zh: ['蓝眼睛的环绕灯笼', '旋转的纸灯笼', '眨眼灯笼精灵'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: period,
  release: 0.55,
  attack: 0.28,
  extent: 2.65,
  extentMax: 3.62,
  kind: 'orbit',
  objects: ['lanterns', 'eyes'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of lanterns rounded to a whole number.' },
    radius: { default: 1.68, min: 1.23, max: 2.35, about: 'Horizontal radius of the procession.' },
    size: { default: 0.93, min: 0.58, max: 1.18, about: 'Half height of each lantern including its handle and brush.' },
    tilt: { default: 0.74, min: 0.47, max: 1, about: 'Vertical radius as a fraction of horizontal radius.' },
    eyes: { default: 1, min: 0.71, max: 1.33, about: 'Size of both eyes relative to the paper shade.' },
    dust: { default: 22, min: 4, max: 68, about: 'Drifting dust grains released each second.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole laps in six seconds, rounded to keep the loop seamless.' },
    tassel: { default: 1, min: 0.42, max: 1.34, about: 'Length of the swinging silk brush below each lamp.' },
  },
  variants: {
    eyesInDust: {
      about: 'Only glowing blue eyes watch from a cloud of dust in a haunted room.',
      parts: { lanterns: { off: true }, dust: { size: 1.25 } },
      colors: { primary: '#2599ff', secondary: '#252572', accent: '#179aff', core: '#c7faff' },
      params: { count: 3, eyes: 1.32, dust: 62, size: 1.12, radius: 1.35 },
      speed: 0.58,
    },
    fireDance: {
      about: 'Six small red festival lanterns race around a bonfire.',
      colors: ['#ff6a25', '#a41228', '#ffcc52'], params: { count: 6, turns: 2, size: 0.68, tilt: 0.9 },
    },
    parkingLotParade: {
      about: 'Six red paper lanterns trace a wide, slow oval around parked cars in the scene.',
      parts: { eyes: { off: true } },
      colors: { primary: '#ed3920', secondary: '#841526', accent: '#ff4821', core: '#ffe680' },
      params: { count: 6, radius: 2.28, size: 0.69, tilt: 0.64, tassel: 1.14 },
      speed: 0.52,
    },
    sentries: {
      about: 'Two large violet sentries take a slow patrol around an entrance.',
      colors: ['#cc6fff', '#552885', '#93ffea'], speed: 0.65, params: { count: 2, size: 1.16, tilt: 0.52 },
    },
    whirlpoolCircling: {
      about: 'Five pale blue paper lanterns circle fast in a flat low ring through swirling water spray.',
      parts: { eyes: { off: true } },
      colors: { primary: '#67e8ff', secondary: '#0a3f7a', accent: '#35c4e8', core: '#e8fbff' },
      params: { count: 5, radius: 1.5, size: 0.82, tilt: 0.56, dust: 58, turns: 3, tassel: 1.1 },
      speed: 1.35,
    },
    gazingEyes: {
      about: 'Only two pairs of large glowing amber eyes hover in a slow, close ring around the player and watch them.',
      parts: { lanterns: { off: true } },
      colors: { primary: '#ffd166', secondary: '#5a2608', accent: '#ffb347', core: '#fffbeb' },
      params: { count: 2, radius: 1.42, size: 1.18, eyes: 1.33, tilt: 0.47, dust: 6, tassel: 1 },
      speed: 0.72,
      glow: 2,
    },
  },
  build(fx) { procession(fx, false); },
  reduced(fx) { procession(fx, true); },
});
