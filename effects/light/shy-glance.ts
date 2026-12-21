import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, disc } from '../../shapes/basic.ts';

const phase = (t: number, start: number, end: number) =>
  ease.smooth(Math.max(0, Math.min(1, (t - start) / (end - start))));

function build(fx: Fx) {
  const { span, arch, dip, pause, length, width, glint } = fx.p as
    Record<'span' | 'arch' | 'dip' | 'pause' | 'length' | 'width' | 'glint', number>;
  const calm = fx.reduced;
  const travel = calm ? 0.48 : 1;
  const weight = Math.sqrt(fx.intensity) * (calm ? 1.18 : 1);
  const reach = span * travel;
  const height = arch * travel * fx.rand.range(0.86, 1.14);
  const stop = fx.rand.range(0.49, 0.59);
  const tilt = fx.rand.range(-0.18, 0.18);
  const arrive = 0.29;
  const leave = arrive + pause / fx.duration;
  const progress = (u: number) => stop * phase(u, 0, arrive) + (1 - stop) * phase(u, leave, 0.84);
  const held = (u: number) => phase(u, arrive - 0.07, arrive + 0.04) * (1 - phase(u, leave - 0.03, leave + 0.08));
  const size = (u: number) => weight * phase(u, 0, 0.09) * (1 - phase(u, 0.78, 0.98));
  const point = (p: number, offset = 0): Vec2 => [
    reach * (p - 0.5),
    height * (4 * p * (1 - p) - 0.35) - travel * dip * phase(p, stop, 1) + offset,
  ];
  const pos = (u: number) => point(progress(u));

  // Shorten the tail from behind while the leading light waits at the crest.
  const trace = (s: number, u: number, offset: number): Vec2 => {
    const head = progress(u);
    const gathered = Math.min(stop, length) * (1 - 0.42 * phase(u, arrive, leave));
    const lag = Math.min(length, Math.min(head, gathered) + Math.max(0, head - stop))
      * (1 - phase(u, 0.75, 0.96));
    const gap = Math.min(1, reach * lag / (3.5 * width));
    return point(head - lag * (1 - s), offset * gap * Math.sin(Math.PI * s) * size(u));
  };
  const trailAlpha = (u: number) => 1 - phase(u, 0.84, 0.96);
  fx.ribbon({
    name: 'trail', path: (s, u) => trace(s, u, 0), segments: 28,
    width: u => width * size(u), taper: s => Math.pow(s, 0.65), alpha: trailAlpha,
    color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.42,
  });
  fx.ribbon({
    name: 'reflection', path: (s, u) => trace(s, u, -width * 0.92), segments: 24,
    width: u => width * 0.43 * size(u), taper: s => Math.sin(Math.PI * s), alpha: trailAlpha,
    color: ['accent', 'secondary', 'secondary'], glow: 0.45,
  });
  fx.shape(disc, {
    name: 'bead', pos, size: u => glint * size(u) * (1 - 0.22 * held(u)),
    color: 'accent', color2: 'primary', glow: 0.52, p: { hole: -0.12, radius: 0.76 },
  });
  fx.shape(burst, {
    name: 'catchlight', pos, rot: tilt,
    size: u => glint * size(u) * (calm ? 1.44 : 1.88) * held(u),
    color: 'core', color2: 'accent', glow: 0.68,
    p: { radius: 0.92, spikes: 4, sharp: 2.5, inner: 0.23, jitter: 0 },
  });
  fx.sound('hit', { at: arrive * fx.duration, pitch: 1.7, volume: 0.08 });
}

export default defineEffect({
  id: 'light.shy-glance', category: 'light', title: 'Shy glance',
  use: 'Centre at eye level when a character steals a glance, hesitates and looks down and away.',
  find: {
    en: ['shy glance light trail pauses', 'hesitant gaze', 'bashful eye glint', 'fleeting look away', 'light trail stops then dips'],
    zh: ['害羞的眼神光迹停顿', '欲言又止的目光', '羞涩一瞥', '眼中微光移开'],
  },
  timing: 'once', duration: 1.08, extent: 1.1, extentMax: 1.55,
  kind: 'trail', objects: [], events: ['ui.select'], elemental: true,
  params: {
    span: { default: 1.6, min: 1.1, max: 2.2, about: 'Horizontal distance covered by the glance.' },
    arch: { default: 0.31, min: 0.12, max: 0.54, about: 'Rise of the gaze before it stops.' },
    dip: { default: 0.27, min: 0.08, max: 0.56, about: 'Extra depth of the downcast finish.' },
    pause: { default: 0.29, min: 0.14, max: 0.4, about: 'Seconds the catchlight waits before looking away.' },
    length: { default: 0.55, min: 0.32, max: 0.86, about: 'Fraction of the glance left glowing behind the bead.' },
    width: { default: 0.14, min: 0.08, max: 0.21, about: 'Thickness of the trail and spacing of its reflection.' },
    glint: { default: 0.16, min: 0.1, max: 0.23, about: 'Size of the leading bead and its four-point catchlight.' },
  },
  variants: {
    timid: { about: 'A small blush of light waits longer before dropping steeply.', colors: ['#ff8199', '#ca4a95', '#ffcd9a'], params: { span: 1.16, pause: 0.39, dip: 0.5, length: 0.4 } },
    sidelong: { about: 'A narrow glint skims sideways with only a brief hesitation.', params: { span: 2.12, arch: 0.14, dip: 0.1, width: 0.09, pause: 0.15 }, speed: 1.18 },
    wistful: { about: 'A broad lilac arc hangs in the air after a slow upward look.', colors: ['#ab94ff', '#6652db', '#fface6'], params: { length: 0.84, glint: 0.21, arch: 0.51, width: 0.18 }, speed: 0.78 },
  },
  build, reduced: build,
});
