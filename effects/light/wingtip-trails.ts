import { defineEffect } from '../../core/index.ts';

const tau = 2 * Math.PI;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// A banked, top-down view. The same shoulder and wrist motion drives both
// the flight feathers and the history sampled by the two streamers.
const flight = (calm: boolean): Parameters<typeof defineEffect>[0]['build'] => function build(fx) {
  const { birds, span, reach, beats, afterglow, thickness, spiral, sweep } = fx.p as Record<'birds' | 'span' | 'reach' | 'beats' | 'afterglow' | 'thickness' | 'spiral' | 'sweep', number>;
  const count = Math.round(birds);
  const weight = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, tau);
  const dur = 2.25;
  const travel = calm ? 0.3 : 1;
  const coil = calm ? 0 : spiral;
  const envelope = (u: number) => smooth(u / 0.115) * smooth((0.95 - u) / 0.17);
  const fly = (u: number) => 0.5 + travel * (u / 0.95 - 0.5);

  for (let i = 0; i < count; i++) {
    const lane = i - (count - 1) / 2;
    const delay = Math.abs(lane) * 0.052;
    const offset = tau * i / count;
    const radius = span * weight * (count === 1 ? 1 : 0.57) * (1 - 0.11 * Math.abs(lane));
    const pose = (u: number) => {
      const t = fly(u);
      const turn = tau * (1.65 * t + 0.06) + offset;
      const arc = Math.PI * (t - delay);
      const orbit = reach * (0.78 - 0.26 * t);
      const x = (1 - coil) * reach * (2 * t - 1 - delay) + coil * orbit * Math.cos(turn);
      const y = (1 - coil) * (lane * span * 1.42 + sweep * (0.55 - Math.sin(arc)))
        + coil * (reach * (0.83 - 1.66 * t) + orbit * 0.32 * Math.sin(turn));
      const dx = (1 - coil) * 2 * reach - coil * (orbit * tau * 1.65 * Math.sin(turn) + 0.26 * reach * Math.cos(turn));
      const dy = -(1 - coil) * sweep * Math.PI * Math.cos(arc)
        + coil * (-1.66 * reach + 0.32 * (orbit * tau * 1.65 * Math.cos(turn) - 0.26 * reach * Math.sin(turn)));
      // Pitch into the descent before the projected horizontal velocity reverses.
      const yaw = Math.atan2(dy - coil * reach * 2.2, dx);
      const flap = Math.sin(t * tau * beats + phase + 1.3 * i);
      const r = radius * envelope(u) * (1 + coil * 0.18 * Math.sin(turn));
      return { x, y, c: Math.cos(yaw) * r, s: Math.sin(yaw) * r, flap, r };
    };
    const point = (p: ReturnType<typeof pose>, a: number, b: number): [number, number] =>
      [p.x + p.c * a - p.s * b, p.y + p.s * a + p.c * b];
    const wing = (s: number, u: number, side: number): [number, number] => {
      const p = pose(u);
      const bend = (0.4 + 0.14 * p.flap) * s * s;
      return point(p, 0.04 + 0.18 * Math.sin(Math.PI * s) - bend, side * s * (0.86 + 0.14 * p.flap));
    };
    for (const side of [-1, 1]) {
      const wake = (s: number, u: number) => {
        const history = afterglow / (1 + coil * afterglow * 2.8);
        const memory = Math.min(history, Math.max(0, u - 0.11)) * smooth((0.945 - u) / 0.15);
        return wing(1, u - (1 - s) * memory, side);
      };
      const strength = (u: number) => thickness * weight * smooth((u - 0.11) / 0.1) * smooth((0.94 - u) / 0.16);
      fx.ribbon({
        name: 'aura', dur, segments: 20, path: wake, width: u => strength(u) * (flat ? 1.25 : 2.2),
        taper: s => s ** 0.8, color: ['secondary', 'primary', 'accent'], alpha: flat ? 1 : 0.28, glow: 0.68,
      });
      fx.ribbon({
        name: 'trails', dur, path: wake, width: u => strength(u) * (flat ? 0.59 : 0.78),
        taper: s => Math.sqrt(s), color: ['primary', 'core', 'core'], glow: 0.72,
      });
      fx.ribbon({
        name: 'wings', dur, segments: 14, path: (s, u) => wing(s, u, side),
        width: u => 0.34 * pose(u).r, taper: s => (1 - s) ** 0.68 * (0.64 + 1.4 * s),
        color: ['secondary', 'primary', 'accent'], glow: 0.1,
      });
      fx.ribbon({
        name: 'tail', dur, segments: 6, path: (s, u) => point(pose(u), -0.14 - 0.59 * s, side * 0.28 * s ** 1.5),
        width: u => 0.16 * pose(u).r, taper: s => 1 - s ** 1.6, color: ['primary', 'secondary'],
      });
      fx.ribbon({
        name: 'tips', dur, segments: 4, path: (s, u) => wing(0.81 + 0.24 * s, u, side),
        width: u => pose(u).r * 0.12, taper: s => Math.sin(Math.PI * s), color: ['accent', 'core'], glow: 0.9,
      });
    }
    fx.ribbon({
      name: 'body', dur, segments: 14, path: (s, u) => point(pose(u), -0.4 + 0.94 * s, 0),
      width: u => pose(u).r * 0.24,
      taper: s => s > 0.84 ? 0.36 * (1 - s) / 0.16
        : Math.sin(Math.PI * s / 0.86) ** 0.8 + 0.53 * Math.exp(-((s - 0.765) ** 2) * 165),
      color: ['secondary', 'accent', 'core'], glow: 0.12,
    });
  }
  fx.sound('whoosh', { at: 0.14, volume: 0.34 });
  fx.sound('sparkle', { at: 0.72, volume: 0.26 });
};

