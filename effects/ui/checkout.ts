import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { thumbnail } from '../../shapes/ui-thumbnail.ts';

export default defineEffect({
  id: 'ui.checkout',
  title: 'Add to cart flight',
  category: 'ui',
  use: 'An item flies from its grid tile into the cart icon: play it on the tile and aim it at the cart; it shrinks over the header and pops in.',
  find: {
    en: ['add to cart', 'thumbnail arc', 'item flies to basket', 'shopping cart animation', 'fly to cart', 'checkout', 'buy button', 'product thumbnail'],
    zh: ['加入购物车', '商品飞入购物车', '缩略图抛物线', '购物车动画', '结算'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 1.35,
  extent: 4,
  // At reach 12 the flight spans 12 units, and a large pop adds up to 2.6 more at its end.
  extentMax: 9,
  params: {
    arc: { default: 2.2, min: 0, max: 5, about: 'How high the flight bows over the header at its middle, in units; 0 flies straight.' },
    shrink: { default: 0.55, min: 0.2, max: 0.95, about: 'How small the tile is when it passes over the header, against its size at the grid; 0.95 hardly shrinks.' },
    dive: { default: 0.55, min: 0, max: 1, about: 'How fast it lands: 0 eases softly into the cart, 1 speeds up and dives in.' },
    flight: { default: 0.65, min: 0.3, max: 0.95, about: 'Seconds the tile takes from the grid to the cart.' },
    tile: { default: 0.7, min: 0.25, max: 0.9, about: 'Half-width of the thumbnail tile at the grid, in units.' },
    round: { default: 0.26, min: 0.05, max: 0.5, about: 'Corner roundness of the tile: 0.05 is almost square, 0.5 is nearly a disc.' },
    tilt: { default: 0.3, min: 0, max: 0.9, about: 'How far the tile sways and turns in flight, in radians; 0 for none.' },
    trail: { default: 0.22, min: 0.05, max: 0.5, about: 'Length of the streak behind the tile, as seconds of flight.' },
    streak: { default: 0.6, min: 0.2, max: 1.4, about: 'Width of the streak behind the tile, against the tile itself.' },
    motes: { default: 26, min: 0, max: 80, about: 'Motes shed per second of flight; 0 for none.' },
    pop: { default: 1, min: 0.4, max: 2, about: 'Size of the ring where it lands; 2 is twice as big.' },
    sparks: { default: 10, min: 0, max: 30, about: 'How many sparks fly off where it lands; 0 for none.' },
    reach: { default: 5, min: 3, max: 12, about: 'Distance flown along its direction when no target is given, in units.' },
  },
  variants: {
    mini: {
      about: 'A small, quick tile with a short streak, for lists where many items are added in a row.',
      params: { tile: 0.55, flight: 0.45, trail: 0.2, streak: 0.9, sparks: 12, motes: 24, pop: 1.1, arc: 1.4, shrink: 0.7 }, volume: 0.7,
    },
    lob: {
      about: 'A high, slow lob that comes down steeply into the cart, for a playful shop.',
      params: { arc: 4.4, flight: 0.9, dive: 0.9, shrink: 0.7, tilt: 0.6 },
    },
    dash: {
      about: 'A flat, fast dart with a long thin streak that slams into the cart.',
      params: { arc: 0.4, flight: 0.32, dive: 1, trail: 0.45, streak: 0.4, tilt: 0, motes: 50, shrink: 0.35 },
    },
    gold: {
      about: 'A gold-and-cream tile with a big ring and a shower of sparks, for a premium or rare purchase.',
      colors: ['#ffc83d', '#ff8a1f', '#fff1b0'], params: { sparks: 24, pop: 1.6, motes: 50, tilt: 0.45 },
    },
    quiet: {
      about: 'Just the tile and its streak, with no motes, ring or sparks, for a calm or minimal interface.',
      parts: { motes: { off: true }, ring: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) {
    const flight = fx.p.flight;
    const tile = fx.p.tile;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;

    // The path. With an aim the tile flies from where it is played to the aim; without one it crosses `reach` units
    // along +x, so previews show the whole flight. The tile waits one tenth of the flight (it lifts off its grid
    // slot), then travels; `dive` mixes a soft landing with one that speeds up into the cart.
    const from: Vec2 = fx.target ? [0, 0] : [-fx.p.reach / 2, 0];
    const to: Vec2 = fx.target ?? [fx.p.reach / 2, 0];
    const bow = fx.p.arc * 4;
    const along = (tau: number): number => {
      const t = clamp01((tau - 0.1) / 0.9);
      const soft = lerp(ease.smooth(t), ease.out(t), 0.5);
      const fast = lerp(ease.smooth(t), ease.inCubic(t), 0.6);
      return lerp(soft, fast, fx.p.dive);
    };
    const place = (age: number): Vec2 => {
      const k = along(age / flight);
      return [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + bow * k * (1 - k)];
    };
    fx.motion(place);

    // The tile's size over the flight: it swells a little as it lifts off, shrinks to `shrink` over the header and
    // then into nothing at the cart. Flat themes cut it once it is too small to be more than a speck of ink.
    const least = (pixel ? 0.14 : 0.09) / tile;
    const scale = keys([0, 1], [0.1, 1.16], [0.55, fx.p.shrink], [0.9, fx.p.shrink * 0.62], [1, 0]);
    const size = (u: number): number => {
      const s = scale(u);
      return flat && s < least ? 0 : s * tile;
    };

    // Where it leaves the grid: a quick ring around the slot, while the tile is still standing in it.
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', facing: 'upright', dur: flight * 0.11, size: tile * 1.8, color: 'accent', color2: 'primary', glow: 0,
        p: { radius: ramp(0.55, 0.9, ease.outCubic), width: ramp(0.14, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', facing: 'upright', dur: flight * 0.14, size: tile * 1.8, color: 'accent', color2: 'primary', alpha: fall(0.2), glow: 0.7,
        p: { radius: ramp(0.55, 0.9, ease.outCubic), width: ramp(0.14, 0.02) },
      });
    }

    // The streak, then the motes it sheds, then the tile on top. The tile is a shape so that it rides the path exactly
    // whatever wind or lift the game blows; only the motes are blown about.
    fx.trail({
      name: 'trail', dur: flight + fx.p.trail, length: fx.p.trail,
      width: (u) => 1.5 * Math.max(0.05, size(Math.min(u * (flight + fx.p.trail) / flight, 0.96))) * fx.p.streak,
      color: ['accent', 'secondary', 'primary'], alpha: fall(0.7), glow: 0.9,
    });
    fx.sprites({
      name: 'motes', sprite: 'mote', dur: flight, rate: fx.p.motes * fx.intensity, life: [0.2, 0.45], from: { shape: 'disc', r: tile * 0.5 },
      depth: tile * 0.9, depthOffset: p => (p.r[3] - 0.5) * 0.55 * (1 + p.u),
      speed: [0.2, 1.1], size: [0.06, 0.12], sizeOver: fall(0.2), color: ['accent', 'primary', 'secondary', 'core'], glow: 1, world: true,
    });
    // Stack upright thumbnail slices behind the front face so the flying tile reads as a solid card in 3D.
    const tileRot = (u: number) => fx.p.tilt * Math.sin(u * 4.5) * (1 - 0.4 * u);
    for (const [z, glowAmount] of [[-0.26, 0], [-0.185, 0], [-0.11, 0], [-0.035, 0], [0.04, 0.5]] as const) {
      fx.shape(thumbnail, {
        name: 'tile', facing: 'upright', pos: u => [0, 0, z * size(u)],
        dur: flight, size, rot: tileRot,
        color: 'core', color2: 'primary', color3: 'secondary', glow: glowAmount, p: { round: fx.p.round * 2 },
      });
    }

    // Landing at the cart: a ring pops, a soft light blooms and sparks fly off.
    const land = { at: flight };
    const pop = fx.p.pop;
    if (flat) {
      fx.shape(solidRing, {
        ...land, name: 'ring', facing: 'upright', dur: 0.3, size: 1.3 * pop, color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.15, 0.92, ease.outCubic), width: ramp(0.22, 0) },
      });
    } else {
      fx.shape(ring, {
        ...land, name: 'ring', facing: 'upright', dur: 0.3, size: 1.3 * pop, color: 'accent', color2: 'core', alpha: fall(0.2), glow: 0.8,
        p: { radius: ramp(0.15, 0.92, ease.outCubic), width: ramp(0.22, 0.02) },
      });
    }
    if (soft) {
      fx.shape(glow, {
        ...land, name: 'ring', facing: 'upright', pos: [0, 0, -0.06],
        dur: 0.26, size: ramp(0.6 * pop, 1.5 * pop, ease.outCubic), color: 'primary', color2: 'secondary',
        alpha: keys([0, 0.7], [1, 0]), glow: 1, p: { power: 2 },
      });
    }
    fx.sprites({
      ...land, name: 'sparks', sprite: 'spark', count: fx.p.sparks * fx.intensity, life: [0.2, 0.42], speed: [2.5 * pop, 6.5 * pop], drag: 6,
      depth: 0.8 * pop, depthOffset: p => (p.r[3] - 0.5) * 1.4 * pop * p.u,
      size: [0.06, 0.1], aspect: [2.5, 4.5], sizeOver: fall(0.3), color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
    });
    fx.sprites({
      ...land, name: 'motes', sprite: 'mote', count: 5 * fx.intensity, life: [0.3, 0.5], speed: [0.5, 1.6], drag: 3, gravity: -0.6,
      depth: 0.5 * pop, depthOffset: p => (p.r[3] - 0.5) * 0.9 * pop * p.u,
      size: [0.06, 0.1], sizeOver: bump(0.2), color: ['accent', 'primary'], glow: 1,
    });
    fx.light({ ...land, name: 'light', dur: 0.3, color: 'primary', intensity: fall(0.2), radius: 2 });

    fx.sound('whoosh', { at: 0.1 * flight, volume: 0.6 });
    fx.sound('pop', { ...land, volume: 0.8 });
    fx.signal('landed', flight);
  },
});
