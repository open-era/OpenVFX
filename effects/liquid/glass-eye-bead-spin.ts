import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glassBead, glassEye } from '../../shapes/glass-eye-bead-spin.ts';

type Params = 'beads' | 'radius' | 'spread' | 'swag' | 'spin' | 'eyeSize' | 'flecks';

/** A spun glass bead is a slightly olive sphere, revolved around the vertical axis. */
const BEAD_PROFILE: readonly [number, number][] = [
  [0, -1], [0.42, -0.9], [0.74, -0.66], [0.94, -0.34], [1, 0], [0.94, 0.34], [0.74, 0.66], [0.42, 0.9], [0, 1],
];
const BEAD_SOLID = { kind: 'lathe' as const, profile: BEAD_PROFILE, segments: 14 };

/** How long one bead lives: it forms, spins through its turns, opens its eyes and cools away. */
const BEAD_LIFE = 1.62;
/** Seconds between one bead pinching off the thread and the next. */
const STAGGER = 0.19;
const FIRST = 0.14;

export default defineEffect({
  id: 'liquid.glass-eye-bead-spin',
  title: 'Glass eye beads forming midspin',
  category: 'liquid',
  use: 'Place the origin where the glass thread gathers in mid-air to show molten glass pinching into spinning beads whose irises and pupils open as they turn.',
  find: {
    en: ['glass eye beads forming midspin', 'glass eye bead', 'lampwork bead spinning', 'molten glass eye bead', 'eye bead forming'],
    zh: ['玻璃眼珠旋制', '玻璃眼珠成型', '熔融玻璃成珠', '灯工玻璃眼珠', '旋转玻璃珠'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: 2.4,
  center: [0, 0.08],
  extent: 1.55,
  extentMax: 1.8,
  elemental: true,
  kind: 'drops',
  objects: [],
  params: {
    beads: { default: 3, min: 2, max: 4, about: 'How many glass beads pinch off the thread and form.' },
    radius: { default: 0.25, min: 0.18, max: 0.33, about: 'Radius of each finished bead.' },
    spread: { default: 0.86, min: 0.6, max: 1.02, about: 'Half-length of the spinning row across the scene.' },
    swag: { default: 0.24, min: 0.08, max: 0.36, about: 'How far the thread arcs up and down and back in depth.' },
    spin: { default: 1.2, min: 0.8, max: 1.65, about: 'Full turns each bead makes while it forms.' },
    eyeSize: { default: 0.55, min: 0.4, max: 0.72, about: 'How much of each bead the iris and pupil cover.' },
    flecks: { default: 46, min: 14, max: 90, about: 'Molten glass flecks flung off as each bead forms.' },
  },
  variants: {
    molten: {
      about: 'Four fast, hot amber beads shed a shower of bright molten flecks.',
      colors: ['#ff9a2e', '#b33112', '#ffe268', '#fff6cf'],
      params: { beads: 4, radius: 0.31, spread: 0.94, swag: 0.32, spin: 1.55, eyeSize: 0.62, flecks: 84 },
    },
    sapphire: {
      about: 'Narrow cool blue jewels spin slowly with large irises and only a few flecks.',
      colors: ['#3ab8ff', '#164a9c', '#8ef2ff', '#e8ffff'],
      speed: 1.08,
      params: { beads: 3, radius: 0.2, spread: 1.0, swag: 0.16, spin: 0.85, eyeSize: 0.66, flecks: 28 },
    },
    twin: {
      about: 'Two large slow warm beads fill the row, each with a broad eye and a few slow flecks.',
      colors: ['#ffd27a', '#8a4a12', '#ff7a3c', '#fff4d6'],
      params: { beads: 2, radius: 0.32, spread: 0.64, swag: 0.22, spin: 1.35, eyeSize: 0.64, flecks: 20 },
    },
  },
  build(fx: Fx) {
    const { beads, radius, spread, swag, spin, eyeSize, flecks } = fx.p as Record<Params, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.min(4, Math.round(beads)));
    const phase = fx.rand.range(0, TAU);
    const turnDir = fx.rand.range(0, 1) < 0.5 ? -1 : 1;

    // The glass gather follows a slow arc in space: long across the scene, waving up and down and reaching toward
    // and away from the viewer so the spinning rows of beads sit at different depths.
    const curve = (s: number): Vec3 => {
      const x = (s - 0.5) * 2 * spread;
      const y = 0.12 + swag * Math.sin((s - 0.5) * 2.9 + phase) + 0.1 * (s - 0.5);
      const z = (s - 0.5) * 2 * spread * 0.62 + swag * 0.75 * Math.sin(s * 4.6 + phase * 1.7);
      return [x, y, z];
    };
    const spotS = (i: number): number => (n > 1 ? 0.5 + ((i - (n - 1) / 2) / (n - 1)) * 0.66 : 0.5);

    // Curves over one bead's life (u = 0..1), shared by its solid body, its painted fallback and its two eyes.
    const form = keys([0, 0], [0.04, 0.5], [0.17, 0.98], [0.25, 1.06], [0.34, 1], [0.82, 1], [0.95, 0.75], [1, 0]);
    const beadAlpha = keys([0, 0], [0.03, 0], [0.13, 1], [0.84, 1], [0.98, 0], [1, 0]);
    const openEye = keys([0, 0], [0.1, 0.08], [0.22, 0.55], [0.38, 1], [1, 1]);
    const eyeForm = keys([0, 0], [0.1, 0], [0.24, 0.72], [0.38, 1.08], [0.48, 1], [0.84, 1], [1, 0]);
    const eyeAlpha = keys([0, 0], [0.12, 0], [0.26, 1], [0.86, 1], [1, 0]);

    const sList: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const i0 = i;
      const s = spotS(i0);
      sList.push(s);
      const birth = FIRST + i0 * STAGGER;
      const spot = curve(s);
      const br = radius * (0.88 + 0.22 * fx.rand.range(0, 1)) * (0.86 + 0.14 * k);
      const spinStart = fx.rand.range(0, TAU) + i0 * 2.2;
      const spins = spin * (calm ? 0.4 : 1) * (0.82 + 0.36 * fx.rand.range(0, 1));
      // The bead turns fastest while it rounds up, then eases to a slow settle; the two eyes ride the same turn.
      const turn = (u: number): number => {
        const p = Math.min(1, u / 0.9);
        const e = 1 - (1 - p) ** 2.4;
        return spinStart + turnDir * TAU * spins * e;
      };
      const beadPos = (u: number): Vec3 => {
        const lift = 0.035 * Math.sin(Math.PI * Math.min(1, u * 1.4));
        return [spot[0], spot[1] + lift, spot[2]];
      };
      const beadSize = (u: number): number => br * form(u);
      const eyeSizeAt = (u: number): number => br * eyeSize * eyeForm(u);
      const heat = keys([0, 0.25], [0.22, 1], [0.62, 0.62], [1, 0.35]);

      // The solid bead: a revolved glass sphere turning about the vertical axis while it forms.
      fx.mesh({
        name: 'glass', geometry: BEAD_SOLID, size: beadSize, space: 'view', pos: beadPos,
        rot: (u: number) => turn(u), tilt: 0, variation: 0, at: birth, dur: BEAD_LIFE,
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: beadAlpha, rim: 0.64, emissive: 0.3,
        fallback: {
          shape: glassBead,
          spec: {
            at: birth, dur: BEAD_LIFE, pos: beadPos, size: beadSize,
            color: 'primary', color2: 'secondary', color3: 'accent', alpha: beadAlpha, glow: 0.16,
            p: { heat },
          },
        },
      });

      // Two eyes on opposite sides of the bead, tangent patches that turn with it, so one is always coming round.
      for (let side = 0; side < 2; side += 1) {
        const off = side * Math.PI;
        // The eye rides the face of the bead: it rolls a little to the side and in depth as the bead turns, but stays
        // inside the glass, narrowing as it swings away from the viewer and widening as it comes back round.
        const eyePos = (u: number): Vec3 => {
          const th = turn(u) + off;
          const r = br * form(u);
          const c = beadPos(u);
          return [c[0] + Math.sin(th) * r * 0.35, c[1], c[2] + Math.cos(th) * r * 0.55];
        };
        // One eye hands over to the other as it turns away, so an eye is always opening on the near side of the bead.
        const lean = (u: number): number => {
          const c = Math.cos(turn(u) + off);
          return Math.min(1, Math.max(0, (c + 0.1) / 0.2));
        };
        const squash = (u: number): number => 0.35 + 0.65 * Math.abs(Math.cos(turn(u) + off));
        fx.shape(glassEye, {
          name: 'iris', at: birth, dur: BEAD_LIFE,
          pos: eyePos, size: [(u: number) => eyeSizeAt(u) * squash(u), eyeSizeAt],
          color: 'accent', color2: 'core', color3: 'primary',
          alpha: (u: number) => beadAlpha(u) * eyeAlpha(u) * lean(u), glow: 0.3,
          p: { open: openEye, twist: (u: number) => turn(u) * 1.6 + side * 1.7, sheen: 1 },
        });
      }
    }

    // The molten glass thread: it grows along the row to each spot just as that bead pinches off, necking at the
    // beads and thawing to nothing once the last one has formed.
    fx.ribbon({
      name: 'thread',
      path: (s: number, u: number): Vec3 => {
        const p = curve(s);
        const sway = 0.03 * (1 - u) * Math.sin(s * 6 + TAU * u);
        return [p[0] + sway * s, p[1], p[2] + sway];
      },
      head: keys([0, 0], [0.03, 0.08], [0.31, 1], [1, 1]),
      tail: 0,
      width: (u: number) => keys([0, 0], [0.02, 0.08], [0.34, 0.1], [0.46, 0.075], [0.56, 0])(u) * k,
      taper: (s: number) => {
        let t = Math.min(1, s / 0.05, (1 - s) / 0.05);
        for (const ss of sList) {
          const d = (s - ss) / 0.055;
          t *= 1 - 0.84 * Math.exp(-d * d);
        }
        return Math.max(0, t);
      },
      color: ['core', 'primary', 'secondary'],
      alpha: keys([0, 0], [0.02, 1], [0.48, 1], [0.56, 0], [1, 0]),
      glow: 0.72,
      segments: 30,
    });

    // Molten flecks flung off the spinning glass in three dimensions, falling gently and burning out.
    fx.field({
      name: 'flecks', sprite: 'disc',
      count: Math.max(1, Math.round(flecks * fx.intensity * (calm ? 0.45 : 1))),
      emit: 0.86, life: [0.34, 0.78],
      from3d: { shape: 'box', w: 2 * spread, h: 2 * (swag * 0.7 + radius + 0.08), d: 2 * spread * 0.66, at: [0, 0.12, 0] },
      speed: [0.28, 1.15], drag: 1.5, gravity: calm ? 0.3 : 0.85, gravityZ: 0.1,
      size: [0.028, 0.058], sizeOver: keys([0, 1], [0.25, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.9,
      alphaOver: keys([0, 1], [0.05, 1], [0.5, 0.8], [1, 0]),
    });

    fx.sound('drip', { at: 0.1, volume: 0.22, pitch: 0.86 });
    fx.sound('sparkle', { at: 0.42, volume: 0.3, pitch: 1.08 });
  },
});
