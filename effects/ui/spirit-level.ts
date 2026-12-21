import { defineEffect } from '../../core/index.ts';
import { levelAir, levelCase, levelScale, levelVial } from '../../shapes/spirit-level.ts';

function smooth(t: number) {
  const s = Math.max(0, Math.min(1, t));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'ui.spirit-level',
  title: 'Spirit level',
  category: 'ui',
  use: 'Place over a construction guide as a piece levels out and the air bubble settles between the two marks.',
  find: {
    en: ['level bubble slides to center', 'spirit level', 'bubble level', 'carpenter level', 'vial alignment', 'balance gauge', 'horizontal leveling'],
    zh: ['水平尺', '气泡水平仪', '水准泡居中', '气泡滑到中间', '找平', '水平校准'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.8,
  extent: 2.4,
  extentMax: 3.1,
  kind: 'hud',
  objects: ['housing', 'vial', 'marks'],
  params: {
    length: { default: 2.2, min: 1.5, max: 2.9, about: 'Half-length of the instrument in world units.' },
    bubble: { default: 0.4, min: 0.29, max: 0.49, about: 'Size of the air pocket relative to the vial.' },
    clearance: { default: 0.16, min: 0.09, max: 0.36, about: 'Space between the resting bubble and each center mark.' },
    divisions: { default: 4, min: 2, max: 6, about: 'Number of minor graduations on each side.' },
    travel: { default: 1.62, min: 1.04, max: 1.76, about: 'Starting distance from center in instrument half-heights.' },
    tilt: { default: 0.16, min: 0.02, max: 0.34, about: 'Initial angle of the high end in radians.' },
    glide: { default: 0.5, min: 0.31, max: 0.61, about: 'Share of the play taken by the slide and final correction.' },
  },
  variants: {
    workshop: { about: 'A yellow and lime builders level with a large, close-fitting bubble.', colors: ['#acdf27', '#304224', '#ffbd26', '#fcffe4'], params: { bubble: 0.48, clearance: 0.1, divisions: 2 } },
    precision: { about: 'A long blue gauge for slow, fine adjustments.', colors: ['#49d3ec', '#192a57', '#8ba8c9', '#f2ffff'], params: { length: 2.8, bubble: 0.31, tilt: 0.05, divisions: 6, glide: 0.6 } },
    pocket: { about: 'A short, steeply tilted level that snaps into place.', params: { length: 1.54, tilt: 0.32, glide: 0.32, divisions: 3 }, speed: 1.25 },
  },
  build(fx) {
    const { length, bubble, clearance, divisions, travel, tilt, glide } = fx.p as Record<'length' | 'bubble' | 'clearance' | 'divisions' | 'travel' | 'tilt' | 'glide', number>;
    const calm = fx.reduced;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const shine = 0.72 + 0.65 * fx.rand.next();
    const glint = 0.16 + 0.44 * fx.rand.next();
    const start = side * travel * (calm ? 0.29 : 0.94 + 0.06 * fx.rand.next());
    const height = length * Math.sqrt(fx.intensity) / 3;
    const settle = 0.14 + glide;
    const unit = (u: number) => height * smooth(u / 0.105) * smooth((0.99 - u) / 0.18);
    const angle = (u: number) => calm ? 0 : side * tilt * (1 - smooth((u - 0.085) / (0.68 * glide)));
    const body = { dur: fx.duration, size: [(u: number) => 3 * unit(u), unit] as const, rot: angle, glow: 0 };
    fx.shape(levelCase, {
      ...body, name: 'housing', size: [u => 3.36 * unit(u), u => 1.12 * unit(u)],
      color: 'secondary', color2: 'accent', color3: 'core',
    });
    fx.shape(levelVial, { ...body, name: 'vial', color: 'primary', color2: 'accent', color3: 'core', p: { shine } });

    // The fluid lags the hand, crosses the midpoint, then slips back between the lines.
    const offset = (u: number) => {
      const t = (u - 0.14) / glide;
      if (calm) return start * (1 - smooth(t));
      return start * (1 - 1.085 * smooth(t / 0.7) + 0.085 * smooth((t - 0.7) / 0.3));
    };
    fx.shape(levelAir, {
      name: 'bubble', dur: fx.duration, rot: angle, glow: 0,
      size: [u => 1.4 * bubble * unit(u), u => bubble * unit(u)],
      pos: u => {
        const x = offset(u), y = 0.49 - bubble * 0.88;
        const c = Math.cos(angle(u)), s = Math.sin(angle(u));
        return [unit(u) * (x * c - y * s), unit(u) * (x * s + y * c)];
      },
      color: 'primary', color2: 'secondary', color3: 'core', p: { glint: u => glint + 0.1 * offset(u) },
    });
    fx.shape(levelScale, {
      ...body, name: 'marks', color: 'secondary', color2: 'core', color3: 'accent',
      p: { gap: 1.3 * bubble + clearance, count: Math.round(divisions), lock: u => smooth((u - settle + 0.05) / 0.08) },
    });
    fx.signal('level', fx.duration * settle);
    fx.sound('hit', { at: fx.duration * settle, volume: 0.13 });
  },
});
