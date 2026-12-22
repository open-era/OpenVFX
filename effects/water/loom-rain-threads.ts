import { clamp01, defineEffect, ease, fade, TAU, type Fx } from '../../core/index.ts';
import { loomDrop, loomGlint, loomRipple } from '../../shapes/loom-rain-threads.ts';

type Params = 'threads' | 'span' | 'length' | 'droplets' | 'dropSize' | 'slide' | 'lights' | 'threadWidth';

const DURATION = 2.8;
/** Threads stop this far above the floor, so a drop at the end hangs just over the wet floor mark. */
const Y_BOTTOM = 0.07;
const SWAY_WOB = 0.55;
const DEPTH_WOB = 0.42;
const STRETCH = 0.26;
const ELONG = 1 + 0.38 * STRETCH;
const RIPPLE_TIME = 0.46;
const smooth = (x: number) => ease.smooth(clamp01(x));

function loom(fx: Fx<Params>, calm: boolean) {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(p.threads)));
  const span = p.span;
  const length = p.length;
  const yMid = Y_BOTTOM + length * 0.5;
  const threadW = p.threadWidth;
  const chunk = fx.look.chunk;
  const r0 = p.dropSize * k;
  const sway = 0.032 * (calm ? 0.25 : 1);
  const depthSway = 0.045 * (calm ? 0.25 : 1);
  const appear = (u: number) => smooth(u / 0.055) * smooth((0.965 - u) / 0.09);

  // The warp hangs as a bowed curtain in space: the middle threads stand forward toward the viewer, the edges
  // recede, and alternate threads sit in two layers (the loom's shed): wet threads forward, dry threads back.
  const xOf: number[] = [];
  const zOf: number[] = [];
  const phase: number[] = [];
  for (let i = 0; i < 6; i++) {
    const t = n > 1 ? i / (n - 1) - 0.5 : 0;
    xOf.push(span * t);
    zOf.push(0.24 - 2.3 * t * t + (i % 2 === 0 ? 0.11 : -0.11));
    phase.push(fx.rand.next());
  }
  const point = (i: number, s: number, Uabs: number): [number, number, number] => {
    const ph = phase[i]!;
    const lat = sway * Math.sin(Math.PI * s) * Math.sin(TAU * (SWAY_WOB * Uabs + ph));
    const dep = depthSway * Math.sin(Math.PI * s) * Math.sin(TAU * (DEPTH_WOB * Uabs + ph + 0.31));
    return [xOf[i]! + lat, Y_BOTTOM + length * s, zOf[i]! + dep];
  };
  const wet: number[] = [];
  const dry: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i % 2 === 0) wet.push(i);
    else dry.push(i);
  }

  // Floor contact marks: wet spots and double rings under each drop's landing, drawn on the ground plane in 3D.
  const rx = [0, 0, 0, 0];
  const ry = [0, 0, 0, 0];
  const ru = [9, 9, 9, 9];
  const ringR = p.dropSize * 2.4 * k;
  const halfX = span * 0.5 + ringR + 0.14;
  const halfY = 0.35 + ringR + 0.12;
  fx.shape(loomRipple, {
    name: 'ripples', space: 'ground', pos: [0, 0], size: [halfX, halfY], dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
    alpha: u => smooth(u / 0.02) * smooth((1 - u) / 0.06),
    p: {
      x0: () => rx[0]!, x1: () => rx[1]!, x2: () => rx[2]!, x3: () => rx[3]!,
      y0: () => ry[0]!, y1: () => ry[1]!, y2: () => ry[2]!, y3: () => ry[3]!,
      u0: () => ru[0]!, u1: () => ru[1]!, u2: () => ru[2]!, u3: () => ru[3]!,
      r: ringR, life: RIPPLE_TIME / DURATION,
    },
  });

  // Warp threads: ribbons in space, back to front, each a gently swaying 3D curve.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => zOf[a]! - zOf[b]!);
  for (const i of order) {
    fx.ribbon({
      name: 'threads', dur: DURATION, segments: 14, taper: () => 1,
      path: (s, u) => point(i, s, u),
      width: u => threadW * chunk * appear(u),
      alpha: u => appear(u),
      color: ['secondary', 'accent', 'primary'], glow: 0.1,
    });
  }

  // Sliding drops on the wet threads: a plain run, one merge run where two beads join on the same thread, then
  // further runs staggered later. Every drop is a shape that rides its thread's exact 3D path.
  const drops = Math.max(1, Math.min(4, Math.round(p.droplets * Math.sqrt(fx.intensity))));
  const slideFactor = [0.94, 1.06, 1.0, 1.02];
  const maxSlideDur = p.slide * 1.06;
  const latestStart = Math.max(0.15, DURATION - 0.05 - RIPPLE_TIME - maxSlideDur);
  const fracs = [0, 0.34, 0.67, 1];
  for (let slot = 0; slot < drops; slot++) {
    const thread = wet[slot % wet.length]!;
    const merge = slot === 1;
    const start = 0.15 + (latestStart - 0.15) * fracs[slot]!;
    const slideDur = p.slide * slideFactor[slot % slideFactor.length]!;
    const dur = slideDur + 0.34;
    const rBase = r0 * (slot > 1 ? fx.rand.range(0.82, 0.94) : fx.rand.range(0.96, 1.06));
    const sStart = merge ? 0.78 : 0.86 + fx.rand.range(-0.02, 0.02);
    const sEnd = 0.035;
    const travel = calm ? 0.34 : 1;
    const gap0 = merge ? 0.17 * length : 0;

    const geom = (u: number) => {
      const t = u * dur;
      const form = smooth(t / 0.14);
      const q = clamp01(t / slideDur);
      const settle = 1 - smooth((t - slideDur) / 0.30);
      const slip = 0.2 * smooth(q / 0.28) + 0.8 * smooth((q - 0.22) / 0.78);
      const sPos = sStart - (sStart - sEnd) * slip * travel;
      const close = merge ? smooth((q - 0.3) / 0.3) : 0;
      const gap = gap0 * (1 - close);
      const r = rBase * form * settle * (merge ? 1 + 0.24 * close : 1);
      const trail = Math.min(Math.max(0, (sStart - sPos) * length), 0.62 * length) * settle;
      const rV = r * ELONG;
      const X = Math.max(rV + 0.10 * r, 0.55 * r + trail + 0.10 * r, gap + 1.1 * r + 0.1 * r);
      const H = Math.max((1.26 * rV + X) / 2, rV * 1.35);
      const W = r * 2;
      const Uabs = (start + t) / DURATION;
      const [tx, ty, tz] = point(thread, sPos, Uabs);
      return { x: tx, y: ty + H - 1.26 * rV, z: tz, r, gap, trail, W, H };
    };
    fx.shape(loomDrop, {
      name: 'drops', at: start, dur,
      pos: u => {
        const g = geom(u);
        return [g.x, g.y, g.z];
      },
      size: [u => geom(u).W, u => geom(u).H],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.14,
      p: {
        r: u => geom(u).r,
        gap: u => geom(u).gap,
        trail: u => geom(u).trail,
        stretch: STRETCH,
        sheen: 1,
      },
    });

    const landT = start + slideDur;
    const Uland = landT / DURATION;
    const [lx, , lz] = point(thread, sEnd, Uland);
    rx[slot] = lx;
    ry[slot] = -lz;
    ru[slot] = Uland;
    if (merge) fx.sound('drip', { at: start + 0.58 * slideDur, pitch: 1.42, volume: 0.17 });
    fx.sound('drip', { at: landT, pitch: 1.06 + 0.07 * slot, volume: 0.15 / Math.sqrt(drops) });
  }

  // Separate dry threads carry lights, not water: four-point glints kindling at fixed spots along each thread.
  const glintN = Math.max(1, Math.min(6, Math.round(p.lights * Math.min(2, Math.sqrt(fx.intensity)))));
  const gSize = 0.125 * k;
  for (const i of dry) {
    const ph = phase[i]!;
    const gW = gSize * 2.1 + Math.abs(sway) + 0.04;
    fx.shape(loomGlint, {
      name: 'lights', pos: [xOf[i]!, yMid, zOf[i]!], facing: 'upright', size: [gW, length * 0.5], dur: DURATION,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.22,
      alpha: u => smooth(u / 0.06) * smooth((1 - u) / 0.1),
      p: { count: glintN, phase: ph, rate: 1.15, size: gSize, bend: sway, wob: SWAY_WOB, calm: calm ? 1 : 0 },
    });
  }

  // Fine rain drifting through the volume in front of and behind the warp.
  fx.field({
    name: 'mist', sprite: 'mote', count: Math.max(4, Math.round(84 * fx.intensity)), emit: 1.7,
    from3d: { shape: 'box', at: [0, Y_BOTTOM + length * 0.6, 0], w: span * 0.92, h: length * 0.72, d: 0.95 },
    dir: -Math.PI / 2, spread: 0.28, speed: [0.15, 0.55], gravity: 2.4, drag: 0.15,
    life: [0.45, 0.78], size: [0.025, 0.05], aspect: [2.1, 3.3], rot: 'velocity',
    alphaOver: fade(0.18, 0.45), sizeOver: u => 1 - 0.3 * u,
    color: ['core', 'primary', 'secondary'], glow: 0.45,
  });

  fx.sound('rain', { volume: 0.26, pitch: 0.95 });
}

