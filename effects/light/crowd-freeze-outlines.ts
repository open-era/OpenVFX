import { defineEffect, ease } from '../../core/index.ts';
import { crowdContour } from '../../shapes/light-crowd-freeze-outlines.ts';

const duration = 2.4;
const stop = 0.24;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'light.crowd-freeze-outlines',
  title: 'Crowd freezes with glowing outlines',
  category: 'light',
  use: 'Centre on the stands when time stops to trace the cheering spectators in light, then release them together.',
  find: {
    en: ['crowd freezes with glowing outlines', 'time stop audience rim light', 'spectator silhouettes traced in light', 'freeze frame cheering fans', 'glowing crowd edges'],
    zh: ['人群定格轮廓发光', '时间停止观众描边', '看台人群发光剪影', '欢呼人群静止', '球迷轮廓光'],
  },
  events: ['hit.heavy'], timing: 'once', duration, elemental: true,
  extent: 3.7, extentMax: 4.9, kind: 'rim', objects: ['spectators'],
  params: {
    count: { default: 7, min: 5, max: 8, about: 'Total number of spectators shared between the two staggered rows.' },
    pitch: { default: 1.48, min: 1.17, max: 1.65, about: 'Spacing between seats in world units.' },
    height: { default: 1.56, min: 1.24, max: 1.85, about: 'Scale of each spectator and the rise of the stands.' },
    width: { default: 0.06, min: 0.044, max: 0.085, about: 'Weight of the tracing line relative to the figure.' },
    bloom: { default: 0.14, min: 0.06, max: 0.23, about: 'Reach of light around the frozen silhouettes in soft styles.' },
    hold: { default: 0.45, min: 0.32, max: 0.54, about: 'Fraction of the play the cheering poses stay locked.' },
    trace: { default: 0.16, min: 0.08, max: 0.25, about: 'Fraction of the play the rising light takes to reach the fists.' },
  },
  variants: {
    bleachers: { about: 'Pack smaller figures into two full rows of brightly outlined fans.', params: { count: 8, pitch: 1.18, height: 1.28, width: 0.081 } },
    afterimage: { about: 'Leave just the luminous contours hanging in the air for a long time stop.', parts: { spectators: { off: true } }, params: { hold: 0.54, bloom: 0.22 }, speed: 0.8 },
    closeUp: { about: 'Catch a small group at close range with a quick fine stroke of light.', params: { count: 5, pitch: 1.62, height: 1.83, trace: 0.08, width: 0.045 }, speed: 1.25 },
  },
  build(fx) {
    const { count, pitch, height, width, bloom, hold, trace } = fx.p as Record<'count' | 'pitch' | 'height' | 'width' | 'bloom' | 'hold' | 'trace', number>;
    const resume = stop + hold;
    const strength = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.22 : 1;
    const seats = Math.round(count);
    for (const upper of [true, false]) {
      const n = upper ? Math.ceil(seats / 2) : Math.floor(seats / 2);
      const offset = seats % 2 ? 0 : upper ? -0.25 : 0.25;
      for (let i = 0; i < n; i++) {
        const seat = i - (n - 1) / 2 + offset;
        const x = seat * pitch;
        const scale = height * (upper ? 0.84 : 1) * (0.93 + 0.12 * fx.rand.next());
        const y = height * ((upper ? 0.32 : -0.35) + 0.11 * (fx.rand.next() - 0.5));
        const tilt = (fx.rand.next() - 0.5) * 0.24;
        const delay = fx.rand.next() * 0.055;
        const hair = fx.rand.next() < 0.35 ? 0.087 : 0;
        const left = 0.36 + 0.63 * fx.rand.next();
        const right = 1.23 - left + 0.12 * fx.rand.next();
        // The cheer's clock stops; the contour's clock keeps running over the still poses.
        const beat = (u: number) => smooth((Math.min(u, stop) - delay) / 0.26) + 0.27 * smooth((u - resume) / 0.07)
          - 1.13 * smooth((u - resume - 0.07) / 0.18);
        const arm = (peak: number, u: number) => peak * (1 + motion * (beat(u) - 1));
        const enter = (u: number) => smooth((u - delay * 0.5) / 0.105);
        const exit = (u: number) => smooth((u - 0.77 - delay * 0.6) / 0.15);
        const start = stop - 0.02 + Math.abs(seat) * 0.023;
        const sweep = (u: number) => smooth((u - start) / trace) * (1 - smooth((u - resume) / 0.14));
        const pose = {
          tilt, hair, spread: Math.min(1, 0.91 * pitch / scale), sweep: (u: number) => -0.88 + 1.91 * sweep(u),
          left: (u: number) => arm(left, u), right: (u: number) => arm(right, u),
          cut: (u: number) => 0.96 - 1.79 * enter(u),
        };
        const size = (u: number) => scale * (1 - exit(u));
        // Place the two bleacher tiers in real Z depth along a slight arena curve; offset rims just forward.
        const z = (upper ? -0.68 : 0.42) * height + 0.14 * Math.abs(seat) + 0.08 * (fx.rand.next() - 0.5);
        const pos = (u: number): [number, number, number] => [x, y + scale * (motion * 0.13 * (beat(u) - 1) - 0.55 * exit(u)), z];
        const rimPos = (u: number): [number, number, number] => [x, y + scale * (motion * 0.13 * (beat(u) - 1) - 0.55 * exit(u)), z + 0.03 * scale];
        const visible = (u: number) => enter(u) > 0 && exit(u) < 1 ? 1 : 0;
        fx.shape(crowdContour, {
          name: 'spectators', dur: duration, pos, facing: 'upright', size, alpha: visible, glow: 0,
          color: upper ? 'secondary' : 'primary', color2: upper ? 'primary' : 'secondary', p: pose,
        });
        fx.shape(crowdContour, {
          name: upper ? 'farRims' : 'nearRims', dur: duration, pos: rimPos, facing: 'upright', size,
          color: upper ? 'primary' : 'accent', color2: upper ? 'accent' : 'primary', color3: 'core',
          alpha: u => sweep(u) > 0 ? visible(u) : 0, glow: upper ? 0.44 : 0.64,
          p: { ...pose, rim: 1, strokeSize: width * (0.65 + 0.35 * strength + 0.38 * fx.look.solid), flare: bloom * strength },
        });
      }
    }
    fx.signal('freeze', stop * duration);
    fx.signal('resume', resume * duration);
    fx.sound('click', { at: stop * duration, volume: 0.54 });
    fx.sound('rise', { at: stop * duration, pitch: 1.35, volume: 0.28 });
    fx.sound('whoosh', { at: resume * duration, volume: 0.31 });
  },
});
