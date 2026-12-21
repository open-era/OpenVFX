import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { metalWallShimmer } from '../../shapes/metal-wall-shimmer.ts';

type Params =
  | 'radius' | 'panels' | 'rivets' | 'depth' | 'waves' | 'sweep' | 'shimmer' | 'sparks' | 'sparkSpeed' | 'glints';

const DURATION = 1.25;

/** Both normal and reduced-motion versions share one builder. */
function strike(fx: Fx<Params>, calm: boolean): void {
  const { radius, panels, rivets, depth, waves, sweep, shimmer, sparks, sparkSpeed, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const grain = fx.rand.range(0, 4);
  const reach = radius * k;
  // Opens on the hit, holds while the ripple crosses the plate, then shrinks away before the end.
  const scale = calm
    ? keys([0, 0.10], [0.55, 1], [0.70, 1], [0.98, 0])
    : keys([0, 0.60], [0.045, 1], [0.70, 1], [0.84, 0]);
  const pressure = keys([0, 0], [0.06, 1], [0.50, 0.86], [0.84, 0]);
  const dentCurve = keys([0, 0], [0.045, 1], [0.76, 1], [0.92, 0.45]);
  const size = (u: number) => reach * scale(u);
  const front = (u: number) => {
    if (calm) return 0.42;
    return 0.035 + 1.42 * Math.pow(Math.min(1, u / sweep), 0.72);
  };
  const lift = (u: number) => (calm ? 0.30 * depth : depth * pressure(Math.min(1, u / (sweep * 0.9))));
  const dent = (u: number) => (calm ? 0.85 * depth : depth * dentCurve(u));
  const surface = {
    panels: Math.round(panels), rivets, waves, shimmer, phase, grain, front, lift, dent,
  };

  // The steel plate itself: seams, rivets, the dented bowl and the light of the passing wave.
  fx.shape(metalWallShimmer, {
    name: 'wall', dur: DURATION, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ...surface, pass: 0 },
  });
  // The shadowed folds on the far side of each ripple, riding the same surface.
  fx.shape(metalWallShimmer, {
    name: 'fold', dur: DURATION, size, color: 'secondary', color2: 'accent', glow: 0,
    p: { ...surface, pass: 1 },
  });
  // The bright crest and sheen of the ripple: the shimmer running out across the metal.
  fx.shape(metalWallShimmer, {
    name: 'shimmer', dur: DURATION, size, color: 'accent', color2: 'core', glow: 0,
    p: { ...surface, pass: 2 },
  });

  // A brief impact flash at the dent, only in full motion.
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', dur: 0.16, pos: [0, 0], size: ramp(0.24 * k, 1.0 * k, ease.outExpo), rot: phase,
      color: 'primary', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.9,
      p: { radius: 0.86, spikes: 8, sharp: 2.3, inner: 0.22, jitter: 0.55 },
    });
    fx.light({ name: 'flash', dur: 0.2, color: 'primary', intensity: fall(0, ease.out), radius: 3.2 * k });
  }

  // Hot metal sparks thrown out across the face of the wall and dropping under gravity.
  const top = sparkSpeed * (calm ? 0.55 : 1);
  const sparkCount = Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.5 : 1)));
  if (!calm) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: sparkCount, life: [0.2, 0.46],
      from: { shape: 'disc', r: 0.07 }, speed: [top * 0.38, top], drag: 3.6, gravity: 6.5,
      size: [0.07, 0.12], aspect: [2.6, 5.0], rot: 'velocity', sizeOver: fall(0.35),
      color: ['core', 'primary', 'secondary'], glow: 1,
    });
  }

  // Sparkling glints that run outward with the wavefront and twinkle out.
  if (glints >= 1 && !calm) {
    fx.sprites({
      name: 'glints', sprite: 'flare', count: Math.round(glints * fx.intensity), life: [0.24, 0.5],
      from: { shape: 'disc', r: 0.10 }, speed: [1.2, 4.5], drag: 2.4,
      size: [0.05, 0.095], sizeOver: keys([0, 0.45], [0.25, 1], [0.6, 0.85], [1, 0]),
      alphaOver: fall(0.45, ease.out),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.feel({ shake: calm ? 0.05 : 0.18, hitstop: calm ? 0 : 35 });
  fx.sound('hit', { pitch: 0.84 });
  fx.sound('shimmer', { at: 0.03, volume: 0.5, pitch: 1.1 });
}

export default defineEffect<Params>({
  id: 'impact.metal-wall-shimmer',
  title: 'Metal wall impact shimmer',
  category: 'impact',
  use: 'Place at the point where a heavy blow or shell slams into a riveted metal wall to dent the plate and send a bright shimmering ripple across it.',
  find: {
    en: ['metal wall impact shimmer', 'metal wall ripple', 'steel plate impact', 'dented steel wall', 'metallic wall shockwave', 'shimmer across metal'],
    zh: ['金属墙受击涟漪', '钢板冲击波纹', '金属墙面闪光', '钢铁墙面撞击'],
  },
  events: ['hit.heavy', 'bullet.impact'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.2,
  kind: 'deform',
  objects: ['wall'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.2, about: 'Half size of the riveted wall patch in units.' },
    panels: { default: 3, min: 2, max: 5, about: 'Number of riveted plates across the wall.' },
    rivets: { default: 1, min: 0, max: 1.5, about: 'Prominence of the rivet studs on the plates; 0 for none.' },
    depth: { default: 1, min: 0.5, max: 1.5, about: 'How deep the dent and the ripple folds bend the steel.' },
    waves: { default: 2.4, min: 1.3, max: 3.6, about: 'Number of folds per patch radius.' },
    sweep: { default: 0.70, min: 0.45, max: 0.85, about: 'Fraction of the play before the ripple reaches the wall edge.' },
    shimmer: { default: 1, min: 0.4, max: 1.6, about: 'Brightness and breadth of the shimmering crest.' },
    sparks: { default: 18, min: 4, max: 36, about: 'How many hot sparks are thrown off the dent.' },
    sparkSpeed: { default: 6, min: 3, max: 9, about: 'Top speed of the sparks in units per second.' },
    glints: { default: 8, min: 0, max: 16, about: 'How many sparkling glints run out with the wave; 0 for none.' },
  },
  variants: {
    bulkhead: {
      about: 'A heavy blow on thick riveted bulkhead plates: deep slow folds, a wide dent and a dense spray of sparks.',
      params: { radius: 2.8, panels: 5, depth: 1.4, sweep: 0.76, sparks: 30, sparkSpeed: 8 },
    },
    polished: {
      about: 'A clean blow on polished sheet steel: broad bright shimmer bands racing over a smooth rivet-free plate.',
      colors: ['#cfe9ff', '#5a86b0', '#fff6d8'],
      params: { rivets: 0, depth: 0.9, waves: 3.1, shimmer: 1.5, sparks: 8, glints: 12 },
    },
    hotStrike: {
      about: 'A blazing strike on hot metal: a storm of orange sparks and glints with a warm, fast shimmer.',
      colors: ['#ffb347', '#ff5722', '#fff1c2'],
      params: { depth: 1.2, shimmer: 1.25, sparks: 34, sparkSpeed: 8.5, glints: 14 },
    },
    lightTap: {
      about: 'A light tap on a steel plate: a short faint ripple and a few sparks, with no glints.',
      scale: 0.8,
      params: { depth: 0.6, waves: 1.6, shimmer: 0.6, sparks: 5, sparkSpeed: 4, glints: 0 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) {
    strike(fx, false);
  },
  reduced(fx) {
    strike(fx, true);
  },
});
