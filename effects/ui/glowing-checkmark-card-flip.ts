import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { checkGlint, flipCard, litTick } from '../../shapes/check-flip.ts';

const life = 1.5;
const smooth = (t: number) => {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
};
const close = (t: number) => 1 - smooth((t - 1.07) / 0.37);

export default defineEffect({
  id: 'ui.glowing-checkmark-card-flip',
  title: 'Glowing checkmark card flip',
  category: 'ui',
  use: 'Play at the centre of a completed task or reward slot to turn a patterned card over and sign it with a luminous tick.',
  find: {
    en: ['glowing checkmark card flip', 'flip card to reveal a tick', 'task complete card', 'success check mark reveal', 'verified reward card'],
    zh: ['翻牌显示发光对勾', '卡片翻转打勾', '任务完成翻牌', '确认成功卡片', '发光勾选标记'],
  },
  events: ['ui.confirm', 'ui.ready'],
  kind: 'glyph',
  objects: ['card'],
  timing: 'once',
  duration: life,
  extent: 1.85,
  extentMax: 2.5,
  params: {
    radius: { default: 1.6, min: 1.15, max: 2.1, about: 'Scales the card, pen and finishing glints together.' },
    breadth: { default: 0.59, min: 0.47, max: 0.75, about: 'Widens the card and the spread of the two pen strokes.' },
    turnTime: { default: 0.5, min: 0.34, max: 0.66, about: 'Seconds before the card has turned face up.' },
    penTime: { default: 0.24, min: 0.14, max: 0.34, about: 'Seconds to write the check from left to right.' },
    weight: { default: 0.077, min: 0.045, max: 0.114, about: 'Sets the thickness of the luminous check.' },
    frame: { default: 0.065, min: 0.038, max: 0.108, about: 'Sets the width of the polished foil border.' },
    count: { default: 5, min: 3, max: 8, about: 'Number of glints that fan out from the pen tip.' },
    haloSize: { default: 0.17, min: 0.09, max: 0.28, about: 'Spread of the light around the strokes.' },
  },
  variants: {
    mintStamp: { about: 'A brisk mint tick stamps a compact tile for routine confirmations.', colors: ['#17efaf', '#064940', '#83ffce'], scale: 0.78, speed: 1.24, params: { breadth: 0.73, weight: 0.102, count: 3 } },
    royalFoil: { about: 'A tall purple card turns slowly into a gold-edged prize with a full spray of glints.', colors: ['#ffb536', '#492173', '#fff091'], params: { breadth: 0.49, frame: 0.1, turnTime: 0.65, count: 8 }, speed: 0.86 },
    quiet: { about: 'A fine blue check signs the card without stray glints for a quiet task list.', colors: ['#6fa7f4', '#243861', '#aeedff'], params: { frame: 0.039, weight: 0.048, haloSize: 0.1, penTime: 0.32 }, parts: { glints: { off: true } } },
    handSnap: { about: 'A compact crimson-and-gold card pops quickly into place off-centre with a few sharp glints, like a drawn card snapping into hand.', colors: ['#ffc94d', '#7d1b2b', '#fff1cf'], scale: 0.72, speed: 1.85, glow: 1.25, params: { radius: 1.22, breadth: 0.51, turnTime: 0.34, penTime: 0.14, frame: 0.09, count: 5, haloSize: 0.1 }, parts: { check: { off: true }, card: { offset: [0.42, -0.3], rotation: -0.1 }, glints: { size: 2.4, offset: [0.42, -0.3] } } },
    inkStamp: { about: 'A bold dark-ink tick lands at once on a pale paper card with no sparkles, like a rubber stamp on paper.', colors: { primary: '#1b1610', secondary: '#fff0c8', accent: '#6b5332', core: '#16120c' }, speed: 1.9, glow: 0.5, brightness: 1.1, params: { breadth: 0.64, weight: 0.114, turnTime: 0.4, penTime: 0.14, frame: 0.04, count: 3, haloSize: 0.09 }, parts: { glints: { off: true } } },
  },
  build(fx) {
    const { radius, breadth, turnTime, penTime, weight, frame, count, haloSize } = fx.p as Record<'radius' | 'breadth' | 'turnTime' | 'penTime' | 'weight' | 'frame' | 'count' | 'haloSize', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const signed = turnTime + penTime;
    const lean = 0.09 + 0.09 * fx.rand.next();
    const turn = (u: number) => smooth((u * life / turnTime - 0.13) / 0.87);
    const size = (t: number) => r * close(t) * (1 + 0.06 * Math.sin(Math.PI * clamp01((t - signed) / 0.25)));
    fx.shape(flipCard, {
      name: 'card', dur: life, color: 'secondary', color2: 'primary', color3: 'accent',
      size: u => size(u * life) * (0.54 + 0.46 * ease.outCubic(clamp01(u * life / 0.16))),
      rot: u => -lean * (1 - turn(u)),
      p: { turn, breadth, frame, gleam: u => -1.45 + 3 * smooth((u * life - turnTime * 0.62) / 0.52) },
    });
    const time = (u: number) => turnTime + u * (life - turnTime);
    fx.shape(litTick, {
      name: 'check', at: turnTime, dur: life - turnTime, color: 'core', color2: 'primary', color3: 'accent',
      size: u => size(time(u)), glow: 0.38,
      p: { breadth, weight, haloSize, progress: u => clamp01((time(u) - turnTime) / penTime),
        heat: u => 0.52 + 0.48 * (1 - smooth(Math.abs(time(u) - signed) / 0.25)) },
    });
    const n = Math.round(count);
    for (let i = 0; i < n; i++) {
      const angle = -0.38 + 2.33 * i / (n - 1) + 0.1 * fx.rand.next();
      const span = 0.31 + 0.33 * fx.rand.next();
      const length = 0.075 + 0.082 * fx.rand.next();
      fx.shape(checkGlint, {
        name: 'glints', at: signed + 0.048 * fx.rand.next(), dur: 0.34,
        pos: u => [r * (0.64 * breadth + Math.cos(angle) * span * ease.outCubic(u)), r * (0.302 + Math.sin(angle) * span * ease.outCubic(u))],
        size: u => r * length * Math.sin(Math.PI * Math.pow(u, 0.65)) * close(signed + 0.34 * u),
        rot: u => angle + u * 0.65, color: 'accent', color2: 'core', glow: 0.52,
      });
    }
    fx.sound('whoosh', { at: turnTime * 0.28 });
    fx.sound('sparkle', { at: signed });
    fx.signal('checked', signed);
  },
  reduced(fx) {
    const { radius, breadth, turnTime, penTime, weight, frame, haloSize } = fx.p as Record<'radius' | 'breadth' | 'turnTime' | 'penTime' | 'weight' | 'frame' | 'haloSize', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const signed = turnTime + penTime;
    const size = (u: number) => r * close(u * life);
    fx.shape(flipCard, { name: 'card', dur: life, size, color: 'secondary', color2: 'primary', color3: 'accent', p: { turn: 1, breadth, frame, gleam: 1.45 } });
    fx.shape(litTick, { name: 'check', dur: life, size, color: 'core', color2: 'primary', color3: 'accent', glow: 0.24,
      p: { breadth, weight, haloSize, progress: u => smooth(u * life / signed), heat: 0.45 } });
    fx.shape(checkGlint, { name: 'glints', at: signed, dur: 0.3, pos: [0.64 * breadth * r, 0.302 * r], size: u => 0.17 * r * Math.sin(Math.PI * u), color: 'accent', color2: 'core' });
    fx.sound('whoosh', { at: turnTime * 0.28 });
    fx.sound('sparkle', { at: signed });
    fx.signal('checked', signed);
  },
});