export default defineEffect({
  id: 'water.loom-rain-threads',
  title: 'Raindrops sliding down loom threads',
  category: 'water',
  use: 'Place over a hanging warp of threads in the rain to show drops running down some threads while the dry threads carry kindling lights.',
  find: {
    en: ['raindrops sliding down loom threads', 'rain running down warp threads', 'water beads on weaving loom', 'drops slipping down hanging strings', 'loom threads with twinkling lights'],
    zh: ['雨滴沿织机线滑落', '织布机线束上的雨滴', '雨珠顺着棉线滑下', '挂着雨珠的织线'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.65,
  center: [0, 1.35],
  kind: 'drops',
  objects: ['threads'],
  elemental: true,
  params: {
    threads: { default: 5, min: 3, max: 6, about: 'Number of hanging warp threads across the loom.' },
    span: { default: 3.1, min: 2.2, max: 4, about: 'Distance between the outer threads in units.' },
    length: { default: 2.9, min: 2.2, max: 3.5, about: 'Hanging length of each thread up from the floor.' },
    droplets: { default: 3, min: 2, max: 4, about: 'How many raindrops slide down the wet threads.' },
    dropSize: { default: 0.14, min: 0.1, max: 0.19, about: 'Radius of a sliding raindrop in units.' },
    slide: { default: 1.15, min: 0.65, max: 1.6, about: 'Seconds a raindrop takes to run down its thread.' },
    lights: { default: 4, min: 2, max: 6, about: 'Number of twinkling lights on each dry thread.' },
    threadWidth: { default: 0.038, min: 0.022, max: 0.058, about: 'Full width of a warp thread in units.' },
  },
  variants: {
    drizzle: {
      about: 'Thin threads carry many small fast drops and scattered bright lights.',
      params: { threads: 6, span: 3.5, droplets: 4, dropSize: 0.105, slide: 0.72, lights: 6, threadWidth: 0.026 },
    },
    monsoon: {
      about: 'Two heavy slow drops merge on thick ropes under a few large lights.',
      params: { threads: 4, span: 2.7, droplets: 2, dropSize: 0.185, slide: 1.55, lights: 2, threadWidth: 0.056 },
    },
    gilded: {
      about: 'Golden lights trace a pale silk warp while amber drops slip and merge.',
      colors: ['#ffd166', '#b26a1c', '#ffeab0', '#fffbe6'],
      params: { threads: 5, span: 3.2, droplets: 3, dropSize: 0.13, slide: 0.9, lights: 5, threadWidth: 0.034 },
    },
  },
  build: fx => loom(fx, false),
  reduced: fx => loom(fx, true),
});
