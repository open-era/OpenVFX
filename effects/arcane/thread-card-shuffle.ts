import { defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { loomCard } from '../../shapes/thread-card-shuffle.ts';

const duration = 1.8;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const step = (x: number) => ease.inOut(unit(x));

function build(fx: Fx) {
  const { pairs, size, spread, arch, tilt, width, stagger, slack } = fx.p as Record<
    'pairs' | 'size' | 'spread' | 'arch' | 'tilt' | 'width' | 'stagger' | 'slack', number>;
  const calm = fx.reduced;
  const n = Math.round(pairs);
  const k = Math.sqrt(fx.intensity);
  const appear = (u: number) => ease.outCubic(unit(u / 0.14)) * step((0.96 - u) / 0.17);
  const cant = (fx.rand.next() - 0.5) * 0.22;
  const drawKnots: (() => void)[] = [];
  const drawCards: (() => void)[] = [];
  const threadEnd = 0.82;
  const threadLife = duration * threadEnd;
  const envelope = (u: number) => step((u - 0.04) / 0.21) * step((threadEnd - u) / 0.19);

  // Pair the deck from the bottom up. The outer cards fly first and land under
  // the inner cards, so the two piles interleave without a change of draw order.
  for (let i = 0; i < n; i++) {
    const rank = i / (n - 1);
    const lane = 1 - rank;
    const delay = stagger * rank;
    const turn = (u: number) => calm ? 0 : step((u - 0.26 - delay) / 0.33);
    const open = (u: number) => calm ? 0.78 * appear(u) :
      step((u - 0.035 - delay * 0.24) / 0.18) * step((0.735 + delay * 0.6 - u) / 0.17);
    const curl = (0.87 + 0.23 * fx.rand.next()) * arch;
    const reach = spread * (0.53 + lane * 0.47) * (calm ? 0.84 : 1);
    const at = (side: number, u: number): Vec2 => {
      const t = turn(u);
      const f = open(u);
      const stack = size * appear(u) * (1 - f) * (i * 2 + side / 2 - n + 1) * 0.034;
      return [k * (side * reach * f * Math.cos(t * Math.PI) + stack * 0.57),
        k * (f * (size * (0.29 - 0.58 * lane) + side * curl * Math.sin(t * Math.PI)) + stack)];
    };
    const phase = 0.34 * fx.rand.next() + rank * Math.PI;
    const thread = (s: number, age: number): Vec2 => {
      const u = age * threadEnd;
      const [x, y] = at(1, u);
      const [a, b] = at(-1, u);
      const wave = Math.sin(Math.PI * s) * slack * k * open(u);
      const twist = (calm ? 0.4 : u * 5.6) + phase;
      // Bend across the chord, never back along it as the cards swap sides.
      const length = Math.max(0.001, Math.hypot(x - a, y - b));
      const bow = wave * Math.cos(s * 5.6 + twist) / length;
      return [a + (x - a) * s - (y - b) * bow, b + (y - b) * s + (x - a) * bow];
    };
    const strand = (u: number) => width * k * envelope(u * threadEnd) * (1.15 - rank * 0.32);
    if (fx.look.edge > 0.2) {
      fx.ribbon({ name: 'threads', dur: threadLife, segments: 32, path: thread,
        width: u => strand(u) * 3.8, color: ['accent', 'primary', 'accent'], alpha: 0.16, glow: 0.9 });
    }
    fx.ribbon({ name: 'threads', dur: threadLife, segments: 32, path: thread,
      width: u => strand(u) * 1.65, color: ['primary', 'accent', 'primary'], glow: 0.46 });
    fx.ribbon({ name: 'threads', dur: threadLife, segments: 32, path: thread,
      width: u => strand(u) * 0.83, color: ['accent', 'core', 'core', 'primary'], glow: 0.82 });
    const bead = (u: number) => calm ? 0.28 + 0.44 * rank : step((u - 0.16 - delay) / 0.5);
    drawKnots.push(() => fx.shape(disc, { name: 'knots', dur: threadLife, pos: u => thread(bead(u * threadEnd), u),
      size: u => 3.4 * strand(u), color: 'accent', color2: 'core', glow: 0.85,
      p: { radius: 0.53, hole: -0.1 } }));

    for (const side of [-1, 1]) {
      const bank = tilt * (0.15 + 0.85 * lane) * (0.92 + fx.rand.next() * 0.16);
      drawCards.push(() => fx.shape(loomCard, { name: 'cards', dur: duration, pos: u => at(side, u),
        rot: u => cant - side * open(u) * bank * (1 - 2 * turn(u)),
        size: u => size * k * appear(u), glow: 0,
        color: side === 1 ? 'secondary' : 'accent', color2: 'primary', color3: 'core',
        p: { shine: u => (u - 0.23 - delay - (side > 0 ? 0.35 : 0)) * 10, twist: side * 0.32 },
      }));
    }
  }
  // Keep all the strands in one pass behind the cards and their sliding knots.
  for (const draw of drawKnots) draw();
  for (const draw of drawCards) draw();
  fx.sound('sweep', { at: 0.12, volume: 0.36 });
  fx.sound('sweep', { at: 0.63, pitch: 1.25, volume: 0.32 });
  const settled = duration * (0.735 + stagger * 0.6);
  fx.sound('pop', { at: settled, volume: 0.28 });
  fx.signal('shuffled', settled);
}

export default defineEffect({
  id: 'arcane.thread-card-shuffle', category: 'arcane', title: 'Glowing thread card shuffle',
  use: 'Play at the centre of a deck when enchanted cards split into two fans and weave back together on glowing threads.',
  find: {
    en: ['shuffling glowing thread cards', 'magic deck shuffle', 'woven card backs', 'cards on luminous strings', 'enchanted riffle'],
    zh: ['发光丝线洗牌', '魔法洗牌', '光丝牵引卡牌', '交错合牌'],
  },
  timing: 'once', duration, extent: 2.65, extentMax: 3.55, elemental: true,
  events: ['ui.select'], kind: 'cord', objects: ['cards'],
  params: {
    pairs: { default: 3, min: 2, max: 5, about: 'Number of card pairs linked by glowing thread.' },
    size: { default: 0.74, min: 0.54, max: 0.95, about: 'Half-height of each card before the inset border.' },
    spread: { default: 1.78, min: 1.28, max: 2.35, about: 'Distance from the deck to the outermost card.' },
    arch: { default: 0.86, min: 0.48, max: 1.3, about: 'Height of the crossing over and under the deck.' },
    tilt: { default: 0.56, min: 0.18, max: 0.88, about: 'Angle of the outside cards in each fan in radians.' },
    width: { default: 0.061, min: 0.036, max: 0.087, about: 'Thickness of the bright strands and sliding knots.' },
    stagger: { default: 0.13, min: 0.055, max: 0.18, about: 'Fraction of the shuffle between the first and last pair starting across.' },
    slack: { default: 0.63, min: 0.28, max: 0.96, about: 'How far the threads bow away from taut.' },
  },
  variants: {
    quickCut: { about: 'A quick four-card cut for a small hand.', speed: 1.38, params: { pairs: 2, spread: 1.34, tilt: 0.28, size: 0.63 } },
    silkFan: { about: 'A broad fan of ten gold-edged cards for a ceremonial draw.', colors: ['#ffc55c', '#54265e', '#ff829d'], params: { pairs: 5, spread: 2.32, tilt: 0.85, slack: 0.86 } },
    moonLoom: { about: 'Heavy blue cords carry the cards through a slow high crossing.', colors: ['#70faff', '#283698', '#c3a8ff'], speed: 0.78, params: { arch: 1.28, width: 0.072, stagger: 0.17, size: 0.88 } },
  },
  build, reduced: build,
});
