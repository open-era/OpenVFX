import { defineEffect, ease, fade, type Fx, type Vec3 } from '../../core/index.ts';
import { inkRipple, inkTip } from '../../shapes/retracting-ink-echo.ts';

type Knob = 'reach' | 'arc' | 'tipLift' | 'width' | 'draw' | 'hold' | 'echoes' | 'echoGap' | 'ripples' | 'droplets';

const RETRACT = 0.34;
const unit = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** One builder for both versions; `calm` is the reduced-motion take: smooth ease instead of a whip and snap. */
function inkLine(fx: Fx<Knob>, calm: boolean): void {
  const { reach, arc, tipLift, width, draw, hold, echoes, echoGap, ripples, droplets } = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const snap = draw + hold + RETRACT;
  const w0 = width * k;
  const phase = fx.rand.range(0, Math.PI * 2);
  const sway = fx.rand.range(0.02, 0.07);
  const tilt = fx.rand.range(-0.045, 0.045);
  const zSign = fx.rand.sign();
  const zArc = reach * fx.rand.range(0.24, 0.34) * zSign;

  // The brush path: a lifting 3D arch from the origin that curves through depth and settles a little above it.
  const point = (s: number): Vec3 => {
    const e = unit(s);
    const x = reach * (e - 0.32 * sway * Math.sin(Math.PI * 2 * e));
    const y = arc * Math.sin(Math.PI * e) + tipLift * e * e + tilt * e
      + 0.03 * Math.sin(5 * Math.PI * e + phase) * Math.sin(Math.PI * e);
    const z = zArc * Math.sin(Math.PI * e) + 0.14 * reach * zSign * Math.sin(Math.PI * 2 * e) * e
      + 0.04 * Math.cos(5 * Math.PI * e + phase) * Math.sin(Math.PI * e);
    return [x, y, z];
  };
  const tangent = (s: number): number => {
    const a = point(Math.max(0, s - 0.02));
    const b = point(Math.min(1, s + 0.02));
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };

  // How much of the path is inked at absolute time t: whip out, brief hold, then snap back to the origin.
  const head = (t: number): number => {
    if (t <= 0 || t >= snap) return 0;
    if (t < draw) {
      const x = t / draw;
      return calm ? ease.smooth(x) : ease.outCubic(x);
    }
    if (t < draw + hold) return 1;
    const r = (t - draw - hold) / RETRACT;
    return 1 - (calm ? ease.smooth(r) : ease.in(r));
  };
  const env = (t: number): number => 0.9 + 0.1 * Math.sin(Math.PI * unit(t / snap));

  // The wet brush bead that rides the moving end, facing its direction of travel.
  const tipAt = (t: number): number => {
    const grow = unit(t / (draw * 0.35));
    const fadeOut = 1 - unit((t - (snap - 0.1)) / 0.1);
    return 0.79 * w0 * Math.min(grow, fadeOut);
  };

  const brushTaper = (s: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42) * (0.62 + 0.38 * s);

  // The main ink stroke: a broad body in secondary/primary/accent with a brighter wet core laid over it.
  fx.ribbon({
    name: 'ink', dur: D, segments: 44, path: (s) => point(s), head: (u) => head(u * D), width: (u) => w0 * env(u * D),
    taper: brushTaper, color: ['secondary', 'secondary', 'primary', 'primary', 'accent'], glow: 0.55,
  });
  fx.ribbon({
    name: 'ink', dur: D, segments: 44, path: (s): Vec3 => { const [x, y, z] = point(s); return [x, y, z + 0.02 * w0 * zSign]; }, head: (u) => head(u * D),
    width: (u) => w0 * 0.42 * env(u * D), taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.5),
    color: ['accent', 'accent', 'core', 'core'], glow: 0.9,
  });
  fx.shape(inkTip, {
    name: 'ink', dur: D, pos: (u) => { const [x, y, z] = point(head(u * D)); return [x, y, z + 0.025 * w0 * zSign]; },
    rot: (u) => {
      const t = u * D;
      return tangent(head(t)) + (t >= draw + hold && t < snap ? Math.PI : 0);
    },
    size: (u) => tipAt(u * D), color: 'accent', color2: 'core', glow: 0.55,
    p: { thick: 0.62, glint: 0.8 },
  });

  // Echo copies of the same stroke: each lags a little and fans upward and through depth, thinner as it falls behind.
  const nEcho = Math.round(echoes);
  for (let e = 1; e <= nEcho; e += 1) {
    const lag = e * echoGap;
    const lift = 0.15 * e;
    const xS = 1 - 0.018 * e;
    const yS = 1 + 0.045 * e;
    const path = (s: number): Vec3 => {
      const [x, y, z] = point(s);
      return [x * xS, y * yS + lift, z + 0.14 * zSign * e * Math.sin(Math.PI * s)];
    };
    const wf = 1 / (1 + 0.78 * e);
    fx.ribbon({
      name: 'echo', dur: D, segments: 36, path, head: (u) => head(u * D - lag),
      width: (u) => w0 * wf * env(u * D), taper: (s) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.55) * (0.55 + 0.45 * s),
      color: e === 1 ? ['secondary', 'primary', 'accent', 'accent'] : e === 2 ? ['secondary', 'secondary', 'primary', 'accent']
        : e === 3 ? ['secondary', 'secondary', 'primary'] : ['secondary', 'secondary', 'accent'],
      glow: 0.38,
    });
  }

  // Echo rings washing out from the origin when the line snaps home.
  const nRip = Math.round(ripples);
  const ripBase = 0.32 * reach * k;
  for (let j = 0; j < nRip; j += 1) {
    const at = snap - 0.02 + j * (calm ? 0.1 : 0.085);
    const dur = Math.max(0.18, Math.min(0.42, D - at - 0.02));
    const R = ripBase * (1 + 0.07 * j);
    fx.shape(inkRipple, {
      name: 'ripple', at, dur, size: R / 0.82,
      pos: [0, 0, -0.14 * j * zSign], facing: 'upright',
      color: j % 2 === 0 ? 'primary' : 'accent', color2: j % 2 === 0 ? 'accent' : 'core',
      alpha: soft ? (u) => (u < 0.35 ? 1 : 1 - unit((u - 0.35) / 0.65)) : 1, glow: 0.6,
      p: {
        radius: (u) => 0.16 + 0.66 * (calm ? ease.smooth(u) : ease.outCubic(u)),
        width: (u) => 0.18 * (soft ? 1 - 0.86 * unit((u - 0.15) / 0.85) : 1 - unit(u / 0.88)),
        rough: 0.6,
      },
    });
  }

  // Ink droplets flicked off the brush as it writes, and a little splat where it snaps back to the origin.
  const nDrop = Math.round(droplets * k);
  if (nDrop > 0) {
    const nArc = Math.round(nDrop * 0.55);
    const nPop = Math.max(1, nDrop - nArc);
    if (nArc > 0) {
      fx.sprites({
        name: 'droplets', sprite: 'mote', count: nArc, emit: draw * 0.85, life: [0.32, 0.62],
        from: { shape: 'box', w: reach * 0.62, h: Math.max(0.25, arc * 0.6), at: [reach * 0.46, arc * 0.55 + tipLift * 0.25] },
        dir: Math.PI / 2, spread: 2.2, speed: [0.25, 1.5], gravity: 7, drag: 0.6,
        size: [0.05 * k, 0.095 * k], aspect: [1.2, 2.4], rot: 'velocity', alphaOver: fade(0.05, 0.55),
        depthOffset: p => zArc * Math.sin(Math.PI * unit(p.x / reach)) + (p.r[2] - 0.5) * 2 * (0.45 + 0.55 * p.r[3]) * p.u,
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.5,
      });
    }
    fx.sprites({
      name: 'droplets', sprite: 'mote', count: nPop, at: snap - 0.02, emit: 0, life: [0.26, 0.44],
      from: { shape: 'disc', r: 0.1 * k }, speed: [0.9, 2], gravity: 6, drag: 1.6,
      size: [0.05 * k, 0.09 * k], aspect: [1.3, 2.5], rot: 'velocity', alphaOver: fade(0.05, 0.55),
      depthOffset: p => (p.r[2] - 0.5) * 2 * (0.4 + 0.7 * p.r[3]) * p.u,
      color: ['accent', 'primary', 'secondary'], glow: 0.55,
    });
  }

  fx.sound('whoosh', { volume: 0.32 });
  fx.sound('sweep', { at: draw + hold, volume: 0.4 });
  fx.sound('pop', { at: snap, volume: 0.45 });
}

