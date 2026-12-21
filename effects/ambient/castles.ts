import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { gatehouse, linkChain, moatRipples, plankDeck, waterShadow } from '../../shapes/ambient-castles.ts';

type Param = 'span' | 'planks' | 'chainSpeed' | 'jerks' | 'rippleSpread' | 'tower' | 'heft' | 'bounce' | 'shadow' | 'rust';

/** Whole effect, seconds. */
const DUR = 3;
/** When the chains begin to pay out, seconds. */
const START = 0.12;
/** The sinking at the start and the end, seconds. */
const RISE = 0.14;
const SINK = 0.5;
/** Height of the bridge's hinge above the water, units. */
const HINGE = 0.85;
/** Half-thickness of the deck, units. */
const DECK = 0.27;
/** The gatehouse's width, units. */
const GATE_W = 2.3;
/** Each shape's content sits this share inside its quad, so no edge is cut by it. */
const IN = 0.9;
const QUARTER = Math.PI / 2;

/** 1 while the effect stands, easing in over the start and sinking away over the end: the minor size of every part. */
const stand = (t: number): number => ease.out(clamp01(t / RISE)) * (1 - ease.in(clamp01((t - (DUR - SINK)) / SINK)));

export default defineEffect({
  id: 'ambient.castles',
  title: 'Drawbridge settling',
  category: 'ambient',
  objects: ['gate', 'deck', 'chains'],
  use: 'A castle opens its gate: a timber drawbridge lowers on jerking chains over a moat and lands with ripples. Play it at the water line at the foot of the gatehouse; the bridge reaches out along +x.',
  find: {
    en: ['drawbridge', 'castle gate', 'bridge lowering', 'chains', 'moat', 'fortress entrance', 'gatehouse', 'castle'],
    zh: ['吊桥', '城堡', '城门', '护城河', '铁链', '要塞'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  extent: 3.4,
  center: [0.9, 1.7],
  // At span 4.5 the far ripples reach 4.5 + 2.4 units right of the hinge and the raised deck 5.35 up; a tower of 4.6.
  extentMax: 6.6,
  source: 'castles/bridge-settling-over-water',
  params: {
    span: { default: 2.8, min: 1.8, max: 4.5, about: 'Length of the bridge, in units: a footbridge or a great gate.' },
    planks: { default: 9, min: 4, max: 14, about: 'How many boards run along the deck. Rounded to a whole number.' },
    chainSpeed: { default: 1, min: 0.75, max: 1.8, about: 'How fast the chains pay out: slow is a heavy bridge, fast a bridge that drops.' },
    jerks: { default: 5, min: 2, max: 8, about: 'How many short jerks the chains pay out in, each sending a ripple from the hinge. Rounded to a whole number.' },
    rippleSpread: { default: 1.3, min: 0.5, max: 2.4, about: 'How far the ripples spread over the moat from the hinge and the landing, in units.' },
    tower: { default: 3.3, min: 2.4, max: 4.6, about: 'Height of the gatehouse the chains hang from, in units.' },
    heft: { default: 1, min: 0.6, max: 2, about: 'Thickness of the chains and their links.' },
    bounce: { default: 0.6, min: 0, max: 1, about: 'How far the bridge rebounds when it lands before it settles: 0 lands dead flat.' },
    shadow: { default: 0.6, min: 0, max: 1, about: 'How dark the bridge\'s shadow on the moat is; 0 for none.' },
    rust: { default: 14, min: 0, max: 30, about: 'How many flakes of rust and grit shake off the chains; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A great iron-bound gate: a long, thick bridge lowered in a few slow, hard jerks that throw wide ripples.',
      params: { span: 4, planks: 12, chainSpeed: 0.8, jerks: 3, heft: 1.7, rippleSpread: 2, bounce: 0.2 }, shake: 1.6,
    },
    swift: {
      about: 'A light bridge that drops fast on many small jerks, for a scout\'s gate or a quick door.',
      params: { span: 2.2, planks: 6, chainSpeed: 1.8, jerks: 8, heft: 0.7, rippleSpread: 0.8, bounce: 1 }, scale: 0.8,
    },
    rotten: {
      about: 'A mossy, rotting bridge over a green moat that sheds rust and grit and splashes only weakly.',
      colors: ['#8a6f3a', '#3f5a2a', '#b8c86a', '#e0e8a0'], params: { planks: 7, rust: 30, rippleSpread: 0.9, bounce: 0.1 },
      parts: { shadow: { opacity: 0.6 } },
    },
    royal: {
      about: 'A royal gate: gilded straps on crimson timber, a glittering moat and a broad, steady lowering.',
      colors: { primary: '#b8323c', secondary: '#7a1c2c', accent: '#ffcf4a', core: '#fff0b0' }, params: { planks: 12, rippleSpread: 1.8, rust: 4, heft: 1.3 },
    },
    frozen: {
      about: 'A frost-bound bridge lowered over a frozen moat: pale ice colours, hardly any ripples and no rust.',
      colors: ['#a9dcff', '#4f8fd8', '#eaf8ff'], params: { rippleSpread: 0.5, rust: 0, shadow: 0.3, chainSpeed: 0.8 },
    },
    longShadow: {
      about: 'A dusk-lit drawbridge lowering over dry ground while a long twilight shadow stretches out ahead of it.',
      colors: { primary: '#d48a46', secondary: '#7d3f2e', accent: '#b85a2a', core: '#ffd891' },
      params: { span: 3.1, planks: 8, chainSpeed: 0.78, jerks: 4, rippleSpread: 0.5, tower: 3, heft: 1, bounce: 0.25, shadow: 1, rust: 0 },
      parts: {
        shadow: { stretch: [1.22, 0.58], offset: [0.22, 0.12] },
        ripples: { off: true },
        spray: { off: true },
        dust: { opacity: 0.85 },
      },
    },
    tautChain: {
      about: 'A lone iron chain pulled taut in quick hard jerks with no bridge or gate in sight, shaking a bright shower of rust dust.',
      colors: { primary: '#6e4b34', secondary: '#b5491c', accent: '#b07a52', core: '#ffd08a' },
      params: { span: 2.6, planks: 4, chainSpeed: 0.8, jerks: 7, rippleSpread: 0.5, tower: 3.4, heft: 1.8, bounce: 0, shadow: 0, rust: 30 },
      scale: 1.25, intensity: 1.4, particleSize: 1.8, glow: 1.25,
      parts: {
        gate: { off: true },
        deck: { off: true },
        shadow: { off: true },
        ripples: { off: true },
        dust: { off: true },
        spray: { off: true },
        rust: { size: 1.5, glow: 1.8 },
      },
    },
    siegeTower: {
      about: 'A tall timber siege tower lowering a long drawbridge over the moat on heavy iron chains.',
      colors: ['#a8733f', '#7a4f2a', '#4a3320', '#e2b877'],
      params: { span: 4.5, planks: 13, chainSpeed: 0.78, jerks: 4, rippleSpread: 1.2, tower: 4.6, heft: 1.8, bounce: 0.35, shadow: 0.7, rust: 22 },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const L = fx.p.span;
    const TH = fx.p.tower;
    const K = Math.max(2, Math.round(fx.p.jerks));
    const LOW = 1.2 / fx.p.chainSpeed;
    const LAND = START + LOW;
    const hw = fx.p.heft * 0.12;
    const pitch = fx.p.heft * 0.27;
    const hinge: Vec2 = [0, HINGE];

    // The bridge's angle above the water at time t: raised against the gatehouse, paid out in K short snaps that each
    // move it a share of the way and hold, quickening as it falls, then a rebound that dies away.
    const angle = (t: number): number => {
      const s = clamp01((t - START) / LOW);
      const x = s * K;
      const k = Math.min(K - 1, Math.floor(x));
      const f = x - k;
      const stair = (k + ease.outCubic(clamp01(f / 0.4))) / K;
      const down = QUARTER * (1 - stair ** 1.4);
      const tau = Math.max(0, t - LAND);
      const rebound = fx.p.bounce * 0.1 * Math.exp(-7 * tau) * Math.abs(Math.sin(15 * tau)) * (tau > 0 ? 1 : 0);
      return down + rebound;
    };
    const along = (a: number, d: number): Vec2 => [hinge[0] + d * Math.cos(a), hinge[1] + d * Math.sin(a)];

    // The gatehouse: a wall standing at the water, its right edge at the hinge, sinking into the ground at the end.
    fx.shape(gatehouse, {
      name: 'gate',
      pos: (u) => [-GATE_W / 2 - 0.05, (TH / 2) * stand(u * DUR)],
      size: [GATE_W / 2 / 0.92, (u) => Math.max(0.001, (TH / 2 / 0.92) * stand(u * DUR))],
      color: 'secondary', color2: 'dark', color3: 'accent', alpha: fall(0.93),
      p: { merlons: 4, door: 0.5 },
    });

    // The shadow slides out over the moat as the bridge comes down.
    if (fx.p.shadow > 0) {
      fx.shape(waterShadow, {
        name: 'shadow', space: 'ground',
        pos: (u) => [Math.max(0.05, L * Math.cos(angle(u * DUR))) / 2, 0],
        size: [(u) => Math.max(0.06, (L * Math.cos(angle(u * DUR))) / 2 + 0.1), (u) => 0.5 * stand(u * DUR)],
        color: 'dark', alpha: (u) => fx.p.shadow * 0.55 * (0.35 + 0.65 * Math.cos(angle(u * DUR))) * (1 - ease.in(clamp01((u * DUR - (DUR - SINK)) / SINK))),
      });
    }

    // Ripples on the moat from the hinge, one for each jerk of the chain, and from both ends when the bridge lands.
    const spread = fx.p.rippleSpread;
    fx.shape(moatRipples, {
      name: 'ripples', space: 'ground',
      pos: [L / 2, 0],
      size: [L / 2 + spread + 0.3, spread + 0.3],
      color: 'accent', color2: 'primary', color3: 'core', alpha: fall(0.93),
      p: { span: L / 2, spread, first: START + (0.45 / K) * LOW, step: LOW / K, jerks: K, land: LAND, life: 0.95, rings: 3 },
    });

    // The deck, hinged at the gatehouse. It is one shape, swung about the hinge, its top face along the hinge line.
    const deckAt = (t: number): Vec2 => {
      const a = angle(t);
      const c = along(a, L / 2);
      const th = DECK * stand(t);
      return [c[0] + th * Math.sin(a), c[1] - th * Math.cos(a)];
    };
    fx.shape(plankDeck, {
      name: 'deck',
      pos: (u) => deckAt(u * DUR),
      rot: (u) => angle(u * DUR),
      size: [L / 2 / IN, (u) => Math.max(0.001, (DECK / IN) * stand(u * DUR))],
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: fall(0.93),
      p: { planks: Math.round(fx.p.planks), seam: 0.16 },
    });

    // Two chains from the gatehouse's top down to the deck, their links sliding out as they are paid out.
    const chain = (anchor: Vec2, share: number, dim: number): void => {
      const span = (t: number): { mid: Vec2; len: number; rot: number } => {
        const tip = along(angle(t), L * share);
        const dx = tip[0] - anchor[0];
        const dy = tip[1] - anchor[1];
        return { mid: [(tip[0] + anchor[0]) / 2, (tip[1] + anchor[1]) / 2], len: Math.hypot(dx, dy), rot: Math.atan2(dy, dx) };
      };
      const len0 = span(0).len;
      fx.shape(linkChain, {
        name: 'chains',
        pos: (u) => span(u * DUR).mid,
        rot: (u) => span(u * DUR).rot,
        size: [(u) => span(u * DUR).len / 2 / IN, (u) => Math.max(0.001, (hw * dim / IN) * (0.6 + 0.4 * stand(u * DUR)))],
        color: 'accent', color2: 'core', alpha: fall(0.84),
        p: { link: pitch * dim, payout: (u) => span(u * DUR).len - len0 },
      });
    };
    chain([-0.1, TH * 0.78], 0.8, 0.8);
    chain([-0.05, TH * 0.93], 0.97, 1);

    // Rust and grit shaken off the chains at the pulley while they pay out.
    if (fx.p.rust >= 1) {
      fx.sprites({
        name: 'rust', sprite: 'shard', at: START, count: fx.p.rust * n, emit: LOW, life: [0.5, 0.9],
        from: { shape: 'line', from: [-0.2, TH * 0.92], to: [0.5, TH * 0.6] },
        dir: -QUARTER, spread: 1.6, speed: [0.3, 1.2], gravity: 5, drag: 0.6, size: [0.06, 0.1],
        rot: [0, 6.28], spin: [-4, 4], sizeOver: fall(0.5), alphaOver: fall(0.5), color: ['accent', 'secondary', 'core'],
      });
    }

    // Dust off the bank and spray off the water where the bridge comes down.
    fx.sprites({
      name: 'dust', sprite: 'puff', at: LAND, count: (6 + 2 * L) * n, emit: 0.06, life: [0.5, 0.8],
      from: { shape: 'line', from: [L - 0.3, HINGE - 0.1], to: [L + 0.5, HINGE - 0.1] },
      dir: Math.PI / 2, spread: 1.7, speed: [0.6, 1.6], drag: 2.2, size: [0.22, 0.38], sizeOver: keys([0, 0.5], [0.4, 1], [1, 1.3]),
      rot: [0, 6.28], color: ['secondary', 'primary', 'secondary'], alpha: 0.7, alphaOver: fall(0.25), glow: 0.1,
    });
    fx.sprites({
      name: 'spray', sprite: 'mote', at: LAND, count: (7 + 3 * fx.p.rippleSpread) * n, emit: 0.05, life: [0.45, 0.8],
      from: { shape: 'line', from: [-0.2, 0.05], to: [L + 0.5, 0.05] },
      dir: Math.PI / 2, spread: 1.1, speed: [2, 4.2], gravity: 9, drag: 0.4, size: [0.07, 0.12], sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });

    // The jerks of the chain and the landing.
    for (let k = 0; k < K; k += 1) fx.sound('hit', { at: START + ((k + 0.45) / K) * LOW, volume: 0.35, pitch: 0.7 });
    fx.sound('whoosh', { at: START, volume: 0.4, pitch: 0.6 });
    fx.sound('heavy', { at: LAND });
    fx.sound('pop', { at: LAND + 0.05, volume: 0.6, pitch: 0.8 });
    fx.feel({ at: LAND, shake: 0.3, hitstop: 40 });
    fx.signal('landed', LAND);
  },
});
