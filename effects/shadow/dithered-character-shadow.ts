import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { threeToneContact, threeToneShadow } from '../../shapes/three-tone-shadow.ts';

type Params = 'length' | 'width' | 'lightAngle' | 'sway' | 'breath' | 'fringe' | 'grain' | 'blend' | 'contact';

// Geometry of the figure in the shadow shape: the toe-to-tuft span is 1.53 L + 0.07 W, and the planted feet sit
// 0.735 L back from the quad's centre (the quad's local +x points away from the feet along the light ray).
const SPAN_L = 1.53;
const SPAN_W = 0.07;
const FOOT_AT = 0.735;
const WIDTH_UNIT = 0.66;

/** Shared builder: `calm` is the reduced-motion version, where the light holds still and the shadow rests. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length, width, lightAngle, sway, breath, fringe, grain, blend, contact } = fx.p;
  const k = Math.sqrt(fx.intensity);
  // The quad's half-width scales with the character's girth; the half-length follows from the wanted cast length.
  const W = WIDTH_UNIT * width * k;
  const L = Math.max(0.08, (length * k - SPAN_W * W) / SPAN_L);
  const swing = calm ? 0 : sway;
  const breathe = calm ? 0 : breath;
  // Seeded phases keep each play's light swing and breath a little different, and the dither grid offset (PLAY in
  // the shader) makes the stipple pattern differ from play to play too.
  const phaseSwing = fx.rand.range(0, TAU);
  const phaseBreath = fx.rand.range(0, TAU);
  const lightAng = (u: number): number => lightAngle + swing * Math.sin(TAU * u + phaseSwing);
  const castHalf = (u: number): number => L * (1 + breathe * Math.sin(TAU * u + phaseBreath));
  const groundPos = (u: number): [number, number] => {
    const a = lightAng(u);
    const off = FOOT_AT * castHalf(u);
    return [Math.cos(a) * off, Math.sin(a) * off];
  };
  // The pool shifts only slightly with the cast's swing, staying around the feet at the origin.
  const poolSize = 0.5 * width * contact * k;
  // Ending: the layers shrink toward their centre while the dither eats the cells away, so every theme empties cleanly.
  const close = { size: keys([0, 1], [0.42, 0]), p: { keep: keys([0, 1], [0.42, 0]) } };
  const shadows = { color: 'secondary' as Role, color2: 'primary' as Role, color3: 'accent' as Role };

  // 1. Penumbra fringe: a dithered light stipple that hugs the figure's outline on the floor, drawn behind the body.
  fx.shape(threeToneShadow, {
    name: 'penumbra', space: 'ground',
    pos: groundPos, size: [castHalf, W], rot: lightAng,
    ...shadows, glow: 0, close,
    p: { mode: 1, fringe, grain },
  });

  // 2. Contact pool: the dark dithered ellipse pooled at the characters feet, deep in the middle and stippled out.
  fx.shape(threeToneContact, {
    name: 'contact', space: 'ground',
    pos: [0, 0], size: [poolSize, poolSize * 0.72], rot: lightAng,
    ...shadows, glow: 0, close,
    p: { grain, blend },
  });

  // 3. The cast shadow itself: a long figure silhouette in three tones, blended across the body by the dither.
  fx.shape(threeToneShadow, {
    name: 'shadow', space: 'ground',
    pos: groundPos, size: [castHalf, W], rot: lightAng,
    ...shadows, glow: 0, close,
    p: { mode: 0, fringe, grain, blend },
  });

  // A quiet sustained shadow: a low held tone while it stands, a soft release as it dissolves into dots.
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.8 });
  fx.sound('whoosh', { when: 'stop', volume: 0.2, pitch: 0.7 });
}

export default defineEffect({
  id: 'shadow.dithered-character-shadow',
  title: 'Dithered character shadow',
  category: 'shadow',
  use: 'Place at a character\'s feet on the floor while they stand in a shaft of light: a long cast shadow in three tones whose boundaries are blended by an ordered dither pattern and sway gently with the light.',
  find: {
    en: ['three tone dithered character shadow', 'dithered character shadow', 'three tone shadow', 'ordered dither cast shadow', 'halftone character silhouette shadow', 'stylised character ground shadow'],
    zh: ['三色调抖动角色影子', '抖动角色投影', '三色网点人物影子', '有序抖动人物阴影', '风格化角色地面投影'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: 3,
  release: 0.6,
  extent: 2.55,
  extentMax: 3.55,
  kind: 'shadow',
  objects: [],
  params: {
    length: { default: 2.15, min: 1.35, max: 2.8, about: 'Cast length of the figure shadow from feet to hair tuft, in units.' },
    width: { default: 1, min: 0.65, max: 1.45, about: 'Girth of the cast figure relative to its default build.' },
    lightAngle: { default: 0.68, min: 0.08, max: 1.48, about: 'Direction the shadow falls across the ground, in radians (0 is right, 1.57 is up).' },
    sway: { default: 0.1, min: 0, max: 0.2, about: 'How far the light swings the shadow side to side, in radians; 0 holds the light still.' },
    breath: { default: 0.05, min: 0, max: 0.1, about: 'How much the cast length breathes with the light; 0 keeps it at a fixed length.' },
    fringe: { default: 0.1, min: 0.04, max: 0.24, about: 'Width of the stippled penumbra fringe around the silhouette, in units.' },
    grain: { default: 0.11, min: 0.06, max: 0.18, about: 'Size of one dither cell, in units.' },
    blend: { default: 0.11, min: 0.05, max: 0.55, about: 'How wide the dithered band between two tones is: low gives crisp bands, high stipples tones together.' },
    contact: { default: 1, min: 0.45, max: 1.6, about: 'Size of the dark dithered contact pool under the feet.' },
  },
  variants: {
    longShade: { about: 'A long low-sun shadow stretches far across the floor with a broad slow sway.', speed: 0.85, params: { length: 2.8, lightAngle: 0.3, sway: 0.18, breath: 0.09, blend: 0.12, contact: 1.15 } },
    closeStipple: { about: 'A compact shadow broken into fine dense dither dots with a wide soft blend.', speed: 1.25, params: { length: 1.55, width: 0.92, grain: 0.06, blend: 0.52, fringe: 0.06, contact: 0.8 } },
    boldBands: { about: 'A short steep shadow built from chunky dots with crisp three-tone bands.', params: { length: 1.75, width: 1.3, lightAngle: 1.15, grain: 0.18, blend: 0.06, fringe: 0.2, contact: 1.35, sway: 0.04 } },
    stillFrame: { about: 'A motionless shadow with no stippled fringe for quiet close-ups.', params: { length: 2.3, width: 1.08, sway: 0, breath: 0, blend: 0.1, contact: 1.25, lightAngle: 0.9 }, parts: { penumbra: { off: true } } },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
