import { defineEffect } from '../../core/index.ts';
import { flatColorRibbon } from '../../shapes/flat-color-ribbon.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function flow(fx: Parameters<Builder>[0], calm: boolean) {
  const { span, width, bend, waves, spread, drift, taper } = fx.p as Record<'span' | 'width' | 'bend' | 'waves' | 'spread' | 'drift' | 'taper', number>;
  const k = Math.sqrt(fx.intensity);
  const turn = Math.PI * 2;
  const phase = fx.rand.range(-0.28, 0.28);
  const smooth = (t: number) => {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  };
  const half = span * 0.52;

  // One strand's shared curves: its painted face and its 3D ribbon body follow the same wave in x and y.
  const strand = (side: number) => {
    const weight = side === 0 ? 1 : side === 1 ? 0.49 : 0.4;
    const lag = side === 0 ? 0 : side === 1 ? 0.06 : 0.12;
    const leave = (u: number) => calm ? 0 : smooth((u - 0.6) / 0.36);
    const envelope = (u: number) => smooth(u / 0.27) * smooth((0.96 - u) / 0.28);
    const colors = side === 0 ? ['secondary', 'primary', 'accent'] as const : side === 1
      ? ['primary', 'accent', 'secondary'] as const : ['accent', 'secondary', 'primary'] as const;
    const size = (u: number) => half * k * (calm ? 1 : 0.85 + 0.15 * envelope(u));
    const left = (u: number) => (1.92 * leave(u) - 1) / 1.04;
    const right = (u: number) => calm ? 1 / 1.04 : (1.52 * smooth(u / 0.36) - 0.52) / 1.04;
    const widthP = (u: number) => width * weight * envelope(u) / (2 * half);
    const phaseP = (u: number) => phase - turn * (u - 0.5) * drift * (calm ? 0.06 : 1);
    const offsetP = (u: number) => side * Math.min(spread, half * 0.96 - bend - width * 0.25) * (1 - leave(u)) / half;
    const ux = (s: number, u: number) => left(u) + (right(u) - left(u)) * s;
    const wave = (s: number, u: number) => {
      const x = ux(s, u);
      const a = 3.26726 * waves * x + phaseP(u);
      const arc = Math.max(0, Math.cos(1.63363 * x));
      return (bend / half) * Math.sin(a) + offsetP(u) * arc * Math.cos(0.75 * a);
    };
    return { weight, lag, leave, envelope, colors, size, left, right, widthP, phaseP, offsetP, ux, wave };
  };

  // 3D-first: every strand is a ribbon band winding through depth behind its painted face. Its x/y projection
  // follows the same wave and stays inside the opaque heart of the face, so flat 2D hosts draw exactly what they
  // drew before, while three.js gets a true spatial ribbon whose curve turns with the camera.
  for (const side of [-1, 1, 0]) {
    const st = strand(side);
    const name = side === 0 ? 'ribbon' : side === 1 ? 'crest' : 'wake';
    const margin = 0.05;
    const rMax = width * st.weight / (2 * half);
    const depthAmp = side === 0 ? 0.44 : side === 1 ? 0.32 : 0.27;
    const roll = side === 0 ? 1.35 : side === 1 ? 2.05 : 1.7;
    const phase3 = side === 0 ? 0.55 : side === 1 ? -1.15 : 1.9;
    fx.ribbon({
      name, at: st.lag, dur: 1.6 - st.lag, segments: 36, glow: 0,
      width: (u: number) => {
        const gate = Math.min(1, Math.max(0, (st.envelope(u) - 0.5) / 0.35));
        return 2 * st.size(u) * Math.max(0, st.widthP(u) - margin) * gate;
      },
      taper: (s: number) => Math.max(0, Math.sin(Math.PI * s) ** taper - margin / rMax),
      alpha: (u: number) => (u > 0.071 && u < 0.879 ? 1 : 0),
      color: [st.colors[0], st.colors[1], st.colors[2]],
      path: (s: number, u: number) => {
        const w = 2 * s - 1;
        const depth = depthAmp * st.size(u) * (0.5 + 0.5 * Math.sin(roll * Math.PI * w + phase3 + 0.4 * Math.sin(2.6 * u + phase3)));
        return [st.size(u) * st.ux(s, u), st.size(u) * st.wave(s, u), -0.06 - depth];
      },
    });
    if (side === 0) {
      // A deeper underside fold under the main band gives the ribbon body thickness as it rolls through space.
      fx.ribbon({
        name, at: st.lag, dur: 1.6 - st.lag, segments: 32, glow: 0,
        width: (u: number) => {
          const gate = Math.min(1, Math.max(0, (st.envelope(u) - 0.5) / 0.35));
          return 1.15 * st.size(u) * Math.max(0, st.widthP(u) - margin) * gate;
        },
        taper: (s: number) => Math.max(0, Math.sin(Math.PI * s) ** taper - margin / rMax),
        alpha: (u: number) => (u > 0.071 && u < 0.879 ? 1 : 0),
        color: [st.colors[2], st.colors[1], st.colors[0]],
        path: (s: number, u: number) => {
          const w = 2 * s - 1;
          const inner = Math.max(0, st.widthP(u) - margin);
          const local = Math.max(0, Math.sin(Math.PI * s) ** taper - margin / rMax);
          const depth = depthAmp * st.size(u) * (0.5 + 0.5 * Math.sin(roll * Math.PI * w + phase3 + 0.4 * Math.sin(2.6 * u + phase3)));
          return [st.size(u) * st.ux(s, u), st.size(u) * (st.wave(s, u) - 0.3 * inner * local), -0.06 - depth - 0.24 * st.size(u)];
        },
      });
    }
  }

  // The two slivers peel away in opposite directions and meet the broad band again at its tips.
  for (const side of [-1, 1, 0]) {
    const st = strand(side);
    fx.shape(flatColorRibbon, {
      name: side === 0 ? 'ribbon' : side === 1 ? 'crest' : 'wake',
      at: st.lag, dur: 1.6 - st.lag,
      pos: [0, 0, side === 0 ? 0.03 : side === 1 ? 0.015 : 0] as [number, number, number], facing: 'upright',
      size: st.size,
      color: st.colors[0], color2: st.colors[1], color3: st.colors[2], glow: 0,
      alpha: u => smooth(u / 0.07) * smooth((0.96 - u) / 0.08),
      p: {
        left: st.left,
        right: st.right,
        width: st.widthP,
        bend: bend / half, waves, taper,
        phase: st.phaseP,
        offset: st.offsetP,
      },
    });
  }
  fx.sound('whoosh', { volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.flat-color-ribbon',
  title: 'Flat color ribbon',
  category: 'ambient',
  use: 'Center this borderless gradient sweep behind a title or a menu selection as it appears.',
  find: {
    en: ['borderless color ribbon blending flat', 'flat gradient ribbon', 'wavy color band', 'flowing multicolor stripe', 'no outline swoosh'],
    zh: ['无描边渐变彩带', '扁平混色丝带', '波浪色带', '多彩飘带'],
  },
  events: ['ui.select'],
  timing: 'once', duration: 1.6, extent: 2.65, extentMax: 3.35,
  kind: 'strips', objects: [], elemental: true,
  params: {
    span: { default: 4.8, min: 3.6, max: 6.2, about: 'Distance between the two tips at full reach.' },
    width: { default: 0.65, min: 0.35, max: 0.9, about: 'Breadth of the central band at its belly.' },
    bend: { default: 0.57, min: 0.18, max: 0.85, about: 'Height of a crest above the center line.' },
    waves: { default: 1.05, min: 0.65, max: 1.45, about: 'Number of waves between the tips.' },
    spread: { default: 0.72, min: 0.32, max: 1.1, about: 'How far the narrow bands peel away from the ribbon.' },
    drift: { default: 0.72, min: 0.24, max: 1.25, about: 'Wave cycles that travel past the center during the sweep.' },
    taper: { default: 0.62, min: 0.32, max: 1.4, about: 'How quickly the wide center narrows to pointed tips.' },
  },
  variants: {
    streamer: { about: 'A long, quick, narrow ripple for a selection change.', speed: 1.45, params: { span: 6, width: 0.38, waves: 1.4, spread: 0.42 } },
    banner: { about: 'A broad, shallow sweep for a title reveal.', params: { width: 0.9, waves: 0.7, bend: 0.22, taper: 0.34 }, parts: { wake: { off: true } } },
    lagoon: { about: 'Slow turquoise and violet swells with widely separated strands.', colors: ['#13ccbb', '#6545e8', '#afffba'], speed: 0.72, params: { bend: 0.8, spread: 1.1, drift: 0.4 } },
  },
  build(fx) { flow(fx, false); },
  reduced(fx) { flow(fx, true); },
});
