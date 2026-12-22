import { defineEffect, ease, TAU } from '../../core/index.ts';
import { deckPlanks, riggingGear, riggingShade, sailCloth, sealShadow } from '../../shapes/seal-shadow-crossing-sail.ts';

export default defineEffect({
  id: 'shadow.seal-shadow-crossing-sail',
  title: 'Seal shadow crossing a sail',
  category: 'shadow',
  use: 'Place on a ship’s deck to show a swimming seal’s shadow crossing the backlit sail while the long rigging shadows sweep across the planks.',
  find: {
    en: ['long shadow crossing sail', 'seal shadow crossing a sail', 'swimming seal shadow on billowing sail', 'rigging shadows on deck planks', 'ship deck shadow crossing', 'seal silhouette on canvas'],
    zh: ['长影掠过船帆', '海豹影子横穿船帆', '游动的海豹剪影', '甲板木板上的索具阴影', '船帆上的海豹投影'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.8,
  extent: 2.6,
  center: [0, 0.45],
  extentMax: 3.05,
  kind: 'shadow',
  objects: ['sail', 'rigging', 'deck'],
  params: {
    span: { default: 2.5, min: 2.1, max: 2.9, about: 'Half-width of the deck and the scale of the whole scene in units.' },
    seal: { default: 0.68, min: 0.5, max: 0.82, about: 'Size of the swimming seal shadow against the sail.' },
    crossing: { default: 0.84, min: 0.58, max: 1, about: 'Fraction of the play the seal spends crossing the sail.' },
    strokes: { default: 2.2, min: 1, max: 4, about: 'Flipper beats during the seal’s swim.' },
    planks: { default: 9, min: 5, max: 14, about: 'Number of deck planks across the depth of the deck.' },
    panels: { default: 5, min: 3, max: 8, about: 'Number of sewn cloth panels across the sail.' },
    reach: { default: 1.55, min: 0.95, max: 1.75, about: 'How far the longest rigging shadow reaches down the deck.' },
    slant: { default: 0.5, min: 0.14, max: 0.86, about: 'Sideways slant of the rigging shadows across the planks.' },
    billow: { default: 0.08, min: 0.02, max: 0.14, about: 'Depth of the wind ripple through the sail cloth.' },
    rungs: { default: 5, min: 2, max: 8, about: 'Shroud rungs whose shadows fall across the deck.' },
  },
  variants: {
    pup: {
      about: 'A small quick seal crosses a narrow deck with few planks and fast flipper beats.',
      params: { span: 2.25, seal: 0.52, strokes: 3.4, crossing: 0.7, planks: 6 },
      speed: 1.12,
    },
    dusk: {
      about: 'A big slow seal crosses a sunset sail as long amber rigging shadows stretch across the planks.',
      colors: ['#ffb36b', '#8c3b4a', '#ffe7b0'],
      params: { seal: 0.78, strokes: 1.3, reach: 1.7, slant: 0.78, billow: 0.03, crossing: 1 },
      speed: 0.84,
    },
    squall: {
      about: 'A gusty squall bellies the sail while a brisk seal recrosses a heavily planked deck.',
      colors: ['#5fc4e6', '#1d4677', '#c9f6ff'],
      params: { billow: 0.13, planks: 13, rungs: 7, strokes: 3.1, crossing: 0.65 },
      speed: 1.24,
    },
    noon: {
      about: 'A pale midday scene with short steep shadows and a steady seal at the centre of the sail.',
      params: { reach: 1.0, slant: 0.16, seal: 0.74, strokes: 1.8, planks: 8 },
    },
  },
  build(fx) {
    const { span, seal, crossing, strokes, planks, panels, reach, slant, billow, rungs } = fx.p as Record<
      'span' | 'seal' | 'crossing' | 'strokes' | 'planks' | 'panels' | 'reach' | 'slant' | 'billow' | 'rungs', number>;
    const offset = fx.rand.angle();
    const level = fx.rand.range(-0.055, 0.055);
    const seed = fx.rand.range(0.5, 6.5);
    const slantBias = fx.rand.range(-0.07, 0.07);
    const motion = fx.reduced ? 0 : 1;
    // Flat themes and reduced motion scale the scene in and out from the sail foot instead of fading it: a dark
    // shape cross-fading over a bright one would flicker a spot in reduced motion.
    const scaleIn = fx.look.solid > 0 || fx.reduced;
    const envelope = (u: number) => ease.smooth(Math.max(0, Math.min(1, u / 0.13, (0.97 - u) / 0.16)));
    const grow = (u: number) => (scaleIn ? envelope(u) : 1);
    const alpha = (u: number) => (scaleIn ? 1 : envelope(u));
    const travel = (u: number) => Math.max(-1, Math.min(1, (u - 0.48) * 2 / crossing));
    const beat = (u: number) => Math.PI * strokes * travel(u) + offset;
    const sweep = (u: number) => ease.smooth(Math.max(0, Math.min(1, (u - 0.08) / 0.84)));
    const phaseAt = (u: number) => offset + TAU * 1.2 * u * motion;
    const billowAt = billow * motion;

    // The scene in world units: a plank deck on the ground plane, a sail standing upright at its far edge, the
    // seal shadow just in front of the cloth, and the mast and ropes a touch nearer still.
    const S = span;
    const Ws = 0.6 * S;
    const Hs = 0.42 * S;
    const deckH = 0.62 * S;
    const deckY = -0.24 * S;
    const zSail = -0.38 * S;
    const zSeal = -0.37 * S;
    const zRig = -0.36 * S;

    // Sun moves slowly: the long rigging shadows shorten a little and lean further across the planks.
    const reachAt = (u: number) => reach * (1 - 0.1 * sweep(u) * motion);
    const slantAt = (u: number) => Math.max(0.08, slant * (0.85 + 0.3 * sweep(u) * motion) + slantBias);
    const sealTone = fx.recoloured('seal', true) ? 0.92 : 0.12;
    const shadeTone = fx.recoloured('riggingShadow', true) ? 0.86 : fx.recoloured() ? 0.34 : 0.15;

    const groundSize: [number | ((u: number) => number), number | ((u: number) => number)] =
      [u => S * grow(u), u => deckH * grow(u)];
    const clothSize: [number | ((u: number) => number), number | ((u: number) => number)] =
      [u => Ws * grow(u), u => Hs * grow(u)];
    // In flat themes the whole scene scales about the sail foot, so no part detaches as it grows in or out.
    const deckPos = (u: number): [number, number] => [0, deckY * grow(u)];
    const clothPos = (z: number) => (u: number): [number, number, number] => [0, Hs * grow(u), z * grow(u)];

    // The plank deck lies flat on the ground plane.
    fx.shape(deckPlanks, {
      name: 'deck', space: 'ground', pos: deckPos, size: groundSize, alpha,
      dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { planks: Math.round(planks), seed },
    });
    // Rigging shadows sit just above the planks, clipped to the deck.
    fx.shape(riggingShade, {
      name: 'riggingShadow', space: 'ground', pos: (u: number) => [0, deckY * grow(u), 0.012 * S * grow(u)],
      size: groundSize, alpha, dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { slant: slantAt, reach: reachAt, rungs: Math.round(rungs), tone: shadeTone },
    });
    // The billowing sail stands upright on the floor at the far edge of the deck.
    fx.shape(sailCloth, {
      name: 'sail', pos: clothPos(zSail), facing: 'upright', size: clothSize, alpha,
      dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { panels: Math.round(panels), hem: 0.06, billow: billowAt, phase: phaseAt },
    });
    // The seal shadow swims diagonally across the cloth, just in front of it.
    fx.shape(sealShadow, {
      name: 'seal', pos: clothPos(zSeal), facing: 'upright', size: clothSize, alpha,
      dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        magnitude: seal, tone: sealTone, billow: billowAt, phase: phaseAt, panels: Math.round(panels),
        shift: (u: number) => motion * (0.92 + 0.72 * seal) * travel(u),
        lift: (u: number) => level - 0.02 + motion * (0.055 * Math.sin(beat(u)) + 0.15 * travel(u)),
        kick: (u: number) => motion * 0.72 * Math.cos(beat(u)),
        tail: (u: number) => motion * 0.34 * Math.sin(beat(u) * 0.9 + 0.8),
      },
    });
    // Mast, yard and ropes stand a little nearer than the seal, in front of the cloth.
    fx.shape(riggingGear, {
      name: 'rigging', pos: clothPos(zRig), facing: 'upright', size: clothSize, alpha,
      dur: fx.duration, glow: 0, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { rungs: Math.round(rungs) },
    });
    fx.sound('wind', { volume: 0.11, pitch: 0.82 });
    fx.sound('sweep', { volume: 0.1, pitch: 0.7, at: 0.2 * fx.duration });
  },
});
