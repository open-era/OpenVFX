import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sporeDust } from '../../shapes/spore-dust.ts';

type Params = 'leak' | 'sporeSize' | 'crack' | 'capSize' | 'pour' | 'drift' | 'powder' | 'motes';

/** Whole held cycle in seconds: a multiple of 1/3 s so stepped themes draw it cleanly. */
const DURATION = 3;
const RELEASE = 0.9;

// The mushroom model in cap-radius units: radius 1 is the widest rim, heights share the same unit.
// Every profile runs bottom to top for the lathe solid.
const STEM: readonly (readonly [number, number])[] = [
  [0, 0], [0.34, 0], [0.42, 0.07], [0.29, 0.2], [0.23, 0.68], [0.26, 1.02], [0.33, 1.16], [0, 1.19],
];
const COLLAR: readonly (readonly [number, number])[] = [
  [0, 0], [0.3, 0], [0.64, 0.055], [0.84, 0.135], [0.92, 0.2], [0.94, 0.26], [0.86, 0.31], [0, 0.31],
];
const CROWN: readonly (readonly [number, number])[] = [
  [0, 0], [0.8, 0], [0.9, 0.04], [0.96, 0.12], [0.98, 0.22], [0.9, 0.42], [0.7, 0.6], [0.4, 0.72], [0, 0.78],
];
const SPORE_BED: readonly (readonly [number, number])[] = [
  [0, 0], [0.34, 0], [0.4, 0.05], [0.37, 0.12], [0.24, 0.18], [0, 0.2],
];
/** Height of the cap base over the ground, in cap-radius units. */
const CAP_BASE = 1.1;
/** Distance out along the lifted side where the split opens, as a share of the cap radius. */
const SPLIT_REACH = 0.56;
/** Height of the collar's flat seat over the ground, in cap-radius units. */
const SEAT_H = CAP_BASE + 0.3;

