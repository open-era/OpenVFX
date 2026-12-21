import { defineEffect } from '../../core/index.ts';
import { dealTable, dealWake, dealtAce } from '../../shapes/card-slide.ts';

const duration = 1.45;
type DealContext = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function deal(fx: DealContext, calm: boolean) {
  const p = fx.p as Record<'cards' | 'wood' | 'depth' | 'slideTime' | 'distance' | 'turn' | 'cardSize' | 'blur' | 'pipSize', number>;
  const count = Math.round(p.cards);
  const size = 3.2 * Math.sqrt(fx.intensity);
  const limit = (x: number) => Math.max(0, Math.min(1, x));
  const close = (u: number) => {
    const t = limit((0.96 - u) / 0.21);
    return t * t * (3 - 2 * t);
  };
  // The reduced-motion play holds the dealt card still on the table (no fade or shrink), so it never flashes.
  const box = (u: number) => calm ? size : size * close(u);
  const alpha = 1;
  // The tabletop is the receiving surface, so it lies flat in the 3D floor plane; in the 2D top-down
  // projection it reads as the same rounded table. Its ground offset (which is depth in 3D) centres the
  // standing cards' footprint on the table in both views; the shader y is in quad units, pos is in effect units.
  const tableOffset = 0.9;
  fx.shape(dealTable, {
    name: 'table', dur: duration, size: box, alpha, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    space: 'ground', pos: [0, tableOffset], p: { wood: p.wood, depth: p.depth },
  });
  const skew = fx.rand.range(-0.055, 0.055);
  for (let i = 0; i < count; i++) {
    const lane = i - (count - 1) / 2;
    const start = 0.035 + i * 0.085;
    const time = (u: number) => limit((u - start) / p.slideTime);
    const travel = (u: number) => calm ? 1 : 1 - (1 - time(u)) ** 2;
    const stop = p.distance * 0.5 - i * 0.24;
    const distance = p.distance - i * 0.24;
    const x = (u: number) => stop - distance * (1 - travel(u));
    const turn = (u: number) => lane * 0.18 + skew + (calm ? 0 : p.turn * (travel(u) - 0.86));
    const height = (u: number) => p.cardSize * (calm ? 1 : limit((u - start) / 0.055));
    // Cards are the subject: they stand upright in space above their mark on the tabletop. The lift puts the
    // turning card's lowest corner (and the contact shadow it throws, plus the shader's idle wobble) on the
    // table surface at y = 0, so in 3D the card rests on the table instead of sinking through the floor.
    const lift = (u: number) => height(u) * (Math.cos(turn(u)) + 0.71 * Math.abs(Math.sin(turn(u))) + 0.1);
    const y = (u: number) => lift(u) + lane * 0.115 * travel(u) + (calm ? 0 : skew * Math.sin(Math.PI * time(u)));
    const reach = (u: number) => calm ? p.blur * 0.37 : Math.min(x(u) + 0.91, p.blur * (1 - time(u)) * limit(time(u) * 6));
    // The trailing exposure is a mark left on the tabletop, so it lies on the receiving surface too; it shares
    // the card's y so the 2D top-down projection still aligns the streak with the card.
    fx.shape(dealWake, {
      name: 'blur', dur: duration, size: box, alpha, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      space: 'ground', p: { x, y, height: u => height(u) * 0.95, reach, flat: fx.look.solid > 0 ? 1 : 0 },
    });
    // Place the artwork over its lane in world space, not in the camera's image plane.
    // Lane separation belongs along the table; only the turning corner determines elevation.
    const elevation = (u: number) => lift(u) * box(u);
    const laneAt = (u: number) => tableOffset + (y(u) - tableOffset / size) * box(u);
    // Bound each quad to the turning paper's diagonal plus the offset contact shadow.
    const cardBox = (u: number) => 1.42 * height(u) * box(u);
    const face = {
      height: 1 / 1.42, turn, pip: p.pipSize,
      shine: (u: number) => calm ? -2 : (u - start - p.slideTime) * 11 + 0.65,
    };
    fx.shape(dealtAce, {
      name: 'cards', dur: duration, size: cardBox, alpha, color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
      space: 'ground', facing: 'upright', pos: u => [x(u) * box(u), laneAt(u) + 0.038 * height(u) * box(u), elevation(u)],
      p: face,
    });
    fx.shape(dealtAce, {
      name: 'cards', dur: duration, size: cardBox, alpha, color: 'core', color2: 'accent', color3: 'secondary', glow: 0,
      space: 'ground', facing: 'upright', pos: u => [x(u) * box(u), laneAt(u), elevation(u)],
      p: face,
    });
    fx.sound('hit', { at: (start + p.slideTime) * duration, volume: 0.2, pitch: 1.5 + 0.1 * i });
  }
  fx.sound('whoosh', { volume: 0.35, pitch: 1.45 });
}

export default defineEffect({
  id: 'ambient.card-slide', title: 'Card slide across a table', category: 'ambient',
  use: 'Play at the middle of a table to deal an ace from left to right with a streak of motion blur that shortens as it stops.',
  find: {
    en: ['card slide blur across table', 'playing card motion blur', 'deal an ace', 'cards sliding across wooden table'],
    zh: ['扑克牌滑过桌面', '发牌拖影', '木桌滑牌', '方块A'],
  },
  events: ['ui.select'], timing: 'once', duration, extent: 3.2, kind: 'sweep', objects: ['table', 'cards'],
  params: {
    cards: { default: 1, min: 1, max: 3, about: 'Number of cards dealt in sequence, rounded to a whole number.' },
    distance: { default: 1.1, min: 0.8, max: 1.2, about: 'Distance the first card crosses in table half-widths.' },
    slideTime: { default: 0.46, min: 0.29, max: 0.54, about: 'Fraction of the play spent sliding each card to a stop.' },
    cardSize: { default: 0.295, min: 0.21, max: 0.33, about: 'Half-height of each card relative to the table half-width.' },
    turn: { default: 0.56, min: 0.1, max: 1.05, about: 'Radians the cards turn as they skim across the surface.' },
    blur: { default: 0.96, min: 0.55, max: 1.45, about: 'Length of the trailing exposure at full speed in table half-widths.' },
    pipSize: { default: 0.44, min: 0.3, max: 0.56, about: 'Size of the diamond relative to the card height.' },
    depth: { default: 0.59, min: 0.52, max: 0.76, about: 'Depth of the playing surface relative to its width.' },
    wood: { default: 0, min: 0, max: 1, about: 'Strength of the wood grain and plank seams, 0 for smooth felt.' },
  },
  variants: {
    woodenTable: { about: 'Deal three ivory cards in a fan across lacquered wooden boards.',
      colors: { primary: '#df9850', secondary: '#532815', accent: '#c82436', core: '#fff1cf' },
      params: { cards: 3, wood: 1, cardSize: 0.265, depth: 0.65, slideTime: 0.43 } },
    fastDraw: { about: 'Flick a small card down a narrow table with an especially long streak.',
      speed: 1.3, params: { cardSize: 0.22, turn: 1, distance: 1.2, blur: 1.45, slideTime: 0.3, depth: 0.52 } },
    pair: { about: 'Slide two oversized aces side by side on green felt for a deliberate reveal.',
      colors: { primary: '#3f9f75', secondary: '#103940', accent: '#db354b', core: '#fffce6' },
      params: { cards: 2, cardSize: 0.33, turn: 0.19, slideTime: 0.54, blur: 0.65, pipSize: 0.55 } },
  },
  build(fx) { deal(fx, false); },
  reduced(fx) { deal(fx, true); },
});
