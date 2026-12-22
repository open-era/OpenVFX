import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rubberClamp, rubberWhitening } from '../../shapes/rubber-stress-whitening.ts';

type Param = 'span' | 'width' | 'stretch' | 'lines' | 'wobble' | 'haze' | 'whiten' | 'hold' | 'flecks';

const D = 1.8;
const TILT = 0.2; // the rig sits at a slight depth yaw in the scene
const CLAMP_HALF = 0.34;
const CLAMP_TUCK = 0.04;
const BAND_TUCK = 0.08;
const SHEET = 0.055;
const GRIP = 0.075;

/** Shared builder for normal and reduced-motion plays. `calm` steadies the snap wobble and the flecks. */
function rubber(fx: Fx<Param>, calm: boolean): void {
  const { span, width, stretch, lines, wobble, haze, whiten, hold, flecks } = fx.p as Record<Param, number>;
  const seed = fx.rand.next();
  const pull = (u: number) => ease.smooth(clamp01((u - 0.04) / 0.40));
  const vib = (u: number) => calm ? 0 : (u > 0.44 ? 0.022 * Math.exp(-(u - 0.44) * 15) * Math.sin((u - 0.44) * 70) : 0);
  const tension = (u: number) => clamp01(pull(u) + vib(u));
  const open = (u: number) => ease.outCubic(clamp01(u / 0.07));
  const close = (u: number) => 1 - ease.inOut(clamp01((u - 0.78) / 0.12));
  const rig = (u: number) => open(u) * close(u);
  // Once the strap has shut to nothing, stop emitting ribbon geometry so the tail is clean.
  const gone = (u: number) => (u >= 0.905 ? 0 : 1);
  const exposed = (u: number) => span * (1 - stretch * (1 - tension(u)));
  const bandH = (u: number) => width * (1 - 0.10 * pull(u)) * rig(u);
  const xEnd = (u: number) => (exposed(u) + BAND_TUCK) * rig(u);
  const gripX = (u: number) => (exposed(u) + CLAMP_HALF - CLAMP_TUCK) * rig(u);
  const front = (u: number) => ease.smooth(clamp01((u - 0.14) / 0.30));
  const release = (u: number) => ease.inOut(clamp01((u - hold) / 0.26));
  const path = (s: number, u: number, zOff: number, yOff: number): [number, number, number] => {
    const x = (2 * s - 1) * xEnd(u);
    return [x, yOff * bandH(u), TILT * x + zOff];
  };
  // ---- 1. Stretched rubber strap: dark rim, main rubber face and a glossy streak toward its upper edge.
  fx.ribbon({ name: 'rubber', dur: D, segments: 16, glow: 0, taper: () => 1, alpha: gone,
    path: (s, u) => path(s, u, 0, 0), width: u => 2 * bandH(u), color: 'primary' });
  fx.ribbon({ name: 'rubber', dur: D, segments: 16, glow: 0, taper: () => 1, alpha: gone,
    path: (s, u) => path(s, u, 0.012, -0.02), width: u => 1.68 * bandH(u), color: 'secondary' });
  fx.ribbon({ name: 'rubber', dur: D, segments: 20, glow: 0.2, alpha: gone,
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
    path: (s, u) => path(s, u, 0.024, 0.46), width: u => 0.42 * bandH(u), color: 'accent' });

  // ---- 2. Pale stress whitening: wavy hairlines and a fibrous film sweeping outward as the strap goes taut.
  fx.shape(rubberWhitening, {
    name: 'whitening', dur: D, pos: [0, 0, SHEET], facing: [-TILT, 0, 1],
    size: [u => span * rig(u), u => width * 1.08 * rig(u)],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.35,
    p: {
      halfW: u => span * rig(u), halfH: u => width * 1.08 * rig(u), band: u => bandH(u),
      expose: u => exposed(u) / span, front, fade: release,
      lines: Math.round(lines), wobble: wobble * (calm ? 0.7 : 1), haze, whiten,
      pull: u => pull(u), seed, time: u => u * D,
    },
  });

  // ---- 3. Heavy clamps gripping both ends and sliding outward as the strap stretches.
  for (const side of [-1, 1] as const) {
    fx.shape(rubberClamp, {
      name: 'grips', dur: D, rot: side < 0 ? Math.PI : 0,
      pos: u => [side * gripX(u), 0, TILT * side * gripX(u) + GRIP],
      facing: [-TILT, 0, 1],
      size: [u => CLAMP_HALF * rig(u) / 0.86, u => width * 1.33 * rig(u) / 0.86],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    });
  }

  // ---- 4. Pale flecks lifting off the whitened rubber in the tension peak.
  const count = Math.round(flecks * fx.intensity);
  if (count > 0) {
    fx.field({
      name: 'flecks', at: 0.36 * D, count, emit: 0.30, life: [0.34, 0.56],
      from3d: { shape: 'box', w: span * 1.25, h: width * 1.4, d: 0.5, at: [0, 0, 0.12] },
      dir: Math.PI / 2, spread: 1.9, speed: calm ? [0.18, 0.42] : [0.32, 0.85],
      gravity: 0.8, drag: 2.2, size: [0.04, 0.09], sizeOver: u => 1 - u * u * u,
      alphaOver: fade(0.06, 0.45), sprite: 'mote', color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  fx.sound('whoosh', { at: 0.02 * D, volume: 0.24, pitch: 0.82 });
  fx.sound('hiss', { at: 0.22 * D, volume: 0.20, pitch: 1.22 });
  fx.sound('pop', { at: Math.max(0.3, hold) * D, volume: 0.16, pitch: 0.8 });
  fx.feel({ at: 0.44 * D, shake: calm ? 0 : 0.05 });
}

export default defineEffect({
  id: 'ambient.rubber-stress-whitening',
  title: 'White stress lines on rubber',
  category: 'ambient',
  use: 'Play on a rubber strap, band or sheet pulled taut: pale whitening strain lines bloom across the stretched rubber between its grips, then shrink away as it relaxes.',
  find: {
    en: ['white stress lines on rubber', 'rubber stress whitening', 'pale strain lines on stretched rubber', 'stretching rubber turns white', 'whitening marks on taut rubber', 'rubber band pulled taut stress'],
    zh: ['橡胶拉伸白化纹', '橡胶应力白线', '拉紧橡胶上的白色应力线', '橡胶受力泛白'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: D,
  extent: 2.15,
  extentMax: 2.55,
  kind: 'deform',
  objects: ['rubber', 'grips'],
  params: {
    span: { default: 1.3, min: 0.95, max: 1.7, about: 'Half the distance between the clamp faces with the strap pulled taut, in units.' },
    width: { default: 0.34, min: 0.24, max: 0.46, about: 'Half-width across the rubber strap.' },
    stretch: { default: 0.30, min: 0, max: 0.42, about: 'Share of the strap still hidden under the clamps before the pull, 0 for a strap that starts taut.' },
    lines: { default: 6, min: 3, max: 8, about: 'How many pale stress lines appear across the stretched rubber.' },
    wobble: { default: 0.55, min: 0.15, max: 1, about: 'How wavy and slanted the pale stress lines are.' },
    haze: { default: 0.65, min: 0.15, max: 1, about: 'Strength of the pale whitening film behind the lines.' },
    whiten: { default: 0.85, min: 0.4, max: 1, about: 'Brightness and thickness of the pale stress lines.' },
    hold: { default: 0.55, min: 0.3, max: 0.72, about: 'Share of the play the whitening holds before it relaxes away.' },
    flecks: { default: 18, min: 0, max: 36, about: 'Pale particles lifting off the whitened rubber, 0 for none.' },
  },
  variants: {
    bleached: {
      about: 'A bleached overstretched strap with a dense fan of bright pale lines and a long hold.',
      colors: ['#9fb3c8', '#3a4658', '#e4edff', '#ffffff'],
      params: { stretch: 0.40, lines: 8, wobble: 0.35, haze: 0.9, hold: 0.7, whiten: 1 }, speed: 0.9,
    },
    starkBlack: {
      about: 'Matte black rubber with a few thick stark-white stress lines and almost no haze.',
      colors: ['#23262d', '#0e1013', '#c8cfdb', '#f6f8fc'],
      params: { lines: 4, wobble: 0.25, haze: 0.2, whiten: 0.75, hold: 0.62, width: 0.42 }, speed: 0.85,
    },
    quickSnap: {
      about: 'A short fast pull that flashes a few thin lines and snaps them away.',
      colors: ['#ff6a4d', '#7a1e2c', '#ffd9a0', '#fff6e6'],
      params: { stretch: 0.18, lines: 3, wobble: 0.8, haze: 0.4, hold: 0.3, flecks: 28 }, speed: 1.45, scale: 0.92,
    },
    foggy: {
      about: 'A broad foggy whitening haze with few soft lines and no flecks.',
      colors: ['#6fd6c8', '#1d4f55', '#d9fff4', '#f2fffb'],
      params: { lines: 5, wobble: 0.7, haze: 1, whiten: 0.55, hold: 0.66, flecks: 0, width: 0.38 },
    },
  },
  build(fx) { rubber(fx, false); },
  reduced(fx) { rubber(fx, true); },
});
