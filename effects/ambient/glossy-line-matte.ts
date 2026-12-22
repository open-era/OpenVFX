import { clamp01, defineEffect, ease, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'span' | 'width' | 'arch' | 'bend' | 'drawTime' | 'dryTime' | 'gloss' | 'beads' | 'grain';

/** Whole play: line drawn wet, dries from tail to head, holds flat matte a moment, then closes cleanly. */
const DURATION = 2.8;
/** The matte line holds from the end of drying until here, then closes over the last stretch. */
const CLOSE_START = 2.4;
const CLOSE_DUR = 0.34;
/** Height of the line's ends above the floor. */
const BASE_Y = 0.34;

interface Bead { s: number; ox: number; oy: number; size: number; rot: number; stretch: number; color: Role }
interface Glint { s: number; t0: number; dur: number; size: number; aspect: number; rot: number; color: Role }

/** Shared by the normal and reduced-motion builds: `calm` drops the sweeping gleam and settles the glints. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, width, arch, bend, drawTime, dryTime, gloss, beads, grain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const w = width * k;

  // Drying starts while the line is still being laid, and is complete before the closing window for every range.
  const drawDur = drawTime;
  const dryStart = drawDur * 0.62;
  const dryDur = dryTime;
  const dryEnd = dryStart + dryDur;

  const flip = fx.rand.next() < 0.5 ? -1 : 1;
  const bendPhase = fx.rand.range(0, Math.PI * 2);
  const depthPhase = fx.rand.range(0.62, 1);
  const depthBow = 0.95 * arch + 0.18;

  // ---- The stroke in space: right (x), height above the floor (y), depth toward the viewer (z).
  const xAt = (s: number): number => lerp(-span, span, s);
  const linePos = (s: number): [number, number, number] => {
    const cy = clamp01(s);
    const arc = Math.sin(Math.PI * cy);
    const y = BASE_Y + arch * arc + bend * flip * 0.42 * Math.sin(2 * Math.PI * cy + bendPhase) * arc + 0.06 * (cy - 0.5);
    const z = depthBow * arc * depthPhase;
    return [xAt(cy), y, z];
  };
  const linePath = (s: number): [number, number, number] => linePos(s);
  const groundPath = (s: number): [number, number] => {
    const p = linePos(s);
    return [p[0], -p[2]];
  };
  const tangent = (s: number): [number, number] => {
    const ds = 0.002;
    const a = linePos(clamp01(s - ds));
    const b = linePos(clamp01(s + ds));
    return [b[0] - a[0], b[1] - a[1]];
  };

  // ---- Timing curves.
  const headAt = (t: number): number => ease.outCubic(clamp01(t / drawDur));
  /** Time at which the drawing head reaches s (inverse of outCubic). */
  const headTime = (s: number): number => drawDur * (1 - Math.cbrt(1 - clamp01(s)));
  const frontAt = (t: number): number => ease.smooth(clamp01((t - dryStart) / dryDur));
  const closeAt = (t: number): number => 1 - ease.in(clamp01((t - CLOSE_START) / CLOSE_DUR));
  const closeFront = (t: number): number => ease.smooth(clamp01((t - CLOSE_START) / CLOSE_DUR));

  // ---- 1. Dull matte fringe: a soft dry halo that grows behind the line as it dries, replacing the wet sheen.
  fx.ribbon({
    name: 'line',
    dur: DURATION,
    segments: 40,
    path: (s) => {
      const p = linePos(s);
      return [p[0], p[1] - w * 0.02, p[2]];
    },
    head: (u) => headAt(u * DURATION),
    tail: (u) => closeFront(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      return w * 1.42 * ease.smooth(clamp01((t - dryStart) / dryDur)) * closeAt(t);
    },
    taper: (s) => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.4),
    color: ['secondary', 'primary', 'secondary'],
    glow: 0.1,
  });

  // ---- 2. Main matte body: the line itself, drawn tail to head, settles wider as the gloss leaves it.
  fx.ribbon({
    name: 'line',
    dur: DURATION,
    segments: 44,
    path: linePath,
    head: (u) => headAt(u * DURATION),
    tail: (u) => closeFront(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      const settle = 0.78 + 0.28 * ease.smooth(clamp01((t - dryStart) / dryDur));
      return w * settle * closeAt(t);
    },
    taper: (s) => 0.58 + 0.42 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.4),
    color: ['secondary', 'primary', 'accent'],
    glow: 0.2,
  });

  // ---- 2. Wet gloss coat: a bright band over the line, peeled off from the tail as the drying front advances.
  fx.ribbon({
    name: 'gloss',
    dur: DURATION,
    segments: 44,
    path: (s) => {
      const p = linePos(s);
      return [p[0], p[1] + w * 0.06, p[2] + 0.012];
    },
    head: (u) => headAt(u * DURATION),
    tail: (u) => frontAt(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      const shrink = 1 - ease.in(clamp01((t - (dryEnd - 0.06)) / 0.2));
      return w * 0.62 * gloss * shrink;
    },
    taper: (s) => 0.5 + 0.5 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
    color: ['accent', 'core', 'accent'],
    glow: 0.9,
  });

  // ---- 3. Crisp wet core highlight: the narrow mirror line on the gloss, gone a moment earlier.
  fx.ribbon({
    name: 'gloss',
    dur: DURATION,
    segments: 44,
    path: (s) => {
      const p = linePos(s);
      return [p[0], p[1] + w * 0.16, p[2] + 0.03];
    },
    head: (u) => headAt(u * DURATION),
    tail: (u) => frontAt(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      const shrink = 1 - ease.in(clamp01((t - (dryEnd - 0.18)) / 0.22));
      return w * 0.26 * gloss * shrink;
    },
    taper: (s) => 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.35),
    color: ['core', 'accent', 'core'],
    glow: 1,
  });

  // ---- 4. Gleam riding the drawing head: a short specular window that travels with the wet tip.
  const gleamAFade = (u: number): number => {
    const t = u * DURATION;
    return 1 - ease.in(clamp01((t - (drawDur - 0.02)) / 0.22));
  };
  fx.ribbon({
    name: 'gloss',
    dur: DURATION,
    segments: 40,
    path: (s) => {
      const p = linePos(s);
      return [p[0], p[1] + w * 0.12, p[2] + 0.025];
    },
    head: (u) => headAt(u * DURATION),
    tail: (u) => Math.max(0, headAt(u * DURATION) - 0.26 * gleamAFade(u)),
    width: (u) => {
      return w * 0.34 * gloss * gleamAFade(u);
    },
    color: ['accent', 'core', 'accent'],
    glow: 1,
  });

  // ---- 5. A second gleam sweeps the whole line while it is still wet (left out in reduced motion).
  if (!calm) {
    const startB = drawDur * 0.7;
    const spanB = Math.max(0.1, Math.min(dryDur * 0.95, CLOSE_START - 0.25 - startB));
    const sweepAt = (u: number): number => ease.smooth(clamp01((u * DURATION - startB) / spanB));
    const sweepWindow = (u: number): number => {
      const p = clamp01((u * DURATION - startB) / spanB);
      return 0.22 * Math.pow(Math.sin(Math.PI * p), 0.7);
    };
    fx.ribbon({
      name: 'gloss',
      dur: DURATION,
      segments: 40,
      path: (s) => {
        const p = linePos(s);
        return [p[0], p[1] + w * 0.14, p[2] + 0.03];
      },
      head: (u) => sweepAt(u),
      tail: (u) => Math.max(0, sweepAt(u) - sweepWindow(u)),
      width: (u) => {
        const p = clamp01((u * DURATION - startB) / spanB);
        return w * 0.28 * gloss * Math.pow(Math.sin(Math.PI * p), 0.7);
      },
      color: ['accent', 'core', 'accent'],
      glow: 1,
    });
  }

  // ---- 6. Bead of wet gloss at the drawing head: rides the tip in space and flattens as the front reaches it.
  const headShrink = (t: number): number => 1 - ease.in(clamp01((frontAt(t) - 0.72) / 0.28));
  fx.shape(disc, {
    name: 'gloss',
    dur: DURATION,
    pos: (u) => {
      const p = linePos(headAt(u * DURATION));
      return [p[0], p[1] + w * 0.06, p[2] + 0.04];
    },
    size: (u) => {
      const t = u * DURATION;
      const grow = ease.outCubic(clamp01(t / 0.09));
      return w * 0.72 * gloss * grow * headShrink(t);
    },
    color: 'accent',
    color2: 'core',
    glow: 0.85,
    p: { hole: -0.1 },
  });

  // ---- 7. Wet beads: small glossy droplets along the stroke in space, drying away as the front passes them.
  const beadN = Math.max(3, Math.round(beads * fx.intensity));
  const beadSpots: Bead[] = [];
  for (let i = 0; i < beadN; i++) {
    const s = clamp01((i + 0.5 + fx.rand.range(-0.3, 0.3)) / beadN);
    const [tx, ty] = tangent(s);
    const len = Math.max(1e-4, Math.hypot(tx, ty));
    const across = fx.rand.range(-0.82, 0.82) * w * 0.4;
    beadSpots.push({
      s,
      ox: (-ty / len) * across,
      oy: (tx / len) * across,
      size: w * fx.rand.range(0.16, 0.3) * (0.55 + 0.45 * gloss),
      rot: Math.atan2(ty, tx),
      stretch: fx.rand.range(0.1, 0.45),
      color: i % 3 === 0 ? 'accent' : 'core',
    });
  }
  fx.sim({
    name: 'beads',
    init: () => ({}),
    step: () => {},
    draw(_state, pen, t) {
      const head = headAt(t);
      const front = frontAt(t);
      for (const b of beadSpots) {
        if (b.s <= head + 0.015) {
          const wet = clamp01((b.s + 0.06 - front) / 0.12);
          const grow = ease.outCubic(clamp01((t - headTime(b.s)) / 0.12));
          const size = b.size * grow * wet;
          if (wet > 0.001 && size >= 0.004) {
            const p = linePos(b.s);
            pen.mark({
              sprite: 'disc', x: p[0] + b.ox, y: p[1] + b.oy, z: p[2] + 0.035,
              size, aspect: 1 + b.stretch * (1 - wet), rot: b.rot,
              color: b.color, alpha: 1, glow: 0.85,
            });
          }
        }
      }
    },
  });

  // ---- 8. Specular glints: short bright pops on the wet surface, gone when the gloss dries past them.
  const glintN = Math.max(3, Math.round(beadN * (calm ? 1 : 1.6)));
  const glintSpots: Glint[] = [];
  for (let i = 0; i < glintN; i++) {
    const s = clamp01((i + 0.15 + fx.rand.range(0, 0.7)) / glintN);
    const appear = Math.max(headTime(s) + 0.02, drawDur * 0.1 * fx.rand.next());
    const t0 = Math.max(0, Math.min(dryEnd - 0.22, appear + fx.rand.range(0, 0.32)));
    const [tx, ty] = tangent(s);
    glintSpots.push({
      s,
      t0,
      dur: calm ? 0.42 : fx.rand.range(0.22, 0.36),
      size: w * fx.rand.range(0.16, 0.3) * (0.5 + 0.5 * gloss),
      aspect: fx.rand.range(1.8, 3),
      rot: Math.atan2(ty, tx),
      color: i % 2 === 0 ? 'core' : 'accent',
    });
  }
  fx.sim({
    name: 'glints',
    init: () => ({}),
    step: () => {},
    draw(_state, pen, t) {
      const front = frontAt(t);
      for (const g of glintSpots) {
        const age = t - g.t0;
        if (age > 0 && age < g.dur) {
          const wet = clamp01((g.s + 0.05 - front) / 0.1);
          const pop = Math.sin(Math.PI * (age / g.dur));
          const size = g.size * pop * wet;
          if (wet > 0.001 && size >= 0.004) {
            const p = linePos(g.s);
            pen.mark({
              sprite: 'spark', x: p[0], y: p[1] + w * 0.06, z: p[2] + 0.05,
              size, aspect: g.aspect, rot: g.rot,
              color: g.color, alpha: 1, glow: 1,
            });
          }
        }
      }
    },
  });

  // ---- 9. Matte powder: dry motes shed from the line as it dries, born in a box around it in space.
  const grainN = Math.max(8, Math.round(grain * fx.intensity));
  fx.field({
    name: 'grain',
    dur: DURATION,
    sprite: 'mote',
    count: grainN,
    at: drawDur * 0.55,
    emit: Math.max(0.3, Math.min(dryDur * 0.9, DURATION - 0.9 - drawDur * 0.55)),
    life: [0.5, 0.85],
    from3d: { shape: 'box', at: [0, BASE_Y + arch * 0.55, 0], w: span * 1.85, h: arch * 0.55 + 0.16, d: 0.85 },
    speed: [0.06, 0.3],
    gravity: 0.65,
    drag: 0.9,
    size: [0.022 * k, 0.056 * k],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: (u) => clamp01(1 - u * u * u),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.35,
  });

  // ---- 10. Wet floor reflection under the line (ground plane), leaving as the drying front passes.
  fx.ribbon({
    name: 'reflection',
    space: 'ground',
    dur: DURATION,
    segments: 40,
    path: groundPath,
    head: (u) => headAt(u * DURATION),
    tail: (u) => frontAt(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      const shrink = 1 - ease.in(clamp01((t - (dryEnd - 0.08)) / 0.24));
      return w * 0.32 * gloss * shrink;
    },
    taper: (s) => 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
    color: ['secondary', 'primary', 'accent'],
    glow: 0.55,
  });

  // ---- 11. Dull matte contact mark on the floor: stays through the dry hold, then closes with the line.
  fx.ribbon({
    name: 'reflection',
    space: 'ground',
    dur: DURATION,
    segments: 40,
    path: groundPath,
    head: (u) => headAt(u * DURATION),
    tail: (u) => closeFront(u * DURATION),
    width: (u) => {
      const t = u * DURATION;
      const swell = 0.8 + 0.2 * ease.smooth(clamp01((t - dryStart) / dryDur));
      return w * 0.26 * swell * closeAt(t);
    },
    taper: (s) => 0.5 + 0.5 * Math.pow(Math.sin(Math.PI * clamp01(s)), 0.4),
    color: ['secondary', 'primary'],
    glow: 0.1,
  });

  fx.sound('sweep', { at: 0.04, volume: 0.22 });
  fx.sound('hiss', { at: dryStart + 0.12, volume: 0.1, pitch: 1.3 });
}