/**
 * Shared builder for normal and reduced-motion plays. `calm` leaves the cracked cap and its leak in place while
 * slowing the pour and dropping the tumbling spin, so the steady trickle still reads without fast motion.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { leak, sporeSize, crack, capSize, pour, drift, powder, motes } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  // S: effect units per model unit; R: cap radius in effect units.
  const S = capSize * k;
  const R = 0.72 * S;
  const flat = fx.look.solid > 0;
  // The split leans toward the viewer-left; the seed turns it a little and picks the pulse phase, so two plays differ.
  const rot = fx.rand.range(0.42, 0.82);
  const pulse = fx.rand.angle();
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  // Ground-local direction of the lifted crack side: [-cos rot, -sin rot] in [right, away].
  const liftX = -cosR;
  const liftAway = -sinR;
  const mouthR = SPLIT_REACH * R;
  const mouthRight = liftX * mouthR;
  const mouthAway = liftAway * mouthR;
  // Sprites live in world [right, height, depth toward viewer]; ground away is the negated depth.
  const mouthDepth = -mouthAway;
  // The crown hinges on its low edge, held at 1.18 radii, so the lifted rim opens a real gap above the collar seat.
  const tilt = 0.14 + 0.2 * crack;
  const sinT = Math.sin(tilt);
  const crownH = 1.18 + 0.98 * sinT;
  const mouthH = (crownH + SPLIT_REACH * sinT + SEAT_H + 0.04) * 0.5 * R;
  // Ground meshes are viewed 30 degrees from above in 2D: away maps half up, height maps 0.866 up.
  const screen = (right: number, away: number, height: number): [number, number] =>
    [right, 0.5 * away + Math.sqrt(0.75) * height];
  const [mouth2x, mouth2y] = screen(mouthRight, mouthAway, mouthH);
  const crownShift = 0.12 * R;
  const bedSize = R * (0.5 + 0.45 * crack);
  const bedHeight = SEAT_H * R;

  // ---- 1. Contact mark first, so it lies on the floor beneath the prop in every view: the powder that has settled
  // beneath the leak, with loose grains scattered around it.
  const powderSize = 0.66 * S * (0.55 + 0.45 * powder);
  fx.shape(sporeDust, {
    name: 'powder', space: 'ground',
    pos: [liftX * 0.88 * R, liftAway * 0.88 * R, 0.006],
    size: (u: number) => powderSize * (1 + 0.025 * Math.sin(TAU * u + pulse)),
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: 0.88, glow: 0.04,
    p: { radius: 0.86, grains: 0.5 + 0.2 * Math.min(1, powder) },
    close: { size: keys([0, 1], [0.45, 0.8], [0.86, 0]) },
  });

  // ---- 2. The cracked mushroom, built in the world as lathe-turned solids standing on the ground.
  // Stem: a flared foot and a stout stalk.
  fx.mesh({
    name: 'mushroom', geometry: { kind: 'lathe', profile: STEM, segments: 16 },
    size: R, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.38, emissive: 0.05, fallback: 'none',
  });
  // Collar: the lower half of the cap, its rim ring and flat seat for the split.
  fx.mesh({
    name: 'mushroom', geometry: { kind: 'lathe', profile: COLLAR, segments: 20 },
    pos: [0, 0, CAP_BASE * R], size: R,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.05, fallback: 'none',
  });
  // Crown: the upper cap torn loose and tilted open on the lifted side, showing the split as a real gap in space.
  fx.mesh({
    name: 'mushroom', geometry: { kind: 'lathe', profile: CROWN, segments: 20 },
    pos: [crownShift * cosR, crownShift * sinR, crownH * R], size: R,
    rot, tilt,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.06, fallback: 'none',
  });

  // ---- 3. The split itself: a glowing bed of spore mass on the collar seat, breathing slowly, plus a soft light.
  fx.mesh({
    name: 'crack', geometry: { kind: 'lathe', profile: SPORE_BED, segments: 12 },
    pos: [mouthRight, mouthAway, bedHeight],
    size: (u: number) => bedSize * (1 + 0.05 * Math.sin(TAU * u + pulse)),
    color: 'accent', color2: 'accent', color3: 'core', rim: 0.72, emissive: 0.85, fallback: 'none',
  });
  fx.light({
    name: 'crack', color: 'core', pos: [mouthRight, mouthH + 0.02 * R, mouthDepth], radius: 1.5 * R,
    intensity: (u: number) => (0.85 + 0.25 * Math.sin(TAU * u + pulse)) * (0.65 + 0.35 * Math.min(1.6, crack)),
  });

  // ---- 4. The leak: fine spores pouring steadily out of the split, drifting down the cap and settling.
  const crackW = (0.22 + 0.18 * crack) * R;
  const pourK = pour * (calm ? 0.62 : 1);
  const pourSpread = 0.22 + 0.58 * drift;
  fx.sprites({
    name: 'spores', sprite: 'mote', rate: leak * n, life: [0.75, 1.0],
    from: { shape: 'box', w: crackW, h: 0.12 * R, at: [mouth2x, mouth2y] },
    dir: Math.PI + 0.18, spread: pourSpread,
    speed: [0.34 * pourK, 0.98 * pourK],
    gravity: 3.6, drag: 1.2,
    size: [0.55 * sporeSize, 1.15 * sporeSize],
    sizeOver: ramp(0.72, 1.15, ease.out),
    rot: [0, TAU], spin: calm ? [0, 0] : [-2.2, 2.2],
    color: ['core', 'accent', 'accent', 'primary', 'secondary'],
    alphaOver: flat ? keys([0, 0.85], [0.08, 1], [0.76, 0.9], [1, 0]) : fade(0.06, 0.45),
    glow: 0.72,
    flight: { from3d: { shape: 'sphere', at: [mouthRight, mouthH, mouthDepth], r: (0.14 + 0.12 * crack) * R }, tilt: 0, dragZ: 1.05, flowZ: 0.12 },
    wobble: { amp: 0.035 * drift * (calm ? 0.5 : 1), freq: 1.3 },
    close: { size: keys([0, 1], [0.2, 0.55], [0.36, 0]) },
  });

  // ---- 5. The plume: a few larger buoyant spores lift off the split and hang around the cap before fading.
  fx.sprites({
    name: 'spores', sprite: 'mote', rate: motes * n, life: [0.75, 1.0],
    from: { shape: 'disc', r: 0.16 * R, at: [mouth2x, mouth2y + 0.04 * R] },
    dir: Math.PI * 0.72, spread: 0.42 + 0.55 * drift,
    speed: [0.08 * drift, 0.42 * drift],
    gravity: -0.22, drag: 0.85,
    size: [0.7 * sporeSize, 1.35 * sporeSize],
    sizeOver: ramp(0.75, 1.2, ease.out),
    rot: [0, TAU], spin: calm ? [0, 0] : [-1.2, 1.2],
    color: ['core', 'accent', 'accent', 'primary'],
    alphaOver: flat ? keys([0, 0.85], [0.1, 1], [0.72, 0.9], [1, 0]) : fade(0.08, 0.45),
    glow: 0.85,
    flight: { from3d: { shape: 'sphere', at: [mouthRight, mouthH + 0.04 * R, mouthDepth], r: 0.2 * R }, tilt: 0.15, dragZ: 0.8, flowZ: 0.22 },
    wobble: { amp: 0.08 * drift * (calm ? 0.5 : 1), freq: 0.9 },
    close: { size: keys([0, 1], [0.2, 0.55], [0.36, 0]) },
  });

  // A quiet hiss of spores leaking.
  fx.sound('hiss', { loop: true, volume: 0.24, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.cracked-mushroom',
  title: 'Cracked mushroom leak',
  category: 'nature',
  use: 'Place on a cracked toadstool in a forest or cave while spores leak steadily through the open split and settle on the ground.',
  find: {
    en: ['cracked mushroom leaking spores', 'spore leak', 'cracked toadstool', 'mushroom oozing spores', 'split cap fungus', 'leaking mushroom'],
    zh: ['裂开的蘑菇漏孢子', '蘑菇裂缝漏孢子', '蘑菇渗孢子', '裂口蘑菇', '孢子泄漏'],
  },
  events: ['ambient.dust', 'debuff.poison'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  extent: 1.5,
  center: [-0.2, 0.3],
  extentMax: 2.2,
  kind: 'motes',
  objects: ['mushroom'],
  elemental: true,
  params: {
    leak: { default: 90, min: 30, max: 200, about: 'Spores leaking out of the split each second.' },
    sporeSize: { default: 0.05, min: 0.035, max: 0.085, about: 'Half-width of one spore in effect units.' },
    crack: { default: 1.15, min: 0.4, max: 1.6, about: 'How far the split cap is torn open on its lifted side.' },
    capSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of the cracked mushroom in units.' },
    pour: { default: 1, min: 0.55, max: 1.8, about: 'How fast spores pour out of the split, in units per second.' },
    drift: { default: 1, min: 0.25, max: 1.8, about: 'How widely the leaked spores scatter and drift away from the crack.' },
    powder: { default: 1, min: 0.3, max: 1.7, about: 'How large the settled powder drift on the ground grows.' },
    motes: { default: 18, min: 6, max: 48, about: 'Buoyant spores that lift off the split each second.' },
  },
  variants: {
    trickle: {
      about: 'A hairline split oozes a slow fine trickle of tiny spores over a small powder drift.',
      params: { crack: 0.45, leak: 45, sporeSize: 0.04, pour: 0.65, drift: 0.55, powder: 0.6, motes: 8 },
    },
    gush: {
      about: 'A wide torn cap gushes thick pale spores that scatter far and heap a broad drift on the ground.',
      params: { crack: 1.5, leak: 185, sporeSize: 0.072, pour: 1.6, drift: 1.5, powder: 1.5, motes: 40 },
      colors: ['#f2e2a8', '#7a5a24', '#ffd04a', '#fffbe0'],
    },
    giantToadstool: {
      about: 'A huge cracked toadstool leaks slow big spores over a wide patch while its cap nearly bursts.',
      params: { capSize: 1.28, crack: 1.3, leak: 130, sporeSize: 0.075, pour: 1.1, drift: 1.25, powder: 1.3, motes: 30 },
    },
    toxicMist: {
      about: 'Sickly green spores rise in a thick drifting mist from a barely split cap.',
      params: { crack: 0.7, leak: 100, sporeSize: 0.058, pour: 0.8, drift: 1.55, powder: 0.9, motes: 46 },
      colors: ['#86e05a', '#1f5a3a', '#d8ff5a', '#f4ffe0'],
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
