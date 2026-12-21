import { clamp01, defineEffect, ease, fade, keys, ramp, type Curve, type Fx } from '../../core/index.ts';
import { clearRipple, pondClear, pondLilyPad, pondMurk } from '../../shapes/water-murky-pond-clearing.ts';

type Params =
  | 'radius' | 'clearTime' | 'murk' | 'edgeNoise' | 'swirl'
  | 'scumCount' | 'ripples' | 'glints' | 'lilyCount' | 'lilySize';

const DURATION = 2.4;
const LEAD = 0.22;
const START_UV = 0.1;
const END_UV = 1.32;
const TAU = Math.PI * 2;

/** Clearing front radius in quad units at time t seconds: quick out of the centre, slowing near the bank. */
function frontAt(t: number, clearTime: number): number {
  const q = clamp01((t - LEAD) / clearTime);
  return START_UV + (END_UV - START_UV) * ease.out(q);
}

/** Time the nominal front passes a radius, in seconds. */
function timeAtFront(rUv: number, clearTime: number): number {
  const y = clamp01((rUv - START_UV) / (END_UV - START_UV));
  return LEAD + (1 - Math.sqrt(1 - y)) * clearTime;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, clearTime, murk, edgeNoise, swirl, scumCount, ripples, glints, lilyCount, lilySize } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const pond = radius * k;
  const pondQuad = pond * 1.05;
  const rippleQuad = pond * 1.08;
  const ph = fx.rand.next();
  const phAngle = fx.rand.angle();
  const spinDir = fx.rand.sign();
  const swirlNow = calm ? swirl * 0.18 : swirl;
  const front: Curve = (u) => frontAt(u * DURATION, clearTime);
  // The clear pool settles away over the last part of the play: a fade in soft styles, a shrink in flat ones.
  const settle: Curve = keys([0, 1], [0.865, 1], [0.985, 0]);

  // 1. Murky pond water with a ragged clearing front eating outward from the centre.
  fx.shape(pondMurk, {
    name: 'pondMurk', space: 'ground', size: pondQuad, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { clear: front, murk, edge: edgeNoise, swirl: swirlNow, phase: ph },
  });

  // 2. Clean bright water opening behind the front, on top of the murk.
  fx.shape(pondClear, {
    name: 'clearWater', space: 'ground', size: pondQuad, dur: DURATION,
    color: 'core', color2: 'primary', color3: 'accent', alpha: settle, glow: 0.16,
    p: { clear: front, edge: edgeNoise, phase: ph, churn: calm ? 0.3 : 1 },
  });

  // 3. Wavy broken ripple rings spreading outward across the pond as it clears.
  const ringCount = Math.max(1, Math.round(ripples));
  for (let i = 0; i < ringCount; i += 1) {
    const at = LEAD + i * 0.12 + 0.04;
    const dur = Math.max(0.45, clearTime * (0.95 - i * 0.07));
    const band = 0.085 - i * 0.01;
    fx.shape(clearRipple, {
      name: 'ripples', space: 'ground', size: rippleQuad, at, dur,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
      p: {
        radius: ramp(0.12, 0.84, ease.out),
        width: keys([0, 0], [0.1, band], [0.6, band * 0.75], [0.93, 0.03], [0.99, 0]),
        wobble: calm ? 0.012 : 0.036,
        phase: (ph + i * 0.27) % 1,
        breaks: calm ? 0.25 : 1 - i * 0.12,
      },
    });
  }

  // 4. Floating lily pads that the wave meets and shoves out toward the bank.
  const padCount = Math.max(1, Math.round(lilyCount * (calm ? 0.75 : fx.intensity)));
  for (let i = 0; i < padCount; i += 1) {
    const ang0 = phAngle + (i / padCount) * TAU + fx.rand.range(-0.32, 0.32);
    const r0Frac = 0.16 + fx.rand.range(0, 0.22);
    const rEndFrac = Math.max(r0Frac + 0.18, 0.8 - lilySize * 0.62 + fx.rand.range(-0.04, 0.04));
    const padVary = fx.rand.range(0.72, 1.05);
    const padR = lilySize * pond * padVary;
    const notch = fx.rand.angle();
    const padRot = fx.rand.angle();
    const veinCount = fx.rand.range(4.5, 7.5);
    const tReach = timeAtFront(r0Frac, clearTime);
    const pushDur = Math.max(0.3, 0.42 * clearTime);
    const push = (u: number): number => ease.outCubic(clamp01((u * DURATION - tReach) / pushDur));
    const px = (u: number): readonly [number, number] => {
      const p = push(u);
      const rr = (r0Frac + (rEndFrac - r0Frac) * p) * pond;
      const aa = ang0 + (calm ? 0.05 : 0.26 * swirl) * p;
      return [Math.cos(aa) * rr, Math.sin(aa) * rr];
    };
    const dir = i % 2 === 0 ? 1 : -1;
    fx.shape(pondLilyPad, {
      name: 'lilyPads', space: 'ground', size: padR / 0.84, dur: DURATION,
      pos: px, rot: (u) => padRot + (calm ? 0.12 : 0.85) * spinDir * dir * push(u),
      color: 'accent', color2: 'primary', color3: 'secondary', alpha: settle, glow: 0,
      p: { radius: 0.84, notch, notchW: 0.5, veins: veinCount },
    });
  }

  // 5. Floating scum specks and murk clumps swept outward ahead of the clearing.
  const specks = Math.max(4, Math.round(scumCount * fx.intensity));
  const puffCount = Math.max(3, Math.round(scumCount * 0.45 * fx.intensity));
  const orbitSpecks: readonly [number, number] = calm ? [0.05, 0.18] : [0.35 * swirl, 1.05 * swirl];
  const orbitPuffs: readonly [number, number] = calm ? [0.04, 0.14] : [0.28 * swirl, 0.8 * swirl];
  fx.sprites({
    name: 'scum', sprite: 'mote', count: specks, emit: 0.35,
    from: { shape: 'disc', r: 0.4 * pond },
    life: [0.85, 1.55],
    speed: [0.26 * pond, 0.8 * pond], drag: 1.9, orbit: orbitSpecks,
    size: [0.024 * pond, 0.05 * pond], sizeOver: ramp(0.7, 1.05),
    aspect: [1.0, 1.5], rot: 'radial',
    color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.1, 0.55), glow: 0.3,
  });
  fx.sprites({
    name: 'scum', sprite: 'puff', count: puffCount, emit: 0.3,
    from: { shape: 'disc', r: 0.34 * pond },
    life: [0.85, 1.5],
    speed: [0.22 * pond, 0.62 * pond], drag: 1.7, orbit: orbitPuffs,
    size: [0.055 * pond, 0.115 * pond], sizeOver: ramp(0.75, 1.1),
    aspect: [1.0, 1.5], rot: [0, TAU],
    color: ['secondary', 'primary', 'accent'], alphaOver: fade(0.14, 0.55), glow: 0,
  });

  // 6. Light glints twinkling on the newly clear water as the front passes.
  const glintN = Math.max(3, Math.round(glints * fx.intensity));
  const g1 = Math.max(2, Math.round(glintN * 0.45));
  const g2 = Math.max(2, glintN - g1);
  const t1 = timeAtFront(0.5, clearTime);
  const t2 = timeAtFront(0.86, clearTime);
  fx.sprites({
    name: 'glints', sprite: 'spark', count: g1, at: t1,
    from: { shape: 'disc', r: 0.82 * frontAt(t1, clearTime) * pond },
    life: [0.35, 0.85],
    speed: [0.02 * pond, 0.08 * pond], drag: 1.5,
    size: [0.032 * pond, 0.064 * pond], sizeOver: ramp(0.75, 1.1),
    aspect: [1.0, 2.2], rot: [0, TAU],
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.18, 0.45), glow: 0.95,
  });
  fx.sprites({
    name: 'glints', sprite: 'spark', count: g2, at: t2, emit: 0.25,
    from: { shape: 'disc', r: 0.8 * frontAt(t2, clearTime) * pond },
    life: [0.35, 0.9],
    speed: [0.02 * pond, 0.08 * pond], drag: 1.5,
    size: [0.032 * pond, 0.064 * pond], sizeOver: ramp(0.75, 1.1),
    aspect: [1.0, 2.2], rot: [0, TAU],
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.18, 0.45), glow: 0.95,
  });

  // 7. Sound: the murk parts, then a couple of bubbles rise in the clean water.
  fx.sound('water', { at: 0.03, pitch: 0.82, volume: 0.5 });
  fx.sound('splash', { at: LEAD + 0.04, pitch: 1.12, volume: 0.28 });
  fx.sound('bubble', { at: LEAD + clearTime * 0.55, pitch: 1.05, volume: 0.35 });
}