export default defineEffect({
  id: 'ambient.glossy-line-matte',
  title: 'Glossy line fading to matte',
  category: 'ambient',
  use: 'Play over a freshly painted or varnished line in a lit scene as its wet gloss dries away to a flat matte finish.',
  find: {
    en: ['glossy line fading to matte', 'line dries matte', 'wet gloss fading to matte', 'glossy paint stroke drying', 'shiny line turning dull', 'wet streak turning matte'],
    zh: ['光泽线条变哑光', '亮线褪成哑光', '湿漆线变干', '光泽褪去成哑光', '发亮的线变暗淡'],
  },
  events: ['ui.confirm', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.2,
  center: [0, 0.15],
  kind: 'trace',
  objects: [],
  params: {
    span: { default: 1.35, min: 0.9, max: 1.8, about: 'Half-length of the line from the centre.' },
    width: { default: 0.24, min: 0.14, max: 0.36, about: 'Thickness of the stroke.' },
    arch: { default: 0.42, min: 0.15, max: 0.8, about: 'How high the line arches above the floor, and how far it bows toward the viewer.' },
    bend: { default: 0.16, min: 0, max: 0.4, about: 'Sideways S-bend of the line; 0 leaves a plain arch.' },
    drawTime: { default: 0.8, min: 0.45, max: 1.05, about: 'Seconds the line takes to be drawn from tail to head.' },
    dryTime: { default: 1, min: 0.55, max: 1.2, about: 'Seconds for the gloss to dry from tail to head after it starts.' },
    gloss: { default: 0.9, min: 0.35, max: 1.4, about: 'Width and strength of the wet highlight, beads and glints.' },
    beads: { default: 8, min: 3, max: 14, about: 'How many wet beads sit along the line.' },
    grain: { default: 40, min: 8, max: 70, about: 'How many matte powder motes shed as it dries.' },
  },
  variants: {
    lacquer: {
      about: 'A deep red lacquered line that stays wet and mirror-glossy before slowly settling matte.',
      colors: ['#c53037', '#571329', '#ff8262', '#fff3d7'],
      params: { width: 0.32, gloss: 1.3, dryTime: 1.15, beads: 12, arch: 0.34, bend: 0.08 },
    },
    chalk: {
      about: 'A thin chalky line that turns matte almost at once, giving off a cloud of dry powder.',
      colors: ['#d8d2c4', '#7c7568', '#f4efe4', '#ffffff'],
      params: { width: 0.16, gloss: 0.4, dryTime: 0.55, grain: 68, beads: 4, arch: 0.25, drawTime: 0.65 },
    },
    swipe: {
      about: 'A fast broad brush swipe with many wet beads and a long travelling gleam.',
      params: { span: 1.7, width: 0.34, drawTime: 0.5, dryTime: 1.1, gloss: 1.25, beads: 14, grain: 46, arch: 0.5 },
    },
    mini: {
      about: 'A short small line with a low arch and a quick draw.',
      params: { span: 0.95, width: 0.18, arch: 0.22, bend: 0.06, drawTime: 0.55, dryTime: 0.7, beads: 5, grain: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
