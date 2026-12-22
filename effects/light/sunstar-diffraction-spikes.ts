import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { diffractionStar, irisAperture, spectralCorona } from '../../shapes/light-sunstar-diffraction-spikes.ts';

type Params = 'bladeCount' | 'spikeLength' | 'spikeWidth' | 'fanSplit' | 'irisRadius' | 'twist' | 'glints' | 'dust';

const UP = Math.PI / 2;
const DURATION = 0.92;
const ATTACK = 0.12;

/** Shared builder for full optical burst and reduced-motion stillness (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const blades = Math.round(fx.p.bladeCount);
  const L = fx.p.spikeLength;
  const W = fx.p.spikeWidth;
  const split = fx.p.fanSplit;
  const irisR = fx.p.irisRadius;
  const twist = calm ? 0 : fx.p.twist;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  // Base orientation offset from seed so repeated plays catch distinct iris angles while remaining deterministic.
  const baseAngle = fx.rand.next() * (TAU / blades);
  const halfStep = Math.PI / blades;
  // Spin curve: fans smoothly as spikes sprout, then settles cleanly at the resting angle.
  const spinAt = (u: number): number => baseAngle + twist * ease.outCubic(Math.min(1, u / 0.72));

  // Sizing: keep shapes comfortably inside their quads so glows never clip at quad borders.
  const starQuad = L * 1.14;
  const irisQuad = irisR * 1.5;
  const coronaQuad = Math.max(0.75, L * 0.56);

  // Spike thickness scaled cleanly for flat/pixel themes so thin needles never break into dashed dots.
  const mainWidth = Math.max(0.068 * W * Math.min(chunk, 1.45), pix ? 0.085 / Math.max(L / 2.2, 0.75) : 0);
  const subWidth = Math.max(0.055 * W * Math.min(chunk, 1.45), pix ? 0.078 / Math.max(L / 2.2, 0.75) : 0);
  const irisLine = Math.max(0.082 * Math.min(chunk, 1.38), pix ? 0.095 : 0);

  // Envelope curves: fast optical sprout (`outExpo`), clear held peak, clean shrink/thin to 0 before DURATION.
  const sprout = (u: number): number => {
    if (u < 0.14) return 0.16 + 0.84 * ease.outExpo(u / 0.14);
    if (u < 0.56) return 1 + 0.04 * Math.sin(((u - 0.14) / 0.42) * Math.PI);
    const x = Math.min(1, (u - 0.56) / 0.34);
    return 1 - ease.inCubic(x);
  };
  // Flat themes stay opaque and exit cleanly by thinning/shrinking with zero trailing smudge or checkerboard.
  const flatCutoff = (v: number, minV: number): number => (v < minV ? 0 : v);
  const shapeAlpha = flat ? 1 : keys([0, 0], [0.06, 1], [0.62, 0.92], [0.92, 0]);

  const glintPaint: Paint = lightBg ? 'accent' : ['core', 'accent'];
  const dustPaint: Paint = 'secondary';
  const glintSize = pix ? keys([0, 0.4], [0.22, 1], [0.75, 0.85], [1, 0]) : bump(0.35);
  const glintAlpha = pix ? undefined : fade(0.08, 0.35);
  const dustSize = pix ? keys([0, 0.55], [0.18, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.76, 0.8], [1, 0.15]);
  const dustAlpha = pix ? undefined : fade(0.1, 0.36);

  // ---- 1. Soft optical lens bloom behind the star (`corona`, soft themes only)
  if (soft) {
    fx.shape(glow, {
      name: 'corona',
      dur: DURATION * 0.94,
      size: (u) => L * (0.45 + 0.5 * ease.outCubic(Math.min(1, u / 0.22))) * (1 - 0.35 * Math.max(0, (u - 0.55) / 0.45)),
      color: 'secondary',
      color2: 'accent',
      glow: 0.9,
      alpha: keys([0, 0], [0.1, 0.42], [0.52, 0.32], [0.94, 0]),
      p: { power: 1.75 },
    });
  }

  // ---- 2. Polygonal camera iris stop ring (`iris`) matching `bladeCount`
  fx.shape(irisAperture, {
    name: 'iris',
    at: 0.02,
    dur: DURATION * 0.9,
    size: (u) => {
      const s = u < 0.18 ? 0.32 + 0.68 * ease.outBack(u / 0.18) : u < 0.6 ? 1 : Math.max(0, 1 - ease.inCubic((u - 0.6) / 0.3));
      return irisQuad * (flat ? flatCutoff(s, 0.26) : s);
    },
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.82,
    alpha: shapeAlpha,
    p: {
      blades,
      radius: 0.52,
      width: (u) => irisLine * (u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.28)),
      outer: (u) => 0.62 + 0.22 * ease.outCubic(Math.min(1, u / 0.45)),
      spin: (u) => spinAt(u) * 0.8,
      bloom: 0.85,
    },
  });

  // ---- 3. Secondary split diffraction rays (`subRays`) fanning between the primary spikes
  if (split > 0) {
    const subReach = (0.48 + 0.4 * split) * 0.86;
    fx.shape(diffractionStar, {
      name: 'subRays',
      at: 0.03,
      dur: DURATION * 0.9,
      size: starQuad,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: 0.92,
      alpha: shapeAlpha,
      p: {
        blades,
        reach: (u) => {
          const s = sprout(u);
          return subReach * (flat ? flatCutoff(s, 0.24) : s);
        },
        width: (u) => {
          const w = subWidth * (0.65 + 0.35 * split) * sprout(u);
          return flat ? flatCutoff(w, 0.016) : w;
        },
        taper: 1.55,
        // Fans outward smoothly from the primary blade lines to the half-step angle as the star opens.
        spin: (u) => spinAt(u) + halfStep * (calm ? 1 : ease.outCubic(Math.min(1, u / 0.24))),
        bloom: 0.9,
      },
    });
  }

  // ---- 4. Primary needle-sharp iris diffraction spikes (`spikes`)
  fx.shape(diffractionStar, {
    name: 'spikes',
    dur: DURATION * 0.94,
    size: starQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.95,
    alpha: shapeAlpha,
    p: {
      blades,
      reach: (u) => {
        const s = sprout(u);
        return 0.88 * (flat ? flatCutoff(s, 0.24) : s);
      },
      width: (u) => {
        const w = mainWidth * sprout(u);
        return flat ? flatCutoff(w, 0.016) : w;
      },
      taper: 1.65,
      spin: spinAt,
      bloom: 0.95,
    },
  });

  // ---- 5. Dazzling central point-source jewel & anamorphic flare bar (`corona`)
  fx.shape(spectralCorona, {
    name: 'corona',
    dur: DURATION * 0.88,
    rot: (u) => (calm ? 0 : 0.12 * twist * ease.outCubic(u)),
    size: (u) => {
      const s = u < 0.14 ? 0.25 + 0.75 * ease.outExpo(u / 0.14) : u < 0.55 ? 1 : Math.max(0, 1 - ease.inCubic((u - 0.55) / 0.34));
      return coronaQuad * (flat ? flatCutoff(s, 0.26) : s);
    },
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 1,
    alpha: shapeAlpha,
    p: {
      radius: 0.27,
      barWidth: Math.max(0.068 * W * Math.min(chunk, 1.3), pix ? 0.092 : 0),
      barReach: 0.9,
      bloom: 0.9,
    },
  });

  // Point-source scene light paired with `corona`.
  fx.light({
    name: 'corona',
    dur: DURATION * 0.9,
    color: 'primary',
    intensity: keys([0, 0.3], [0.1, 1.6], [0.58, 1.0], [1, 0]),
    radius: L * 2.2 + 1.0,
  });

  // ---- 6. Twinkling optical prism glints (`glints`) streaming out along the diffraction rays
  if (fx.p.glints > 0) {
    fx.sprites({
      name: 'glints',
      at: 0.03,
      sprite: 'flare',
      count: Math.max(3, fx.p.glints * k),
      emit: 0.16,
      life: [0.36, 0.62],
      from: { shape: 'ring', r: irisR * 0.92 },
      speed: [1.1 * (L / 2.2), 2.4 * (L / 2.2)],
      gravity: -1.15,
      drag: 2.0,
      size: [0.095, 0.175],
      sizeOver: glintSize,
      alphaOver: glintAlpha,
      spin: calm ? 0 : [-4, 4],
      color: glintPaint,
      glow: 1,
    });
  }

  // ---- 7. Illuminated lens dust specks (`dust`) catching the star flash and settling gently under gravity
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust',
      at: 0.04,
      sprite: 'mote',
      count: Math.max(3, fx.p.dust * k),
      emit: 0.18,
      life: [0.38, 0.62],
      from: { shape: 'disc', r: L * 0.56 },
      dir: UP,
      spread: 2.6,
      speed: [0.4, 1.15],
      gravity: 2.6,
      drag: 0.85,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.5 },
      size: [0.068, 0.118],
      sizeOver: dustSize,
      alphaOver: dustAlpha,
      color: dustPaint,
      glow: 0.8,
    });
  }

  // ---- Audio & subtle optical camera punch
  fx.sound('sparkle', { volume: 0.75, pitch: 1.1 });
  fx.sound('pop', { at: 0.02, volume: 0.42, pitch: 1.35 });
  if (!calm) {
    fx.feel({ shake: 0.06, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'light.sunstar-diffraction-spikes',
  title: 'Sunstar Diffraction Spikes',
  source: 'sunstar-diffraction-spikes/six-blade-iris-sunstar',
  category: 'light',
  kind: 'glints',
  objects: [],
  use: 'A bright light source throws an optical lens sunstar: play on a glint, lamp, crit spark or reveal while diffraction spikes sprout from the polygonal iris and settle away.',
  find: {
    en: [
      'sunstar diffraction spikes',
      'sunstar',
      'diffraction spikes',
      'lens flare',
      'starburst',
      'iris flare',
      'glint',
      'camera flare',
      'optical star',
      'six point star',
    ],
    zh: ['星芒', '衍射星芒', '光圈星芒', '镜头眩光', '闪光', '十字星', '光学星芒'],
  },
  events: ['hit.crit', 'pickup.gem', 'achievement', 'levelup'],
  timing: 'once',
  duration: DURATION,
  attack: ATTACK,
  extent: 2.65,
  extentMax: 4.1,
  elemental: true,
  params: {
    bladeCount: {
      default: 6,
      min: 4,
      max: 12,
      about: 'Number of aperture iris blades setting the polygon sides and primary diffraction spike count; rounded to a whole number.',
    },
    spikeLength: {
      default: 2.2,
      min: 1.1,
      max: 3.4,
      about: 'Outer reach of the primary diffraction spikes from the light centre, in units.',
    },
    spikeWidth: {
      default: 1,
      min: 0.45,
      max: 1.9,
      about: 'Thickness of the diffraction spikes: 0.45 for razor needles, 1.9 for bold wedges.',
    },
    fanSplit: {
      default: 0.62,
      min: 0,
      max: 1,
      about: 'Reach of the secondary split diffraction rays fanning between the main spikes; 0 for none.',
    },
    irisRadius: {
      default: 0.72,
      min: 0.35,
      max: 1.35,
      about: 'Size of the polygonal camera iris stop ring framing the central light point, in units.',
    },
    twist: {
      default: 0.28,
      min: -0.9,
      max: 0.9,
      about: 'Angle in radians the sunstar fans and turns as the spikes sprout; negative turns the other way, 0 holds still.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Twinkling prism flare glints streaming off the diffraction spikes; 0 for none.',
    },
    dust: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Illuminated lens dust specks catching the flash and settling gently; 0 for none.',
    },
  },
  variants: {
    goldenSun: {
      about: 'A dazzling warm noon sunstar with eight long golden-amber spikes, bright prism glints and wide corona.',
      colors: ['#ffd95a', '#e86f1c', '#fff3a8'],
      params: { bladeCount: 8, spikeLength: 2.9, spikeWidth: 1.25, glints: 26 },
    },
    anamorphicCyan: {
      about: 'A sleek cinema-lens cyan-blue four-point star with razor-thin needles and no dust specks.',
      colors: ['#4ce8ff', '#1b4fd6', '#b8f6ff'],
      params: { bladeCount: 4, spikeLength: 3.1, spikeWidth: 0.6, fanSplit: 0.35, dust: 0 },
      parts: { dust: { off: true } },
    },
    diamondPinprick: {
      about: 'A crisp, compact twelve-ray star glint for a tiny jewel sparkle or distant star flash.',
      colors: ['#ffffff', '#8ab4ff', '#ffe0f7'],
      params: { bladeCount: 12, spikeLength: 1.35, spikeWidth: 0.55, irisRadius: 0.42, glints: 8 },
      speed: 1.35,
      volume: 0.7,
    },
    crimsonStage: {
      about: 'A dramatic crimson-gold stage flashbulb burst with broad wedge spikes, strong spin and dense glints.',
      colors: ['#ff3b4e', '#8c1228', '#ffcf4d'],
      params: { bladeCount: 6, spikeLength: 2.8, spikeWidth: 1.75, twist: 0.75, glints: 28 },
      shake: 1.7,
    },
    softLamp: {
      about: 'A gentle, slow-blooming seven-blade streetlamp star with wide haze, prominent split rays and no twist.',
      colors: ['#ffb86b', '#7a4526', '#ffe4b5'],
      params: { bladeCount: 7, spikeWidth: 1.4, fanSplit: 0.85, twist: 0, irisRadius: 1.05 },
      speed: 0.75,
      shake: 0.4,
    },
    amethystBurst: {
      about: 'Broad amethyst spikes burst from a hexagonal centre and shed tiny mint glints.',
      colors: ['#ab72ff', '#5622b5', '#74ffdf'],
      params: { bladeCount: 6, spikeLength: 2.1, spikeWidth: 1.9, fanSplit: 0.48, twist: 0, irisRadius: 0.84, glints: 23, dust: 0 },
      parts: { corona: { off: true }, glints: { size: 1.27 } },
      glow: 0.45,
      speed: 1.35,
    },
    lensHaze: {
      about: 'A soft icy lens haze turning slowly about a bright highlight, with no sharp diffraction spikes, a wide rounded aperture halo, prism glints and drifting dust.',
      colors: ['#8ed2ff', '#5d8cff', '#ffe6b0'],
      params: { bladeCount: 12, spikeLength: 2.4, fanSplit: 0, irisRadius: 1.25, twist: 0.9, glints: 18, dust: 18 },
      parts: {
        spikes: { off: true },
        subRays: { off: true },
        corona: { size: 1.4, glow: 1.6 },
        iris: { size: 1.25, opacity: 0.52, glow: 2.2 },
        glints: { size: 1.2, glow: 1.5 },
        dust: { size: 1.3, glow: 1.3 },
      },
      edge: 0.98,
      glow: 1.5,
      speed: 0.55,
      spin: 2.6,
      shake: 0.3,
    },
    bokehLampStar: {
      about: 'A sustained, slowly turning starburst of soft needle rays around a blurry out-of-focus lamp glow with a wide hazy halo and warm lamp light.',
      colors: ['#ffd9a6', '#ff9d5c', '#fff6e4'],
      params: { bladeCount: 9, spikeLength: 2.45, spikeWidth: 0.95, fanSplit: 0.7, irisRadius: 1.2, twist: 0.9, glints: 16, dust: 18 },
      parts: {
        spikes: { size: 1.04, glow: 1.85 },
        subRays: { size: 1.02, glow: 1.75 },
        iris: { size: 1.42, opacity: 0.34, glow: 2.8 },
        corona: { size: 1.5, glow: 1.9 },
        glints: { size: 1.15, glow: 1.5 },
        dust: { size: 1.25, glow: 1.3 },
      },
      edge: 1,
      glow: 1.65,
      speed: 0.32,
      spin: 2.6,
      shake: 0.3,
      volume: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
