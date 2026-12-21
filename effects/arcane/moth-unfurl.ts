import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { hexFloor, mothCrumbs, unfoldBody, unfoldWings } from '../../shapes/moth-unfurl.ts';

type Knob = 'span' | 'crumple' | 'crease' | 'openTime' | 'gridRadius' | 'cells' | 'dust' | 'drift' | 'flakes';

const D = 2.0;

/**
 * One builder shared by the full and the calm reduced-motion version. The moth sits just above a hex grid on the
 * ground; its wings begin as a tight creased crumple, then unfold broad while pale scale dust (from3d) and tumbling
 * crumpled flakes (fx.mesh) are shed around it.
 */
function makeWings(calm: boolean) {
  return function build(fx: Fx<Knob>): void {
    const { span, crumple, crease, openTime, gridRadius, cells, dust, drift, flakes } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0, 1);
    const foldSeed = fx.rand.range(0, 1);
    const hold = calm ? 0.06 : 0.26;
    const spreadDur = openTime * (calm ? 0.8 : 1);
    const closeAt = 1.56;
    const closeDur = D - closeAt;
    const foldBack = calm ? 0 : 0.88;
    const spanK = span * k;
    const mothY = 0.80 * spanK;
    const qWing = 1.06 * spanK;
    const gridGrow = (u: number): number => {
      const t = u * D;
      return ease.outCubic(clamp01(t / (calm ? 0.4 : 0.62))) * (1 - ease.inCubic(clamp01((t - (D - 0.46)) / 0.46)));
    };
    const openAt = (u: number): number => {
      const t = u * D;
      const s = clamp01((t - hold) / spreadDur);
      let o = 0.06 + 0.94 * ease.smooth(s);
      const c = clamp01((t - closeAt) / closeDur);
      o *= 1 - foldBack * ease.inCubic(c);
      return o;
    };
    // A tiny shiver while the wings are held crumpled, before they unfold.
    const crumpleAt = (u: number): number => {
      const t = u * D;
      const shake = calm ? 0 : clamp01(1 - t / Math.max(0.05, hold)) * 0.5 * (1 + Math.sin(t * 32));
      return crumple * (1 - 0.12 * shake);
    };
    const appear = (u: number): number => {
      const t = u * D;
      return (0.32 + 0.68 * ease.outCubic(clamp01(t / 0.08))) * (1 - ease.inCubic(clamp01((t - (D - 0.40)) / 0.40)));
    };

    // ---- the hex grid on the ground (space: 'ground'): it spreads under the moth and a wave of light runs out
    // along its lines as the wings open. In soft themes a low pool of light lies under the cells in the same part.
    const spacing = 1.85 / Math.max(1, Math.round(cells));
    const wave = (u: number): number => 0.05 + 1.5 * ease.outCubic(clamp01((u * D - 0.12) / (spreadDur + 0.4)));
    fx.shape(hexFloor, {
      name: 'grid', space: 'ground', dur: D, size: (u) => gridRadius * k * gridGrow(u),
      color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.55 : 0.12,
      alpha: flat ? undefined : keys([0, 0], [0.08, 1], [0.88, 1], [1, 0]),
      p: { spacing, reach: 0.86, line: 0.085, seed: phase, wave },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'grid', space: 'ground', dur: D, size: (u) => 0.82 * gridRadius * k * gridGrow(u),
        color: 'core', color2: 'primary', glow: 0.8, alpha: (u) => 0.2 * gridGrow(u) * (0.6 + 0.4 * Math.sin(Math.PI * clamp01(u))),
        p: { power: 1.9 },
      });
    }

    // ---- the moth: wings and body share the part name `moth`, so a game can turn the creature off and keep the
    // grid and dust, or swap the moth for its own art.
    fx.shape(unfoldWings, {
      name: 'moth', dur: D, pos: [0, mothY], size: (u) => qWing * appear(u),
      color: 'core', color2: 'secondary', color3: 'accent', glow: soft ? 0.42 : 0.14,
      alpha: flat ? undefined : keys([0, 0], [0.03, 1], [0.86, 1], [0.99, 0]),
      p: { open: openAt, crumple: crumpleAt, crease, tails: 0.2, seed: foldSeed },
    });
    fx.shape(unfoldBody, {
      name: 'moth', dur: D, pos: [0, mothY], size: (u) => 0.80 * spanK * appear(u),
      color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.35 : 0.1,
      alpha: flat ? undefined : keys([0, 0], [0.03, 1], [0.86, 1], [0.99, 0]),
    });

    // ---- loose scales shaken from the wings: a field emitted in 3D from a flat box over the wing volume, falling
    // under real gravity (so the game's gravity and wind reach it).
    const grain = 0.06 * spanK;
    const dustCount = Math.round(dust * fx.intensity);
    if (dustCount > 0) {
      fx.field({
        name: 'dust', sprite: 'mote', at: 0.22, count: dustCount, emit: calm ? 0.5 : 0.68,
        life: [0.45, 0.82],
        from3d: { shape: 'box', at: [0, mothY, 0], w: 1.55 * spanK, h: 1.05 * spanK, d: 0.34 * spanK },
        speed: [0.32 * drift * k, 1.1 * drift * k], drag: 1.45, gravity: 1.7, gravityZ: -0.22 * drift, dragZ: 0.9,
        size: [grain * 0.62, grain * (flat ? 1.35 : 1.55)],
        sizeOver: keys([0, 0.22], [0.25, 1], [0.62, 1], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0.1], [0.18, 1], [0.55, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.72, spin: [-1.6, 1.6],
      });
    }

    // ---- crumpled flakes cast off as the wings snap open: tumbling shards in 3D (fx.mesh), with the ordinary
    // scatter shape `mothCrumbs` as its flat fallback.
    const flakeCount = Math.round(flakes * fx.intensity);
    if (flakeCount > 0) {
      const crumbAt = 0.14;
      const crumbDur = 1.08;
      fx.mesh({
        name: 'flakes', at: crumbAt, dur: crumbDur, geometry: 'shards', count: flakeCount,
        pos: [0, 0, mothY],
        radius: (u) => (0.18 + 0.62 * ease.outCubic(Math.min(1, u * 1.8))) * spanK,
        size: (u) => 0.085 * spanK * keys([0, 0.62], [0.12, 1], [0.34, 0.9], [0.82, 0.35], [1, 0])(u),
        speed: 0.8 * drift * k, lift: 1.35 * k, gravity: 6.2, drag: 0.75, spin: 8.5, variation: 0.55,
        color: 'primary', color2: 'accent', color3: 'secondary', rim: 0.55, emissive: 0.3,
        fallback: {
          shape: mothCrumbs,
          spec: {
            at: crumbAt, dur: crumbDur, pos: [0, mothY],
            size: (u) => 0.92 * spanK * (0.45 + 0.55 * ease.outCubic(Math.min(1, u * 5))) * (1 - ease.inCubic(clamp01((u - 0.74) / 0.26))),
            color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.5 : 0.08,
            alpha: flat ? undefined : keys([0, 0], [0.06, 1], [0.72, 1], [1, 0]),
            p: { spread: (u) => 0.14 + 0.5 * ease.outCubic(u), age: (u) => u, size: 0.12, seed: foldSeed },
          },
        },
      });
    }

    fx.light({ name: 'moth', at: 0.05, color: 'core', intensity: (u) => 0.55 * Math.sin(Math.PI * clamp01(u)), radius: 2.4 * spanK });
    if (!calm) fx.feel({ at: hold + 0.06, shake: 0.05, zoom: 0.025 });
    fx.sound('sparkle', { at: 0.08, volume: 0.42, pitch: 1.35 });
    fx.sound('whoosh', { at: hold, volume: 0.36, pitch: 1.5 });
  };
}

