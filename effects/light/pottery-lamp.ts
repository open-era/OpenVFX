import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { potteryBeam, potteryClay, potteryShade, potteryWheel } from '../../shapes/pottery-lamp.ts';

type Params = 'turns' | 'dimStart' | 'afterglow' | 'shadeWidth' | 'beamWidth' | 'clayHeight' | 'neck' | 'wheelRadius' | 'grooves';

function scene(motion: number) {
  return function build(fx: Fx<Params>): void {
    const { turns, dimStart, afterglow, shadeWidth, beamWidth, clayHeight, neck, wheelRadius, grooves } = fx.p;
    const phase = fx.rand.range(0, TAU);
    const k = Math.sqrt(fx.intensity);
    const angle = (u: number) => phase + TAU * turns * motion * u * (1.14 - 0.14 * u);
    const power = (u: number) => 1 - (1 - afterglow) * ease.smooth(clamp01((u - dimStart) / 0.43));
    // Pull the whole tableau in together so the pot never lifts off its wheel.
    const zoom = (u: number) => k * (1 - ease.smooth(clamp01((u - 0.81) / 0.165)));
    const span = (radius: number) => (u: number) => zoom(u) * radius;
    const place = (height: number) => (u: number) => [0, zoom(u) * height] as const;

    fx.shape(potteryBeam, {
      name: 'beam', pos: place(-0.14), size: [span(beamWidth), span(1.35)],
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0.42,
      p: { power, spread: 1, aperture: 0.56 * shadeWidth / beamWidth },
    });
    fx.light({
      name: 'beam', pos: [0, 0.45 * k], color: 'accent', radius: 1.6 * beamWidth * k,
      intensity: (u) => power(u) * zoom(u),
    });
    fx.shape(potteryShade, {
      name: 'lamp', pos: place(1.38), size: [span(shadeWidth), span(0.74)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { power },
    });
    fx.shape(potteryWheel, {
      name: 'wheel', pos: place(-1.29), size: [span(wheelRadius), span(0.47)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { angle, power },
    });
    fx.shape(potteryClay, {
      name: 'clay', pos: place(-1.22 + 0.86 * clayHeight), size: [span(1.04), span(clayHeight)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { angle, power, grooves, neck },
    });
    fx.sound('sweep', { volume: 0.18, pitch: 0.68 });
    fx.sound('pop', { at: dimStart * fx.duration, volume: 0.12, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'light.pottery-lamp',
  title: 'Dimming lamp over spinning clay',
  category: 'light', kind: 'lightcast', objects: ['lamp', 'wheel', 'clay'],
  use: 'Center on a pottery station as the pendant lamp dims and wet clay keeps turning on the wheel.',
  find: {
    en: ['dimming lamp over spinning clay', 'pottery wheel light', 'potter throwing a vase', 'fading studio lamp', 'rotating wet clay', 'ceramics workshop'],
    zh: ['旋转陶泥上方的吊灯渐暗', '陶轮灯光', '陶艺拉坯', '湿陶土反光', '陶艺工作室'],
  },
  events: ['level.complete'], timing: 'once', duration: 3.2,
  extent: 2.16, extentMax: 2.38, elemental: true,
  params: {
    turns: { default: 2.3, min: 0.65, max: 3.6, about: 'Number of revolutions of the wheel and wet clay before the scene closes.' },
    dimStart: { default: 0.21, min: 0.05, max: 0.36, about: 'Fraction of the scene spent at full light before dimming.' },
    afterglow: { default: 0.14, min: 0.04, max: 0.56, about: 'Fraction of the lamp power left on the clay after dimming.' },
    shadeWidth: { default: 0.85, min: 0.58, max: 1.15, about: 'Half-width of the pendant hood and its light opening.' },
    beamWidth: { default: 1.72, min: 1.3, max: 2.3, about: 'Half-width of the spread of light over the wheel.' },
    clayHeight: { default: 0.86, min: 0.56, max: 0.99, about: 'Half-height of the vessel above the wheel head.' },
    neck: { default: 0.49, min: 0.27, max: 0.75, about: 'Width of the opening relative to the belly of the pot.' },
    wheelRadius: { default: 1.56, min: 1.2, max: 2.05, about: 'Radius of the rotating wheel beneath the clay.' },
    grooves: { default: 6, min: 3, max: 10, about: 'Number of finger ridges running around the clay.' },
  },
  variants: {
    terracotta: {
      about: 'An amber work light dims late over a wide earthenware bowl.',
      colors: ['#e97748', '#71312b', '#ffbd53', '#fff2ce'],
      params: { clayHeight: 0.58, neck: 0.73, dimStart: 0.35, beamWidth: 2.1 },
    },
    porcelain: {
      about: 'A cool narrow spotlight lingers on a tall porcelain vase with a pinched neck.',
      colors: ['#bce8f3', '#25477a', '#7ecbff', '#f2faff'],
      params: { clayHeight: 0.99, neck: 0.29, beamWidth: 1.34, grooves: 3, afterglow: 0.49 },
    },
    closingTime: {
      about: 'A violet lamp fades early while the last turn of a small studio wheel winds down.',
      colors: ['#c884b1', '#522566', '#fc9c66', '#ffedc9'],
      speed: 0.76, params: { wheelRadius: 1.21, shadeWidth: 0.61, turns: 0.88, dimStart: 0.06, afterglow: 0.05 },
    },
    grindstone: {
      about: 'A tilted dark iron shade hangs over a bare grey grindstone wheel spinning fast without a pot.',
      colors: ['#9ea7b0', '#30353d', '#ffb057', '#fff3d4'],
      speed: 1.4,
      params: { wheelRadius: 2.02, shadeWidth: 1.12, beamWidth: 2.25, turns: 3.2, dimStart: 0.32, afterglow: 0.24 },
      parts: {
        clay: { off: true },
        wheel: { colors: ['#7d8790', '#3c434a', '#b9c3cb'], stretch: [1, 1.32], offset: [0, 0.06] },
        lamp: { rotation: 0.14, offset: [-0.12, 0.04] },
      },
    },
  },
  build: scene(1), reduced: scene(0.11),
});
