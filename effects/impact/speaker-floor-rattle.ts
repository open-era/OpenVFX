import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bassBox, timberRun } from '../../shapes/speaker-floor-rattle.ts';

export default defineEffect({
  id: 'impact.speaker-floor-rattle',
  title: 'Speaker vibrating across a wood floor',
  category: 'impact',
  use: 'Place at the midpoint of a hardwood run when a bass line rattles a loudspeaker from left to right.',
  find: {
    en: ['speaker vibrating across wood floor', 'bass walking a subwoofer', 'loudspeaker shaking on floorboards', 'rattling speaker cabinet', 'woofer scooting across hardwood'],
    zh: ['音箱在木地板上震动滑行', '低音炮震动', '音响震动移位', '木地板共振'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.2, extent: 2.32, extentMax: 2.96, center: [0, 0.66],
  kind: 'rings', objects: ['floorboards', 'speaker'],
  params: {
    travel: { default: 2.05, min: 0.85, max: 2.65, about: 'Distance the feet slip along the grain.' },
    cabinet: { default: 1.21, min: 0.94, max: 1.43, about: 'Scale of the speaker enclosure and driver.' },
    beats: { default: 4, min: 3, max: 6, about: 'Number of bass kicks in the phrase.' },
    rock: { default: 0.11, min: 0.035, max: 0.19, about: 'Maximum angle of the cabinet rocking on its feet.' },
    boards: { default: 5, min: 3, max: 7, about: 'Number of staggered hardwood courses.' },
    cone: { default: 0.414, min: 0.325, max: 0.46, about: 'Radius of the bass driver relative to its cabinet.' },
    reach: { default: 1.05, min: 0.78, max: 1.34, about: 'How far the curved pressure marks travel from the cabinet.' },
    grit: { default: 9, min: 4, max: 16, about: 'Loose flecks shaken off the floor on each kick.' },
  },
  variants: {
    oak: { about: 'A heavy, slow studio monitor thumps along honey oak boards.', colors: ['#f3ac52', '#723730', '#ffdf9a', '#ffeecd'], params: { cabinet: 1.41, beats: 3, boards: 4, travel: 1.6 }, speed: 0.84 },
    pocket: { about: 'A small turquoise speaker skitters rapidly across narrow slats.', colors: ['#28d8c4', '#234575', '#ffbb53'], params: { cabinet: 0.95, beats: 6, boards: 7, travel: 2.55, rock: 0.175 }, speed: 1.14 },
    subBass: { about: 'A wide pink woofer throws long pressure waves with each gritty kick.', colors: ['#fc4782', '#722db4', '#6bfff1'], params: { cone: 0.46, reach: 1.33, grit: 16, rock: 0.185, travel: 1.35 } },
  },
  build(fx) {
    const { travel, cabinet, beats, rock, boards, cone, reach, grit } = fx.p as Record<
      'travel' | 'cabinet' | 'beats' | 'rock' | 'boards' | 'cone' | 'reach' | 'grit', number>;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(beats);
    const calm = fx.reduced;
    const radius = cabinet * k;
    const stride = k * travel * (calm ? 0.45 : 1);
    const run = k * (1.25 + travel * 0.55);
    const cut = fx.rand.range(0.15, 0.95);
    const phase = fx.rand.range(-0.22, 0.22);
    const open = keys([0, 0.22], [0.065, 1], [0.8, 1], [0.89, 0.53], [0.938, 0]);
    const stage = keys([0, 0.32], [0.055, 1], [0.81, 1], [0.9, 0.48], [0.938, 0]);
    const clock = (u: number) => count * Math.min(1, Math.max(0, (u - 0.072) / 0.713));
    const beat = (u: number) => clock(u) % 1;
    const drive = (u: number) => Math.sin(Math.PI * Math.min(1, beat(u) * 1.38)) ** 2;
    const tilt = (u: number) => calm ? 0 : rock * Math.sin(TAU * beat(u) + phase) * Math.sin(Math.PI * beat(u)) * (Math.floor(clock(u)) % 2 ? -1 : 1);
    // Each foot sticks until the attack, slips, then holds while the cone rebounds.
    const x = (u: number) => {
      const progress = calm ? clock(u) : Math.floor(clock(u)) + ease.outCubic(Math.min(1, beat(u) * 1.8));
      return stride * (progress / count - 0.5) * stage(u) + (calm ? 0 : radius * rock * drive(u) * Math.sin(3 * TAU * beat(u) + phase));
    };
    const size = (u: number) => radius * open(u);
    fx.shape(timberRun, {
      name: 'floorboards', space: 'ground', size: [u => run * stage(u), u => 0.89 * k * stage(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { cut, boards: Math.round(boards), contact: u => x(u) / (run * Math.max(0.01, stage(u))), foot: radius * 0.69 / run },
    });
    const step = 0.713 * fx.duration / count;
    for (let i = 0; i < count; i++) {
      const at = 0.072 * fx.duration + step * i;
      const foot = stride * ((i + 0.6) / count - 0.5);
      const strength = fx.rand.range(0.88, 1.04);
      const wave = reach * k * strength * (calm ? 0.76 : 1);
      fx.shape(ring, {
        name: 'tremor', space: 'ground', pos: [foot, 0], at, dur: step * 1.04,
        size: [wave * 1.19, wave * 0.62], color: 'accent', color2: 'core', glow: 0.18,
        p: { radius: u => 0.21 + 0.69 * ease.outCubic(u), width: u => 0.1 * (1 - u), bloom: 0.24 },
        alpha: u => 1 - u * u,
      });
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'soundWaves', at, dur: step, segments: 14,
          path: (s, u) => {
            const a = (s - 0.5) * 1.21;
            const center = x((at + u * step) / fx.duration);
            return [center + side * (radius * 0.64 + wave * (0.12 + 0.38 * ease.out(u))) * Math.cos(a),
              radius * 0.89 + wave * (0.55 + 0.37 * u) * Math.sin(a)];
          },
          width: u => 0.122 * k * Math.sin(Math.PI * u) ** 0.72, taper: s => Math.sin(Math.PI * s) ** 0.48,
          color: ['primary', 'accent', 'secondary'], glow: 0.18,
        });
      }
      fx.field({
        name: 'grit', at: at + 0.05, sprite: 'shard', count: Math.round(grit * fx.intensity),
        from3d: { shape: 'box', at: [foot - radius * 0.41, 0.075 * k, 0], w: 0.26 * radius, h: 0.09 * k, d: 0.55 * radius },
        life: [0.17, 0.34], speed: [1.2 * k, 2.9 * k], dir: 2.55, spread: 1.16, tilt: fx.rand.range(-0.4, 0.4),
        gravity: 8 * k, drag: 2, spin: [-6, 6], size: [0.038 * k, 0.078 * k], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.16,
      });
      fx.sound('hit', { at, pitch: 0.52 * strength, volume: 0.54 * strength });
    }
    fx.shape(bassBox, {
      name: 'speaker', size, rot: tilt,
      pos: u => [x(u) - size(u) * 0.86 * tilt(u), size(u) * (0.88 + 0.54 * Math.abs(tilt(u)))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { piston: u => drive(u) * (calm ? 0.22 : 1), cone },
    });
  },
});