export default defineEffect({
  id: 'light.wingtip-trails',
  title: 'Pale wingtip trails',
  category: 'light',
  use: 'Place the middle of a bird’s flight over a landmark to trace both wingtips in pale light.',
  find: {
    en: ['pale light trailing bird wingtips', 'glowing wingtip trails', 'swallow with twin light ribbons', 'luminous bird flight'],
    zh: ['鸟翼尖拖着淡淡的光', '发光翼尖轨迹', '飞燕双光带'],
  },
  events: ['checkpoint', 'level.complete'],
  timing: 'once', duration: 2.4, extent: 3.45, extentMax: 4.9,
  kind: 'trail', objects: ['wings', 'tail', 'body'], elemental: true,
  params: {
    birds: { default: 1, min: 1, max: 3, about: 'Number of birds sharing the flight.' },
    span: { default: 1.18, min: 0.8, max: 1.44, about: 'Distance from breast to wingtip at full stretch.' },
    reach: { default: 3, min: 2.15, max: 3.8, about: 'Half the width of the flight path.' },
    beats: { default: 3, min: 1, max: 4, about: 'Wingbeats over the course of the pass.' },
    afterglow: { default: 0.36, min: 0.16, max: 0.52, about: 'Fraction of the pass retained in each trail.' },
    thickness: { default: 0.165, min: 0.085, max: 0.23, about: 'Width of the luminous streak behind each tip.' },
    spiral: { default: 0, min: 0, max: 1, about: 'Blend from a sweeping pass at zero to a descending spiral.' },
    sweep: { default: 1.34, min: 0.4, max: 1.95, about: 'Depth of the swoop during a crossing.' },
  },
  variants: {
    crossingDives: { about: 'Two swallows dive past each other, crossing their icy wingtip trails.',
      params: { birds: 2, spiral: 0.7, reach: 3.8, span: 0.94, sweep: 0.4, beats: 2, afterglow: 0.48, thickness: 0.14 },
      colors: ['#79ddff', '#4861c9', '#e4fcff'] },
    spiralDive: { about: 'Three birds circle down together, tracing their descent in silver and blue.',
      params: { birds: 3, spiral: 1, span: 1.22, afterglow: 0.16, thickness: 0.105 }, colors: ['#78ccff', '#506ad3', '#cef9ff'] },
    sunsetPair: { about: 'Two swallows skim low together with long amber streamers.',
      params: { birds: 2, sweep: 0.52, beats: 2, afterglow: 0.49 }, colors: ['#ffae65', '#eb5368', '#ffe3a1'] },
    swift: { about: 'A small swift darts through a steep arc with short violet traces.', speed: 1.45,
      params: { span: 1.09, beats: 4, afterglow: 0.27, thickness: 0.2, sweep: 1.92 }, colors: ['#ad76ff', '#642ec8', '#f6caff'] },
    glowingOrigami: { about: 'A single glowing paper bird glides across in white-gold light with warm orange folds.',
      speed: 0.95, glow: 1.7, intensity: 1.15,
      params: { birds: 1, span: 1.38, reach: 3.25, beats: 1, afterglow: 0.4, thickness: 0.205, spiral: 0, sweep: 1.2 },
      colors: ['#ffe9b0', '#ff8a52', '#fffdf2'] },
    forkedTailArc: { about: 'A single bird sweeps an arc with twin mint light trails streaming from its forked tail.',
      glow: 1.35,
      params: { birds: 1, span: 1.3, reach: 3.2, beats: 3, afterglow: 0.5, thickness: 0.18, spiral: 0, sweep: 1 },
      colors: ['#9fffe0', '#237a78', '#f4fff8'],
      parts: {
        aura: { stretch: [1, 0.32], offset: [-0.2, -0.22] },
        trails: { stretch: [1, 0.32], offset: [-0.2, -0.22] },
        tips: { off: true },
        tail: { size: 2.5, brightness: 1.15 },
        wings: { opacity: 0.9 },
      } },
    circlingVulture: { about: 'A lone broad-winged vulture wheels overhead in a slow circle, dragging a long trail of golden light.',
      speed: 0.85, glow: 1.25, intensity: 1.05,
      params: { birds: 1, span: 1.44, reach: 3.7, beats: 1, afterglow: 0.48, thickness: 0.215, spiral: 1, sweep: 1.1 },
      colors: ['#ffc86a', '#8a4a1e', '#fff8e0'] },
    batWingArcs: { about: 'A dark bat flaps leathery violet wings through dusk, trailing short paired arcs of fading ember light.',
      glow: 1.25, intensity: 1.05,
      params: { birds: 1, span: 1.36, reach: 3.0, beats: 4, afterglow: 0.18, thickness: 0.155, spiral: 0.1, sweep: 1.5 },
      colors: ['#ff7b3d', '#8a3d9e', '#ffe0b8'],
      parts: {
        wings: { size: 1.45, brightness: 1, opacity: 1, colors: ['#3d1c52', '#7b3a96', '#2a1038'] },
        body: { size: 0.72, brightness: 0.85, colors: ['#3d1c52', '#7b3a96', '#ffb06a'] },
        tail: { off: true },
        aura: { opacity: 1, size: 0.95 },
      } },
  },
  build: flight(false),
  reduced: flight(true),
});
