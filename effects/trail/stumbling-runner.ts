import { defineEffect } from '../../core/index.ts';
import { stumblePose } from '../../shapes/stumble-pose.ts';

const duration = 1.25;

export default defineEffect({
  id: 'trail.stumbling-runner',
  title: 'Stumbling runner afterimages',
  category: 'trail',
  use: 'Place at the snag under a runner’s front shoe to leave a fading sequence of missed steps toward the right.',
  find: {
    en: ['fading afterimages of stumbling runner', 'tripping sprinter', 'runner losing balance', 'staggering ghost trail', 'toe catch', 'stumble echoes'],
    zh: ['跑者踉跄残影', '跑步绊倒', '失去平衡', '向前踉跄', '逐渐消失的身影'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.36, extentMax: 2.86, center: [0, 0.69],
  kind: 'echo', objects: ['runner'],
  params: {
    copies: { default: 3, min: 2, max: 5, about: 'Number of exposures left behind the runner.' },
    distance: { default: 2.77, min: 2.15, max: 3.4, about: 'Ground covered from stride to outstretched hand.' },
    pitch: { default: 1, min: 0.68, max: 1.17, about: 'Forward rotation as the planted knee folds.' },
    reach: { default: 1, min: 0.75, max: 1.11, about: 'Length of the bracing arm swing.' },
    weight: { default: 1, min: 0.82, max: 1.18, about: 'Thickness of the silhouettes.' },
    travel: { default: 0.65, min: 0.49, max: 0.75, about: 'Seconds from the first stride to the deepest lean.' },
    persistence: { default: 0.84, min: 0.55, max: 0.95, about: 'Seconds each earlier pose takes to dissolve.' },
    grit: { default: 8, min: 3, max: 16, about: 'Flecks kicked back by the catching shoe.' },
  },
  variants: {
    misstep: { about: 'A quick shallow stumble with just two imprints.', params: { pitch: 0.69, distance: 2.2, travel: 0.5, copies: 2, grit: 3 } },
    headlong: { about: 'A long heavy lurch with arms extended and a spray of grit.', params: { distance: 3.36, pitch: 1.16, reach: 1.1, grit: 16, weight: 1.14 }, hue: -68 },
    slowShutter: { about: 'A slow, dense succession of narrow, lingering silhouettes.', params: { copies: 5, persistence: 0.95, weight: 0.83, travel: 0.74 }, speed: 0.74, hue: 88 },
    peachLilac: {
      about: 'Warm peach afterimages that cool to lilac as each imprint fades.',
      colors: [{ at: 0, color: '#ffc49a' }, { at: 0.55, color: '#f6aa8e' }, { at: 1, color: '#b79cff' }],
      saturation: 1.15,
      speed: 0.9,
      params: { copies: 4, persistence: 0.92, travel: 0.7, grit: 6 },
    },
  },
  build(fx) {
    const { copies, distance, pitch, reach, weight, travel, persistence, grit } = fx.p as Record<
      'copies' | 'distance' | 'pitch' | 'reach' | 'weight' | 'travel' | 'persistence' | 'grit', number>;
    const count = Math.round(copies);
    const flat = fx.look.solid > 0;
    const lean = pitch * fx.rand.range(0.96, 1.04);
    const x = (phase: number) => distance * (phase - 0.5);
    // Exposures share the runner's ground line. The sprint runs away through depth:
    // each earlier exposure stays where the runner was in x and z, as an upright sheet fixed in space.
    const z = (phase: number) => 1.1 * (0.5 - phase);
    // Exposures share the runner's ground line. Flat paint loses thickness instead of turning translucent.
    for (let i = 0; i < count; i++) {
      const phase = i / count;
      const at = travel * phase;
      const dur = Math.min(persistence * (1 - 0.55 * at), 1.1 - at);
      fx.shape(stumblePose, {
        name: 'echoes', at, dur, pos: [x(phase), 0.69, z(phase)], facing: 'upright', size: u => Math.min(1, 8 * (1 - u)),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.26,
        alpha: flat ? 1 : u => Math.min(1, 18 * u) * 0.76 * (1 - u),
        p: { phase, pitch: lean, reach, weight: u => weight * (flat ? 0.92 - 0.43 * u : 1 - 0.14 * u), fade: u => u ** 3 },
      });
    }
    const snag = travel * 0.31;
    fx.sprites({
      name: 'scuff', at: snag, from: { shape: 'point', at: [x(0.31) + 0.43, 0.045] },
      flight: { from3d: { shape: 'sphere', at: [x(0.31) + 0.43, 0.045, z(0.31)], r: 0.045 }, tilt: 0.32, dragZ: 3, flowZ: 0.12 },
      depthOffset: p => (p.r[3] - 0.5) * 0.22,
      sprite: 'spark', count: grit * fx.intensity, life: [0.18, 0.34], dir: 2.62, spread: 0.74,
      speed: [1.3, 3.6], drag: 3, gravity: 7, size: [0.037, 0.069], aspect: [1.4, 3.1],
      sizeOver: u => (1 - u) ** 0.8, color: ['accent', 'primary', 'secondary'], glow: 0.48,
    });
    const phaseAt = (u: number) => Math.min(1, u * duration / travel);
    const dissolve = (u: number) => Math.max(0, (u * duration - travel) / (duration - travel - 0.08));
    fx.shape(stumblePose, {
      name: 'runner', dur: duration, size: u => Math.max(0, Math.min(1, 5 * (1 - dissolve(u)))),
      pos: u => [x(phaseAt(u)), 0.69, z(phaseAt(u))], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      alpha: flat ? 1 : u => Math.max(0, 1 - dissolve(u) ** 1.4),
      p: { phase: phaseAt, pitch: lean, reach, weight: u => weight * (1 - 0.32 * dissolve(u)), fade: u => dissolve(u) ** 1.65 },
    });
    fx.sound('hit', { at: snag, volume: 0.36, pitch: 1.25 });
    fx.feel({ at: snag, shake: 0.06 });
  },
  reduced(fx) {
    const { pitch, reach, weight, distance, travel } = fx.p as Record<'pitch' | 'reach' | 'weight' | 'distance' | 'travel', number>;
    const lean = pitch * fx.rand.range(0.96, 1.04);
    const z = (phase: number) => 1.1 * (0.5 - phase);
    for (const phase of [0, 0.5, 1]) {
      fx.shape(stumblePose, {
        name: phase === 1 ? 'runner' : 'echoes', size: u => Math.min(1, 6 * (1 - u)),
        pos: [distance * (phase - 0.5), 0.69, z(phase)], facing: 'upright',
        dur: 0.74 + phase * 0.43, color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: fx.look.solid > 0 ? 1 : u => (0.42 + 0.58 * phase) * (1 - u * u),
        p: { phase, pitch: lean, reach, weight: weight * (0.75 + 0.25 * phase), fade: u => u ** 3 },
      });
    }
    fx.sound('hit', { at: travel * 0.31, volume: 0.36, pitch: 1.25 });
  },
});
