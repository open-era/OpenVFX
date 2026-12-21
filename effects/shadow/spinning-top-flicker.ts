import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampFloor, lampGlow, lampPool, topShadow, toyTopBody, toyTopGloss } from '../../shapes/spinning-top-flicker.ts';

type Params =
  | 'size' | 'shadowLength' | 'flicker' | 'flickers' | 'spinRate'
  | 'wobble' | 'bands' | 'dust' | 'sparks' | 'planks';

/** Two seconds: a whole number of drawings at 12 and 15 per second, so the loop closes in every stepped theme. */
const PERIOD = 2;

/** Both versions share one builder; `calm` is the reduced-motion one, where the stripes freeze and the light only breathes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, shadowLength, flicker, flickers, spinRate, wobble, bands, dust, sparks, planks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const H = size * k;
  // Top quad half-size: the profile runs 1.52 of it from tip to knob top.
  const S = H / 1.52;
  const L = shadowLength * k;
  const turns = Math.max(1, Math.round(spinRate * PERIOD));
  const beats = Math.max(1, Math.round(flickers));
  const phaseFlick = fx.rand.range(0, TAU);
  const phaseWob = fx.rand.range(0, TAU);
  const bendBase = fx.rand.range(0.05, 0.13);
  const spinBase = fx.rand.range(0, TAU);

  // The lamp's brightness 0..1 over the loop: a periodic irregular flicker of `beats` dips, seamless at the seam.
  const power = (u: number): number => {
    if (calm) return 1 - flicker * 0.12 * (0.5 + 0.5 * Math.sin(TAU * u));
    const a = TAU * beats * u + phaseFlick;
    const b = TAU * (2 * beats + 1) * u + phaseFlick * 1.7;
    const d1 = Math.pow(Math.max(0, Math.sin(a + 0.85 * Math.sin(2 * a))), 3);
    const d2 = Math.pow(Math.max(0, Math.sin(b)), 6);
    return clamp01(1 - flicker * Math.min(1, 0.72 * d1 + 0.55 * d2));
  };
  const lean = (u: number): number => {
    const Lr = (wobble * Math.PI) / 180;
    return calm ? Lr * 0.22 : Lr * (0.20 + 0.80 * Math.sin(TAU * u + phaseWob));
  };
  const spin = (u: number): number => spinBase + (calm ? 0 : TAU * turns * u);

  // Ground geometry laid out from the top's foot at the origin: floor patch, light pool, lamp glow, shadow reach.
  const Fx = 0.55 * L + 0.55 * k;
  const cx = 0.30 * L - 0.08 * k;
  const Fy = 0.30 * L + 0.30 * k;
  const lampX = -(0.36 * L + 0.36 * k);
  const lampY = 0.55 * k;
  const G = 0.48 * k + 0.08 * L;
  const poolX = -(0.26 * L + 0.20 * k);
  const Px = 0.32 * L + 0.25 * k;
  const Py = 0.28 * L + 0.16 * k;
  // The shadow quad wraps the drawn shadow tightly: a left margin for the contact patch and a right margin for the
  // penumbra past the far tip, so its square reach stays close to the shadow's own length.
  const m0 = 0.44 * k;
  const m1 = 0.24 * k;
  const Q = (L + m0 + m1) / 2;
  const Qy = 0.45 * L + 0.32 * k;
  const shadowPosX = (L + m1 - m0) / 2;
  const topPos: [number, number] = [0, 0.90 * S];

  // ---- the floorboards the top spins on
  fx.shape(lampFloor, {
    name: 'floor', space: 'ground', pos: [cx, 0], size: [Fx, Fy],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { planks: Math.max(1, Math.round(planks)), light: power, flat },
  });

  // ---- the flickering pool of lamplight spilled across the floor (soft themes add this wash; flat themes
  // already carry the lamp pool in the floor's own light bands)
  if (!flat) {
    fx.shape(lampPool, {
      name: 'lampGlow', space: 'ground', pos: [poolX, 0], size: [Px, Py],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.35,
      p: { power, grow: 1, flat },
    });
  }

  // ---- the long cast shadow of the top, stretching and softening as the light dips
  const recol = fx.recoloured('shadow');
  fx.shape(topShadow, {
    name: 'shadow', space: 'ground', pos: [shadowPosX, 0], size: [Q, Qy],
    color: recol ? 'secondary' : 'dark', color2: recol ? 'primary' : 'dark', glow: 0,
    p: {
      x0: shadowPosX,
      reach: (u: number) => L * (0.60 + 0.40 * power(u)),
      width: (u: number) => S * (0.84 + 0.26 * (1 - power(u))),
      bend: (u: number) => bendBase + (calm ? 0.01 : 0.05 * Math.sin(TAU * u + phaseWob)) + 0.10 * (1 - power(u)),
      blur: (u: number) => k * (0.032 + 0.17 * (1 - power(u))),
      strength: (u: number) => 0.60 + 0.40 * power(u),
      flat,
    },
  });

  // ---- the top itself: lit wooden body with sweeping painted bands, then its lamp glint
  fx.shape(toyTopBody, {
    name: 'top', pos: topPos, size: S,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.15,
    p: { lean, spin, bands: Math.max(1, Math.round(bands)), light: power, flat },
  });
  fx.shape(toyTopGloss, {
    name: 'top', pos: topPos, size: S,
    color: 'core', glow: 0.5,
    p: { lean, light: power, flat },
  });

  // ---- the lamp's glow entering from the left edge, and the point light that flickers with it
  fx.shape(lampGlow, {
    name: 'lampGlow', pos: [lampX, lampY], size: G,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.7,
    p: { power, flat },
  });
  fx.light({
    name: 'lampGlow', pos: [lampX, lampY], color: 'accent',
    intensity: (u: number) => (0.45 + 0.55 * power(u)) * 1.1, radius: 3.0 * k,
  });

  // ---- dust motes drifting through the lamplight, filled as a 3D volume around the beam
  if (dust > 0) {
    const drift = calm ? 0.35 : 1;
    fx.field({
      name: 'motes', sprite: 'mote', rate: dust * k,
      life: [0.5, 1],
      from: { shape: 'box', w: 2.4 * k, h: 1.5 * k, at: [0.1 * k, 0.85 * k] },
      from3d: { shape: 'box', w: 2.4 * k, h: 1.5 * k, d: 1.2 * k, at: [0.1 * k, 0.85 * k, 0] },
      speed: [0.04 * k * drift, 0.22 * k * drift], gravity: -0.08, gravityZ: 0, drag: 0.5, dragZ: 0.5,
      size: [0.045, 0.085], color: ['core', 'accent', 'primary'], alphaOver: fade(0.15, 0.45), glow: 0.9,
      flow: { strength: 0.12 * k * drift, scale: 0.8 * k, scroll: 0.5 * drift, z: 0.06 * drift },
    });
  }

  // ---- tiny sparks scraped off the boards by the spinning tip
  if (sparks > 0) {
    const kick = calm ? 0.4 : 1;
    fx.field({
      name: 'sparks', sprite: 'spark', rate: sparks * k,
      life: [0.2, 0.4],
      from: { shape: 'disc', r: 0.03 * k, at: [0, 0.02] },
      from3d: { shape: 'sphere', r: 0.03 * k, at: [0, 0.02, 0] },
      dir: Math.PI / 2, spread: 1.8,
      speed: [0.8 * k * kick, 2.2 * k * kick],
      gravity: 2.4, drag: 0.8,
      size: [0.04, 0.07], aspect: [2, 3.2], color: ['core', 'accent', 'primary'], glow: 1,
      alphaOver: fade(0.05, 0.35),
    });
  }

  // A soft wooden hum as the top spins.
  fx.sound('hum', { loop: true, volume: 0.16, pitch: 1.9 });
}

export default defineEffect({
  id: 'shadow.spinning-top-flicker',
  title: 'Spinning top flickering shadow',
  category: 'shadow',
  use: 'Place at the floor contact of a toy spinning top in a dim room: a flickering lamp breathes over the top while its long cast shadow stretches, sways and softens.',
  find: {
    en: ['spinning top shadow', 'flickering toy shadow', 'spinning toy flickering shadow', 'peg top lamplight shadow', 'candlelit spinning top'],
    zh: ['旋转陀螺闪烁的影子', '陀螺投影', '烛光下旋转的玩具', '旋转玩具的影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 1.92,
  center: [0.2, 0.2],
  extentMax: 2.65,
  kind: 'shadow',
  objects: ['top', 'floor'],
  params: {
    size: { default: 1.3, min: 0.8, max: 1.9, about: 'Height of the peg top from its tip to the knob, in units.' },
    shadowLength: { default: 1.9, min: 1.1, max: 2.7, about: 'Reach of the long cast shadow across the floor, in units.' },
    flicker: { default: 0.78, min: 0.18, max: 1, about: 'How deeply the lamplight dips as it flickers; deeper dips shorten and soften the shadow more.' },
    flickers: { default: 5, min: 2, max: 6, about: 'Flicker dips in each two-second cycle. Rounded to a whole number.' },
    spinRate: { default: 1.5, min: 0.5, max: 2.5, about: 'Turns the top makes each second, rounded to whole turns per cycle.' },
    wobble: { default: 9, min: 2, max: 16, about: "How far the top's axis leans and sways, in degrees." },
    bands: { default: 4, min: 2, max: 6, about: "Pairs of painted bands round the top's belly. Rounded to a whole number." },
    dust: { default: 14, min: 0, max: 30, about: 'Dust motes drifting through the lamplight each second; 0 for none.' },
    sparks: { default: 10, min: 0, max: 18, about: 'Sparks scraped off the floor by the spinning tip each second; 0 for none.' },
    planks: { default: 6, min: 3, max: 10, about: 'Floorboards across the lit patch of floor; more boards are narrower. Rounded to a whole number.' },
  },
  variants: {
    candlelight: {
      about: 'A warm amber candle throws a long restless shadow while the top spins slowly.',
      colors: ['#ffb347', '#7a3b2a', '#ff7b3d', '#fff1c9'],
      speed: 0.9,
      params: { flicker: 0.95, flickers: 6, wobble: 12, shadowLength: 2.2, spinRate: 1 },
    },
    midnight: {
      about: 'A cool blue night lamp casts a shorter steady shadow over a quietly turning top.',
      colors: ['#9fc4ff', '#3a3f7a', '#dfefff', '#f4fbff'],
      params: { spinRate: 2, wobble: 5, flicker: 0.5, flickers: 3, shadowLength: 1.4, size: 1.1, sparks: 3 },
    },
    toybox: {
      about: 'A bright painted toy spins fast in a lively lamp with a broad fluttering shadow and a spray of tip sparks.',
      colors: ['#ff5f8f', '#7a2b8f', '#ffe14d', '#fff8e0'],
      params: { spinRate: 2.5, wobble: 14, bands: 6, flicker: 0.68, flickers: 6, sparks: 16, dust: 22, size: 1.45 },
    },
    tiny: {
      about: 'A little top on a small patch of floor with a tight shadow and a quick gentle flicker.',
      intensity: 0.9,
      params: { size: 0.85, shadowLength: 1.2, spinRate: 2.5, flickers: 2, wobble: 4, dust: 8, sparks: 4, planks: 9 },
    },
    longShade: {
      about: 'A tall top leans far and throws a very long shadow that stretches and shrinks with the flame.',
      params: { shadowLength: 2.7, size: 1.5, wobble: 16, flicker: 1, flickers: 4, spinRate: 0.75, dust: 18, sparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
