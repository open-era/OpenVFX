import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ringTrace, sandBank, stoneRing } from '../../shapes/stone-ring.ts';

type Param = 'stones' | 'span' | 'rock' | 'cover' | 'bury' | 'drift' | 'grains' | 'grain' | 'haze';

/** Smooth 0..1 ramp with flat ends. */
const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Shared builder for the normal and reduced-motion versions so the two cannot drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { stones, span, rock, cover, bury, drift, grains, grain, haze } = fx.p;
  const n = Math.max(5, Math.min(8, Math.round(stones)));
  const k = Math.sqrt(fx.intensity);
  const R = span * k;
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const seed = fx.rand.next();

  // Progress curves. u is the layer's normalised age, so styles and speeds stay in step.
  const env = (u: number): number => smooth((u * D) / 0.06) * (1 - smooth((u * D - (D - 0.85)) / 0.78));
  const prog = (u: number): number => Math.min(1, Math.max(0, (u * D - 0.35) / bury));
  const fillAt = (u: number): number => prog(u) * cover;
  const sinkAt = (u: number): number => smooth((prog(u) - 0.66) / 0.34);
  const showAt = (u: number): number => smooth((prog(u) - 0.76) / 0.2);

  // 1. The ring of dark boulders stays tall while the sand creeps up their faces, then sinks under it.
  fx.shape(stoneRing, {
    name: 'stones', dur: D, size: (u) => R * env(u),
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { count: n, rock, sink: sinkAt, seed },
  });

  // 2. The drifting sand bank rises across the ring, filling the gaps between the stones.
  fx.shape(sandBank, {
    name: 'sand', dur: D, size: (u) => R * env(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { fill: fillAt, wave: calm ? drift * 0.7 : drift, grit: grain, seed, scroll: calm ? 0.4 : 1 },
  });

  // 3. Once the stones are under the sand, their ring remains as a faint broken line.
  fx.shape(ringTrace, {
    name: 'stones', dur: D, size: (u) => R * env(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { show: showAt, seed },
  });

  // 4. Loose grains: a saltating stream skimming across the bank and a smaller spray hopping off it.
  const emitDur = Math.min(2.8, 0.3 + bury * 0.75);
  const hop = (calm ? 0.62 : 1) * R / 2;
  fx.sprites({
    name: 'grains', sprite: 'mote', at: 0.2, dur: emitDur, rate: grains * 0.72 * fx.intensity,
    life: [0.35, 0.68],
    from: { shape: 'box', w: R * 1.1, h: R * 0.76, at: [0, -0.02 * R] },
    dir: 0.15, spread: 0.85, speed: [0.42 * hop, 1.05 * hop], drag: 0.35, gravity: 2.3 * k,
    size: [grain * 0.55, grain * 1.15], sizeOver: keys([0, 0.16], [0.18, 1], [0.7, 0.86], [1, 0]),
    aspect: [1, 1.35], rot: [0, TAU], spin: calm ? 0 : [-2.4, 2.4],
    color: ['accent', 'primary', 'secondary'],
    alpha: flat ? 1 : 0.95, alphaOver: flat ? 1 : fade(0.1, 0.28),
    glow: soft ? 0.18 : 0,
  });
  fx.sprites({
    name: 'grains', sprite: 'mote', at: 0.3, dur: emitDur, rate: grains * 0.28 * fx.intensity,
    life: [0.26, 0.5],
    from: { shape: 'box', w: R * 1.2, h: R * 0.8, at: [0, -0.02 * R] },
    dir: Math.PI / 2, spread: 1.25, speed: [0.32 * hop, 0.82 * hop], drag: 0.3, gravity: 4.2 * k,
    size: [grain * 0.45, grain * 0.92], sizeOver: keys([0, 0.18], [0.18, 1], [0.7, 0.84], [1, 0]),
    aspect: [1, 1.25], rot: [0, TAU], spin: calm ? 0 : [-1.8, 1.8],
    color: ['accent', 'primary', 'accent'],
    alpha: flat ? 1 : 0.92, alphaOver: flat ? 1 : fade(0.1, 0.28),
    glow: soft ? 0.16 : 0,
  });

  // 5. Low dust haze drifting above the bank while it fills.
  const hs = R * 0.5;
  fx.sprites({
    name: 'haze', sprite: 'puff', at: 0.25, dur: Math.min(2.6, bury * 0.8),
    rate: haze * fx.intensity, life: [0.7, 1.05],
    from: { shape: 'box', w: R * 0.95, h: R * 0.66, at: [0, 0.02 * R] },
    dir: 0.06, spread: 0.5, speed: [0.1 * hop, 0.28 * hop], drag: 0.8, gravity: 0.3 * k,
    wobble: calm ? undefined : { amp: 0.08, freq: 0.7 },
    size: soft ? [0.3 * hs, 0.58 * hs] : [0.085 * hs, 0.16 * hs],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.88], [1, 0]),
    rot: [0, TAU], spin: calm ? 0 : [-0.5, 0.5],
    color: ['primary', 'secondary', 'accent', 'primary'],
    alpha: flat ? 1 : 0.36, alphaOver: flat ? 1 : fade(0.22, 0.45),
    glow: soft ? 0.14 : 0,
  });

  // A low gust, a slow sweep of grit, and the soft settling thud of the stones going under.
  fx.sound('whoosh', { at: 0.25, pitch: 0.52, volume: 0.3 });
  fx.sound('wind', { at: 0.4, pitch: 0.62, volume: 0.26 });
  fx.sound('heavy', { at: 0.42 + bury * 0.7, pitch: 0.62, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.stone-ring-sand-fill',
  title: 'Stone ring sinking in sand',
  category: 'earth',
  use: 'Play on the ground where drifting sand slowly fills a ring of dark stones and sinks them to a faint line.',
  find: {
    en: ['sand slowly buries rock circle', 'ring of stones sinking in sand', 'sand burying stone circle', 'drifting sand fills stone ring', 'buried rock ring', 'sandbank over boulders'],
    zh: ['流沙缓缓掩埋石圈', '沙埋石环', '沙粒填满石圈', '石环沉入沙中', '沙丘覆盖一圈石头', '风沙掩埋石块'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 5,
  extent: 2.0,
  extentMax: 2.7,
  kind: 'grains',
  objects: ['stones'],
  elemental: true,
  source: 'gibber-stone-sorting/stone-ring-sinking-sand-fill',
  params: {
    stones: { default: 7, min: 5, max: 8, about: 'Number of boulders around the ring.' },
    span: { default: 2.0, min: 1.5, max: 2.7, about: 'Half-size of the ground patch the ring and sand cover, in game units.' },
    rock: { default: 1, min: 0.7, max: 1.35, about: 'Size of each boulder relative to the ring.' },
    cover: { default: 1, min: 0.85, max: 1.15, about: 'How high the sand bank rises over the ring by the end.' },
    bury: { default: 3.5, min: 2.2, max: 3.8, about: 'Seconds the drifting sand takes to fill and bury the ring.' },
    drift: { default: 0.85, min: 0.3, max: 1.25, about: 'Height and curl of the wind ripples across the sand.' },
    grains: { default: 110, min: 45, max: 220, about: 'Loose grains skipping across the sand per second.' },
    grain: { default: 0.05, min: 0.032, max: 0.072, about: 'Size of the loose sand grains in game units.' },
    haze: { default: 12, min: 6, max: 24, about: 'Dust puffs drifting above the bank per second.' },
  },
  variants: {
    rapidFill: {
      about: 'Coarse warm sand rushes in and swallows a small ring of dark boulders in half the time.',
      colors: ['#edb866', '#7a4a2c', '#ffe19a', '#fff4d6'],
      params: { bury: 2.2, cover: 1.12, grains: 195, grain: 0.068, drift: 1.15, span: 1.8, rock: 0.84 },
    },
    deepSlow: {
      about: 'Cool slate-gray sand pours in slowly under a dense haze until the ring is a faint line.',
      colors: ['#9fc0d6', '#44566b', '#e8f6ff', '#ffffff'],
      params: { bury: 3.8, cover: 1.12, drift: 1.2, grains: 70, grain: 0.036, haze: 24, rock: 1.16 },
    },
    bareCairn: {
      about: 'Five tall granite boulders on a wide ring sit in a shallow drift of fine pale sand.',
      colors: ['#c8b7a0', '#4c4340', '#f0e4cf', '#fffdf6'],
      params: { stones: 5, rock: 1.32, span: 2.4, cover: 0.87, bury: 3.0, drift: 0.45, grains: 60, grain: 0.06, haze: 7 },
    },
    duneTide: {
      about: 'A shallow, tall-rippled dune washes across a small ring with thick passing haze.',
      params: { span: 1.7, cover: 0.88, bury: 3.5, drift: 1.25, haze: 22, grains: 160, grain: 0.044, rock: 0.92 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
