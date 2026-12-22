import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';

type Params = 'span' | 'sag' | 'depth' | 'thickness' | 'count' | 'size' | 'twinkleRate' | 'fadeStart';

/** Height of the wire's two ends above the origin. */
const TOP = 0.42;
const DURATION = 2.8;
/** Seconds each sparkle takes to wink out, as a share of the play. */
const FADE_SHARE = 0.12;
/** Tail and head of the colour ramp over the wire's length, from the far end to the near end. */
const SPARK_ROLES = ['core', 'accent', 'primary', 'secondary'] as const;
const BEAD_ROLES = ['secondary', 'accent', 'primary'] as const;

interface Glint {
  s: number;
  off: number;
  zoff: number;
  size: number;
  phase: number;
  rate: number;
  rot: number;
  spin: number;
  /** Play fraction at which this glint has gone out, and the share it takes to wink out. */
  death: number;
  width: number;
  role: number;
}

interface Bead {
  s: number;
  off: number;
  zoff: number;
  size: number;
  phase: number;
  rate: number;
  death: number;
  width: number;
  role: number;
}

export default defineEffect({
  id: 'ambient.morning-wire-sparkles',
  title: 'Morning wire sparkles fading',
  category: 'ambient',
  use: 'Place on the midpoint of a wire or clothesline at daybreak to let morning light run along it while dew sparkles twinkle and fade out one after another.',
  find: {
    en: ['morning wire sparkles fading', 'dew sparkles on a wire', 'sunlight glinting on a clothesline', 'morning dew twinkle fading', 'dawn wire glints'],
    zh: ['清晨电线上的露珠闪光渐隐', '晨光里的铁丝闪光', '露珠闪烁淡去', '清晨闪光渐隐'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.15,
  center: [0, 0.12],
  kind: 'glints',
  objects: ['wire'],
  elemental: true,
  params: {
    span: { default: 3.7, min: 2.5, max: 5, about: 'Width the wire spans between its two ends.' },
    sag: { default: 0.62, min: 0.15, max: 1.35, about: 'How far the wire droops in the middle.' },
    depth: { default: 1.3, min: 0.3, max: 2.4, about: 'How far the wire runs back in depth from its near end to its far end.' },
    thickness: { default: 0.08, min: 0.045, max: 0.12, about: 'Thickness of the wire.' },
    count: { default: 40, min: 16, max: 96, about: 'How many sparkles twinkle along the wire.' },
    size: { default: 0.22, min: 0.14, max: 0.42, about: 'Size of the largest sparkle.' },
    twinkleRate: { default: 2.4, min: 0.8, max: 5, about: 'How many times a second each sparkle pulses.' },
    fadeStart: { default: 0.3, min: 0.1, max: 0.62, about: 'Fraction of the play before the sparkles begin to fade out from the far end.' },
  },
  variants: {
    dew: {
      about: 'A dense silver of tiny cool-blue dew beads and quick glitter that lingers on a gently drooping wire.',
      colors: ['#5fc8ff', '#2f5fd8', '#b9f0ff', '#ffffff'],
      params: { count: 70, size: 0.16, thickness: 0.055, sag: 0.52, twinkleRate: 3.4, fadeStart: 0.18, depth: 1.1 },
    },
    golden: {
      about: 'Few large honey-gold glints on a deep sagging wire that fade early and slowly in warm sun.',
      colors: ['#ffc24a', '#d97a1e', '#ffe89a', '#fffbe0'],
      params: { count: 26, size: 0.34, sag: 1.05, thickness: 0.09, fadeStart: 0.5, twinkleRate: 1.5, depth: 1.7 },
    },
    frost: {
      about: 'Crisp white sparkles flashing fast along a taut, long, nearly straight wire.',
      colors: ['#c9f2ff', '#5d90d8', '#ffffff', '#eafcff'],
      params: { span: 4.6, sag: 0.22, count: 62, size: 0.18, thickness: 0.055, twinkleRate: 4.3, fadeStart: 0.42, depth: 1.0 },
      speed: 0.9,
    },
    hushed: {
      about: 'A quiet wire with only a few slow, large glints and no beaded dew.',
      colors: ['#ffb776', '#a85a34', '#ffe6b4', '#fff8e8'],
      params: { count: 16, size: 0.42, twinkleRate: 1.2, fadeStart: 0.36, sag: 0.8 },
      parts: { dew: { off: true } },
    },
  },
  build(fx) {
    const { span, sag, depth, thickness, count, size, twinkleRate, fadeStart } = fx.p as Record<Params, number>;
    const dur = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const phase0 = fx.rand.range(0, Math.PI * 2);
    const swing = fx.rand.range(0.7, 1.3);
    const n = Math.max(8, Math.round(count));
    // The wire hangs in space: it droops in y, runs back in z and slopes up toward its far end as a perspective view shows.
    const slope = 0.16 * depth;
    const wireAt = (s: number, t: number): [number, number, number] => {
      const sway = 0.05 * Math.sin(Math.PI * s) * Math.sin(t * 2 * swing + phase0);
      return [(s - 0.5) * span, TOP - sag * 4 * s * (1 - s) - slope * (s - 0.5) + sway, depth * (s - 0.5)];
    };
    const taper = (s: number): number => Math.min(1, Math.sqrt(Math.min(s, 1 - s) * 28));
    const head = (u: number): number => ease.outCubic(clamp01(u / 0.2));
    // The morning light sweeps off again from the far end after the sparkles have gone.
    const tail = (u: number): number => ease.inOut(clamp01((u - 0.8) / 0.17));
    const th = thickness * k;
    // Body of the wire: deep away from the sun, warming to the near end where the light catches it.
    fx.ribbon({
      name: 'wire', dur, segments: 40, path: (s, u) => wireAt(s, u * dur), head, tail, width: th, taper,
      color: ['secondary', 'secondary', 'primary', 'primary', 'accent'], glow: 0.22,
    });
    // Hot glint running along the upper side of the wire.
    fx.ribbon({
      name: 'wire', dur, segments: 40, path: (s, u) => wireAt(s, u * dur), head, tail, width: th * 0.46, taper,
      color: ['primary', 'accent', 'core'], glow: 0.85,
    });

    // Soft themes feather thin marks, so give them more width; flat themes enlarge small marks by look.chunk,
    // so trim their base size to keep glints the same weight in every theme.
    const softK = 1 + 0.6 * fx.look.edge;
    const markK = flat ? 1 / Math.sqrt(Math.max(1, fx.look.chunk)) : softK;
    const glintSize = size * k * markK;
    fx.sim<{ glints: Glint[] }>({
      name: 'sparkles',
      init: rng => {
        const glints: Glint[] = [];
        for (let i = 0; i < n; i += 1) {
          const s = clamp01((i + rng.range(0.12, 0.88)) / n);
          const pick = rng.next();
          const hero = pick > 0.78 ? 1 : pick > 0.46 ? 0.72 : 0.46;
          const order = 0.7 * s + 0.3 * rng.next();
          glints.push({
            s,
            off: rng.range(-0.03, 0.055),
            zoff: rng.range(-0.06, 0.06),
            size: glintSize * hero * rng.range(0.82, 1.22),
            phase: rng.range(0, Math.PI * 2),
            rate: rng.range(0.62, 1.4),
            rot: pix ? 0 : rng.range(-0.5, 0.5),
            spin: pix ? 0 : rng.range(-0.8, 0.8),
            death: fadeStart + (0.88 - fadeStart) * order,
            width: FADE_SHARE * rng.range(0.8, 1.25),
            role: (i + Math.floor(rng.next() * 4)) % 4,
          });
        }
        return { glints };
      },
      step() {},
      draw(state, pen, t, io) {
        const u = t / dur;
        const shown = head(u);
        const keep = Math.min(state.glints.length, Math.max(0, Math.round(state.glints.length * io.density * io.intensity)));
        for (let i = 0; i < keep; i += 1) {
          const g = state.glints[i] as Glint;
          if (g.s <= shown + 0.006) {
            const birth = 0.2 * (1 - Math.cbrt(1 - g.s));
            const appear = clamp01((u - birth) / 0.045);
            const gone = clamp01((g.death - u) / g.width);
            const env = appear * appear * (3 - 2 * appear) * gone * gone * (3 - 2 * gone);
            if (env > 0.004) {
              const pulse = (0.5 + 0.5 * Math.sin(g.phase + Math.PI * 2 * twinkleRate * g.rate * t)) ** 2;
              const [x, y, z] = wireAt(g.s, t);
              const sz = g.size * (flat ? env * (0.45 + 0.55 * pulse) : 0.82 + 0.18 * pulse);
              if (sz > 0.002) {
                pen.mark({
                  x, y: y + g.off, z: z + g.zoff, size: sz,
                  sprite: 'flare', color: SPARK_ROLES[g.role % SPARK_ROLES.length] ?? 'core',
                  alpha: flat ? 1 : env * (0.42 + 0.58 * pulse),
                  rot: flat ? 0 : g.rot + t * g.spin, glow: 0.9,
                });
              }
            }
          }
        }
      },
    });

    const beads = Math.max(10, Math.round(count * 1.4));
    const beadSize = 0.068 * k * markK;
    fx.sim<{ beads: Bead[] }>({
      name: 'dew',
      init: rng => {
        const list: Bead[] = [];
        for (let i = 0; i < beads; i += 1) {
          const s = clamp01((i + rng.range(0.06, 0.94)) / beads);
          const order = 0.55 * s + 0.45 * rng.next();
          list.push({
            s,
            off: -0.03 - rng.range(0.005, 0.045),
            zoff: rng.range(-0.05, 0.05),
            size: beadSize * rng.range(0.55, 1.25),
            phase: rng.range(0, Math.PI * 2),
            rate: rng.range(0.6, 1.3),
            death: fadeStart + 0.06 + (0.9 - fadeStart - 0.06) * order,
            width: 0.14 * rng.range(0.8, 1.2),
            role: i % 3,
          });
        }
        return { beads: list };
      },
      step() {},
      draw(state, pen, t, io) {
        const u = t / dur;
        const shown = head(u);
        const keep = Math.min(state.beads.length, Math.max(0, Math.round(state.beads.length * io.density * io.intensity)));
        for (let i = 0; i < keep; i += 1) {
          const b = state.beads[i] as Bead;
          if (b.s <= shown + 0.006) {
            const birth = 0.2 * (1 - Math.cbrt(1 - b.s));
            const appear = clamp01((u - birth - 0.01) / 0.05);
            const gone = clamp01((b.death - u) / b.width);
            const env = appear * appear * (3 - 2 * appear) * gone * gone * (3 - 2 * gone);
            if (env > 0.004) {
              const glisten = 0.5 + 0.5 * Math.sin(b.phase + Math.PI * 2 * twinkleRate * 0.55 * b.rate * t);
              const [x, y, z] = wireAt(b.s, t);
              const sz = b.size * (flat ? env * (0.6 + 0.4 * glisten) : 0.85 + 0.15 * glisten);
              if (sz > 0.002) {
                pen.mark({
                  x, y: y + b.off, z: z + b.zoff, size: sz,
                  sprite: 'mote', color: BEAD_ROLES[b.role % BEAD_ROLES.length] ?? 'primary',
                  alpha: flat ? 1 : env * (0.55 + 0.45 * glisten), glow: 0.5,
                });
              }
            }
          }
        }
      },
    });

    // A few loose sparkles lift off the wire in space and drift up as the dew evaporates.
    const motes = Math.max(8, Math.round(30 * fx.intensity));
    fx.sprites({
      name: 'motes', sprite: 'mote', count: motes, at: 0.2, emit: 1.18, life: [0.6, 1.05],
      from: { shape: 'box', w: span * 0.88, h: sag * 0.7 + 0.2, at: [0, TOP - sag * 0.5] },
      dir: Math.PI / 2, spread: 2.2, speed: [0.15, 0.5], gravity: -0.3, drag: 0.9,
      size: [0.045 * k * markK, 0.085 * k * markK], sizeOver: keys([0, 0.55], [0.22, 1], [1, 0.3]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1,
      depthOffset: p => depth * (p.x / Math.max(0.6, span)) + (p.r[3] - 0.5) * 0.35,
    });

    fx.sound('sparkle', { at: 0.06, volume: 0.6 });
    fx.sound('shimmer', { at: dur * fadeStart * 0.8, volume: 0.22 });
  },
});
