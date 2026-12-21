import { defineEffect } from '../../core/index.ts';
import { glassReflex, pinchGuide, tipBezel, tipMagnifier } from '../../shapes/claw-tip-lenses.ts';

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'screen.claw-tip-lenses',
  title: 'Claw tip lenses',
  category: 'screen',
  use: 'Place over the toy pile at the centre of a closing grabber, or attach one lens to each moving tip with singleTip.',
  find: {
    en: ['claw tips magnify toys', 'claw machine prize zoom', 'moving magnifying glasses', 'grabber fingertip lenses', 'inspect plush toys'],
    zh: ['抓娃娃机爪尖放大玩具', '夹爪放大镜', '移动透镜', '放大奖品'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 2, extent: 2.08, extentMax: 2.85,
  kind: 'shimmer', objects: [], needs: ['scene-image'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of claw tips, or one to track a single game anchor.' },
    radius: { default: 0.64, min: 0.4, max: 0.8, about: 'Half-size of each lens in world units.' },
    spread: { default: 1.29, min: 1, max: 1.72, about: 'Open jaw radius measured from the grab centre.' },
    pinch: { default: 0.76, min: 0.22, max: 1, about: 'Fraction of the available gap closed during the grab.' },
    zoom: { default: 2.05, min: 1.25, max: 3, about: 'Magnification of the prize at full focus.' },
    rim: { default: 0.155, min: 0.1, max: 0.24, about: 'Thickness of the polished edge relative to the lens size.' },
    turn: { default: 0.36, min: -0.7, max: 0.7, about: 'Twist of the grabber in radians as it closes.' },
    focusTime: { default: 0.57, min: 0.35, max: 0.72, about: 'Fraction of the play before the jaws settle on the prize.' },
  },
  variants: {
    singleTip: { about: 'A single large loupe stays centred on a game-controlled fingertip.', params: { count: 1, radius: 0.8, zoom: 2.7 } },
    pincers: { about: 'Two opposed lenses close quickly on a small prize.', params: { count: 2, pinch: 1, focusTime: 0.38, turn: -0.25 } },
    wideGrab: { about: 'Four small lenses search a wider bed of toys.', params: { count: 4, radius: 0.49, spread: 1.58, pinch: 0.57, turn: 0.65 } },
  },
  build(fx) {
    const { count, radius, spread, pinch, zoom, rim, turn, focusTime } = fx.p as Record<
      'count' | 'radius' | 'spread' | 'pinch' | 'zoom' | 'rim' | 'turn' | 'focusTime', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const angle = fx.rand.range(-0.19, 0.19) + (n === 3 ? Math.PI / 2 : n === 4 ? Math.PI / 4 : 0);
    const gleam = fx.rand.range(-0.18, 0.18);
    const motion = fx.reduced ? 0.16 : 1;
    const closed = n === 1 ? 0 : radius * 0.99 / Math.sin(Math.PI / n);
    const open = n === 1 ? 0 : Math.max(spread, closed + 0.19);
    const focus = (u: number) => smooth((u - 0.09) / (focusTime - 0.09)) * (1 - smooth((u - 0.77) / 0.22));
    const aperture = (u: number) => smooth(u / 0.14) * (1 - smooth((u - 0.81) / 0.165));
    const size = (u: number) => k * radius * aperture(u) * (0.8 + 0.2 * focus(u));
    const power = (u: number) => 1 + (zoom - 1) * aperture(u) * (0.48 + 0.52 * focus(u));
    const bearing = (i: number, u: number) => angle + i * 2 * Math.PI / n + motion * turn * focus(u);
    const reach = (u: number) => k * (open - (open - closed) * pinch * (0.5 + motion * (focus(u) - 0.5)));
    const centre = (i: number, u: number, extra = 0): [number, number] => {
      const a = bearing(i % n, u);
      const r = reach(u) + extra;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    const at = (i: number, axis: 0 | 1) => (u: number) => centre(i, u)[axis];
    // Unused shader slots repeat a real centre so they never magnify an extra patch of the scene.
    fx.post(tipMagnifier, {
      name: 'lenses', anchored: true, fallback: 'none',
      p: { ax: at(0, 0), ay: at(0, 1), bx: at(1, 0), by: at(1, 1),
        cx: at(2, 0), cy: at(2, 1), dx: at(3, 0), dy: at(3, 1), radius: size, zoom: power },
    });
    for (let i = 0; i < n; i++) {
      const pos = (u: number) => centre(i, u);
      fx.shape(tipBezel, { name: 'rims', pos, size, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { thickness: rim + 0.055 * fx.look.solid }, glow: 0.08 });
      fx.shape(glassReflex, { name: 'lenses', pos, size, color: 'accent', color2: 'core', color3: 'primary',
        p: { zoom: power }, rot: u => gleam + motion * (focus(u) - 0.5) * 0.58, glow: 0.25 });
      fx.shape(pinchGuide, { name: 'guides', pos: u => centre(i, u, size(u) * (1.29 - 0.07 * focus(u))),
        rot: u => bearing(i, u) - Math.PI / 2, size: u => 0.42 * size(u), color: 'accent', color2: 'secondary' });
    }
    fx.sound('hit', { at: fx.duration * focusTime, volume: 0.18, pitch: 1.65 });
  },
});
