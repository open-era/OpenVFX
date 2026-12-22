import { defineEffect, ease } from '../../core/index.ts';
import { panePing, sashWindow, tremblingHalo } from '../../shapes/window-tremor.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 2;
const turn = 2 * Math.PI;

function draw(fx: Builder, calm: boolean) {
  const { span, bar, radius, depth, band, tremor, frequency, taps, echo, height } = fx.p as Record<'span' | 'bar' | 'radius' | 'depth' | 'band' | 'tremor' | 'frequency' | 'taps' | 'echo' | 'height', number>;
  const phase = fx.rand.range(0, 1) * turn;
  const k = Math.sqrt(fx.intensity);
  const size = (u: number) => 2 * k * ease.outCubic(Math.max(0, Math.min(1, u * 9, (0.95 - u) * 4.5)));
  const beat = (u: number) => phase + turn * u * frequency * (calm ? 0.16 : 1);
  const swing = (u: number) => tremor * (calm ? 0.13 : 1) * (0.76 * Math.sin(beat(u)) + 0.24 * Math.sin(beat(u) * 2.37));
  fx.shape(sashWindow, {
    name: 'window', dur: duration, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { span, bar, gleam: u => 0.11 * Math.cos(turn * u) + swing(u) * 0.32 },
  });
  fx.shape(tremblingHalo, {
    name: 'halo', dur: duration, size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.74,
    p: {
      radius: u => radius * (0.84 + 0.16 * ease.outCubic(Math.min(1, u * 5))) + swing(u) * 0.21,
      depth: Math.min(depth, (height - 0.57 - band * 0.65 - tremor * 0.7) / radius),
      band, lift: u => height + 0.05 * Math.sin(u * turn) + swing(u + 0.02) * 0.44,
      sway: swing, tilt: u => 0.046 + 0.88 * swing(u + 0.04), ripple: tremor * (calm ? 0.025 : 0.17),
      phase: beat, bloom: fx.look.solid > 0 ? 0 : 1,
    },
  });

  // Each knock answers on a different pane, staying put even in strong wind.
  const count = Math.round(taps);
  for (let i = 0; i < count; i++) {
    const at = 0.27 + 1.08 * i / Math.max(1, count - 1);
    const x = span * (i % 2 === 0 ? -1 : 1) * (0.39 + 0.21 * fx.rand.range(0, 1));
    const y = (i % 4 === 1 || i % 4 === 2 ? -0.91 : -0.03) + 0.13 * (fx.rand.range(0, 1) - 0.5);
    const dur = 0.42;
    fx.shape(panePing, {
      name: 'taps', at, dur, size: u => size((at + dur * u) / duration),
      color: 'accent', color2: 'core', glow: 0.65,
      p: {
        x, y, span, bar, reach: u => echo * (1 - u), ring: u => echo * (calm ? 0.58 : 1) * ease.outCubic(u),
        ray: u => echo * (1 - u) * (1 - u) * 0.86, weight: u => 0.043 * (1 - u),
      },
    });
    fx.sound('hit', { at });
  }
}

export default defineEffect({
  id: 'light.window-tremor',
  title: 'Trembling light ring above a window',
  category: 'light',
  use: 'Place at the centre of a window to mark a visitor with a quivering halo and soft taps on the glass.',
  find: {
    en: ['trembling light ring above window', 'quivering halo over a window', 'shaking hoop of light', 'light taps on window', 'knocking on glass'],
    zh: ['窗户上方颤动的光环', '窗上悬浮光圈', '轻敲窗户', '玻璃上的涟漪'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2, extentMax: 2, kind: 'jolt', objects: ['window'], elemental: true,
  params: {
    span: { default: 1.03, min: 0.78, max: 1.4, about: 'Half the width of the window frame.' },
    bar: { default: 0.103, min: 0.06, max: 0.16, about: 'Thickness of the sash and crossbars.' },
    radius: { default: 0.92, min: 0.58, max: 1.24, about: 'Horizontal radius of the hovering ring.' },
    depth: { default: 0.33, min: 0.23, max: 0.41, about: 'How much of the circular opening faces the viewer.' },
    band: { default: 0.105, min: 0.064, max: 0.15, about: 'Thickness of the luminous filament.' },
    height: { default: 1.08, min: 0.98, max: 1.17, about: 'Height of the ring above the play point.' },
    tremor: { default: 0.105, min: 0.025, max: 0.17, about: 'Sideways travel and flex of the hoop.' },
    frequency: { default: 9, min: 3, max: 13, about: 'Number of tremors during the cue.' },
    taps: { default: 3, min: 2, max: 6, about: 'Number of light knocks on the panes.' },
    echo: { default: 0.31, min: 0.19, max: 0.48, about: 'Radius reached by each tap ripple.' },
  },
  variants: {
    lightTaps: { about: 'Leave just a quick run of soft knocks across the glass for a visitor at the window.', parts: { halo: { off: true } }, params: { taps: 5, echo: 0.42, span: 1.2 }, colors: ['#77bacc', '#1b365d', '#ffdb8a'] },
    lantern: { about: 'A slow amber halo rocks over a narrow pane to signal a safe house.', colors: ['#ffb43a', '#813743', '#ffe99b'], speed: 0.74, params: { radius: 0.65, span: 0.8, frequency: 3, band: 0.14, taps: 2 } },
    alarm: { about: 'A wide violet ring shivers hard above the sash as a warning.', colors: ['#de62ff', '#482477', '#5eeaff'], params: { radius: 1.21, tremor: 0.16, depth: 0.25, taps: 6 }, speed: 1.25 },
    planetary: { about: 'A wide, thin tilted ring of fine quivering threads with two tiny glints hangs in space like a planetary ring.', parts: { window: { off: true } }, params: { radius: 1.24, band: 0.064, depth: 0.23, tremor: 0.17, frequency: 13, height: 1.08, taps: 2, echo: 0.19, span: 0.78, bar: 0.06 }, colors: ['#9fe8ff', '#4a2fa8', '#fff2c4'], glow: 0.65, speed: 1.1 },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
