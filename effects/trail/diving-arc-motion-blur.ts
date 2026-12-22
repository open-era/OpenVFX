import { defineEffect, type Fx } from '../../core/index.ts';

type Params = 'span' | 'drop' | 'arch' | 'width' | 'persistence' | 'spread' | 'streaks';

function dive(fx: Fx<Params>, calm: boolean) {
  const { span, drop, arch, width, persistence, spread, streaks } = fx.p;
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const broad = width * Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const flight = 1 - persistence;

  // Keep all the passes on the same 3D parabola. Sample the part of the
  // flight that is still exposed, with the oldest samples at the tail.
  function pass(name: string, color: 'secondary' | 'primary' | 'accent' | 'core',
    weight: number, offset: number, lag: number, memory: number, opacity: number, zLayer: number) {
    const head = (u: number) => calm ? 0.94 - lag : clamp((u - lag) / flight);
    const tail = (u: number) => calm ? 1 - memory : clamp((u - lag - persistence * memory) / flight);
    fx.ribbon({
      name, color, dur: 0.62, segments: 34, glow: color === 'core' ? 0.65 : 0.24,
      alpha: flat ? 1 : u => opacity * clamp((1 - u) / 0.21),
      width: u => {
        const exposure = calm ? Math.sin(Math.PI * u) : clamp((head(u) - tail(u)) * 4);
        return broad * weight * exposure;
      },
      taper: s => Math.pow(s, 0.88) * Math.sqrt(clamp((1 - s) * 9)),
      path(s, u): [number, number, number] {
        const t = tail(u) + (head(u) - tail(u)) * s;
        const dx = span * (1.35 - 0.7 * t);
        const dy = 4 * arch * (1 - 2 * t) - 2 * drop * t;
        const converge = 0.32 + 0.68 * Math.sin(Math.PI * t);
        const normal = offset * broad * converge * (1 - 0.48 * s) / Math.hypot(dx, dy);
        const arcZ = (0.09 * span + 0.55 * arch) * Math.sin(Math.PI * t);
        const zOff = zLayer * converge * (1 - 0.4 * s);
        return [
          span * (t * (1.35 - 0.35 * t) - 0.5) - dy * normal,
          drop * (0.4 - t * t) + 4 * arch * t * (1 - t) + dx * normal,
          arcZ + zOff,
        ];
      },
    });
  }

  pass('blur', 'secondary', flat ? 1.12 : 1.55, 0, 0, 1, 0.48, -0.02);
  pass('wake', 'primary', 0.84, 0.11, 0, 0.88, 0.9, 0);
  pass('rim', 'accent', 0.32, -0.42, 0.018, 0.78, 0.92, 0.04);
  pass('wake', 'core', 0.17, 0.12, 0, 0.6, 1, 0.055);
  const count = Math.max(1, Math.round(streaks * Math.sqrt(fx.intensity)));
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const gap = (0.97 + Math.floor(i / 2) * 0.4) * Math.sqrt(spread);
    const separation = Math.min(broad * gap, span * gap * 0.16);
    const zFan = side * (0.36 + 0.18 * Math.floor(i / 2)) * broad * Math.sqrt(spread);
    pass('streaks', side > 0 ? 'accent' : 'primary', fx.rand.range(0.2, 0.31),
      side * separation / broad, persistence * fx.rand.range(0.09, 0.29), fx.rand.range(0.45, 0.64), 0.94, zFan);
  }
  fx.sound('whoosh', { at: 0.08, volume: 0.56, pitch: 1.15 });
}

export default defineEffect({
  id: 'trail.diving-arc-motion-blur',
  title: 'Diving arc motion blur trail',
  category: 'trail',
  use: 'Place between takeoff and landing to trace a quick forward dive that pitches steeply down.',
  find: {
    en: ['diving arc motion blur trail', 'swooping dive', 'plunging speed streaks', 'curved dash afterimage'],
    zh: ['俯冲弧线拖尾', '弧形运动模糊', '下落残影', '俯冲速度线'],
  },
  events: ['jump', 'dash'],
  timing: 'once',
  duration: 0.68,
  extent: 2.2,
  extentMax: 3.25,
  kind: 'sweep',
  objects: [],
  params: {
    span: { default: 3.6, min: 1.9, max: 4.6, about: 'Horizontal distance covered by the dive.' },
    drop: { default: 2.55, min: 0.3, max: 3.5, about: 'Height lost between launch and landing.' },
    arch: { default: 0.52, min: 0.1, max: 1.1, about: 'Extra lift halfway across the flight.' },
    width: { default: 0.5, min: 0.26, max: 0.72, about: 'Breadth of the moving blur.' },
    persistence: { default: 0.43, min: 0.26, max: 0.56, about: 'Fraction of the play that a trace stays visible.' },
    spread: { default: 1, min: 0.65, max: 1.4, about: 'Separation of the fine trails from the main wake.' },
    streaks: { default: 4, min: 1, max: 6, about: 'Number of trailing speed lines.' },
  },
  variants: {
    catTail: {
      about: 'A warm rounded blur follows a quick flick of a cat’s tail.',
      colors: ['#ea9440', '#71302b', '#ffda92'], speed: 1.32,
      params: { span: 2.25, arch: 1.05, drop: 0.32, width: 0.45, streaks: 2, persistence: 0.5 },
    },
    plunge: {
      about: 'A narrow cold streak marks a steep dive from above.',
      colors: ['#49dffa', '#316bde', '#9fffee'],
      params: { span: 1.95, arch: 0.16, drop: 3.4, width: 0.36, persistence: 0.32 },
    },
    glide: {
      about: 'A broad slow descent leaves a fan of violet afterimages.',
      colors: ['#ba8cfb', '#513892', '#f492df'], speed: 0.74,
      params: { drop: 1.4, span: 4.3, streaks: 6, spread: 1.18, persistence: 0.55 },
    },
  },
  build(fx) { dive(fx, false); },
  reduced(fx) { dive(fx, true); },
});