export default defineEffect({
  id: 'signature.retracting-ink-echo',
  title: 'Retracting ink line echo',
  category: 'signature',
  use: 'Place at the point a gesture starts: a brush stroke whips out, snaps back to its origin and leaves trailing echo lines and rings.',
  find: {
    en: ['retracting ink line echo', 'ink stroke snap back', 'brush line retract', 'calligraphy slash', 'echo ink trail', 'ink whip'],
    zh: ['回缩墨线', '墨线回声', '毛笔回锋', '书法笔触', '墨迹回缩', '回弹墨线'],
  },
  events: ['attack.slash', 'spell.cast'],
  timing: 'once',
  duration: 1.4,
  center: [0.9, 0.3],
  extent: 2.4,
  extentMax: 3.4,
  kind: 'trace',
  objects: [],
  params: {
    reach: { default: 3, min: 2, max: 4.2, about: 'Length of the ink stroke from the origin, in units.' },
    arc: { default: 0.85, min: 0.2, max: 1.5, about: 'Height of the stroke’s arch above the origin.' },
    tipLift: { default: 0.22, min: 0, max: 0.7, about: 'How far above the origin the tip ends; 0 lands it level.' },
    width: { default: 0.36, min: 0.2, max: 0.56, about: 'Thickness of the brush stroke, in units.' },
    draw: { default: 0.32, min: 0.18, max: 0.4, about: 'Seconds the stroke takes to whip out to full length.' },
    hold: { default: 0.1, min: 0, max: 0.14, about: 'Seconds the full stroke holds before snapping back; 0 for an instant snap.' },
    echoes: { default: 3, min: 1, max: 4, about: 'Number of echo lines trailing the main stroke.' },
    echoGap: { default: 0.11, min: 0.05, max: 0.12, about: 'Seconds each echo lags behind the stroke ahead of it.' },
    ripples: { default: 2, min: 1, max: 3, about: 'Number of echo rings washing out from the origin when the line snaps home.' },
    droplets: { default: 14, min: 0, max: 32, about: 'Ink droplets flicked off the brush and splashed at the origin; 0 for none.' },
  },
  variants: {
    quickFlick: {
      about: 'A short, fast cyan flick with two echoes and light spray, for quick light gestures.',
      colors: ['#3cf0ff', '#1a7fbf', '#e8ffff'], speed: 1.25,
      params: { reach: 2.4, arc: 0.55, tipLift: 0.1, width: 0.3, draw: 0.2, hold: 0.04, echoes: 2, echoGap: 0.08, ripples: 2, droplets: 10 },
    },
    heavyBrush: {
      about: 'A broad violet calligraphy stroke that lingers before snapping home with a big splat.',
      colors: ['#7a5cff', '#2f1e70', '#ffeaa8'], speed: 0.85,
      params: { reach: 3.8, arc: 1.2, tipLift: 0.45, width: 0.54, draw: 0.4, hold: 0.14, echoes: 4, echoGap: 0.12, ripples: 3, droplets: 28 },
    },
    longEcho: {
      about: 'A long teal sweep that leaves a tall fan of echoes behind it, with no droplets.',
      colors: ['#35e2c2', '#0f6f6b', '#f5ffd8'], speed: 0.8,
      params: { reach: 4.2, arc: 1.45, tipLift: 0.55, width: 0.28, draw: 0.4, hold: 0.14, echoes: 4, echoGap: 0.12, ripples: 1, droplets: 0 },
    },
    singleStroke: {
      about: 'One clean thick red stroke with a single ripple and no echoes or droplets, like a quick signature mark.',
      colors: ['#ff5a4d', '#8a1f2c', '#ffe3c2'],
      params: { reach: 3.3, arc: 0.45, tipLift: 0.08, width: 0.48, draw: 0.28, hold: 0.12, echoes: 1, echoGap: 0.09, ripples: 1, droplets: 0 },
    },
  },
  build(fx) { inkLine(fx, false); },
  reduced(fx) { inkLine(fx, true); },
});
