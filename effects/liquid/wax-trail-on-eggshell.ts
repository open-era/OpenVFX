import { clamp01, defineEffect, ease, type Fx, type Vec3 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { waxEgg } from '../../shapes/wax-trail-eggshell.ts';

type Controls =
  | 'shellWidth' | 'shellHeight' | 'taper' | 'width' | 'tilt' | 'loopHeight'
  | 'drawTime' | 'gloss' | 'bead' | 'wobble' | 'sparkles';

const TAU = Math.PI * 2;

function eggProfile(ew: number, eh: number, taper: number): readonly [number, number][] {
  const steps = 14;
  return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const ny = -1 + (2 * i) / steps;
    const r = i === 0 || i === steps ? 0 : Math.max(0.02, ew * (1 - taper * ny) * Math.sqrt(Math.max(0, 1 - ny * ny)));
    return [r, ny * eh];
  });
}

function build(fx: Fx<Controls>): void {
  const { shellWidth, shellHeight, taper, width, tilt, loopHeight, drawTime, gloss, bead, wobble, sparkles } =
    fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const ew = shellWidth * k;
  const eh = shellHeight * k;
  const lift = eh;
  const start = fx.rand.range(0, TAU);
  const phase = fx.rand.range(0, TAU);
  const open = (u: number) => ease.outCubic(clamp01(u / 0.075));
  const close = (u: number) => ease.smooth(clamp01((0.97 - u) / 0.14));
  const scale = (u: number) => open(u) * close(u);
  const ribAlpha = (base: number) => (u: number) => base * ease.smooth(clamp01((0.95 - u) / 0.12));
  // The head sweeps round the loop; reduced motion shows the whole line calmly instead of a travelling head.
  const drawAt = (u: number) => (calm ? ease.smooth(clamp01(u / 0.14)) : ease.inOut(clamp01(u / drawTime)));
  const settle = (u: number) => ease.smooth(clamp01((u - drawTime) / 0.12));
  const beadAt = (u: number) => bead * (calm ? 1 - 0.2 * settle(u) : 1 - 0.24 * settle(u));
  const count = Math.round(sparkles);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Solid turned eggshell standing on the floor; shaded upright face sits inside it in 3D and carries shell shading in 2D.
  const shellGeo = { kind: 'lathe' as const, profile: eggProfile(ew, eh, taper), segments: 24 };
  fx.mesh({
    name: 'shell', geometry: shellGeo, variation: 0,
    pos: [0, 0, lift], size: (u) => scale(u) * 0.99,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.48 + 0.18 * gloss, emissive: soft ? 0.14 : 0, fallback: 'none',
  });
  fx.shape(waxEgg, {
    name: 'shell', facing: 'upright', pos: [0, lift, 0],
    size: [(u) => ew * 1.12 * scale(u), (u) => eh * 1.08 * scale(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
    p: { taper, gloss },
  });

  // 3D curve wrapping completely around the turned eggshell surface.
  const waxPt = (th: number, pad: number, sc: number): Vec3 => {
    const wv = wobble * (Math.sin(3 * th + phase) + 0.45 * Math.sin(5 * th - 1.6 * phase));
    const ny = Math.max(-0.9, Math.min(0.9,
      Math.sin(th) * Math.max(loopHeight, 0.05) * 1.12 + wv * 0.45 + Math.cos(th) * Math.sin(tilt) * 0.95
    ));
    const rEgg = ew * (1 - taper * ny) * Math.sqrt(Math.max(0.03, 1 - ny * ny));
    const rad = rEgg * pad * (1 + wv * 0.22) * sc;
    return [rad * Math.cos(th), lift + ny * eh * sc, rad * Math.sin(th)];
  };

  const ribW = width * eh * 1.14;
  fx.ribbon({
    name: 'wax', dur: fx.duration * 0.96, segments: 48,
    path: (s, u) => waxPt(start + s * TAU, 1.035, scale(u)),
    head: drawAt, tail: 0,
    width: (u) => ribW * scale(u),
    taper: () => 1,
    color: ['accent', 'secondary', 'accent'],
    alpha: ribAlpha(flat ? 1 : 0.98), glow: soft ? 0.35 : 0,
  });
  fx.shape(disc, {
    name: 'wax', facing: 'camera',
    pos: (u) => waxPt(start + drawAt(u) * TAU, 1.045, scale(u)),
    size: (u) => ribW * 0.66 * beadAt(u) * scale(u),
    color: 'accent', color2: 'core', glow: soft ? 0.42 : 0,
    p: { radius: 0.72, hole: -0.1, bloom: 0.2 },
  });
  fx.ribbon({
    name: 'gloss', dur: fx.duration * 0.96, segments: 48,
    path: (s, u) => waxPt(start + s * TAU, 1.06, scale(u)),
    head: drawAt, tail: 0,
    width: (u) => ribW * (0.22 + 0.12 * gloss) * scale(u),
    taper: () => 1,
    color: ['core', 'accent', 'primary'],
    alpha: ribAlpha(flat ? 0.95 : 0.88), glow: soft ? 0.78 : 0,
  });

  // Four-point star glints placed along the same 3D loop, twinkling after the drawing head passes them.
  for (let i = 0; i < count; i += 1) {
    const hsel = ((Math.sin((i + 3.1) * 12.9898 + start * 2.7) * 43758.5453) % 1 + 1) % 1;
    const frac = (i + 0.45 + 0.3 * hsel) / Math.max(count, 1);
    const ang = start + frac * TAU;
    const rot0 = 0.34 * i + 0.2 * phase;
    fx.shape(burst, {
      name: 'glints', facing: 'camera',
      pos: (u) => waxPt(ang, 1.1, scale(u)),
      rot: (u) => rot0 + 0.55 * Math.sin(u * fx.duration * 0.7 + i),
      size: (u) => {
        const passed = clamp01((drawAt(u) - frac) / 0.1);
        const beat = Math.sin(u * fx.duration * (2.4 + 0.55 * i) + i * 1.9 + phase * 2 + hsel * 4);
        const tw = 0.3 + 0.7 * Math.max(beat, 0) ** 2;
        return ribW * (1.05 + 0.65 * gloss) * passed * tw * scale(u) * (flat ? 1.25 : 1);
      },
      color: 'core', color2: 'accent', glow: soft ? 0.85 : 0,
      p: { spikes: 4, sharp: 2.0, inner: 0.25, jitter: 0 },
    });
  }

  fx.sound('drip', { at: 0.03, volume: 0.15, pitch: 1.08 });
  fx.sound('sweep', { at: calm ? 0.04 : 0.12, volume: 0.09, pitch: 1.18 });
  fx.sound('sparkle', { at: calm ? 0.36 : drawTime * fx.duration, volume: 0.12, pitch: 1.22 });
}

export default defineEffect({
  id: 'liquid.wax-trail-on-eggshell',
  title: 'Wax trail on eggshell',
  category: 'liquid',
  use: 'Play centred on a decorated egg as a glossy wax line is drawn in one continuous loop around its shell.',
  find: {
    en: ['shiny wax trail on eggshell', 'wax line around an egg', 'glossy wax loop on an egg', 'melted wax drawn around an eggshell', 'shiny wax band on an egg'],
    zh: ['蛋壳上的亮蜡痕', '绕蛋一圈的蜡线', '蛋壳蜡带', '有光泽的蜡线绕鸡蛋'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: 2.8,
  center: [0, 1.24],
  extent: 1.45,
  extentMax: 2.55,
  kind: 'trace',
  objects: ['shell'],
  params: {
    shellWidth: { default: 0.96, min: 0.8, max: 1.1, about: 'Half-width of the eggshell in units.' },
    shellHeight: { default: 1.24, min: 1.02, max: 1.42, about: 'Half-height of the eggshell in units.' },
    taper: { default: 0.16, min: 0.06, max: 0.24, about: 'How much narrower the crown is than the base.' },
    width: { default: 0.14, min: 0.085, max: 0.185, about: 'Thickness of the wax line as a share of the egg height.' },
    tilt: { default: 0.34, min: -0.55, max: 0.55, about: 'Slope of the wax loop in radians; positive rises to the right.' },
    loopHeight: { default: 0.42, min: 0.24, max: 0.62, about: 'Vertical opening of the wax loop as a share of the egg height.' },
    drawTime: { default: 0.58, min: 0.32, max: 0.74, about: 'Share of the play spent drawing the wax line around the egg.' },
    gloss: { default: 1, min: 0.5, max: 1.5, about: 'Width and brightness of the wet gloss on the wax and shell.' },
    bead: { default: 1, min: 0.7, max: 1.6, about: 'Size of the raised wax bead at the drawing head.' },
    wobble: { default: 0.045, min: 0, max: 0.1, about: 'How far the wax line wanders from a clean loop; 0 for a smooth ellipse.' },
    sparkles: { default: 5, min: 2, max: 7, about: 'Number of star glints twinkling along the wax line.' },
  },
  variants: {
    belt: {
      about: 'A thick, clean wax band wraps horizontally around the middle of the egg.',
      params: { tilt: 0, loopHeight: 0.27, width: 0.165, wobble: 0.015, drawTime: 0.48 },
    },
    sash: {
      about: 'A slim wax sash climbs steeply and unhurriedly across the shell.',
      params: { tilt: 0.5, loopHeight: 0.58, width: 0.1, drawTime: 0.72, wobble: 0.03 },
    },
    honey: {
      about: 'Warm golden wax runs in a wandering line with a fat bead and extra-bright gloss.',
      colors: ['#ffe3b4', '#a86a33', '#f09a24', '#fff7db'],
      params: { gloss: 1.42, bead: 1.45, wobble: 0.085, drawTime: 0.42, sparkles: 7 },
    },
    brief: {
      about: 'A quick, spare stroke leaves a thin clean line and only two sparkles.',
      params: { width: 0.095, drawTime: 0.33, sparkles: 2, bead: 0.8, gloss: 0.7 },
    },
  },
  build,
  reduced: build,
});
