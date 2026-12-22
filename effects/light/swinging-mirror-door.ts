import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mirrorDoor } from '../../shapes/mirror-door.ts';

type Controls = 'width' | 'swing' | 'openTime' | 'rattle' | 'bevel' | 'gleam' | 'fan' | 'doors' | 'silver';
const duration = 2.2;
const shut = 1.35;

function play(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const paired = Math.round(p.doors) - 1;
  const tilt = fx.rand.range(-0.078, 0.078);
  const angle = (u: number): number => {
    const t = u * duration;
    if (calm) return p.swing * 0.36 * (1 - ease.inOut(Math.min(1, t / shut)));
    if (t < p.openTime) return p.swing * ease.inOut(t / p.openTime);
    if (t < shut) return p.swing * (1 - ease.in((t - p.openTime) / (shut - p.openTime)));
    const tail = t - shut;
    return p.rattle * Math.exp(-5.5*tail) * Math.abs(Math.sin(tail * 17));
  };
  const leave = (u: number): number => 1 - ease.inOut(Math.min(1, Math.max(0, (u - 0.755) / 0.19)));
  const size = (u: number): number => 1.85 * Math.pow(fx.intensity, 0.25) * leave(u);
  const lag = paired * (0.065 + 0.045*p.rattle);
  const other = (u: number): number => angle(Math.max(0, u - lag/duration));
  const common = { angle, other, span: p.width, paired, bevel: p.bevel, gleam: p.gleam, fan: p.fan, tilt, shine: p.silver };
  // Stack tight cabinet depth slices behind the recess, a thick front mirror door, and proud volumetric beams.
  for (const dz of [-0.45, -0.36, -0.27, -0.18, -0.09, 0]) {
    fx.shape(mirrorDoor, {
      name: 'cabinet', pos: u => [0, 0, dz * leave(u)], facing: 'upright', size, dur: duration,
      color: 'secondary', color2: dz < 0 ? 'secondary' : 'accent', color3: dz < 0 ? 'secondary' : 'core', glow: 0,
      p: { ...common, layer: 0 },
    });
  }
  for (const dz of [0.05, 0.10]) {
    fx.shape(mirrorDoor, {
      name: 'mirror', pos: u => [0, 0, dz * leave(u)], facing: 'upright', size, dur: duration,
      color: 'secondary', color2: 'primary', color3: dz < 0.10 ? 'primary' : 'core', glow: 0,
      p: { ...common, layer: 1 },
    });
  }
  const light = (u: number): number => {
    const t = u * duration;
    return ease.inOut(Math.min(1, t / 0.3)) * Math.max(0, Math.min(1, (shut - t) / 0.25));
  };
  for (const [dz, facing, g, aScale] of [
    [0.24, [0, -0.28, 0.96], 0.32, 0.45],
    [0.16, [0, 0.22, 0.975], 0.62, 1],
  ] as const) {
    fx.shape(mirrorDoor, {
      name: 'reflection', pos: u => [0, 0, dz * leave(u)], facing, dur: duration, size,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: g, alpha: fx.look.solid > 0 ? 1 : u => light(u) * aScale,
      p: { ...common, shutter: light, layer: 2 },
    });
  }
  fx.shape(mirrorDoor, {
    name: 'glint', pos: u => [0, 0, 0.22 * leave(u)], facing: 'upright', dur: duration, size,
    color: 'primary', color2: 'core', glow: 0.72,
    alpha: fx.look.solid > 0 ? 1 : light, p: { ...common, shutter: light, layer: 3 },
  });
  fx.sound('whoosh', { at: 0.09, volume: 0.26, pitch: 0.75 });
  fx.sound('sparkle', { at: p.openTime * 0.7, volume: p.silver * 0.21 });
  fx.sound('hit', { at: shut, volume: 0.38, pitch: 0.8 });
  for (let i = 1; i <= 2; i++) {
    fx.sound('hit', { at: shut + i*Math.PI/17, volume: p.rattle*0.34/i, pitch: 1.05 + 0.18*i });
  }
  if (paired) fx.sound('hit', { at: shut + lag, volume: 0.32, pitch: 0.95 });
  fx.signal('closed', shut + lag);
}

export default defineEffect({
  id: 'light.swinging-mirror-door',
  title: 'Swinging mirror door light',
  category: 'light',
  use: 'Place at the centre of a medicine cabinet to sweep a reflected beam across the room as its mirror swings out and clicks shut.',
  find: {
    en: ['swinging mirror door light', 'medicine cabinet reflection', 'glint on a hinged mirror', 'bathroom mirror swinging shut'],
    zh: ['镜柜门摆动反光', '浴室镜门开合', '镜面扫光', '药柜门闪光'],
  },
  events: ['chest.open'], timing: 'once', duration, extent: 1.85, kind: 'lightcast', objects: ['cabinet', 'mirror'],
  params: {
    width: { default: 0.39, min: 0.29, max: 0.53, about: 'Half-width of the cabinet and its doors relative to the light sweep.' },
    swing: { default: 1.16, min: 0.62, max: 1.34, about: 'Farthest hinge angle in radians before the door swings back.' },
    openTime: { default: 0.72, min: 0.4, max: 0.96, about: 'Seconds to reach the widest opening before the return swing.' },
    rattle: { default: 0.3, min: 0.05, max: 1.15, about: 'Strength of the diminishing rebounds against the latch.' },
    bevel: { default: 0.049, min: 0.028, max: 0.094, about: 'Width of the raised rim around each pane.' },
    gleam: { default: 0.115, min: 0.05, max: 0.23, about: 'Breadth of the diagonal window reflection on the glass.' },
    fan: { default: 0.185, min: 0.06, max: 0.32, about: 'Spread of the light reflected out into the room.' },
    doors: { default: 1, min: 1, max: 2, about: 'One full mirror or two matching leaves hinged at opposite edges.' },
    silver: { default: 1, min: 0.08, max: 1, about: 'Strength of the mirror finish, from satin panels to bright silvered glass.' },
  },
  variants: {
    rattlingCabinet: {
      about: 'Twin wooden cabinet doors swing shut and bounce against the catches with a short clatter.',
      colors: ['#c68248', '#592c22', '#ffb952', '#ffdea3'], params: { doors: 2, width: 0.52, bevel: 0.084, silver: 0.1, rattle: 1.15, openTime: 0.9 },
      parts: { reflection: { off: true }, glint: { off: true } },
    },
    dressingRoom: {
      about: 'A broad pair of vanity mirrors swings slowly through a rose-coloured spotlight.',
      colors: ['#f690bb', '#57264c', '#febe7e', '#fff5de'], speed: 0.78, params: { doors: 2, width: 0.51, swing: 0.82, fan: 0.29, gleam: 0.18 },
    },
    moonSliver: {
      about: 'A narrow, almost edge-on mirror casts a thin blade of moonlight from a dark alcove.',
      colors: ['#739ded', '#232341', '#9de8ff', '#f5fcff'], params: { width: 0.3, swing: 1.33, fan: 0.064, gleam: 0.052, bevel: 0.03 },
    },
    goldenWave: {
      about: 'Twin gilded mirror panels swing open in turn and sweep a broad wave of golden light across the room.',
      colors: ['#ffd45c', '#7a4a12', '#ffb01f', '#fff6cc'], speed: 0.9,
      params: { doors: 2, width: 0.5, swing: 0.98, openTime: 0.8, rattle: 0.8, fan: 0.32, gleam: 0.2, silver: 1 },
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
