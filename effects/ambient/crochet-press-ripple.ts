import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { crochetMesh } from '../../shapes/crochet-mesh.ts';

type Control = 'radius' | 'loops' | 'yarn' | 'amplitude' | 'travelSpeed' | 'spring' | 'wrinkleFreq' | 'fluff' | 'sparks' | 'shade';

const DURATION = 1.45;
// Half-size of the swatch inside the shape's uv square, leaving room for its turn and the strain.
const SPAN = 0.64;
const PATCH = 1.3;
const TILT = 0.11;
// Ripple travel in uv per second at travelSpeed 1.
const TRAVEL = 0.62;

const smooth = (x: number): number => ease.smooth(clamp01(x));

/** Shared builder for the plain and the calm (reduced-motion) play. */
function make(fx: Fx<Control>, calm: boolean): void {
  const { radius, loops, yarn, amplitude, travelSpeed, spring, wrinkleFreq, fluff, sparks, shade } = fx.p;
  const tilt = fx.rand.range(-TILT, TILT);
  const salt = fx.rand.next();
  const amp = amplitude * (calm ? 0.55 : 1);
  const speed = travelSpeed * (calm ? 0.45 : 1);
  const damp = spring * (calm ? 0.85 : 1);
  const t = (u: number): number => u * DURATION;
  const press = (u: number): number => ease.outCubic(clamp01(t(u) / 0.14));
  // The press dents the centre, then the fabric rebounds and settles.
  const dent = (u: number): number => damp * press(u) * Math.exp(-t(u) * 2.15) * Math.cos(TAU * 1.9 * t(u));
  const env = (u: number): number => {
    const tt = t(u);
    return smooth((tt - 0.03) / 0.15) * (0.24 + 0.76 * Math.exp(-Math.max(tt - 0.1, 0) * 0.95)) * (1 - smooth((tt - (DURATION - 0.38)) / 0.36));
  };
  const flex = (u: number): number => amp * env(u);
  const phase = (u: number): number => TAU * wrinkleFreq * (TRAVEL * speed * t(u) / SPAN);
  // Soft themes fade the swatch out; flat themes thin its yarn and let it go at half fade.
  const swatchFade = (u: number): number => smooth(u / 0.02) * (1 - smooth((u - 0.8) / 0.16));
  const pressFade = (u: number): number => smooth(t(u) / 0.07) * (0.22 + 0.78 * Math.exp(-t(u) * 5.5)) * (1 - smooth((t(u) - 0.3) / 0.26));
  const pressSize = (u: number): number => radius * 0.34 * (0.7 + 0.4 * press(u));

  // ---- the crocheted swatch: chain loops laid flat on the ground, layered slightly for yarn thickness
  for (const [z, glowAmount] of [[0.04, 0], [0.075, 0], [0.11, 0.1]] as const) {
    fx.shape(crochetMesh, {
      name: 'mesh', space: 'ground', dur: DURATION,
      pos: (u) => [0, 0, z + 0.03 * dent(u)],
      size: radius * PATCH,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: glowAmount,
      alpha: swatchFade,
      p: { span: SPAN, loops, yarn, flex, dent, phase, freq: wrinkleFreq, tilt, salt, shade },
    });
  }

  // ---- the press: a warm dent of light on the swatch centre that swells then settles
  fx.shape(glow, {
    name: 'press', space: 'ground', dur: DURATION,
    pos: (u) => [0, 0, 0.13 + 0.03 * dent(u)],
    size: pressSize,
    color: 'accent', color2: 'core',
    alpha: pressFade, glow: 0.6,
    p: { radius: 0.92, power: 1.7 },
  });

  // ---- fluff: loose fibres shaken off the press, falling and tumbling away
  if (fluff > 0) {
    fx.sprites({
      name: 'fluff', sprite: 'mote', count: Math.round(fluff * fx.intensity), at: 0.02, emit: 0.16,
      from: { shape: 'disc', r: radius * 0.42 },
      depthOffset: (p) => (p.r[3] - 0.5) * radius * 0.85,
      speed: [radius * 0.25, radius * 0.95], drag: 3.2, gravity: 2.4,
      life: [0.45, 0.88], size: [0.032, 0.058], sizeOver: fall(0.3),
      alphaOver: fade(0.1, 0.35), color: ['core', 'primary', 'accent'], glow: 0.4,
    });
  }

  // ---- snips: bright little glints springing from the stitch as it is pressed
  if (sparks > 0) {
    fx.sprites({
      name: 'snip', sprite: 'spark', count: Math.round(sparks * fx.intensity), at: 0, emit: 0.05,
      from: { shape: 'disc', r: radius * 0.16 },
      depthOffset: (p) => (p.r[3] - 0.5) * radius * 0.5,
      speed: [radius * 0.55, radius * 1.6], drag: 5, gravity: 1.5,
      life: [0.16, 0.33], size: [0.024, 0.048], aspect: [2.2, 3.6], sizeOver: fall(0.25),
      rot: 'velocity', alphaOver: fall(0.2), color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  fx.sound('pop', { at: 0.01, volume: 0.32, pitch: 1.35 });
  fx.sound('shimmer', { at: 0.1, volume: 0.22, pitch: 1.18 });
}

export default defineEffect({
  id: 'ambient.crochet-press-ripple',
  title: 'Crochet mesh press ripple',
  category: 'ambient',
  use: 'Play on a crocheted throw, doily or net panel where a finger or paw presses into it and the stitched loops flex and ripple outward.',
  find: {
    en: ['crochet mesh ripples when pressed', 'pressed crochet fabric ripple', 'crochet net flexing under a press', 'stitched loops ripple outward', 'crochet blanket dent ripple'],
    zh: ['钩针网格被按下泛起涟漪', '钩针网面受压回弹', '编织网孔从按压点起波纹', '针织布料被按下'],
  },
  events: ['ui.select', 'hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.56,
  extentMax: 2.1,
  kind: 'deform',
  objects: [],
  params: {
    radius: { default: 1.5, min: 1.15, max: 1.95, about: 'Half-width of the crochet patch in units.' },
    loops: { default: 10, min: 6, max: 15, about: 'Chain loops across the patch; more gives a finer net.' },
    yarn: { default: 0.15, min: 0.09, max: 0.22, about: 'Thread thickness as a share of a loop cell; 0.09 is fine cotton, 0.22 chunky wool.' },
    amplitude: { default: 1, min: 0.35, max: 1.8, about: 'Strength of the ripple flexing the loops; 0.35 is a gentle shiver, 1.8 a hard snap.' },
    travelSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the ripples run out from the press; 2 travels twice as fast.' },
    spring: { default: 1, min: 0.35, max: 1.6, about: 'How deep the press dents the centre and how hard the fabric rebounds.' },
    wrinkleFreq: { default: 2.6, min: 1.2, max: 4.6, about: 'Rings of the ripple between the centre and the edge.' },
    fluff: { default: 10, min: 0, max: 24, about: 'Loose fibres shaken off the press; 0 for none.' },
    sparks: { default: 6, min: 0, max: 18, about: 'Tiny bright glints springing from the stitch; 0 for none.' },
    shade: { default: 1, min: 0.3, max: 1.8, about: 'Contrast of the light on the ripple crests and the shade in the troughs.' },
  },
  variants: {
    wool: {
      about: 'Thick woolen yarn with big loose loops takes a slow heavy ripple and sheds more lint.',
      colors: ['#e8b86a', '#9a4f2a', '#4a2414', '#fff0cc'],
      params: { loops: 8, yarn: 0.21, radius: 1.6, travelSpeed: 0.65, wrinkleFreq: 2.3, spring: 1.1, amplitude: 1.25, fluff: 18, shade: 1.15 },
      speed: 0.92,
    },
    lace: {
      about: 'Fine bright cotton in a close lace net snaps quick many-ringed ripples with a scatter of glints.',
      colors: ['#59c8ef', '#2e6fb0', '#123a6e', '#f0fdff'],
      params: { loops: 14, yarn: 0.112, radius: 1.35, travelSpeed: 1.5, wrinkleFreq: 4.4, amplitude: 0.85, spring: 0.85, fluff: 10, sparks: 13, shade: 0.9 },
      speed: 1.15,
    },
    bounce: {
      about: 'Springy vibrant yarn rebounds hard and sends a wide lively ripple through bold loops.',
      colors: ['#ff7a3c', '#c0203c', '#5a0f3a', '#ffe9a8'],
      params: { spring: 1.55, amplitude: 1.55, wrinkleFreq: 2.1, travelSpeed: 1.15, yarn: 0.17, loops: 9, radius: 1.65, fluff: 18, sparks: 14, shade: 1.2 },
    },
    quiet: {
      about: 'A small calm patch dents once, barely ripples and sheds nothing, for a subtle tap.',
      colors: ['#d8c39a', '#8a7350', '#4c3a22', '#fff6e2'],
      params: { radius: 1.25, amplitude: 0.35, wrinkleFreq: 1.8, fluff: 0, sparks: 0 },
      speed: 1.1,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
