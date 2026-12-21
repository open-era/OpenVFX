import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { bootShadow, tileFloor, tileRipple } from '../../shapes/shoe-shadow-jumps-on-tile.ts';

type Params =
  | 'tile'
  | 'leap'
  | 'jumpHeight'
  | 'shoeSize'
  | 'softness'
  | 'seam'
  | 'roundness'
  | 'bevel'
  | 'jolt'
  | 'airTime'
  | 'rippleReach'
  | 'dust';

// 1.4 s: the crouch ends at 0.2 s, the hop takes 0.36 to 0.72 s, and the last 0.26 s clears the floor, the
// ripples and the dust so nothing is left when the play ends.
const DURATION = 1.4;
const LAUNCH = 0.2;

/** Smoothstep 0..1 over t. */
const smooth = (t: number): number => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};

/** Shared builder for the normal play and the calm reduced-motion one. */
function buildShoe(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // Cast shadow body: theme shadow role in flat themes, deep secondary in soft ones, or the game's own colours
  // whenever it recoloured the play or the shadow part.
  const shade: Role = fx.recoloured() || fx.recoloured('shoeShadow', true) ? 'secondary' : flat ? 'dark' : 'secondary';

  const tileW = p.tile * (0.92 + 0.08 * k);
  const floorHalf = 1.5 * tileW;
  const shoe = 0.68 * tileW * p.shoeSize * (0.92 + 0.08 * k);
  const jumpDist = p.leap * tileW;
  const airT = Math.max(0.12, p.airTime);
  const landT = LAUNCH + airT;
  const landU = landT / DURATION;
  const launchU = LAUNCH / DURATION;
  const jh = p.jumpHeight * (calm ? 0.16 : 1);
  const endStart = DURATION - 0.3;
  const endU = endStart / DURATION;
  const tailSpan = 0.19 / DURATION;
  const calmK = calm ? 0.32 : 1;

  // Seed picks small per-play offsets so two plays never draw the exact same frames: a slight toe tilt, a
  // breathing of the landing squash and a slight landing yaw.
  const seedRoll = fx.rand.range(-0.035, 0.035);
  const seedSquash = fx.rand.range(0.92, 1.08);
  const seedDust = fx.rand.range(-0.04, 0.04);

  // ---- timing curves
  const flight = (u: number): number => clamp01((u - launchU) / Math.max(1e-3, landU - launchU));
  const air = (u: number): number => {
    const f = flight(u);
    return 4 * f * (1 - f);
  };
  const settle = (u: number): number => {
    const d = (u - landU) / 0.16;
    if (d <= 0 || d >= 1) return 0;
    return 4 * d * (1 - d) * 0.14 * calmK;
  };
  const hopLift = (u: number): number => air(u) * jh + settle(u);
  const crouch = (u: number): number => {
    const c = smooth(u / 0.12) * (1 - smooth((u - 0.135) / 0.055));
    return c * calmK;
  };
  const impact = (u: number): number => {
    const d = u - landU;
    if (d < 0) return 0;
    const v = 1 - smooth(d / 0.085);
    const d2 = u - (landU + 0.11);
    const v2 = d2 > 0 ? 0.3 * (1 - smooth(d2 / 0.07)) : 0;
    return (v + v2) * seedSquash * calmK;
  };
  // Shadow horizontal travel: held on the takeoff tile until launch, then across the seam to the landing tile.
  const shadowX = (u: number): number => {
    const f = flight(u);
    const back = -0.045 * tileW * crouch(u);
    return lerp(-jumpDist, 0, f) + back;
  };
  const lean = (u: number): number => calmK * (-0.1 * crouch(u) + 0.11 * Math.sin(Math.PI * flight(u)) + 0.06 * impact(u)) + seedRoll;

  // Shadow scale: lifts shrink it, takeoff stretches it along the leap, impact flattens and widens it.
  const shrink = (u: number): number => 1 - 0.26 * Math.min(1.35, hopLift(u));
  const stretchU = (u: number): number => Math.sin(Math.PI * flight(u)) * p.jumpHeight * calmK;
  const sx = (u: number): number => shoe * shrink(u) * (1 - 0.07 * crouch(u) + 0.17 * impact(u) + 0.06 * stretchU(u));
  const sy = (u: number): number => shoe * shrink(u) * (1 - 0.1 * crouch(u) - 0.24 * impact(u) - 0.03 * stretchU(u));

  // Final fade of everything standing, over the last 0.2 s.
  const tail = (u: number): number => 1 - smooth((u - endU) / tailSpan);

  // ---- 1. The tiled floor the shoe shadow lands on: pressed on the landing tile, lightly sprung on the takeoff.
  fx.shape(tileFloor, {
    name: 'tile',
    space: 'ground',
    size: (u) => floorHalf * (flat ? tail(u) : 1),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : tail,
    glow: soft ? 0.06 : 0,
    p: {
      seam: p.seam,
      round: p.roundness,
      bevel: p.bevel,
      tone: 1,
      jolt: (u) => Math.min(1, impact(u) * p.jolt),
      take: crouch,
      jx: 0,
      jy: 0,
      tx: -p.leap / 1.5,
      ty: 0,
    },
  });

  // ---- 2. The cast boot shadow: crouches on the takeoff tile, leaps across the seam and slams down on the
  // landing tile. Ground layer, so the whole hop lies on the floor in the world's perspective.
  fx.shape(bootShadow, {
    name: 'shoeShadow',
    space: 'ground',
    pos: (u): [number, number] => [shadowX(u), 0],
    size: [(u) => sx(u) * (flat ? tail(u) : 1), (u) => sy(u) * (flat ? tail(u) : 1)],
    rot: lean,
    color: shade,
    color2: 'accent',
    color3: 'primary',
    alpha: (u) => (flat ? 1 : tail(u)),
    glow: soft ? 0.06 : 0,
    p: {
      lift: (u) => Math.min(1.3, hopLift(u)),
      squash: (u) => Math.min(1, impact(u)),
      crouch,
      soft: p.softness,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Ripple rings on the floor: a quick small ring as the boot leaves, a wider ring and echo where it lands.
  const ringHalf = 0.92 * tileW * p.rippleReach;
  const ringAlpha = keys([0, 0], [0.07, 1], [0.72, 0.8], [1, 0]);
  fx.shape(tileRipple, {
    name: 'impactRing',
    space: 'ground',
    at: Math.max(0, LAUNCH - 0.04),
    dur: 0.22,
    size: ringHalf * 0.42,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.22 : 0,
    alpha: ringAlpha,
    p: {
      radius: (u) => 0.2 + 0.58 * ease.outCubic(u),
      width: (u) => 0.062 * Math.sin(Math.PI * Math.min(1, u / 0.86)) + 0.006,
      round: 0.46,
      bloom: 0.6,
    },
  });
  fx.shape(tileRipple, {
    name: 'impactRing',
    space: 'ground',
    at: landT,
    dur: 0.34,
    size: ringHalf * 0.98,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.28 : 0,
    alpha: ringAlpha,
    p: {
      radius: (u) => 0.24 + 0.68 * ease.outCubic(u),
      width: (u) => 0.1 * Math.sin(Math.PI * Math.min(1, u / 0.86)) + 0.007,
      round: 0.46,
      bloom: 0.7,
    },
  });
  fx.shape(tileRipple, {
    name: 'impactRing',
    space: 'ground',
    at: landT + 0.06,
    dur: 0.28,
    size: ringHalf * 0.78,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.32 : 0,
    alpha: keys([0, 0], [0.08, 0.8], [0.7, 0.5], [1, 0]),
    p: {
      radius: (u) => 0.2 + 0.62 * ease.outCubic(u),
      width: (u) => 0.065 * Math.sin(Math.PI * Math.min(1, u / 0.86)) + 0.005,
      round: 0.5,
      bloom: 0.6,
    },
  });

  // ---- 4. Dust puffs kicked up off the floor: a scuff as the boot pushes off and a spray as it lands, thrown
  // up in 3D off the ground plane and settling back onto the tiles.
  const dustN = Math.max(0, Math.round(p.dust));
  if (dustN > 0) {
    const scuffN = Math.max(1, Math.round(dustN * 0.4 * fx.intensity));
    const landN = Math.max(1, Math.round(dustN * fx.intensity));
    fx.field({
      name: 'dust',
      sprite: 'puff',
      at: LAUNCH,
      count: scuffN,
      life: [0.16, 0.28],
      size: [0.05, 0.1],
      sizeOver: keys([0, 0.5], [0.3, 1], [1, 0.35]),
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.7], [1, 0]),
      from3d: { shape: 'box', at: [-jumpDist + 0.32 * tileW, 0, 0.03], w: tileW * 0.34, h: tileW * 0.26, d: 0.045 },
      from: { shape: 'box', w: tileW * 0.34, h: tileW * 0.26, at: [-jumpDist + 0.32 * tileW, 0] },
      tilt: 0.6,
      speed: calm ? [0.25, 0.7] : [0.4, 1.1],
      gravity: 1.4,
      gravityZ: -2.4,
      drag: 2.6,
      dragZ: 1.5,
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.28 : 0,
    });
    fx.field({
      name: 'dust',
      sprite: 'puff',
      at: landT,
      count: landN,
      life: [0.22, 0.38],
      size: [0.065, 0.15],
      sizeOver: keys([0, 0.5], [0.35, 1], [1, 0.35]),
      alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.75], [1, 0]),
      from3d: { shape: 'box', at: [seedDust * tileW, 0, 0.03], w: tileW * 0.5, h: tileW * 0.36, d: 0.05 },
      from: { shape: 'box', w: tileW * 0.5, h: tileW * 0.36, at: [seedDust * tileW, 0] },
      tilt: 0.72,
      speed: calm ? [0.32, 0.9] : [0.65, 1.9],
      gravity: 1.6,
      gravityZ: -2.8,
      drag: 2.6,
      dragZ: 1.6,
      color: ['accent', 'core', 'primary'],
      glow: soft ? 0.32 : 0,
    });
  }

  fx.sound('whoosh', { at: LAUNCH, volume: 0.2, pitch: 1.25 });
  fx.sound('step', { at: landT, volume: 0.42, pitch: 0.94 });
  fx.feel({ at: landT, shake: 0.08 });
}

