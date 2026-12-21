import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';

/** One wave, in seconds: 4 s is a whole number of drawings at 12 and 15 a second, and every particle's life is far inside it. */
const PERIOD = 4;
/** Seconds before the wave starts to climb, so the loop joins up with nothing drawn at its seam. */
const START = 0.2;
/** Seconds the lace takes to climb the beach, and then rests at its highest line. */
const CLIMB = 0.9;
const REST = 0.3;
/** The beach's lower edge, where the sea is when the lace has drained away, in units. */
const SHORE = -1;
/** Slices of the climb and of the drain that each lay down their own foam and dashes. */
const SLICES = 8;

export default defineEffect({
  id: 'ambient.coasts',
  title: 'Lace line',
  category: 'ambient',
  kind: 'liquid',
  objects: [],
  use: 'A shoreline: each wave pushes a thin white lace up a beach to a ragged line, then drains away leaving dashes that vanish before the next wave. Place it at the middle of the beach, with the sea below.',
  find: {
    en: ['beach', 'shore', 'waves', 'surf', 'sea foam', 'swash', 'coast', 'tide', 'lapping water', 'shoreline'],
    zh: ['海滩', '海浪', '海岸', '浪花', '泡沫', '潮水', '岸边'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0.2,
  extent: 2.8,
  center: [0, 0.3],
  extentMax: 4,
  params: {
    swashHeight: { default: 1.4, min: 0.5, max: 2.2, about: 'How far up the beach each wave climbs, in units.' },
    laceDensity: { default: 60, min: 10, max: 140, about: 'Bubbles of foam each wave lays down as it climbs; the dashes it leaves as it drains follow in proportion.' },
    retreatSpeed: { default: 1, min: 0.6, max: 1.6, about: 'How fast the water drains back down the beach: 0.6 a slow trickle, 1.6 a rush.' },
    beachWidth: { default: 2.4, min: 1.4, max: 3.4, about: 'Half the width of the stretch of beach, in units.' },
    ragged: { default: 1, min: 0.2, max: 2, about: 'How ragged the line is where the lace stops: 0.2 nearly straight, 2 a scalloped, broken edge.' },
    dashLength: { default: 1, min: 0.5, max: 2, about: 'Length of the dashes the lace thins into as it drains, as a share of the usual.' },
    foamSize: { default: 1, min: 0.6, max: 2, about: 'Size of the bubbles, and the thickness of the line of lace, as a share of the usual.' },
    glints: { default: 8, min: 0, max: 24, about: 'Specks of light that dance on the wet water as it climbs: 0 for none.' },
  },
  variants: {
    storm: {
      about: 'A rough sea: tall, raggedy waves that rush back fast, throwing a lot of foam, in cold grey-blue.',
      colors: ['#9fb8c8', '#34536b', '#ffffff'], params: { swashHeight: 2.1, retreatSpeed: 1.5, laceDensity: 120, ragged: 1.8, foamSize: 1.3 },
    },
    lagoon: {
      about: 'A calm lagoon: short, gentle waves that slide back slowly in clear turquoise.',
      colors: ['#37d6c5', '#0b7a8c', '#e6fff9'], params: { swashHeight: 0.7, retreatSpeed: 0.65, laceDensity: 30, ragged: 0.4, glints: 18 },
    },
    toxic: {
      about: 'A polluted shore: sickly green water and foam, with no sparkle on it.',
      colors: ['#9bd12b', '#4a6b10', '#e8ff9a'], params: { laceDensity: 80, foamSize: 1.4 }, parts: { glints: { off: true } },
    },
    foamy: {
      about: 'A frothy surf: thick lace and heaps of bubbles, with no dashes left behind.',
      params: { laceDensity: 140, foamSize: 1.7, ragged: 1.4 }, parts: { dashes: { off: true } },
    },
    sinkingFoam: {
      about: 'A quick ebb leaves scattered foam bubbles shrinking into the wet sand.',
      colors: ['#4f9eac', '#275970', '#efd6a4'], speed: 0.75, glow: 0.18,
      params: { swashHeight: 1.7, retreatSpeed: 1.6, beachWidth: 2.1, laceDensity: 52, foamSize: 1.9, glints: 0 },
      parts: { edge: { off: true }, dashes: { off: true }, lace: { size: 1.7 } },
    },
    narrow: {
      about: 'A little cove: a narrow strip of beach with a short climb and tiny bubbles.',
      params: { beachWidth: 1.4, swashHeight: 0.8, foamSize: 0.7, laceDensity: 25 }, scale: 0.8,
    },
    glisteningEbb: {
      about: 'A slow receding tide: long glistening streaks of water drain back across the wet sand under many bright sparkles.',
      colors: ['#7fe8ff', '#1d4f86', '#fff7e0'], speed: 0.85, glow: 1.2,
      params: { swashHeight: 1.7, retreatSpeed: 0.6, laceDensity: 100, dashLength: 2, ragged: 1.2, foamSize: 1.1, glints: 24 },
      parts: {
        dashes: { size: 1.7, glow: 1.6, density: 1.3 },
        glints: { delay: 1.3, offset: [0, 0.45], size: 1.7, glow: 1.5, density: 1.5 },
      },
    },
  },
  source: 'coasts/lace-line',
  build(fx) {
    const { swashHeight, laceDensity, retreatSpeed, beachWidth, ragged, dashLength, foamSize, glints } = fx.p;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const n = fx.intensity;
    const W = beachWidth;
    const H = swashHeight;

    // ---- the wave in time: the lace climbs fast and slows (outCubic), rests, then drains away slowly and faster.
    const drain = 1.3 / retreatSpeed;
    const climbEnd = START + CLIMB;
    const drainStart = climbEnd + REST;
    const drainEnd = drainStart + drain;
    /** How far up the beach the lace has got at second t, 0 (the shore) to 1 (its highest line). */
    const up = (t: number): number => {
      if (t < START) return 0;
      if (t < climbEnd) return ease.outCubic((t - START) / CLIMB);
      if (t < drainStart) return 1;
      return 1 - ease.inOut(clamp01((t - drainStart) / drain));
    };
    /** How far through its drain the water is, 0 to 1. */
    const draining = (t: number): number => clamp01((t - drainStart) / drain);
    const secs = (u: number): number => u * PERIOD;

    // ---- the ragged edge: a few waves of different length along the beach, fixed for the play, that grow as the lace nears
    // its highest line. They drift slowly so the line crawls as it stops.
    const ph1 = fx.rand.range(0, 6.28);
    const ph2 = fx.rand.range(0, 6.28);
    const ph3 = fx.rand.range(0, 6.28);
    const rag = (s: number, t: number): number => {
      const k = 0.1 * ragged * (0.3 + 0.7 * up(t)) * (0.5 + 0.5 * Math.min(1, W / 2.4));
      return k * (Math.sin(s * 11 + ph1) + 0.6 * Math.sin(s * 27 + ph2) + 0.45 * Math.sin(s * 6 - t * 0.8 + ph3));
    };
    const line = (t: number): number => SHORE + H * up(t);
    const along = (s: number): number => lerp(-W, W, s);

    // The lace thins as it drains: its line is thickest in the climb and is gone before the water has quite finished.
    const lace = (t: number): number => (t < START ? 0 : Math.min(clamp01((t - START) / 0.15), 1 - clamp01((draining(t) - 0.45) / 0.5)));
    const ends = (s: number): number => 1 - Math.abs(2 * s - 1) ** 6;

    // ---- the sea: a band of deeper water at the foot of the beach that is always there, and the sheet of water that climbs
    // over the sand and drains back.
    const close = { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.7, 0]) };
    fx.ribbon({
      name: 'sheet', path: (s): Vec2 => [along(s), SHORE - 0.45], head: 1, tail: 0, width: 0.9, taper: () => 1, color: 'secondary',
      alpha: soft ? 0.6 : 1, glow: 0.3, segments: 4, close,
    });
    fx.ribbon({
      name: 'sheet', path: (s, u): Vec2 => [along(s), (SHORE + line(secs(u))) / 2], head: 1, tail: 0, width: (u) => Math.max(0, line(secs(u)) - SHORE) * lace(secs(u)),
      taper: () => 1, color: 'primary', alpha: soft ? 0.55 : 1, glow: 0.3, segments: 4, close,
    });

    // The shallows: a brighter strip of thin water just behind the lace.
    fx.ribbon({
      name: 'sheet', path: (s, u): Vec2 => [along(s), Math.max(SHORE + 0.1, line(secs(u)) - 0.3)], head: 1, tail: 0,
      width: (u) => 0.5 * Math.min(1, (line(secs(u)) - SHORE) / 0.5) * lace(secs(u)), taper: () => 1, color: 'accent', alpha: soft ? 0.7 : 1, glow: 0.4, segments: 4, close,
    });

    // ---- the lace itself: a thin white line along the front of the water, ragged where it stops.
    fx.ribbon({
      name: 'edge', path: (s, u): Vec2 => [along(s), line(secs(u)) + rag(s, secs(u))], head: 1, tail: 0,
      width: (u) => 0.1 * foamSize * Math.max(1, 0.5 * chunk) * lace(secs(u)), taper: ends, color: 'core', alpha: 1, glow: 0.8, segments: 48, close,
    });

    // ---- foam: bubbles laid down along the line as it climbs, which stay where they are and shrink away.
    const bubbles = Math.round(laceDensity);
    const per = Math.max(1, Math.round((bubbles * n) / SLICES));
    const pix = fx.look.theme.pixel > 0;
    for (let i = 0; i < SLICES; i += 1) {
      const t = START + 0.08 + ((CLIMB + REST - 0.08) * i) / SLICES;
      const y = line(t);
      fx.sprites({
        name: 'lace', sprite: 'mote', at: t, count: per, emit: (CLIMB + REST) / SLICES, life: [0.5, 0.95],
        from: { shape: 'line', from: [-W, y - 0.04], to: [W, y + 0.04] }, dir: -Math.PI / 2, spread: 3, speed: [0, 0.3], drag: 3,
        size: [0.04 * foamSize, 0.085 * foamSize], sizeOver: keys([0, 0.4], [0.15, 1], [0.6, 0.9], [1, 0]),
        alphaOver: pix || !soft ? undefined : keys([0, 0], [0.12, 1], [0.7, 0.8], [1, 0]), color: ['core', 'core', 'accent'], glow: 0.8,
      });
    }

    // ---- dashes: as the water drains the lace left on the sand breaks into short dashes along the line that shrink away.
    const dashes = Math.max(2, Math.round((bubbles * 0.35 * n) / SLICES));
    for (let i = 0; i < SLICES; i += 1) {
      const t = drainStart + 0.1 + (drain * 0.6 * i) / SLICES;
      const y = line(t);
      fx.sprites({
        name: 'dashes', sprite: 'streak', at: t, count: dashes, emit: (drain * 0.6) / SLICES, life: [0.3, 0.5],
        from: { shape: 'line', from: [-W, y - 0.03], to: [W, y + 0.03] }, speed: 0, rot: [0, 0],
        size: 0.03 * Math.max(1, 0.5 * chunk), aspect: [3 * dashLength, 7 * dashLength], sizeOver: keys([0, 0.6], [0.2, 1], [1, 0]),
        color: ['core', 'accent'], glow: 0.7,
      });
    }

    // ---- glints dancing on the wet water as it climbs.
    const specks = Math.round(glints);
    if (specks > 0) {
      fx.sprites({
        name: 'glints', sprite: 'flare', at: START + 0.3, count: specks * n, emit: CLIMB, life: [0.25, 0.5],
        from: { shape: 'box', w: 2 * W * 0.9, h: H * 0.5, at: [0, SHORE + H * 0.3] }, speed: 0, size: [0.05, 0.1],
        sizeOver: keys([0, 0], [0.3, 1], [1, 0]), color: ['accent', 'core'], glow: 0.9,
      });
    }

    fx.sound('sweep', { loop: true, volume: 0.25 });
  },
});
