import { defineEffect } from '../../core/index.ts';
import { dreamFox, napLight, napSign } from '../../shapes/curled-creature-sleep.ts';

function settle(u: number, start: number, end: number) {
  const v = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.curled-creature-sleep',
  title: 'Curled creature dimming to sleep',
  category: 'ambient',
  use: 'Play at the centre of a resting pet as it closes its eyes and its glow dies down.',
  find: {
    en: ['curled creature dimming to sleep', 'glowing fox falls asleep', 'sleeping pet', 'tail curled around a drowsy animal', 'sleep status zzz'],
    zh: ['蜷缩的小兽渐暗入睡', '狐狸抱尾巴睡觉', '宠物打盹', '睡眠状态'],
  },
  events: ['debuff.sleep'],
  timing: 'sustained', duration: 3, release: 0.7, extent: 1.72, extentMax: 2.28,
  kind: 'glow', objects: ['creature'], elemental: true,
  params: {
    radius: { default: 1.5, min: 1.05, max: 1.8, about: 'Size of the curled animal and its pool of light.' },
    curl: { default: 0.21, min: 0.08, max: 0.32, about: 'How high the tip of the brush tucks against the cheek.' },
    ears: { default: 1, min: 0.62, max: 1.32, about: 'Length of the folded ears.' },
    doze: { default: 0.49, min: 0.32, max: 0.65, about: 'Fraction of the play before the chin comes to rest.' },
    ember: { default: 0.16, min: 0.05, max: 0.48, about: 'Share of light left in the coat after the eyes close.' },
    breath: { default: 0.021, min: 0.008, max: 0.042, about: 'Height of each slow breath along the back.' },
    count: { default: 3, min: 1, max: 4, about: 'Number of sleep marks in the sigh.' },
    markSize: { default: 0.15, min: 0.105, max: 0.195, about: 'Size of the largest sleep mark relative to the animal.' },
  },
  variants: {
    kit: { about: 'A tiny amber kit nods off quickly with one big sigh.', colors: ['#ffac48', '#cf4932', '#fff1b3'], params: { radius: 1.08, count: 1, ears: 1.25, doze: 0.34, markSize: 0.19 } },
    moonlit: { about: 'A long blue twilight leaves the sleeper softly lit.', colors: ['#7fcfff', '#5856ba', '#defdf9'], speed: 0.78, params: { ember: 0.44, doze: 0.62, count: 4, curl: 0.29 } },
    hibernation: { about: 'A large short-eared sleeper curls tightly and breathes deeply in the dark.', colors: ['#c392ff', '#693a98', '#ffb7de'], params: { radius: 1.74, ears: 0.66, breath: 0.039, curl: 0.31, ember: 0.06, count: 2 } },
    crimsonNap: { about: 'A red pet dims to a banked ember as it dozes, staying curled and breathing deeply.', colors: ['#e8483a', '#8f1b24', '#ffb8a6'], speed: 0.88, params: { radius: 1.45, curl: 0.28, ember: 0.1, breath: 0.037, doze: 0.56 } },
  },
  build(fx) {
    const { radius, curl, ears, doze, ember, breath, count, markSize } = fx.p as Record<
      'radius' | 'curl' | 'ears' | 'doze' | 'ember' | 'breath' | 'count' | 'markSize', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.9, 0.9);
    const nod = (u: number) => settle(u, 0.09, doze);
    const heat = (u: number) => 1 - (1 - ember) * settle(u, doze * 0.48, doze + 0.17);
    const fleck = fx.rand.range(-0.035, 0.035);
    const close = { size: (u: number) => 1 - settle(u, 0, 0.91) };
    // Match the last breath of the one-time nod to the first of the sleeping cycle.
    for (const asleep of [false, true]) {
      const timing = { at: asleep ? fx.duration : 0, dur: fx.duration, loop: asleep, close };
      const light = asleep ? () => ember : heat;
      const size = (u: number) => asleep ? r : r * (0.88 + 0.12 * settle(u, 0, 0.1));
      const pool = (u: number) => size(u) * (0.56 + 0.55 * light(u));
      fx.shape(napLight, {
        name: 'halo', ...timing, size: [pool, u => pool(u) * 0.82], color: 'primary', color2: 'secondary',
        glow: 0.72, p: { heat: light },
      });
      fx.shape(dreamFox, {
        name: 'creature', ...timing, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { nod: asleep ? 1 : nod, light, curl, ears, fleck,
          blink: asleep ? 1 : u => settle(u, doze * 0.42, doze * 0.82),
          breath: u => breath * Math.sin(phase + 2 * Math.PI * u * (asleep ? 1 : 2)),
        },
      });
    }
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const slant = fx.rand.range(-0.18, 0.14);
      const start = doze * 0.73 + i * 0.054;
      const age = (u: number) => (u - start) / (0.8 + f * 0.11 - start);
      fx.shape(napSign, {
        name: 'sigh', close, dur: fx.duration,
        size: u => r * markSize * (0.59 + 0.41 * f) * settle(age(u), 0, 0.25) * (1 - settle(age(u), 0.62, 1)),
        pos: u => [r * (0.055 + (n === 4 ? 0.84 : 0.62) * f + 0.04 * age(u)), r * (0.62 + 0.26 * f + 0.084 * age(u))],
        rot: u => slant + 0.15 * age(u), color: 'primary', color2: 'accent', glow: 0.28,
      });
    }
    fx.sound('sparkle', { at: doze * fx.duration * 0.74, volume: 0.19, pitch: 0.67 });
  },
});
