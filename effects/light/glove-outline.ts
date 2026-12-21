import { defineEffect, keys } from '../../core/index.ts';
import { gloveOutline } from '../../shapes/glove-outline.ts';

export default defineEffect({
  id: 'light.glove-outline',
  title: 'Soft glove outline',
  category: 'light',
  use: 'Place between a pair of raised gloves when an attack buff lights their edges from cuff to fingertip.',
  find: {
    en: ['soft light outline around gloves', 'glowing glove edges', 'paired gauntlet aura', 'handwear rim light'],
    zh: ['手套柔光描边', '双手套发光轮廓', '护手边缘光'],
  },
  events: ['pickup.powerup', 'charge.release'],
  timing: 'once', duration: 1.5, extent: 1.35, extentMax: 1.65,
  kind: 'rim', objects: [], elemental: true,
  params: {
    radius: { default: 1.35, min: 1, max: 1.65, about: 'Half-size of the pair in world units.' },
    gap: { default: 0.51, min: 0.49, max: 0.54, about: 'Distance of each wrist axis from the middle of the pair.' },
    lean: { default: 0.105, min: 0.01, max: 0.16, about: 'Outward lean of the fingers above each cuff.' },
    reach: { default: 1, min: 0.75, max: 1.2, about: 'Length of the four finger stalls relative to the palm.' },
    width: { default: 0.032, min: 0.021, max: 0.048, about: 'Thickness of the luminous outline.' },
    softness: { default: 0.095, min: 0.065, max: 0.135, about: 'Distance the light diffuses on each side of the edge.' },
    travel: { default: 0.48, min: 0.29, max: 0.67, about: 'Fraction of the pulse spent carrying a gleam up the gloves.' },
    linger: { default: 0.49, min: 0.24, max: 0.63, about: 'How long the outline holds before fading away.' },
  },
  variants: {
    paleFade: {
      about: 'A faint pearl outline slowly fades as the glove enchantment wears off.',
      colors: ['#d3ebff', '#a5bcd4', '#ecf7ff'], opacity: 0.56, speed: 0.76,
      params: { width: 0.024, softness: 0.073, linger: 0.24, travel: 0.34 }, parts: { stitching: { off: true } },
    },
    emberGuard: {
      about: 'Broad amber gauntlets flare up quickly for a heavy attack.',
      colors: ['#ff983d', '#e03c24', '#ffdf68'], speed: 1.4,
      params: { width: 0.046, softness: 0.127, reach: 0.78, lean: 0.145, travel: 0.31 },
    },
    frostSilk: {
      about: 'Long blue gloves catch a slow violet glint for a precision skill.',
      colors: ['#68daff', '#5956eb', '#ddadff'], params: { reach: 1.17, gap: 0.54, lean: 0.02, travel: 0.65, linger: 0.62 },
    },
    wornFlare: {
      about: 'A scuffed tan leather glove flares warm straw gold and dims to a dull ember, for worn gear that still answers a buff.',
      colors: ['#b9946b', '#6b4e35', '#ffcf72', '#fff3d6'], opacity: 0.84, speed: 1.12, glow: 0.92, saturation: 0.95,
      params: { width: 0.032, softness: 0.12, reach: 0.94, lean: 0.135, travel: 0.31, linger: 0.24 },
      parts: { halo: { brightness: 0.85 }, rim: { brightness: 1.1 }, stitching: { brightness: 0.7 } },
    },
    cuffLift: {
      about: 'A pair of gloves hangs fingers-down from raised cuffs, lit from the cuffs down to the dangling fingertips.',
      colors: ['#c8ffe9', '#4fbfa0', '#f4fff9'], opacity: 0.9, speed: 0.86, glow: 1.08,
      params: { gap: 0.5, lean: 0.03, reach: 1.18, width: 0.03, softness: 0.1, travel: 0.66, linger: 0.58 },
      parts: { halo: { rotation: Math.PI }, rim: { rotation: Math.PI }, stitching: { rotation: Math.PI } },
    },
  },
  build(fx) {
    const { radius, gap, lean, reach, width, softness, travel, linger } = fx.p;
    const size = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const crest = travel * (0.94 + 0.12 * fx.rand.next());
    const edge = {
      gap, lean, reach,
      sweep: keys([0, -0.85], [crest, 1.12]),
      veil: keys([0, -0.8], [0.17, 1.45], [linger, flat ? 1.02 : 1.45], [0.91, flat ? -0.88 : 0.7]),
    };
    const pulse = flat
      ? keys([0, 0], [0.08, 1], [0.88, 1], [0.92, 0])
      : keys([0, 0], [0.17, 1], [linger, 0.92], [0.92, 0]);
    fx.shape(gloveOutline, {
      name: 'halo', size, dur: 1.5, color: 'primary', color2: 'secondary', glow: 0.62,
      alpha: u => pulse(u) * (flat ? 1 : 0.58), p: { ...edge, width: softness, layer: 0 },
    });
    fx.shape(gloveOutline, {
      name: 'rim', size, dur: 1.5, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
      alpha: pulse, p: { ...edge, width, layer: 1 },
    });
    fx.shape(gloveOutline, {
      name: 'stitching', size, dur: 1.5, color: 'accent', color2: 'core', glow: 0.16,
      alpha: keys([0, 0], [0.23, 0.88], [linger, 0.78], [0.76, 0]), p: { ...edge, width: width * 0.63, layer: 2 },
    });

    // The pair stands upright in space: glints lift off both gloves through a real depth volume, and a pair of
    // lights at the palms sends the buff onto the scene around them.
    const cx = (gap - 0.04) * size;
    const halfW = 0.41 * size;
    const top = (0.18 + 0.42 * reach + 0.07) * size;
    const bottom = -0.6 * size;
    const midY = (top + bottom) * 0.5;
    const gloveH = top - bottom;
    const depth = 0.3 * size;
    const emitAt = 0.05;
    const lifeMax = 0.66;
    const emitDur = Math.min(travel * fx.duration * 0.92 + 0.04, Math.max(0.12, fx.duration - emitAt - lifeMax - 0.06));
    const glintCount = Math.max(1, Math.round(46 * fx.intensity));
    for (const side of [-1, 1]) {
      fx.field({
        name: 'glints', sprite: 'mote', at: emitAt, emit: emitDur, count: glintCount,
        life: [0.38, lifeMax],
        from3d: { shape: 'box', at: [side * cx, midY, 0], w: halfW * 2, h: gloveH, d: depth },
        dir: Math.PI / 2, spread: 0.86,
        speed: [0.1 * size, 0.4 * size], drag: 1.5, dragZ: 1.4,
        gravity: -0.4 * size,
        flow: { strength: 0.12 * size, scale: 0.42, scroll: 1.1, z: 0.16 },
        size: [0.03 * size, 0.068 * size],
        sizeOver: keys([0, 0], [0.16, 1], [0.7, 0.82], [1, 0]),
        alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.8], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
      fx.light({
        name: 'halo', color: 'primary', pos: [side * cx, midY], radius: 2.4 * size,
        intensity: (u) => pulse(u) * 1.25,
      });
    }
    fx.light({
      name: 'halo', color: 'accent', pos: [0, midY], radius: 2.6 * size,
      intensity: keys([0, 0], [0.05, 0.18], [Math.max(0.12, travel * 0.92), 1.05], [linger, 0.7], [0.92, 0]),
    });
    fx.sound('sparkle', { at: 0.1, volume: 0.24, pitch: 1.14 });
  },
});
