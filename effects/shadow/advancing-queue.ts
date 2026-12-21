import { defineEffect } from '../../core/index.ts';
import { queueWalker } from '../../shapes/queue-walker.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'shadow.advancing-queue',
  title: 'Shortening queue shadows',
  category: 'shadow',
  use: 'Place at ground level midway along a waiting line as people shuffle forward and the rising sun pulls their shadows underfoot.',
  find: {
    en: ['shadows shorten as queue advances', 'moving line of people with shrinking shadows', 'waiting crowd shuffles forward', 'noon queue time lapse'],
    zh: ['队伍前进时影子缩短', '排队人群向前挪动', '日升人影变短', '正午队列延时'],
  },
  kind: 'shadow', objects: ['walkers'], events: ['footstep'],
  timing: 'once', duration: 3.2, extent: 3.55, extentMax: 5.65,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of people in the single file.' },
    spacing: { default: 1.14, min: 0.98, max: 1.4, about: 'Ground distance between waiting places.' },
    height: { default: 1.64, min: 1.32, max: 1.85, about: 'Height of a walker before individual variation.' },
    advance: { default: 1.72, min: 0.85, max: 2.36, about: 'Total distance covered by the two forward shuffles.' },
    length: { default: 1.42, min: 0.95, max: 1.8, about: 'Initial cast length in multiples of body height.' },
    noon: { default: 0.23, min: 0.12, max: 0.52, about: 'Shadow length in body heights once the queue stops.' },
    lean: { default: 0.34, min: 0.1, max: 0.55, about: 'Sideways slope of the cast across the ground.' },
    lag: { default: 0.11, min: 0.025, max: 0.18, about: 'Fraction of the play before the back of the line follows the leader.' },
  },
  variants: {
    rushHour: { about: 'A tightly packed line makes two brisk moves in quick succession.', speed: 1.32, params: { count: 5, spacing: 1, advance: 2.25, lag: 0.065 } },
    earlyBirds: { about: 'Three early arrivals cast long slanting shadows as they inch forward.', params: { count: 3, spacing: 1.36, lean: 0.54, length: 1.78, advance: 1.1, noon: 0.47 } },
    highSun: { about: 'Short, nearly upright shadows tuck in close beneath tall walkers.', params: { height: 1.83, lean: 0.12, length: 0.98, noon: 0.13, lag: 0.17 } },
  },
  build(fx) {
    const { count, spacing, height, advance, length, noon, lean, lag } = fx.p as Record<
      'count' | 'spacing' | 'height' | 'advance' | 'length' | 'noon' | 'lean' | 'lag', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const distance = advance * (calm ? 0.36 : 1);
    const centerShift = 0.46 * height * length * lean;
    const line = Array.from({ length: n }, (_, i) => {
      const order = 1 - i / (n - 1);
      const delay = order * lag;
      const h = height * k * fx.rand.range(0.91, 1.06);
      const coat = fx.rand.range(0.9, 1.14);
      const foot = i % 2 === 0 ? 1 : -1;
      const phase = (u: number) => (u - delay - 0.09) / (0.74 - lag);
      const progress = (u: number) => calm ? smooth(phase(u)) :
        0.5 * (smooth(phase(u) / 0.42) + smooth((phase(u) - 0.56) / 0.44));
      const scale = (u: number) => h * smooth((u - 0.03 * order) / 0.085) * smooth((0.985 - 0.035 * (1 - order) - u) / 0.11);
      const pos = (u: number): [number, number] => [k * ((i - (n - 1) / 2) * spacing + (progress(u) - 0.5) * distance + centerShift), 0];
      const reach = (u: number) => noon + (length - noon) * (1 - progress(u)) * (calm ? 0.58 : 1);
      const pose = {
        gait: (u: number) => foot * Math.sin(progress(u) * 4 * Math.PI) * (calm ? 0.2 : 1),
        lift: (u: number) => {
          const t = progress(u);
          return foot * Math.cos(t * 4 * Math.PI) * smooth(10 * Math.abs(t * 2 - Math.round(t * 2))) * (calm ? 0.12 : 1);
        },
        coat, pack: i % 3 === 0 ? 1 : 0,
      };
      return { pos, scale, reach, pose, brightCoat: i % 2 === 1 };
    });
    for (const { pos, scale, reach, pose } of line) {
      fx.shape(queueWalker, { name: 'shadows', space: 'ground', pos: u => {
        const [x, away] = pos(u);
        const mid = 0.5 * scale(u) * reach(u);
        return [x - lean * mid, away - mid];
      }, size: u => scale(u) * 0.58 * Math.max(1, reach(u)),
        color: 'secondary', color2: 'primary', glow: 0, p: { ...pose, mode: 1, reach, lean } });
    }
    for (const { pos, scale, pose, brightCoat } of line) {
      fx.shape(queueWalker, { name: 'contact', space: 'ground', pos, size: u => scale(u) * 0.285,
        color: 'secondary', glow: 0, p: { mode: 2 } });
      fx.shape(queueWalker, { name: 'walkers', facing: 'upright', pos: u => {
        const [x, away] = pos(u);
        return [x, 0.5 * scale(u), -away];
      }, size: u => scale(u) * 0.58,
        color: brightCoat ? 'accent' : 'primary', color2: 'secondary', color3: brightCoat ? 'primary' : 'accent', glow: 0, p: pose });
    }
    for (const at of [0.7, 1.12, 1.87, 2.28]) fx.sound('hit', { at, volume: 0.08, pitch: 0.72 });
  },
});