export default defineEffect({
  id: 'arcane.moth-unfurl',
  title: 'Pale moth spreading crumpled wings',
  category: 'arcane',
  use: 'Play on a spell target when a pale moth bursts from a crumpled bundle and spreads its wings over a hex grid.',
  find: {
    en: ['pale moth spreading crumpled wings', 'crumpled moth wings unfolding', 'moth unfurl spell', 'pale spell moth', 'creased wings opening', 'paper moth unfolding'],
    zh: ['苍白飞蛾展开褶皱翅膀', '飞蛾翅膀展开', '褶皱蛾翼展开', '苍白法阵飞蛾', '蛾翼舒展'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: D,
  extent: 2.0,
  extentMax: 3.0,
  center: [0, 0.25],
  elemental: true,
  kind: 'figure',
  objects: ['moth'],
  params: {
    span: { default: 1, min: 0.72, max: 1.22, about: 'Half span of the open wings in effect units.' },
    crumple: { default: 0.9, min: 0.25, max: 1, about: 'How tightly and raggedly the wings are crumpled before they open.' },
    crease: { default: 0.85, min: 0, max: 1, about: 'Depth of the fold lines across the crumpled wings; 0 leaves them smooth.' },
    openTime: { default: 0.84, min: 0.5, max: 1.15, about: 'Seconds the wings take to unfold from crumpled to spread.' },
    gridRadius: { default: 1.75, min: 1.35, max: 2.45, about: 'Reach of the hex grid beneath the moth.' },
    cells: { default: 5, min: 3, max: 8, about: 'Hexagon cells across the grid; rounded to a whole number.' },
    dust: { default: 68, min: 24, max: 150, about: 'Scale motes shaken loose as the wings open.' },
    drift: { default: 0.95, min: 0.45, max: 1.6, about: 'Speed the shed motes and flakes drift outward.' },
    flakes: { default: 16, min: 0, max: 36, about: 'Crumpled flakes thrown off as the wings unfold; 0 for none.' },
  },
  variants: {
    pale: {
      about: 'A pale ivory moth unfolds slowly with warm gold markings over a pale gold grid.',
      colors: ['#f3ebd9', '#8f7d66', '#cfae72', '#fffaf0'], glow: 0.55, speed: 0.82,
      params: { span: 1.08, openTime: 1.0, gridRadius: 1.95, cells: 5, crease: 0.9 },
    },
    swift: {
      about: 'A quick snappy unfurl that throws off a heavy burst of crumpled flakes and dust.',
      speed: 1.28, params: { crumple: 1, openTime: 0.52, dust: 132, flakes: 32, drift: 1.4 },
    },
    tiny: {
      about: 'A small companion moth with a tight little grid and a few specks of dust.',
      scale: 0.72, params: { span: 0.78, gridRadius: 1.42, cells: 4, dust: 30, flakes: 8, openTime: 0.62, drift: 0.7 },
    },
    dusk: {
      about: 'A slow violet dusk moth with deep creases over a wide six-cell grid.',
      colors: ['#b9a7ff', '#3d2d6b', '#efe4ff', '#f8f2ff'], glow: 0.9, speed: 0.78,
      params: { openTime: 1.08, gridRadius: 2.35, cells: 6, crease: 1, crumple: 1, span: 1.16 },
    },
  },
  build: makeWings(false),
  reduced: makeWings(true),
});
