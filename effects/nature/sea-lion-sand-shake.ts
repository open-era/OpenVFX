import { defineEffect, type Fx } from '../../core/index.ts';
import { seaLion } from '../../shapes/sea-lion-profile.ts';

type Control = 'radius' | 'count' | 'grain' | 'speed' | 'spread' | 'sway' | 'beat' | 'weight';

function build(fx: Fx<Control>) {
  const { radius, count, grain, speed, spread, sway, beat, weight } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const strength = calm ? 0.48 : 1;
  const first = fx.rand.sign();
  const offset = fx.rand.range(-0.12, 0.12);
  const pulse = (t: number) => (t - 0.13) / beat;
  const wave = (t: number, lag: number) => {
    const n = pulse(t) - lag;
    const envelope = Math.max(0, Math.min(1, n + 1, (5.3 - n) / 2.7));
    return first * sway * envelope * Math.cos(Math.PI * n * (calm ? 0.4 : 1)) * (calm ? 0.16 : 1);
  };
  const duration = 1.43;
  const size = (u: number) => {
    const s = Math.min(1, 0.76 + 3.5 * u, (1 - u) / 0.21);
    return radius * s * s * (3 - 2 * s);
  };
  const scale = grain * (fx.look.solid > 0 ? 0.84 : 1.08);
  // Each reversal throws the loose top coat first. The ripple reaches the rump a little later.
  for (let i = 0; i < 5; i++) {
    const at = 0.13 + i * beat;
    const side = first * (i % 2 ? -1 : 1);
    const kick = speed * strength * (1 - i * 0.078);
    const load = count * fx.intensity * (1 - i * 0.145);
    const drift = wave(at, 0.36);
    fx.sprites({
      name: 'backSpray', sprite: 'disc', at, emit: beat * 0.53, count: load, life: [0.39, 0.63],
      from: { shape: 'line', from: [-0.48 * radius, (-0.04 + drift * 0.85) * radius], to: [(0.18 + wave(at, 0) * 0.6) * radius, 0.19 * radius] },
      dir: Math.PI / 2 - side * 0.45 + offset, spread, speed: [kick * 0.55, kick], drag: 1.25, gravity: weight * strength,
      size: [scale * 0.42, scale], sizeOver: u => 1 - u ** 3, alphaOver: u => 1 - u ** 4,
      color: fx.recoloured('backSpray') ? ['core', 'accent', 'primary'] : ['core', 'gold', 'gold'], glow: 0.05,
    });
    fx.sound('hit', { at, volume: 0.12 * (1 - i * 0.15), pitch: 1.52 + side * 0.18 });
  }

  fx.shape(seaLion, {
    name: 'seaLion', dur: duration, size, color: 'primary', color2: 'secondary',
    color3: fx.recoloured('seaLion') ? 'accent' : 'core', glow: 0,
    p: { lean: u => wave(u * duration, 0), roll: u => wave(u * duration, 0.36),
      coat: u => Math.max(0, Math.min(1, 1 - pulse(u * duration) / 4.4)) },
  });

  // Near-side grains cross the coat, scattering from shoulder and haunch rather than the feet.
  for (let i = 0; i < 5; i++) {
    const at = 0.13 + (i + 0.36) * beat;
    const side = first * (i % 2 ? -1 : 1);
    const kick = speed * strength * (1 - i * 0.092);
    const load = count * fx.intensity * (1 - i * 0.15);
    const x = side > 0 ? 0.21 + wave(at, 0) * 0.5 : -0.41;
    const y = side > 0 ? 0.015 : -0.13 + wave(at, 0.36) * 0.62;
    fx.sprites({
      name: 'flankGrit', sprite: 'shard', at, emit: beat * 0.4, count: load * 0.52, life: [0.3, 0.5],
      from: { shape: 'line', from: [(x - 0.14) * radius, (y - 0.1) * radius], to: [(x + 0.09) * radius, (y + 0.12) * radius] },
      dir: Math.PI / 2 - side * 1.04, spread: spread * 0.68, speed: [kick * 0.62, kick], gravity: weight * strength * 0.84, drag: 1.23,
      size: [scale * 0.76, scale * 1.34], aspect: [0.86, 1.35], spin: [-9, 9], sizeOver: u => 1 - u ** 3,
      color: fx.recoloured('flankGrit') ? ['accent', 'primary', 'secondary'] : ['gold', 'gold', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'fineSand', sprite: 'mote', at: at + 0.025, emit: beat * 0.73, count: load * 0.85, life: [0.32, 0.58],
      from: { shape: 'line', from: [-0.51 * radius, y * radius], to: [0.28 * radius, (y + 0.13) * radius] },
      dir: Math.PI / 2 + side * 0.64, spread: spread * 1.35, speed: [kick * 0.38, kick * 0.82], drag: 2.1, gravity: weight * strength * 0.74,
      size: [scale * 0.32, scale * 0.68], sizeOver: u => 1 - u * u,
      color: fx.recoloured('fineSand') ? ['core', 'accent', 'secondary'] : ['core', 'gold', 'secondary'], glow: 0,
    });
  }
}

export default defineEffect({
  id: 'nature.sea-lion-sand-shake', title: 'Sea lion shaking off sand', category: 'nature',
  use: 'Play at the middle of a beached sea lion as it twists and flings sand off its back and flanks.',
  find: {
    en: ['sea lion shaking off sand', 'seal shakes dry', 'sand flying off fur', 'beach animal shake', 'spray from back and flanks'],
    zh: ['海狮抖落沙子', '海豹甩沙', '抖掉身上的沙粒', '背部和两侧飞沙'],
  },
  events: ['hit.light'], kind: 'spray', objects: ['seaLion'], timing: 'once', duration: 1.58,
  extent: 2.65, extentMax: 3.65, center: [0, 0.12],
  params: {
    radius: { default: 1.78, min: 1.3, max: 2.14, about: 'Half length of the sea lion and its shedding area.' },
    count: { default: 24, min: 10, max: 44, about: 'Grains in the first crest before later shakes thin out.' },
    grain: { default: 0.076, min: 0.045, max: 0.11, about: 'Radius of the largest grains blown off the back.' },
    speed: { default: 6.1, min: 4.5, max: 7.6, about: 'Launch speed of the first spray in units per second.' },
    spread: { default: 1.28, min: 0.65, max: 1.85, about: 'Fan angle of grains kicked up from the coat in radians.' },
    sway: { default: 0.107, min: 0.04, max: 0.14, about: 'Sideways swing of the muzzle as a fraction of body radius.' },
    beat: { default: 0.13, min: 0.105, max: 0.155, about: 'Seconds between reversals of the shake.' },
    weight: { default: 15, min: 11, max: 18, about: 'Downward acceleration of the loose grains in units per second squared.' },
  },
  variants: {
    wetClumps: { about: 'A slow roll sheds a few large clumps of damp sand.', params: { count: 13, grain: 0.109, speed: 4.8, beat: 0.155, weight: 18 }, parts: { fineSand: { off: true } } },
    sunlit: { about: 'A dark wet coat throws a dense fan of golden beach sand.', params: { count: 37, spread: 1.68, grain: 0.064 }, colors: ['#e3a653', '#a2683c', '#ffce72', '#ffe5ae'], parts: { seaLion: { colors: ['#706056', '#352b32', '#d2b795'] } } },
    pup: { about: 'A small pup gives a quick shake with short, narrow sprays.', scale: 0.74, params: { beat: 0.105, sway: 0.136, speed: 5, spread: 0.79, count: 16 } },
  },
  build, reduced: build,
});
