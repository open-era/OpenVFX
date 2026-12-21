import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { mirrorGlass, ornateMirror, stylusPen } from '../../shapes/stylus-spiral.ts';

type Params =
  | 'turns' | 'radius' | 'lineWidth' | 'traceTime' | 'stylusSize'
  | 'glints' | 'motes' | 'squash' | 'wake' | 'frame' | 'inner';

const DURATION = 2.4;
// The stylus nib sits at uv x = 0.94 of its own quad, so the quad centre trails the nib by that share of its size.
const TIP = 0.94;

/** Shared builder for both the plain and the reduced-motion version; `calm` shows the spiral already drawn and still. */
function paint(fx: Fx<Params>, calm: boolean): void {
  const { turns, radius, lineWidth, traceTime, stylusSize, glints, motes, squash, wake, frame, inner } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid;
  const opaque = solid > 0.2;

  const rot0 = fx.rand.range(0, TAU);
  const dir = fx.rand.sign();
  const flat = squash * (1 + fx.rand.range(-0.05, 0.05));
  const startAt = 0.1 + 0.04 * fx.rand.next();
  const drawDur = Math.min(1.72, Math.max(0.45, traceTime));

  // The stylus draws the coil from the centre outward; reduced motion shows the finished coil from the first frame.
  const prog = (u: number): number => (calm ? 1 : Math.max(0, Math.min(1, (u * dur - startAt) / drawDur)));
  const spiral = (s: number): Vec3 => {
    const th = rot0 + dir * TAU * turns * s;
    const r = radius * (inner + (1 - inner) * s);
    return [Math.cos(th) * r, Math.sin(th) * r * flat, 0.06 + 0.76 * s];
  };
  const heading = (s: number): number => {
    const th = rot0 + dir * TAU * turns * s;
    const r = radius * (inner + (1 - inner) * s);
    const dr = radius * (1 - inner);
    const dth = dir * TAU * turns;
    const dx = dr * Math.cos(th) - r * Math.sin(th) * dth;
    const dy = (dr * Math.sin(th) + r * Math.cos(th) * dth) * flat;
    return Math.atan2(dy, dx);
  };

  const outro = keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]);
  const head = (u: number): number => prog(u);
  const wakeTail = (u: number): number => Math.max(0, prog(u) - wake);
  const line = (u: number): number => lineWidth * k * outro(u);

  // ---- 1. Ornate mirror behind the coil (a size of 0 leaves it out at `frame` 0).
  const frameSize = frame * 1.55;
  const frameEnv = opaque ? keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]) : ((): number => 1);
  const frameAlpha = opaque ? 1 : keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]);
  fx.shape(mirrorGlass, {
    name: 'frame', dur, pos: [0, 0, -0.24], facing: 'upright', size: (u) => frameSize * k * frameEnv(u) * 0.97,
    color: 'secondary', color2: 'accent', color3: 'core', alpha: frameAlpha, glow: 0.2,
    p: { sheen: (u) => (calm ? 0.5 : 0.08 + 0.84 * u) },
  });
  fx.shape(ornateMirror, {
    name: 'frame', dur, pos: [0, 0, -0.2], facing: 'upright', size: (u) => frameSize * k * frameEnv(u),
    color: 'primary', color2: 'accent', color3: 'secondary', alpha: frameAlpha, glow: 0.25,
  });

  // ---- 2. The luminous spiral traced so far: soft outer band, coloured line, hot core and bright leading wake.
  fx.ribbon({
    name: 'spiral', dur, path: spiral, head, tail: 0, segments: 112,
    width: (u) => line(u) * 2.5, taper: () => 1,
    color: ['secondary', 'primary'], alpha: outro, glow: 0.2,
  });
  fx.ribbon({
    name: 'spiral', dur, path: spiral, head, tail: 0, segments: 112,
    width: (u) => line(u) * 1.3, taper: () => 1,
    color: ['primary', 'accent'], alpha: outro, glow: 0.5,
  });
  fx.ribbon({
    name: 'spiral', dur, path: spiral, head, tail: 0, segments: 112,
    width: (u) => line(u) * 0.42, taper: () => 1,
    color: ['accent', 'core'], alpha: outro, glow: 0.95,
  });
  fx.ribbon({
    name: 'spiral', dur, path: spiral, head, tail: wakeTail, segments: 56,
    width: (u) => line(u) * 1.55, taper: () => 1,
    color: ['accent', 'core'], alpha: outro, glow: 1,
  });

  // ---- 3. Loose motes swirling off the trace.
  const nMotes = Math.round(motes * fx.intensity);
  if (nMotes > 0) {
    const emit = calm ? 0 : Math.max(0.12, Math.min(drawDur * 0.82, dur - startAt - 1.05));
    const orbit: readonly [number, number] = calm ? [0, 0] : dir > 0 ? [1.1, 2.3] : [-2.3, -1.1];
    fx.sprites({
      name: 'motes', sprite: 'mote', count: nMotes, life: [0.5, 0.9], emit, at: calm ? 0.15 : startAt,
      from: { shape: 'ring', r: radius * 0.52 },
      speed: [0.25, 0.9], drag: 1.3, orbit,
      depthOffset: (p) => 0.35 + (p.r[3] - 0.5) * 0.9 * (0.3 + 0.7 * p.u),
      size: [0.04 * k, 0.075 * k], sizeOver: (u) => 0.7 + 0.3 * Math.sin(Math.PI * u),
      alphaOver: fade(0.14, 0.5), color: ['core', 'accent', 'primary'], glow: 0.9,
    });
  }

  // ---- 4. Star glints that ignite along the coil as the nib passes.
  const nGlints = Math.max(1, Math.round(glints * fx.intensity));
  for (let i = 0; i < nGlints; i += 1) {
    const s = 0.13 + 0.82 * ((i + 0.5 + fx.rand.range(-0.28, 0.28)) / nGlints);
    const at = calm ? 0.14 : Math.min(dur - 0.45, startAt + drawDur * s);
    const r = radius * fx.rand.range(0.1, 0.145) * k;
    const phase = fx.rand.next();
    const spin = fx.rand.range(-0.8, 0.8);
    const twinkle = keys([0, 0], [0.08, 1], [0.84, 1], [0.95, 0], [1, 0]);
    fx.shape(burst, {
      name: 'glints', at, dur: calm ? dur - at : 0.36, pos: spiral(s),
      size: (u) => (calm
        ? r * (0.7 + 0.3 * Math.sin(TAU * (u * 1.4 + phase))) * twinkle(u)
        : r * Math.sin(Math.PI * u)),
      rot: (u) => i * 0.7 + phase * TAU + spin * u * dur,
      color: 'accent', color2: 'core', glow: 0.85,
      p: { spikes: 4, sharp: 2.2 - solid, inner: 0.3 + 0.1 * solid, jitter: 0 },
    });
  }

  // ---- 5. The visible stylus riding the head of the trace, with its nib light.
  const penEnv = keys([0, 0], [0.06, 1], [0.84, 1], [0.95, 0], [1, 0]);
  const penSize = (u: number): number => stylusSize * k * penEnv(u);
  const nibAt = (u: number): Vec3 => spiral(prog(u));
  const penAt = (u: number): Vec3 => {
    const s = prog(u);
    const p = spiral(s);
    const a = heading(s);
    const sz = penSize(u);
    return [p[0] - TIP * sz * Math.cos(a), p[1] - TIP * sz * Math.sin(a), p[2] + 0.04];
  };
  if (soft) {
    fx.shape(glow, {
      name: 'stylus', dur, pos: nibAt, size: (u) => stylusSize * 1.25 * k * penEnv(u),
      color: 'primary', color2: 'core', glow: 1, p: { radius: 0.9, power: 2 },
      alpha: keys([0, 0], [0.05, 1], [0.84, 0.8], [0.95, 0], [1, 0]),
    });
  }
  fx.shape(stylusPen, {
    name: 'stylus', dur, pos: penAt, facing: 'upright', size: penSize, rot: (u) => heading(prog(u)),
    color: 'primary', color2: 'accent', color3: 'core', alpha: opaque ? 1 : penEnv, glow: 0.15,
  });
  fx.shape(burst, {
    name: 'stylus', dur, pos: nibAt,
    size: (u) => 0.16 * k * penEnv(u) * (calm ? 1 : 0.85 + 0.15 * Math.sin(TAU * 3 * u * dur)),
    rot: (u) => 0.6 + (calm ? 0 : 1.5 * u),
    color: 'core', color2: 'accent', glow: 0.95, alpha: opaque ? 1 : penEnv,
    p: { spikes: 4, sharp: 2.3 - solid, inner: 0.28 + 0.1 * solid, jitter: 0 },
  });

  const drawnAt = calm ? 0.45 : Math.min(dur - 0.55, startAt + drawDur);
  fx.sound('sweep', { at: startAt, volume: 0.24, pitch: 1.08 });
  fx.sound('sparkle', { at: drawnAt, volume: 0.4, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.stylus-light-spiral',
  title: 'Stylus tracing a light spiral',
  category: 'light',
  use: 'Place at the centre of a page, medallion or mirror where a visible glowing stylus draws a luminous spiral coil and leaves it shining.',
  find: {
    en: ['stylus tracing light spiral', 'pen drawing a glowing spiral', 'luminous coil drawn by a stylus', 'light spiral trace', 'ornate mirror with light spirals'],
    zh: ['触控笔描出光螺线', '光笔画出螺旋光带', '发光螺线', '光绕镜框描出螺旋'],
  },
  events: ['spell.cast', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.7,
  elemental: true,
  kind: 'trace',
  objects: ['stylus', 'frame'],
  params: {
    turns: { default: 2.6, min: 1.2, max: 4.2, about: 'Turns the light spiral winds around its centre.' },
    radius: { default: 1.45, min: 0.95, max: 1.95, about: 'Outer radius of the light spiral in effect units.' },
    lineWidth: { default: 0.14, min: 0.07, max: 0.22, about: 'Thickness of the glowing line at its widest.' },
    traceTime: { default: 1.25, min: 0.7, max: 1.7, about: 'Seconds the stylus takes to draw the whole spiral.' },
    stylusSize: { default: 0.52, min: 0.34, max: 0.72, about: 'Size of the stylus prop drawing the spiral.' },
    glints: { default: 5, min: 2, max: 10, about: 'Star glints that ignite along the coil as the nib passes.' },
    motes: { default: 10, min: 0, max: 26, about: 'Loose motes drifting off the trace; 0 for none.' },
    squash: { default: 0.82, min: 0.55, max: 1.15, about: 'Vertical flattening of the coil: lower is a shallower tilt, higher a rounder spiral.' },
    wake: { default: 0.26, min: 0.1, max: 0.5, about: 'Share of the coil behind the nib that blazes brightest.' },
    frame: { default: 0.5, min: 0, max: 1, about: 'Size of the ornate oval mirror behind the coil; 0 for none.' },
    inner: { default: 0.1, min: 0.05, max: 0.84, about: 'Start radius of the coil as a share of its outer radius: small starts at the centre, large winds only round the outside.' },
  },
  variants: {
    mirrorFrame: {
      about: 'An ornate gilded oval mirror stands behind the stylus while silvery light coils around its frame.',
      params: { frame: 0.7, inner: 0.68, radius: 1.95, turns: 2.4, squash: 0.9, traceTime: 1.5, glints: 7, wake: 0.32, lineWidth: 0.14, motes: 14 },
      colors: ['#ffd76a', '#a0641f', '#eaf4ff', '#fffaf0'],
    },
    quickSketch: {
      about: 'A small, quick spiral of a turn and a half drawn fast with only a few sparkles.',
      params: { turns: 1.5, radius: 1.05, traceTime: 0.78, lineWidth: 0.11, stylusSize: 0.42, glints: 3, motes: 5, wake: 0.42, squash: 0.88, frame: 0.42 },
    },
    grandCoil: {
      about: 'A broad, slow four-turn coil wrapped in dense sparkles for a grand cast.',
      params: { turns: 4, radius: 1.9, traceTime: 1.65, lineWidth: 0.19, stylusSize: 0.65, glints: 9, motes: 24, wake: 0.2, squash: 0.78, frame: 0.6 },
    },
  },
  build(fx) {
    paint(fx, fx.reduced === true);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
