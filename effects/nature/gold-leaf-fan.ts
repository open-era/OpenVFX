import { clamp01, defineEffect, ease, fade, fall as fallCurve, ramp, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Particle, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { goldLeaf } from '../../shapes/gold-leaf.ts';

type Params = 'leaves' | 'heroLeaves' | 'leafSize' | 'fan' | 'elevation' | 'speed' | 'tumble' | 'fall' | 'glints';

/** Seconds the whole gesture runs, so the last hero leaf finishes shrinking at the end. */
const DURATION = 1.9;
/** Planar air drag on every leaf, matching the sprite cloud and the hero leaf paths. */
const DRAG = 2.25;
/** Depth drag of the fan, so the leaves open into space around the fingertips without scattering flat. */
const DRAG_Z = 4.0;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { leaves, heroLeaves, leafSize, fan, elevation, speed, tumble, fall, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.62 : 1;
  const tumbleK = tumble * (calm ? 0.32 : 1);
  const flutterK = calm ? 0.35 : 1;
  // A pointed petal mark reads as a leaf in every theme; soft styles stretch it further into a glowing blade.
  const leafMark: MarkShape = 'petal';
  const leafAspect: readonly [number, number] = soft ? [1.75, 2.35] : [1.25, 1.65];
  const leafGlow = soft ? 0.22 : 0.08;
  const dustGlow = soft ? 0.65 : 0.16;
  const wind = fx.look.wind;
  const liftY = fx.look.lift - fall * fx.look.gravity;

  // 1. leaves: the fluttering cloud of leaves fanning out from the fingertips. The birth is a small disc in the
  //    planar projection and a sphere in the floor view, so the fan has thickness front to back.
  fx.sprites({
    name: 'leaves',
    sprite: leafMark,
    count: Math.max(1, Math.round(leaves * fx.intensity)),
    at: 0,
    emit: 0.16,
    life: [1.0, 1.55],
    from: { shape: 'disc', at: [0.06, 0], r: 0.09 },
    flight: { from3d: { shape: 'sphere', at: [0.06, 0, 0.04], r: 0.1 }, tilt: -0.05, dragZ: DRAG_Z },
    dir: elevation,
    spread: fan,
    speed: [speed * 0.78 * calmK, speed * 1.04 * calmK],
    gravity: fall * (calm ? 0.8 : 1),
    drag: DRAG,
    wobble: { amp: (0.09 + 0.05 * tumble) * (calm ? 0.4 : 1), freq: 1.4 },
    rot: [0, TAU],
    spin: [-3.2 * tumbleK, 3.2 * tumbleK],
    size: [0.05 * leafSize * k, 0.095 * leafSize * k],
    aspect: leafAspect,
    color: ['gold', 'gold', 'gold', 'secondary'],
    alpha: flat ? 1 : 0.95,
    alphaOver: fade(0.06, 0.3),
    glow: leafGlow,
    each: (p: Particle) => {
      // Leaves turn face-to-edge as they tumble, narrowing and thinning between a broad blade and a sliver.
      const face = tumbleK <= 0 ? 0.85 : 0.42 + 0.58 * Math.abs(Math.cos(p.age * (2.3 + 1.5 * p.r[1]) * tumbleK + p.r[2] * TAU));
      p.aspect *= 0.5 + 0.5 * face;
      p.size *= 0.62 + 0.38 * face;
    },
  });

  // 2. arc: the sweeping fan of light the hand draws as it casts, a ribbon curving through the fan and lifted
  //    off the plane in the floor view by a depth bulge along its middle.
  const arcR = 0.24 * speed + 0.15;
  const arcSpan = fan * 0.94;
  const arcOpen = (u: number) => 0.3 + 0.7 * ease.outCubic(clamp01(u / 0.72));
  const arcReach = (u: number) => arcR * (0.32 + 0.78 * ease.outCubic(clamp01(u / 0.85)));
  fx.ribbon({
    name: 'arc',
    at: 0.01,
    dur: 1.05,
    segments: 36,
    path: (s, u) => {
      const ang = elevation + (s - 0.5) * arcSpan * arcOpen(u);
      const rad = arcReach(u);
      return [0.06 + Math.cos(ang) * rad, Math.sin(ang) * rad, 0.42 * Math.sin(Math.PI * s) * (0.25 + 0.75 * u)];
    },
    head: (u) => clamp01(u * 1.75),
    tail: (u) => clamp01((u - 0.3) * 1.65),
    width: (u) => (0.16 + 0.08 * fx.look.edge) * Math.sin(Math.PI * clamp01(u)) ** 0.55,
    taper: (s) => Math.sin(Math.PI * s) ** 0.6,
    color: ['gold', 'gold', 'accent', 'gold'],
    glow: soft ? 0.42 : 0.1,
  });

  // 3. leaves: the large veined golden leaves that lead the fan. Each rides its own path in space, with the same
  //    drag and forces as the cloud, and turns and curls as it flies.
  const heroN = Math.max(2, Math.round(heroLeaves));
  for (let i = 0; i < heroN; i += 1) {
    const frac = heroN === 1 ? 0.5 : (i + 0.5) / heroN;
    const a = elevation + (frac - 0.5) * fan * 0.9 + fx.rand.range(-0.04, 0.04) * fan;
    const b = fx.rand.range(-0.58, 0.58);
    const v = speed * fx.rand.range(0.84, 1.08) * calmK;
    const at0 = 0.01 + i * 0.02 + fx.rand.range(0, 0.02);
    const dur0 = DURATION - at0 - 0.04;
    const size0 = 0.33 * leafSize * fx.rand.range(0.85, 1.15) * k;
    const curl = fx.rand.range(-0.26, 0.26);
    const rot0 = a + fx.rand.range(-0.4, 0.4);
    const spinRate = fx.rand.range(-1.1, 1.1) * tumbleK;
    const flipRate = (2.8 + 1.6 * fx.rand.next()) * tumbleK;
    const flipPhase = fx.rand.range(0, TAU);
    const phase = fx.rand.range(0, TAU);
    const flutter = 0.1 * flutterK;
    const vx = v * Math.cos(a) * Math.cos(b);
    const vy = v * Math.sin(a) * Math.cos(b);
    const vz = v * Math.sin(b);
    const pos = (u: number): Vec3 => {
      const age = u * dur0;
      const d = (1 - Math.exp(-DRAG * age)) / DRAG;
      const gT = (age - d) / DRAG;
      const dz = (1 - Math.exp(-DRAG_Z * age)) / DRAG_Z;
      const enter = Math.min(1, age * 2.2);
      const swayX = flutter * 0.6 * Math.sin(age * 2.7 + phase) * enter;
      const swayY = flutter * Math.sin(age * 3.3 + phase * 1.3) * enter;
      return [0.06 + vx * d + wind * gT + swayX, vy * d + liftY * gT + swayY, vz * dz];
    };
    const grow = (u: number) => Math.min(1, 0.32 + 6.5 * u);
    const shrink = (u: number) => clamp01((1 - u) / 0.16) ** 0.6;
    fx.shape(goldLeaf, {
      name: 'leaves',
      at: at0,
      dur: dur0,
      color: 'gold',
      color2: 'secondary',
      color3: 'accent',
      size: (u) => size0 * grow(u) * shrink(u),
      alpha: (u) => Math.min(1, (1 - u) / 0.12),
      pos,
      rot: (u) => rot0 + spinRate * u * dur0 + 0.42 * tumbleK * Math.sin(u * dur0 * 2.9 + phase),
      p: {
        curl,
        roll: tumbleK <= 0.001 ? () => 0.88 : (u: number) => 0.3 + 0.7 * Math.abs(Math.cos(u * dur0 * flipRate + flipPhase)),
        vein: 1,
      },
      glow: soft ? 0.3 : 0.06,
    });
  }

  // 4. flare: the hot golden spark at the fingertips where the leaves are released.
  fx.shape(burst, {
    name: 'flare',
    at: 0,
    dur: 0.24,
    size: ramp(0.26 * k, 0.72 * k, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'gold',
    color2: 'core',
    color3: 'accent',
    alpha: fallCurve(0.35),
    glow: 0.9,
    p: { spikes: 7, sharp: 2.4, inner: 0.24, jitter: 0.5 },
  });
  // Flat styles have no see-through glow, so there the burst alone carries the fingertips.
  if (!flat) {
    fx.shape(glow, {
      name: 'flare',
      at: 0,
      dur: 0.46,
      size: ramp(0.28 * k, 1.0 * k, ease.outCubic),
      pos: [0.06, 0.02],
      color: 'gold',
      color2: 'core',
      alpha: fallCurve(0.25),
      glow: 1,
      p: { radius: 0.95, power: 2.2 },
    });
  }

  // 5. dust: sparkling gold motes thrown with the leaves and twinkling out around the fan.
  fx.sprites({
    name: 'dust',
    sprite: 'mote',
    count: Math.max(1, Math.round(glints * fx.intensity)),
    at: 0.02,
    emit: 0.3,
    life: [0.55, 1.1],
    from: { shape: 'disc', at: [0.06, 0], r: 0.1 },
    flight: { from3d: { shape: 'sphere', at: [0.06, 0, 0.04], r: 0.12 }, tilt: 0.06, dragZ: 2.6 },
    dir: elevation,
    spread: fan * 1.06,
    speed: [speed * 0.45 * calmK, speed * 0.85 * calmK],
    gravity: fall * 0.45,
    drag: 2.6,
    wobble: { amp: 0.05 * flutterK, freq: 2.2 },
    size: [0.04 * k, 0.08 * k],
    color: ['gold', 'accent', 'gold'],
    alpha: flat ? 1 : 0.92,
    alphaOver: fade(0.12, 0.4),
    glow: dustGlow,
    each: (p: Particle) => {
      const tw = 0.72 + 0.28 * Math.sin(p.age * (13 + 9 * p.r[1]) + p.r[2] * TAU);
      p.size *= tw;
    },
  });

  fx.sound('whoosh', { at: 0.02, pitch: 1.16, volume: 0.5 });
  fx.sound('sparkle', { at: 0.06, pitch: 1.08, volume: 0.55 });
  fx.sound('sparkle', { at: 0.24, pitch: 1.32, volume: 0.3 });
  fx.feel({ shake: 0.08 });
}

export default defineEffect({
  id: 'nature.gold-leaf-fan',
  title: 'Gold leaves fan from fingertips',
  category: 'nature',
  use: 'Play at a caster\'s fingertips when a hand flicks a fan of golden leaves outward, as a nature spell, a luck charm or a flourish.',
  find: {
    en: ['gold leaves fan from fingertips', 'golden leaves from fingers', 'gold leaf fan spell', 'leaf fan out', 'fingertip gold leaves'],
    zh: ['指尖扇出金叶', '金叶从指尖散开', '手指扇出金叶', '金叶扇形', '金色树叶'],
  },
  events: ['spell.cast'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.9,
  center: [1.0, -0.15],
  kind: 'spray',
  objects: [],
  params: {
    leaves: { default: 32, min: 14, max: 46, about: 'How many small golden leaves flutter in the fan.' },
    heroLeaves: { default: 7, min: 4, max: 8, about: 'How many large veined golden leaves lead the fan.' },
    leafSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of each leaf relative to the default.' },
    fan: { default: 1.35, min: 0.6, max: 2.1, about: 'Opening angle of the fan in radians.' },
    elevation: { default: 0.28, min: -0.25, max: 0.65, about: 'Angle of the fan centre above the fingertips, in radians.' },
    speed: { default: 5.6, min: 3.2, max: 7.2, about: 'Launch speed of the leaves in units per second.' },
    tumble: { default: 1, min: 0, max: 2.2, about: 'How fast the leaves spin and flip; 0 holds them flat.' },
    fall: { default: 1.7, min: 0.6, max: 2.4, about: 'Downward pull on the leaves in units per second squared.' },
    glints: { default: 30, min: 8, max: 56, about: 'How many golden dust motes sparkle around the fan.' },
  },
  variants: {
    petalFlurry: {
      about: 'Pink blossom petals instead of golden leaves, in a wider, tumbling fan with many sparkles.',
      colors: ['#ff9ec4', '#c74b7a', '#fff0f6', '#ffffff'],
      params: { leaves: 34, fan: 1.55, tumble: 1.4, glints: 42, leafSize: 0.9 },
    },
    gildedGale: {
      about: 'A dense, fast, wide gale of bright golden leaves and thick sparkles.',
      colors: ['#ffd23f', '#c97a00', '#fff3b0', '#fffbe6'],
      params: { leaves: 42, heroLeaves: 8, speed: 7.0, fan: 2.0, glints: 54, tumble: 1.6 },
    },
    tinyFlick: {
      about: 'A small, quick flick of a few deep-amber leaves close to the fingers, without the sweeping arc.',
      colors: ['#e08a10', '#8f4306', '#ffd76a', '#fff3cf'],
      params: { leaves: 20, heroLeaves: 5, leafSize: 0.9, fan: 1.05, speed: 4.4, glints: 18 },
      parts: { arc: { off: true } },
    },
    autumnDrift: {
      about: 'Amber autumn leaves that hang in a broad fan and drift slowly down.',
      colors: ['#ff9b2f', '#b4440f', '#ffd37a', '#fff1cf'],
      params: { speed: 4.3, fall: 2.3, fan: 1.7, leaves: 32, tumble: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
