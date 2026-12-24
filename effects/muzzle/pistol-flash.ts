import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { muzzleStar } from '../../shapes/muzzle-star.ts';

type Param = 'size' | 'petals' | 'reach' | 'brake' | 'flashTime' | 'sparks' | 'smoke' | 'smokeRing';

const ROOM = 1.25;

/**
 * Shared builder for both normal and reduced-motion versions.
 * `calm` softens flash glare and omits camera recoil while keeping the crisp muzzle star, smoke and gunshot sound.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.size * Math.sqrt(fx.intensity);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  // Each stepped drawing samples the middle of its frame. Start the decay
  // from that first drawing so even the shortest star gets a visible pose.
  const sample = fx.look.theme.fps > 0 ? 0.5 / fx.look.theme.fps : 0;
  const fDur = fx.p.flashTime + sample;
  const firstPose = Math.max(0.22, sample / fDur);
  const reach = fx.p.reach;

  // Deterministic per-play roll for muzzle-brake side petals: 0 never, 0.5 half of seeds, 1 always.
  const showBrake = fx.p.brake === 1 ? 1 : fx.p.brake === 0 ? 0 : fx.rand.next() < fx.p.brake ? 1 : 0;

  // ---- 1. Brief blazing star flash at barrel tip (0.00..flashTime, ~0.05..0.072 s).
  // Stays full size across frames 0-2 (and stepped frame 0 in toon/pixel) then snaps cleanly shut.
  const flashQuad = 1.08 * S * reach;
  const flashPosX = 0.44 * flashQuad;
  const originUvX = -flashPosX / Math.max(flashQuad, 0.01);
  fx.shape(muzzleStar, {
    name: 'flash', dur: fDur,
    pos: [flashPosX, 0],
    size: [flashQuad, 1.08 * S * Math.sqrt(reach)],
    color: 'primary', color2: fx.recoloured('flash') ? 'accent' : 'core', color3: fx.recoloured('flash') ? 'secondary' : 'accent',
    glow: calm ? 0.72 : 1,
    alpha: soft
      ? keys([0, calm ? 0.85 : 1], [Math.max(0.62, firstPose), calm ? 0.78 : 0.95], [1, 0])
      : keys([0, 1], [Math.max(0.82, firstPose), 1], [Math.max(0.85, firstPose + 0.02), 0]),
    p: {
      originX: originUvX,
      petals: Math.round(fx.p.petals),
      reach: 1.28,
      scale: keys([0, 0.95], [firstPose, 1], [Math.max(0.68, firstPose + 0.02), 0.9], [1, 0]),
      brake: showBrake,
      bloom: calm ? 0.62 : 1,
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash', dur: fDur * 1.15,
      pos: [0.22 * S * reach, 0],
      size: ramp(0.75 * S, 1.18 * S * Math.sqrt(reach), ease.outExpo),
      color: 'primary', color2: fx.recoloured('flash') ? 'accent' : 'core',
      alpha: keys([0, calm ? 0.55 : 0.86], [0.45, calm ? 0.4 : 0.62], [1, 0]),
      glow: calm ? 0.72 : 1, p: { power: 1.85 },
    });
  }

  // ---- 2. Hot powder sparks spitting swiftly forward out of the muzzle (0.045..0.25 s).
  // Starts right after stepped frame 0 (toon 0.033 s, pixel 0.042 s) so spark ink never clutters the flash core.
  if (fx.p.sparks > 0) {
    const sparkTop = (calm ? 6.8 : 11.5) * (0.55 + 0.45 * S);
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.045, count: fx.p.sparks * fx.intensity, emit: 0.025,
      life: [0.1, 0.2],
      from: { shape: 'point', at: [0.28 * S, 0] },
      dir: 0, spread: 0.62,
      speed: [sparkTop * 0.45, sparkTop], drag: 5.2, gravity: 5.5 * S,
      size: [0.045 * Math.sqrt(S), 0.078 * Math.sqrt(S)],
      aspect: [2.6, 5.0], rot: 'velocity',
      sizeOver: keys([0, 1], [0.68, 0.74], [1, 0]),
      alphaOver: fall(0.5),
      color: ['core', 'primary', 'accent'], glow: 1,
    });
  }

  // ---- 3. A little ring of smoke puffing forward from the barrel (0.04..0.34 s).
  // Foreshortened horizontally so it reads as a small smoke ring projected perpendicular to the barrel axis.
  const sr = fx.p.smokeRing * S;
  const ringQuad = 0.62 * sr * ROOM;
  const baseRingW = 0.28 / ROOM;
  fx.shape(ring, {
    name: 'smokeRing', at: 0.045, dur: 0.3,
    pos: (u) => [(0.2 + 0.72 * ease.outCubic(u)) * S, 0.14 * S * u],
    size: [ringQuad * 0.48, ringQuad],
    color: 'secondary', color2: 'primary',
    glow: soft ? 0.42 : 0.08,
    alpha: soft
      ? keys([0, 0], [0.15, 0.62], [0.55, 0.42], [1, 0])
      : keys([0, 0], [0.08, 0.85], [0.68, 0.8], [0.72, 0]),
    p: {
      radius: ramp(0.26 / ROOM, 0.88 / ROOM, ease.outCubic),
      width: soft
        ? keys([0, baseRingW], [0.45, baseRingW * 0.68], [1, 0])
        : keys([0, 0.22], [0.68, 0.16], [0.72, 0]),
      bloom: 0.48,
    },
  });

  // ---- 4. Thin wisp of smoke curling and drifting gently upward from the barrel tip, fading by 0.4 s.
  if (fx.p.smoke > 0) {
    // Delicate curling smoke ribbon rising smoothly from the muzzle tip.
    const ash = fx.recoloured('wisp') ? 'accent' : 'dark';
    const wispAmp = fx.rand.sign() * 0.15 * S;
    const wispPhase = fx.rand.angle();
    const wispHeight = (0.9 + 0.03 * fx.p.smoke) * S;
    const wispThick = (0.08 + 0.004 * fx.p.smoke) * S;
    fx.ribbon({
      name: 'wisp', at: 0.05, dur: 0.34,
      path: (s, u) => [
        0.12 * S + 0.22 * S * s + wispAmp * Math.sin(s * 5.0 + u * 3.2 + wispPhase) * s,
        (0.06 + wispHeight * s * (0.35 + 0.65 * ease.outCubic(u))) * (0.85 + 0.15 * u),
      ],
      head: ramp(0.15, 1, ease.outCubic),
      tail: keys([0, 0], [0.3, 0], [0.94, 1]),
      width: keys([0, wispThick * 0.65], [0.28, wispThick], [0.72, wispThick * 0.72], [0.94, 0]),
      taper: (s) => Math.sin(s * Math.PI) * 0.9 + 0.1,
      color: ['primary', 'secondary', ash],
      alpha: soft ? keys([0, 0], [0.18, 0.6], [0.65, 0.36], [1, 0]) : keys([0, 0.85], [0.76, 0.8], [0.92, 0]),
      glow: soft ? 0.3 : 0.05,
      segments: 16,
    });

    // Small wisps of barrel smoke rising gracefully via real buoyancy (negative gravity) so gravity: 0 and wind work.
    const puffScale = Math.sqrt(S) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'wisp', sprite: 'puff', at: 0.05, count: fx.p.smoke * fx.intensity, emit: 0.15,
      life: [0.17, 0.25],
      from: { shape: 'box', w: 0.2 * S, h: 0.12 * S, at: [0.16 * S, 0.1 * S] },
      dir: Math.PI / 2, spread: 0.45,
      speed: [1.2 * S, 2.4 * S], drag: 1.6, gravity: -4.6 * S,
      wobble: calm ? undefined : { amp: 0.12 * S, freq: 2.6 },
      size: [0.105 * puffScale, 0.175 * puffScale],
      sizeOver: keys([0, 0.35], [0.24, 1], [0.72, 1.15], [1, 0]),
      rot: [0, 6.28], spin: [-1.4, 1.4],
      alpha: soft ? 0.66 : 0.84,
      alphaOver: fade(0.1, 0.45),
      color: ['secondary', 'secondary', ash],
      glow: soft ? 0.26 : 0.05,
    });
  }

  // ---- 5. Short muzzle light, light recoil, and gunshot crack.
  fx.light({
    name: 'light', dur: fDur * 1.5, pos: [0.3 * S, 0], color: 'primary',
    intensity: keys([0, calm ? 1.6 : 2.8], [0.45, calm ? 1.2 : 2.0], [1, 0]),
    radius: 3.6 * S * k,
  });
  if (!calm) {
    fx.feel({ shake: 0.14 });
  }
  fx.sound('shoot', { volume: 0.9 });
}

export default defineEffect({
  id: 'muzzle.pistol-flash',
  title: 'Muzzle flash',
  category: 'muzzle',
  use: 'A pistol or rifle fires a single shot. Place it at the barrel tip and point it along the line of fire (+x).',
  find: {
    en: ['muzzle flash', 'gunshot', 'pistol flash', 'gun fire', 'barrel flash', 'muzzle brake', 'shoot', 'firearm', 'weapon flash'],
    zh: ['枪口火光', '枪口火焰', '开枪特效', '手枪火光', '射击火光', '制退器火焰'],
  },
  events: ['attack.shoot'],
  timing: 'once',
  duration: 0.44,
  peakAgeSec: 0.08,
  extent: 1.6,
  center: [0.5, 0.25],
  // Single-parameter max reaches ~2.92 units; combined max (size 2.2, reach 1.6) stays inside 4.6.
  extentMax: 4.6,
  params: {
    size: { default: 1, min: 0.5, max: 2.2, about: 'Overall scale of the muzzle flash, smoke ring and wisp, in units.' },
    petals: { default: 4, min: 3, max: 7, about: 'Number of star points in the flash (3 to 5 for a typical pistol); rounded to a whole number.' },
    reach: { default: 1, min: 0.55, max: 1.6, about: 'How far the main forward flame tongue stretches along +x relative to size.' },
    brake: { default: 0.5, min: 0, max: 1, about: 'Chance of twin right-angle muzzle-brake side petals per shot: 0 never, 0.5 on half of seeds, 1 always.' },
    flashTime: { default: 0.072, min: 0.045, max: 0.12, about: 'How long the bright star flash stays lit, in seconds; brief flashes read as gunshots rather than explosions.' },
    sparks: { default: 8, min: 0, max: 24, about: 'Number of hot powder sparks spitting forward out of the barrel. Use 0 for none.' },
    smoke: { default: 9, min: 0, max: 22, about: 'Amount of smoke in the thin wisp drifting up from the barrel tip. Use 0 for none.' },
    smokeRing: { default: 1, min: 0.4, max: 1.8, about: 'Size of the little smoke ring puffing forward from the muzzle.' },
  },
  variants: {
    silenced: {
      about: 'A suppressed pistol shot: a small muted blue-grey flash with few sparks and a lingering curl of barrel smoke.',
      colors: ['#9ec5ff', '#7788a8', '#dce8ff'],
      params: { size: 0.72, smokeRing: 1.42, petals: 3, brake: 0, sparks: 2, smoke: 14 },
      volume: 0.45, pitch: 1.5, shake: 0.3,
    },
    magnum: {
      about: 'A heavy magnum revolver: a large five-pointed fiery orange star with guaranteed muzzle-brake vents, hot sparks and a wide smoke ring.',
      colors: ['#ff9a2e', '#d93814', '#fff2a6'],
      params: { size: 1.65, petals: 5, reach: 1.35, brake: 1, sparks: 20, smokeRing: 1.5 },
      shake: 2.2, pitch: 0.72,
    },
    plasma: {
      about: 'A futuristic plasma pistol: a sharp cyan-violet star with long reach, bright sparks and no gunpowder smoke.',
      colors: ['#38f2ff', '#7d3cff', '#ffffff'],
      params: { petals: 4, reach: 1.55, brake: 0, sparks: 16, smoke: 0 },
      parts: { smokeRing: { off: true }, wisp: { off: true } },
      sounds: { shoot: 'zap' },
    },
    comp: {
      about: 'A compensated race pistol: a compact gold flash with prominent twin vertical brake jets and minimal smoke.',
      colors: ['#ffd94a', '#ff7b1a', '#ffffff'],
      params: { size: 0.9, petals: 3, reach: 0.75, brake: 1, smoke: 4, smokeRing: 0.6 },
    },
    blackPowder: {
      about: 'An antique flintlock shot: a warm amber flash followed by a wide puffing smoke ring and thick rising smoke.',
      colors: ['#ffb84d', '#8c5a32', '#ffe9b8'],
      speed: 0.8,
      params: { size: 1.2, petals: 5, brake: 0, smoke: 22, smokeRing: 1.7, sparks: 14 },
    },
  },
  source: 'weapon-impacts/muzzle-bloom-flash',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
