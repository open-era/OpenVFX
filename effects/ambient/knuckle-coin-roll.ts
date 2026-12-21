import { defineEffect } from '../../core/index.ts';
import { coinCatch, knuckleCoin, knuckleHand } from '../../shapes/knuckle-coin-roll.ts';

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** Depth of the coin card in front of the knuckle plates (toward the viewer is positive). */
const COIN_Z = 0.23;

export default defineEffect({
  id: 'ambient.knuckle-coin-roll',
  title: 'Flashing coin roll across fingers',
  category: 'ambient',
  use: 'Center on the knuckles for a sleight of hand flourish that passes a coin from index finger to pinky.',
  find: {
    en: ['flashing coin rolls across fingers', 'coin walking over knuckles', 'knuckle roll', 'sleight of hand coin trick', 'glinting gold coin finger flip'],
    zh: ['硬币在指间翻滚闪光', '手背滚硬币', '硬币越过指关节', '指间硬币魔术', '金币翻转'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: 2.4,
  extent: 2,
  extentMax: 2.28,
  kind: 'figure',
  objects: ['hand'],
  params: {
    radius: { default: 0.224, min: 0.165, max: 0.265, about: 'Coin radius as a share of the hand frame.' },
    reach: { default: 1, min: 0.78, max: 1.14, about: 'Length of the folded fingers and cuff.' },
    flex: { default: 0.095, min: 0.035, max: 0.15, about: 'How far each knuckle lifts to tip the coin over.' },
    beat: { default: 0.49, min: 0.35, max: 0.56, about: 'Seconds to transfer the coin to its next finger.' },
    tilt: { default: 0.87, min: 0.48, max: 0.94, about: 'How nearly edge-on the coin turns between fingers.' },
    teeth: { default: 20, min: 8, max: 32, about: 'Number of milled notches around the rim.' },
    glint: { default: 0.16, min: 0.08, max: 0.24, about: 'Length of the reflected star at each catch.' },
  },
  variants: {
    silver: { about: 'A heavy silver dollar turns slowly over a dark blue glove.', speed: 0.82,
      parts: { coin: { colors: ['#a6c2dd', '#506287', '#e2f4ff', '#ffffff'] }, hand: { colors: ['#385677', '#172843', '#719cc3'] } },
      params: { radius: 0.26, beat: 0.55, teeth: 30 } },
    backhand: { about: 'A quick reverse pass from the little finger back to the index.', reverse: true,
      params: { radius: 0.18, beat: 0.36, flex: 0.13, glint: 0.11 }, speed: 1.22 },
    showoff: { about: 'A stage flourish with high finger lifts and broad winks of light on a scarlet glove.',
      parts: { hand: { colors: ['#ed4932', '#6d1531', '#ffae5c'] } }, params: { glint: 0.235, flex: 0.145, tilt: 0.6, teeth: 10 } },
  },
  build(fx) {
    const { radius, reach, flex, beat, tilt, teeth, glint } = fx.p as Record<
      'radius' | 'reach' | 'flex' | 'beat' | 'tilt' | 'teeth' | 'glint', number>;
    const calm = fx.reduced;
    const stamp = fx.rand.angle();
    const slant = fx.rand.range(-0.23, 0.23);
    const lift = flex * (calm ? 0.35 : 1);
    const dur = 2.35;
    const start = 0.28;
    const size = (u: number) => 2 * Math.sqrt(fx.intensity) * smooth(u / 0.105) * smooth((0.974 - u) / 0.135);
    // Dwell briefly on each crest, then roll quickly through the gap.
    const stepAt = (u: number) => {
      const t = Math.min(3, Math.max(0, (u * dur - start) / beat));
      if (calm) return 3 * smooth(t / 3);
      const f = t - Math.floor(t);
      return t + 0.78 * (smooth(f) - f);
    };
    const phase = (u: number) => Math.PI * stepAt(u);
    const center = (u: number): [number, number] => {
      const i = stepAt(u);
      const crest = 0.095 - 0.038 * (i - 1.25) ** 2 + lift * (1 - Math.abs(i - Math.round(i)));
      const dip = (calm ? 0.014 : 0.072) * Math.sin(phase(u)) ** 2;
      return [(i - 1.5) * 0.296 * size(u), (reach * crest + radius * 0.84 - dip) * size(u)];
    };

    // ---- The gloved fist: an organic subject that keeps its drawing on upright plates in space. The palm and
    // cuff stand furthest back, each lifting finger steps forward as its knuckle rises, and the thumb sits in
    // front of them. Flat hosts ignore z and facing and composite the same drawing in the same order as before.
    const handPaint = { color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const, glow: 0 };
    const handP = { stepAt, reach, flex: lift };
    const palmFacing: [number, number, number] = [-0.24, 0.13, 1];
    const thumbFacing: [number, number, number] = [0.48, -0.13, 1];
    fx.shape(knuckleHand, {
      name: 'hand', dur, size, ...handPaint, pos: [0, 0, -0.55], facing: palmFacing,
      p: { ...handP, part: 0 },
    });
    for (let j = 0; j < 4; j++) {
      const facing: [number, number, number] = [(j - 1.5) * 0.13, 0.1, 1];
      fx.shape(knuckleHand, {
        name: 'hand', dur, size, ...handPaint, facing,
        pos: (u: number): [number, number, number] => [0, 0, -0.36 + 1.9 * lift * Math.max(0, 1 - Math.abs(j - stepAt(u)))],
        p: { ...handP, part: j + 1 },
      });
    }
    fx.shape(knuckleHand, {
      name: 'hand', dur, size, ...handPaint, pos: [0, 0, -0.16], facing: thumbFacing,
      p: { ...handP, part: 5 },
    });

    // ---- The coin stands upright on its own depth plane in front of the knuckles: its turning drawing is the
    // thin disc seen from the front (the shader turns it edge-on); in space the fixed upright plane foreshortens
    // as the view moves round, and it sits clear of the hand plates as they lift their fingers forward.
    const shine = fx.look.backdrop === 'light' && !fx.recoloured('coin') ? 'light' : 'core';
    fx.shape(knuckleCoin, {
      name: 'coin', dur,
      pos: u => {
        const [x, y] = center(u);
        return [x, y, COIN_Z];
      },
      facing: 'upright',
      size: u => size(u) * radius / 0.82,
      color: 'gold', color2: shine, color3: 'accent', glow: 0,
      p: { phase: calm ? u => 0.24 * stepAt(u) : phase, stamp, tilt, teeth: Math.round(teeth) },
    });
    for (let j = 0; j < 4; j++) {
      const at = start + beat * j;
      const span = calm ? 0.32 : 0.23;
      const side = j % 2 ? -1 : 1;
      const angle = fx.rand.range(0.68, 1.14);
      fx.shape(coinCatch, { name: 'glint', at: at - span / 2, dur: span,
        pos: u => {
          const age = (at + (u - 0.5) * span) / dur;
          const [x, y] = center(age);
          const rim = radius * size(age) * 0.94;
          return [x + side * rim * Math.cos(angle), y + rim * Math.sin(angle), COIN_Z + 0.04 + 0.04 * j];
        },
        rot: u => slant + side * (calm ? 0 : 0.55 * (u - 0.5)),
        size: u => glint * Math.sqrt(fx.intensity) * (calm ? 0.92 : 2.2) * Math.sin(Math.PI * u) ** 2,
        color: fx.look.backdrop === 'light' && !fx.recoloured('glint') ? 'light' : 'core', color2: 'gold', glow: calm ? 0 : 0.55 });
      fx.sound('coin', { at, volume: j === 3 ? 0.45 : 0.21, pitch: 0.86 + j * 0.09 });
    }
  },
});
