import { clamp01, defineEffect, ease, keys, bump } from '../../core/index.ts';
import { lensGlint, lopsidedHalo } from '../../shapes/lopsided-lens-halo.ts';

type Controls = 'radius' | 'width' | 'lopsided' | 'sweep' | 'fade' | 'glintSize' | 'streak' | 'motes' | 'chroma';

/** Fade curve for a band: quick open, hold until `hold`, then a long thinning fade to nothing. */
const bandLevel = (hold: number): ((u: number) => number) => keys([0, 0], [0.09, 1], [hold, 1], [0.94, 0], [1, 0]);

export default defineEffect({
  id: 'light.lopsided-lens-halo',
  title: 'Lopsided lens halo',
  category: 'light',
  use: 'Place over a shining lens, eye or bright rim when an uneven optical halo flares and slowly fades around a small glint.',
  find: {
    en: ['lopsided lens halo fading', 'uneven optical ring fading', 'off-axis lens halo', 'asymmetric lens flare ring', 'fading chromatic halo around a glint'],
    zh: ['偏心镜头光晕渐隐', '不对称光学光环', '不均匀透镜光环', '环绕反光的渐变光环', '镜头耀斑淡出'],
  },
  events: ['item.drop', 'pickup.item', 'level.complete', 'ui.select'],
  timing: 'once',
  duration: 1.6,
  extent: 2.05,
  extentMax: 2.9,
  kind: 'glow',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1.15, min: 0.72, max: 1.6, about: 'Radius of the uneven optical ring in units.' },
    width: { default: 0.2, min: 0.09, max: 0.34, about: 'Thickness of the halo band on its thin side in units; the heavy side is wider.' },
    lopsided: { default: 0.62, min: 0.15, max: 1, about: 'How uneven the ring is: 0.15 is nearly round, 1 is a heavy crescent.' },
    sweep: { default: 0.55, min: -1.4, max: 1.4, about: 'Radians the heavy side turns through as the halo fades; 0 keeps it still.' },
    fade: { default: 0.32, min: 0.14, max: 0.56, about: 'Fraction of the play before the halo begins to fade.' },
    glintSize: { default: 0.62, min: 0.3, max: 0.95, about: 'Reach of the central lens glint in units.' },
    streak: { default: 0.72, min: 0.25, max: 1, about: 'Length of the anamorphic flare streak across the glint as a fraction of its reach.' },
    motes: { default: 34, min: 8, max: 60, about: 'Glowing dust motes suspended around the halo in depth.' },
    chroma: { default: 0.5, min: 0.15, max: 1, about: 'How far the colour-fringed outer arc swings out from the ring.' },
  },
  variants: {
    crescent: {
      about: 'A bold amber crescent halo with one heavy edge fading around a tight warm glint.',
      colors: ['#ffb347', '#c2410c', '#ffe9a8', '#fff7e0'],
      params: { lopsided: 0.96, width: 0.26, radius: 0.9, fade: 0.48, sweep: -0.2, glintSize: 0.55 },
    },
    sapphire: {
      about: 'A large cool sapphire ring that stays almost round and fades slowly with long blue dust.',
      colors: ['#5ec8ff', '#2d4bd8', '#c2f7ff', '#f4fdff'],
      params: { radius: 1.5, width: 0.15, lopsided: 0.38, sweep: -0.9, glintSize: 0.5, motes: 42, chroma: 0.7 },
    },
    prism: {
      about: 'A magenta and violet flared halo with a wide offset chromatic arc and a long prismatic streak.',
      colors: ['#ff5ed4', '#7a3cff', '#5cf2ff', '#ffffff'],
      params: { lopsided: 0.82, width: 0.22, chroma: 0.95, streak: 0.95, glintSize: 0.74, motes: 38 },
    },
    ember: {
      about: 'A small hot orange ring with a thick edge, dense ember dust and a quick fade.',
      colors: ['#ff9a3c', '#d23b12', '#ffe08a', '#fff6dd'],
      params: { radius: 0.86, width: 0.28, lopsided: 0.72, fade: 0.2, motes: 54, glintSize: 0.52 },
    },
  },
  build(fx) {
    const { radius, width, lopsided, sweep, fade, glintSize, streak, motes, chroma } = fx.p as Record<Controls, number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const calm = fx.reduced === true;
    const turnSpeed = calm ? 0 : sweep;
    const base = fx.rand.angle();
    const openRing = fx.rand.range(0.82, 0.97);
    const openChroma = fx.rand.range(0.78, 0.94);
    const dur = fx.duration;
    const Q = R * 1.6;
    const ringUv = 1 / 1.6;

    // 1. Uneven optical ring: opens slightly from an off-axis seed, turns its heavy side, then thins and fades.
    fx.shape(lopsidedHalo, {
      name: 'halo', at: 0.02, dur: dur - 0.02, size: Q,
      rot: (u) => base + turnSpeed * ease.inOut(clamp01(u)),
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: flat ? 0 : 0.9,
      alpha: bandLevel(fade),
      p: {
        radius: (u) => ringUv * (openRing + (1 - openRing) * ease.outCubic(clamp01(u / 0.28))),
        width: width / Q,
        lobe: lopsided,
        shift: 0.08,
        bloom: flat ? 0 : 0.85,
      },
    });

    // 2. Chromatic outer arc: a thinner, more uneven ring slightly outside, swinging out with `chroma`.
    const chromaHold = Math.max(0.16, fade - 0.04);
    fx.shape(lopsidedHalo, {
      name: 'fringe', at: 0.05, dur: dur - 0.05, size: Q * (1 + 0.02 * chroma),
      rot: (u) => base + turnSpeed * 0.78 * ease.inOut(clamp01(u)),
      color: 'accent', color2: 'secondary', color3: 'primary',
      glow: flat ? 0 : 0.72,
      alpha: bandLevel(chromaHold),
      p: {
        radius: (u) => ringUv * (1 + 0.04 * chroma) * (openChroma + (1 - openChroma) * ease.outCubic(clamp01(u / 0.34))),
        width: (width / Q) * (0.38 + 0.26 * chroma),
        lobe: Math.min(1, lopsided * 1.15),
        shift: 0.05,
        bloom: flat ? 0 : 0.7,
      },
    });

    // 3. Central lens glint: a quick hot pip with an anamorphic streak and one ghost lobe, settling early.
    const QG = glintSize * k * 1.15;
    fx.shape(lensGlint, {
      name: 'glint', at: 0, dur: dur * 0.94,
      size: (u) => QG * (0.72 + 0.28 * ease.outCubic(clamp01(u / 0.2))),
      rot: (u) => base * 0.3 - 0.14 + turnSpeed * 0.15 * ease.inOut(clamp01(u)),
      color: 'primary', color2: 'accent', color3: 'core',
      glow: flat ? 0 : 1,
      alpha: keys([0, 0.3], [0.04, 1], [0.16, 0.95], [0.42, 0.62], [0.74, 0.22], [0.92, 0], [1, 0]),
      p: {
        radius: 0.3,
        streak: 0.87 * streak,
        width: 0.07,
        ghost: 0.34,
        bloom: flat ? 0 : 0.9,
      },
    });

    // 4. Glowing dust motes suspended in depth around the halo, emitted in 3D and drifting out slowly.
    const moteCount = Math.max(1, Math.round(motes * fx.intensity));
    fx.field({
      name: 'motes', at: 0.04,
      sprite: 'mote', count: moteCount, life: [0.8, 1.25],
      from3d: { shape: 'box', w: R * 1.7, h: R * 1.5, d: R * 0.55 },
      speed: [0.04 * R, 0.22 * R], drag: 2.2, gravity: -0.1, gravityZ: 0.03, dragZ: 2.2,
      flow: { strength: 0.12 * R, scale: 0.55 * R, scroll: 0.55, z: 0.12 },
      size: [0.06 * k, 0.105 * k], sizeOver: (u) => 1 - 0.5 * u,
      rot: [0, 6.283], spin: [-1.2, 1.2],
      color: ['core', 'accent', 'secondary', 'primary'],
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.75], [1, 0]),
      glow: flat ? 0.45 : 0.9,
    });

    // 5. Short point light at the glint and a soft chime as the halo opens.
    fx.light({ name: 'glint', dur: 0.55, color: 'primary', intensity: bump(0.16), radius: R * 2.6 });
    fx.feel({ zoom: 0.015 });
    fx.sound('sparkle', { volume: 0.62, pitch: 1.15 });
    fx.sound('chime', { at: 0.1, volume: 0.16, pitch: 1.35 });
  },
});