export default defineEffect({
  id: 'shadow.shoe-shadow-jumps-on-tile',
  title: 'Shoe shadow jumps on tile',
  category: 'shadow',
  use: 'Place on a tiled floor where a character is about to hop, so the boot shadow crouches, leaps across the tile seam and slams down on the landing tile.',
  find: {
    en: ['shoe shadow jumps on tile', 'boot shadow hopping across floor tiles', 'jumping shadow on tile floor', 'shadow leap over tile seam', 'hopping shoe shadow'],
    zh: ['鞋影在瓷砖上跳', '靴子影子跳过地砖', '瓷砖上的跳跃影子', '地砖上的鞋影弹跳'],
  },
  events: ['jump', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.85,
  kind: 'shadow',
  objects: ['tile'],
  params: {
    tile: { default: 1.12, min: 0.78, max: 1.5, about: 'Width of one square floor tile in effect units.' },
    leap: { default: 1, min: 0.55, max: 1.2, about: 'Distance of the hop in tile widths.' },
    jumpHeight: { default: 1, min: 0.35, max: 1.5, about: 'How high the boot shadow lifts off the floor at the top of the hop.' },
    shoeSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the boot shadow relative to a tile.' },
    softness: { default: 0.55, min: 0.15, max: 1, about: 'Softness of the cast shadow edge from crisp to wide and feathered.' },
    seam: { default: 0.055, min: 0.02, max: 0.12, about: 'Width of the grout seam between the floor tiles.' },
    roundness: { default: 0.16, min: 0.02, max: 0.36, about: 'Roundness of the corners of each floor tile.' },
    bevel: { default: 0.65, min: 0, max: 1, about: 'Strength of the tile bevel and top-left glint; 0 for flat plain tiles.' },
    jolt: { default: 0.7, min: 0, max: 1, about: 'How hard the landing tile presses in and flashes; 0 leaves the tiles unshaken.' },
    airTime: { default: 0.54, min: 0.36, max: 0.72, about: 'Seconds the boot shadow is in the air between launch and landing.' },
    rippleReach: { default: 1, min: 0.55, max: 1.35, about: 'How far the landing ripple ring spreads across the tiles.' },
    dust: { default: 10, min: 0, max: 20, about: 'Dust puffs kicked up by the hop; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A big heavy boot slams down slowly, pressing the tile deep with a wide ripple and thick dust.',
      speed: 0.85,
      params: { tile: 1.2, jumpHeight: 1.1, shoeSize: 1.3, softness: 0.85, airTime: 0.68, jolt: 1, dust: 18, leap: 0.85 },
    },
    quickTap: {
      about: 'A small light shadow takes a quick short hop with a crisp edge, a faint tap and no dust.',
      speed: 1.15,
      params: { tile: 0.95, leap: 0.6, jumpHeight: 0.55, shoeSize: 0.8, softness: 0.25, airTime: 0.4, jolt: 0.45, dust: 0 },
    },
    longLeap: {
      about: 'A big shadow springs high across a long leap, landing with a bright wide ring and a spray of dust.',
      params: { tile: 1.1, leap: 1.2, jumpHeight: 1.35, shoeSize: 1.15, softness: 0.7, airTime: 0.64, rippleReach: 1.25, dust: 13 },
    },
    moonlit: {
      about: 'A cool sharp shadow slides across cool blue tiles with only a few drifting puffs under a pale light.',
      colors: ['#9fb8ff', '#4c5fa8', '#e6f0ff'],
      params: { softness: 0.3, shoeSize: 0.9, jumpHeight: 0.7, airTime: 0.58, dust: 3, bevel: 0.9 },
    },
  },
  build(fx) {
    buildShoe(fx, false);
  },
  reduced(fx) {
    buildShoe(fx, true);
  },
});
