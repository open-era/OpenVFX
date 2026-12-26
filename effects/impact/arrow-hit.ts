import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { arrowQuiver, impactNotch } from '../../shapes/arrow-hit.ts';

type Param = 'shaftLength' | 'splinters' | 'quiver' | 'cycles' | 'dust' | 'rebound' | 'spread' | 'thickness';

const DUR = 0.42;
const QUIVER_AT = 0.03;
const QUIVER_DUR = 0.34;

/** Clamped-free cantilever flex profile: 0 at the embedded tip (t = 0), 1 at the whipping tail (t = 1). */
const cantilever = (t: number): number => t * t * (1.45 - 0.45 * t);

/** Both normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.shaftLength;
  const amp = fx.p.quiver * (calm ? 0.55 : 1);
  const cycles = calm ? 1 : Math.round(fx.p.cycles);
  const wScale = fx.p.thickness;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const hard = flat ? 1 : 0;

  // Damped oscillation of the stuck shaft and its quiver ghost lines over ~0.34 s.
  const decay = (u: number): number => (1 - u) ** 1.45;
  const theta = (u: number): number => cycles * TAU * u + 0.55;
  const swing = (u: number): number => {
    const env = decay(u);
    return calm ? env * Math.sin(Math.PI * u) * 0.45 : env * Math.sin(theta(u));
  };
  const spreadEnv = (u: number): number => decay(u) * (calm ? 0.72 : 1);

  // 1. Incoming arrival streak along +x snapping immediately to a dead stop right at (0, 0).
  const streakLen = L * (calm ? 0.8 : 1.18);
  fx.ribbon({
    name: 'streak',
    at: 0,
    dur: 0.085,
    path: (s): [number, number, number] => [-streakLen * (1 - s), 0, 0],
    head: ramp(0.82, 1, ease.outExpo),
    tail: keys([0, 0], [0.18, 0.2], [0.85, 1]),
    width: keys([0, 0.095 * wScale * k], [0.28, 0.075 * wScale * k], [0.85, 0]),
    taper: (s) => 0.3 + 0.7 * s,
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : fall(0.5),
    glow: flat ? 0 : 0.65,
    segments: 12,
  });

  // 2. Small dull contact bite right at (0, 0) — tactile impact crease with no flash.
  const notchSize = (0.28 + 0.07 * wScale) * k;
  fx.shape(impactNotch, {
    name: 'notch',
    at: 0.015,
    dur: 0.14,
    pos: [-0.04, 0, 0],
    facing: 'upright',
    size: [notchSize, notchSize * 1.05],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : fall(0.42),
    glow: flat ? 0 : 0.18,
    p: {
      open: ramp(0.22, 0.78, ease.outExpo),
      width: keys([0, 0.085 * Math.sqrt(chunk)], [0.28, 0.072 * Math.sqrt(chunk)], [0.85, 0]),
      hard,
    },
  });

  // 3. Embedded shaft line from the whipping tail (-L) to the pinned tip (0, 0), flexing visibly in 3D as it settles.
  const shaftW = (flat ? 0.056 : 0.046) * wScale * Math.sqrt(chunk);
  fx.ribbon({
    name: 'shaft',
    at: 0.02,
    dur: 0.34,
    path: (s, u): [number, number, number] => {
      // s = 0 is tail (-L), s = 1 is pinned tip (0, 0).
      const t = 1 - s;
      const flex = cantilever(t) * amp * 0.52;
      return [-L * t, flex * swing(u), flex * 0.14 * decay(u) * Math.cos(theta(u))];
    },
    head: 1,
    tail: 0,
    // Keep solid weight through the quiver, then taper briskly so pixel art never breaks into a 1px dashed hair.
    width: flat
      ? keys([0, shaftW], [0.72, shaftW * 0.85], [0.86, shaftW * 0.55], [0.92, 0])
      : keys([0, shaftW], [0.68, shaftW * 0.76], [0.9, shaftW * 0.26], [1, 0]),
    // Subtle fletching swell near the nock end (s near 0), slender shaft body, crisp tip at s = 1.
    taper: (s) => (s < 0.18 ? 1.25 - 1.4 * s : 0.78 + 0.22 * Math.sin(s * Math.PI)),
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : keys([0, 0.94], [0.7, 0.84], [1, 0]),
    glow: flat ? 0 : 0.28,
    segments: 18,
  });

  // 4. Signature quiver: pair of ghost lines either side of where the shaft sits, visibly whipping back and forth
  // three times across the centerline while narrowing onto the shaft as it settles.
  const quadW = L / 1.56;
  const quadH = Math.max(0.48, amp * 1.9 + 0.12 * wScale);
  const ampUv = Math.min(0.56, amp / quadH);
  const lineUv = ((flat ? 0.032 : 0.028) * wScale * Math.sqrt(chunk)) / quadH;
  const upperDefl = (u: number): number => {
    const env = decay(u);
    if (calm) return ampUv * (0.62 * env + 0.18 * swing(u));
    return ampUv * env * (0.78 * Math.sin(theta(u) + 0.36) + 0.5);
  };
  const lowerDefl = (u: number): number => {
    const env = decay(u);
    if (calm) return -ampUv * (0.62 * env - 0.18 * swing(u));
    return ampUv * env * (0.78 * Math.sin(theta(u) - 0.36) - 0.5);
  };
  fx.shape(arrowQuiver, {
    name: 'quiver',
    at: QUIVER_AT,
    dur: QUIVER_DUR,
    pos: [-L * 0.5, 0, 0],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.92], [0.68, 0.78], [1, 0]),
    glow: flat ? 0 : 0.45,
    p: {
      upper: upperDefl,
      lower: lowerDefl,
      swing,
      spread: spreadEnv,
      width: flat
        ? keys([0, lineUv], [0.68, lineUv * 0.86], [0.84, lineUv * 0.52], [0.92, 0])
        : keys([0, lineUv], [0.62, lineUv * 0.8], [0.88, lineUv * 0.3], [1, 0]),
      ticks: calm ? 0 : 1,
      hard,
    },
  });

  // 5. Crisp burst of splinters flung back out along -x and arcing down under real gravity.
  if (fx.p.splinters >= 1) {
    const sp = fx.p.rebound * (calm ? 0.55 : 1);
    fx.sprites({
      name: 'splinters',
      sprite: 'shard',
      at: 0.01,
      emit: 0.018,
      count: fx.p.splinters * fx.intensity,
      life: [0.16, 0.27],
      from: { shape: 'disc', r: 0.07, at: [-0.04, 0] },
      dir: Math.PI,
      spread: fx.p.spread,
      speed: [sp * 0.48, sp],
      drag: 2.2,
      gravity: 11.5,
      size: flat ? [0.056, 0.095] : [0.068, 0.115],
      aspect: [2.1, 3.8],
      rot: [Math.PI - 0.7, Math.PI + 0.7],
      spin: calm ? [-2, 2] : [-10, 10],
      sizeOver: flat ? keys([0, 0.88], [0.22, 1], [0.76, 0.62], [0.95, 0]) : fall(0.38),
      alphaOver: flat ? undefined : fall(0.55),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.72,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * Math.min(1.5, fx.p.spread) * ease.out(p.u),
    });
  }

  // 6. Small airy puff of dust kicked back out along -x, starting slightly behind contact so the bite stays crisp.
  if (fx.p.dust >= 1) {
    const dustScale = (pix ? 0.6 : 0.82) / Math.sqrt(chunk);
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: 0.025,
      emit: 0.025,
      count: fx.p.dust * fx.intensity,
      life: [0.15, 0.26],
      from: { shape: 'arc', r: 0.16, a0: Math.PI - 1, a1: Math.PI + 1, at: [-0.12, 0] },
      dir: Math.PI,
      spread: 1.7,
      speed: calm ? [1.2, 2.5] : [2.4, 4.6],
      drag: 4.2,
      gravity: 2.2,
      size: [0.11 * dustScale, 0.19 * dustScale],
      rot: [0, TAU],
      spin: [-1.8, 1.8],
      sizeOver: flat ? keys([0, 0.48], [0.24, 1], [0.72, 0.58], [0.95, 0]) : keys([0, 0.45], [0.25, 1], [1, 0.2]),
      alpha: flat ? 1 : 0.66,
      alphaOver: flat ? undefined : fade(0.08, 0.55),
      color: ['secondary', 'secondary', 'dark'],
      glow: flat ? 0 : 0.1,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.75 * ease.out(p.u),
    });
  }

  // Low, dull tactile thud — subtle shake, tiny hitstop, low-pitched hit sound, no flash.
  fx.feel(calm ? { hitstop: 20 } : { shake: 0.08, hitstop: 25 });
  fx.sound('hit', { pitch: 0.68, volume: 0.85 });
}

export default defineEffect({
  id: 'impact.arrow-hit',
  title: 'Arrow hit',
  category: 'impact',
  kind: 'spray',
  objects: ['shaft', 'notch'],
  use: 'An arrow, bolt or thrown spear thunks into a surface or body. Place it at the impact point facing along the shot (+x); splinters kick back and the stuck shaft quivers.',
  find: {
    en: ['arrow hit', 'arrow impact', 'bolt hit', 'spear impact', 'arrow quiver', 'thunk', 'wood splinters', 'archery hit'],
    zh: ['箭矢命中', '中箭', '弓箭击中', '弩箭命中', '长矛刺中', '箭尾颤动'],
  },
  events: ['bullet.impact', 'hit.light'],
  timing: 'once',
  duration: DUR,
  extent: 1.35,
  center: [-0.72, 0],
  // At shaftLength 2.5 the incoming streak reaches -2.95 (2.23 from center -0.72) and rebound 8.5 splinters arc within 2.75.
  extentMax: 2.75,
  elemental: true,
  params: {
    shaftLength: { default: 1.45, min: 0.6, max: 2.5, about: 'Length of the stuck shaft and its quiver lines extending back along -x, in units.' },
    splinters: { default: 10, min: 0, max: 28, about: 'Number of splinters flung back out from the surface; 0 for none.' },
    quiver: { default: 0.34, min: 0.1, max: 0.6, about: 'How wide the tail of the shaft and its ghost lines whip side to side, in units.' },
    cycles: { default: 3, min: 1, max: 5, about: 'How many times the quiver lines swing back and forth before settling; rounded to a whole number.' },
    dust: { default: 5, min: 0, max: 16, about: 'Puffs of dust kicked back out from the hit; 0 for none.' },
    rebound: { default: 6, min: 2.2, max: 8.5, about: 'Top speed of the rebounding splinters in units per second; faster flings chips further back.' },
    spread: { default: 1.55, min: 0.4, max: 2.5, about: 'Width of the backward splinter cone in radians: 0.4 is a tight jet, 2.5 a wide scatter.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Line weight of the incoming streak, embedded shaft and quiver lines: 0.5 is a thin dart, 2 a heavy spear.' },
  },
  variants: {
    spear: {
      about: 'A heavy thrown spear or javelin: a long, thick shaft with a slower deep quiver, heavier dust and a duller thud.',
      speed: 0.8,
      shake: 1.8,
      pitch: 0.72,
      params: { shaftLength: 2.2, thickness: 1.8, quiver: 0.45, cycles: 2, splinters: 16, dust: 11 },
    },
    bolt: {
      about: 'A short crossbow bolt striking hard: a stubby shaft that buzzes fast and kicks sharp splinters back.',
      speed: 1.2,
      pitch: 1.25,
      params: { shaftLength: 0.75, thickness: 1.25, quiver: 0.18, cycles: 5, splinters: 14, rebound: 7.2, spread: 0.9 },
    },
    metal: {
      about: 'An iron-tipped shot biting into stone or armour: pale steel-blue lines and bright ricochet chips with no dust.',
      colors: ['#c8e4ff', '#5b7699', '#fff08a'],
      params: { splinters: 18, rebound: 7.6, spread: 1.85, dust: 0, quiver: 0.26, cycles: 4 },
      parts: { dust: { off: true } },
    },
    poison: {
      about: 'A venomous barbed dart: toxic green quiver lines and a thick acid-mist puff with few splinters.',
      colors: ['#8dff3a', '#2d7a22', '#e8ff6b'],
      params: { shaftLength: 1, thickness: 0.75, splinters: 4, dust: 14, quiver: 0.38 },
    },
    quiet: {
      about: 'A muffled hit into soft cloth or flesh: a gentle quiver and a small puff with no splinters or camera shake.',
      shake: 0,
      volume: 0.55,
      params: { splinters: 0, dust: 4, quiver: 0.2, cycles: 2 },
      parts: { splinters: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