export default defineEffect({
  id: 'water.murky-pond-clearing',
  title: 'Murky pond clearing',
  category: 'water',
  use: 'Play over a murky pond seen from above as a clear patch opens from the centre and pushes the scum, murk and lily pads out to the bank.',
  find: {
    en: [
      'murky pond clearing top down',
      'murky pond clearing',
      'clear murky pond from above',
      'pond scum clearing',
      'muddy water clearing ripple',
      'top down pond purify',
    ],
    zh: ['浑浊池塘从上方变清', '池水澄清', '俯视池水清淤', '泥水散开'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.8,
  kind: 'creep',
  objects: ['lilyPads'],
  params: {
    radius: { default: 1.8, min: 1.3, max: 2.6, about: 'Half-size of the pond patch in world units.' },
    clearTime: { default: 1.45, min: 0.85, max: 1.75, about: 'Seconds for the clearing front to cross the pond.' },
    murk: { default: 0.78, min: 0.25, max: 1, about: 'Thickness and darkness of the murky water and sediment.' },
    edgeNoise: { default: 0.55, min: 0.15, max: 1, about: 'Raggedness of the clearing front.' },
    swirl: { default: 0.7, min: 0.1, max: 1.3, about: 'How strongly the murk, scum and pads swirl as they are pushed out.' },
    scumCount: { default: 34, min: 10, max: 64, about: 'Floating scum specks and murk clumps swept outward.' },
    ripples: { default: 3, min: 1, max: 5, about: 'Ripple rings spreading across the pond.' },
    glints: { default: 22, min: 6, max: 36, about: 'Light glints twinkling on the newly clear water.' },
    lilyCount: { default: 4, min: 2, max: 7, about: 'Lily pads floating on the pond.' },
    lilySize: { default: 0.27, min: 0.17, max: 0.36, about: 'Radius of the largest lily pad relative to the pond.' },
  },
  variants: {
    swamp: {
      about: 'Thick dark bog water parts slowly, leaving heavy scum and murky green lily pads behind.',
      colors: ['#5d7a3d', '#24351c', '#a8c46a'],
      params: { murk: 1, clearTime: 1.72, edgeNoise: 0.92, swirl: 0.45, scumCount: 58, ripples: 2, glints: 14, lilyCount: 5, lilySize: 0.31 },
    },
    springRinse: {
      about: 'A quick, bright spring clears a shallow pond in a rush of crisp blue rings.',
      colors: ['#7fe6ff', '#2f7fd8', '#eaffff'],
      params: { clearTime: 0.85, murk: 0.32, edgeNoise: 0.28, swirl: 1.1, ripples: 5, glints: 34, scumCount: 14, lilyCount: 2, lilySize: 0.2 },
    },
    overgrown: {
      about: 'A crowded green pond thick with lily pads sheds its scum as the clearing opens.',
      colors: ['#4fae7c', '#1e4d3a', '#d8f29a'],
      params: { lilyCount: 7, lilySize: 0.36, murk: 0.92, scumCount: 64, ripples: 2, clearTime: 1.6 },
    },
    moonlit: {
      about: 'Pale silver-blue water opens gently under a calm moonlit sky.',
      colors: ['#cfe4ff', '#35507e', '#8fd0ff'],
      params: { murk: 0.42, clearTime: 1.72, lilyCount: 2, lilySize: 0.19, ripples: 4, swirl: 0.3, glints: 30 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
