import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Role, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { twangRing } from '../../shapes/energy-broken-string-recoil.ts';

type Param =
  | 'sparkCount'
  | 'recoilSpeed'
  | 'fanAngle'
  | 'recoilLength'
  | 'waveAmp'
  | 'cordWidth'
  | 'ringSize'
  | 'frays';

/** Duration of the full recoil effect in seconds. */
const DURATION = 0.54;
/** Margin around the twang ring quad so outer wave crests and soft halos never clip on quad edges. */
const RING_ROOM = 1.18;

/** How far each mark shape should stretch along its velocity without turning stars or crosses into smears. */
const STRETCH: Partial<Record<MarkShape, number>> = {
  streak: 1, drop: 1, triangle: 1, diamond: 0.75, glow: 0.55, disc: 0.45, petal: 0.5, smoke: 0.25,
};

/** Build both normal and reduced-motion versions from one shared choreography. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const speed = fx.p.recoilSpeed;
  const fan = fx.p.fanAngle;
  const reach = fx.p.recoilLength;
  const amp = fx.p.waveAmp * (calm ? 0.3 : 1);
  const w = fx.p.cordWidth;
  const ringR = fx.p.ringSize;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // A part recoloured by itself paints its own main colour wherever the default would use hot white-core,
  // so single-colour per-part overrides always show clearly on both dark and light backdrops.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');

  // Whip ribbon duration adapts to recoilSpeed while always finishing cleanly inside DURATION.
  const whipDur = Math.min(0.45, Math.max(0.28, 0.4 / Math.sqrt(speed)));
  const echoDur = Math.min(0.48, whipDur + 0.05);
  const whipCycles = calm ? 0.4 : 1.35 * speed;

  // ---- 1. Taut cord snapping free at the origin (0.00s - 0.14s)
  // Two taut string arms meet at the nock/snap point (0, 0), vibrate tautly, then part cleanly from the break.
  const cordSpan = 0.62 * reach;
  const cordForward = 0.24 * reach;
  const cordW = Math.max(w * 0.9, pix ? 0.11 : 0);
  const cordTail = keys([0, 0], [0.24, 0.06], [1, 1]);
  const cordWidth = keys([0, cordW], [0.42, cordW * 0.8], [0.88, 0]);
  const cordAlpha = flat ? 1 : fall(0.5);

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'cord',
      dur: 0.14,
      path: (s, u): Vec2 => {
        const shiver = calm ? 0 : Math.sin(s * Math.PI) * Math.sin(u * 26) * 0.055;
        const x = s * cordForward + shiver * side;
        const y = side * s * cordSpan * (1 + 0.14 * ease.outCubic(u));
        return [x, y];
      },
      head: 1,
      tail: cordTail,
      width: cordWidth,
      taper: (s) => 0.48 + 0.52 * Math.sin(s * Math.PI * 0.85),
      color: soft ? [hot('cord'), 'primary', 'secondary'] : 'primary',
      alpha: cordAlpha,
      glow: 0.9,
      segments: 14,
    });
  }

  // ---- 2. Snap flash / starburst right at the break point (0.00s - 0.17s)
  if (soft) {
    fx.shape(glow, {
      name: 'snap',
      dur: 0.18,
      size: (0.55 + 0.22 * ringR) * k,
      color: 'primary',
      color2: hot('snap'),
      alpha: ramp(0.85, 0, ease.out),
      glow: 1,
      p: { power: 1.8 },
    });
  }
  fx.shape(burst, {
    name: 'snap',
    dur: 0.15,
    size: ramp(0.26 * k, (0.55 + 0.18 * ringR) * k, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'primary',
    color2: hot('snap'),
    alpha: flat ? keys([0, 1], [0.65, 1], [1, 0]) : fall(0.32),
    glow: 0.95,
    p: {
      spikes: calm ? 6 : 8,
      sharp: 2.3,
      inner: ramp(0.34, 0.12),
      jitter: calm ? 0.2 : 0.48,
    },
  });

  // ---- 3. Acoustic twang ring: custom harmonic standing-wave ring + inner overtone (0.02s - 0.30s)
  const ringDur = Math.min(0.3, 0.26 / Math.pow(speed, 0.2));
  const ringQuad = ringR * RING_ROOM * k;
  const baseRingWidth = Math.max((0.13 * (flat ? chunk * 0.92 : 1)) / RING_ROOM, pix ? 0.125 / ringQuad : 0);
  const ringAlpha = flat ? 1 : keys([0, 0.95], [0.35, 0.88], [0.78, 0.28], [1, 0]);
  fx.shape(twangRing, {
    name: 'twangRing',
    at: 0.02,
    dur: ringDur,
    size: ringQuad,
    color: 'primary',
    color2: own('twangRing') ? 'secondary' : 'accent',
    color3: hot('twangRing'),
    alpha: ringAlpha,
    glow: 0.85,
    p: {
      radius: ramp(0.16 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
      width: flat
        ? keys([0, baseRingWidth], [0.55, baseRingWidth * 0.8], [0.82, 0])
        : ramp(baseRingWidth, baseRingWidth * 0.16, ease.out),
      ripples: 6,
      rippleAmp: calm ? 0.025 / RING_ROOM : ramp(0.058 / RING_ROOM, 0.024 / RING_ROOM, ease.out),
      phase: calm ? fx.rand.angle() : ramp(0, TAU * 0.65 * speed),
      overtone: 0.6,
      bloom: 0.9,
    },
  });

  // ---- 4. Undulating recoil ribbons: the two snapped halves whipping boldly forward & curling (0.02s - whipDur)
  const makeWhipPath = (side: -1 | 1, angleFactor: number, reachMul: number, phaseOffset: number, waveMul: number) => {
    const baseAngle = side * fan * angleFactor;
    const ca = Math.cos(baseAngle);
    const sa = Math.sin(baseAngle);
    const len = reach * reachMul;
    return (s: number, u: number): Vec2 => {
      const ext = 0.22 + 0.78 * ease.outCubic(u);
      const dist = s * len * ext;
      // Broad, readable S-wave travelling from snap base out to the whipping loose tip.
      const env = Math.sin(s * Math.PI * 0.94) * (0.28 + 0.72 * s) * (1 - 0.28 * u);
      const wave =
        side *
        Math.sin(s * 1.2 * waveMul * TAU - u * whipCycles * TAU + phaseOffset) *
        amp *
        env;
      // Graceful outward whip-curl on the loose frayed tip (last 36% of the cord) without folding it back on itself.
      const tip = Math.max(0, (s - 0.64) / 0.36);
      const tip2 = tip * tip;
      const curlBack = -tip2 * (0.12 * len + 0.18 * amp) * (0.3 + 0.7 * ease.out(u));
      const curlOut =
        side * tip2 * (0.24 * len + 0.55 * amp) * (calm ? 0.6 : 0.45 + 0.55 * Math.cos(u * 3.4 * speed + phaseOffset * 0.5));
      const lx = dist + curlBack;
      const ly = wave + curlOut;
      return [lx * ca - ly * sa, lx * sa + ly * ca];
    };
  };

  const whipHead = ramp(0.14, 1, ease.outQuint);
  const whipTail = keys([0, 0], [0.44, 0.05], [0.95, 0.9], [1, 1]);
  const mainW = Math.max(w * (flat ? 1.15 : 1.08), pix ? 0.125 : 0);
  const mainWidth = keys([0, mainW], [0.58, mainW * 0.88], [0.92, 0]);
  const ribbonAlpha = flat ? 1 : fall(0.76);

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'recoil',
      at: 0.02,
      dur: whipDur,
      path: makeWhipPath(side, 0.31, 1.08, side > 0 ? 0 : 0.65, 1),
      head: whipHead,
      tail: whipTail,
      width: mainWidth,
      taper: (s) => 0.36 + 0.64 * Math.sin(s * Math.PI * 0.9),
      color: soft
        ? own('recoil')
          ? ['secondary', 'primary', 'primary']
          : ['secondary', 'secondary', 'primary', hot('recoil')]
        : side > 0
          ? 'primary'
          : 'secondary',
      alpha: ribbonAlpha,
      glow: 0.88,
      segments: 32,
    });
  }

  // ---- 5. Acoustic overtone echo filaments: counter-phased harmonic whips in accent colour (0.04s - echoDur)
  const echoW = Math.max(w * 0.76 * (flat ? 1.18 : 1.04), pix ? 0.105 : 0);
  const echoWidth = keys([0, echoW], [0.58, echoW * 0.84], [0.92, 0]);
  const echoHead = ramp(0.12, 1, ease.outCubic);
  const echoTail = keys([0, 0], [0.45, 0.07], [0.95, 0.92], [1, 1]);

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'echo',
      at: 0.04,
      dur: echoDur,
      path: makeWhipPath(side, 0.4, 0.98, (side > 0 ? 1 : -1) * Math.PI * 0.85, 1.25),
      head: echoHead,
      tail: echoTail,
      width: echoWidth,
      taper: (s) => 0.34 + 0.66 * Math.sin(s * Math.PI * 0.92),
      color: own('echo')
        ? ['secondary', 'primary', 'primary']
        : soft
          ? ['accent', 'accent', hot('echo')]
          : 'accent',
      alpha: flat ? 1 : fall(0.74),
      glow: 0.9,
      segments: 30,
    });
  }

  // ---- 6. Curled fan of bright frayed sparks flung outward (0.02s - 0.50s)
  const sparkTotal = Math.max(4, Math.round(fx.p.sparkCount));
  const upperCount = Math.ceil(sparkTotal / 2);
  const lowerCount = sparkTotal - upperCount;
  const sparkMaxLife = pix ? 0.35 : 0.43;
  const sparkMinLife = pix ? 0.18 : 0.22;
  const baseSpeed = 8.8 * speed * (calm ? 0.68 : 1);
  const stretch = pix ? 0 : (STRETCH[fx.look.sprites.spark] ?? 0) * (soft ? 1 : 0.5);
  const sparkSize: [number, number] = pix ? [0.055, 0.085] : soft ? [0.068, 0.115] : [0.075, 0.12];
  const sparkSizeOver = pix ? keys([0, 0.6], [0.14, 1], [0.72, 0.78], [1, 0]) : fall(0.32);
  const sparkAlphaOver = pix ? undefined : fade(0.04, 0.3);
  const sparkColor: readonly Role[] = own('sparks')
    ? ['primary', 'primary', 'secondary']
    : soft
      ? [hot('sparks'), 'primary', 'secondary', 'secondary']
      : ['primary', 'secondary'];
  const curlRate = calm ? 0 : 1.05 * speed;

  for (const side of [-1, 1] as const) {
    const count = side > 0 ? upperCount : lowerCount;
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.02,
      emit: 0.06,
      count: count * n,
      life: [sparkMinLife, sparkMaxLife],
      from: { shape: 'line', from: [0, 0], to: [0.42 * reach, side * 0.28 * reach] },
      dir: side * fan * 0.23,
      spread: fan * 0.52,
      speed: [baseSpeed * 0.48, baseSpeed],
      drag: 3.5,
      gravity: 5.5,
      orbit: curlRate > 0 ? [side * curlRate * 0.65, side * curlRate * 1.35] : 0,
      size: sparkSize,
      aspect: [1 + 1.5 * stretch, 1 + 3.6 * stretch],
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: sparkColor,
      glow: 1,
    });
  }

  // ---- 7. Frayed luminous filament motes / flares drifting off the whipping ends (0.06s - 0.52s)
  if (fx.p.frays >= 1) {
    const frayMaxLife = pix ? 0.33 : 0.4;
    const frayMinLife = pix ? 0.18 : 0.24;
    const fraySize: [number, number] = soft ? [0.1, 0.165] : [0.075, 0.12];
    const fraySizeOver = pix
      ? keys([0, 0.45], [0.18, 1], [0.72, 0.78], [1, 0])
      : keys([0, 0.35], [0.18, 1], [0.76, 0.78], [1, 0.15]);
    const frayColor: readonly Role[] = own('frays')
      ? ['primary', 'secondary']
      : ['secondary', 'accent'];

    fx.sprites({
      name: 'frays',
      sprite: 'flare',
      at: 0.06,
      emit: 0.09,
      count: fx.p.frays * n,
      life: [frayMinLife, frayMaxLife],
      from: { shape: 'arc', r: 0.72 * reach, a0: -fan * 0.4, a1: fan * 0.4 },
      dir: 0,
      spread: fan * 0.7,
      speed: [1.5 * speed, 3.6 * speed],
      drag: 3.0,
      gravity: 2.8,
      wobble: calm ? undefined : { amp: 0.14, freq: 3.2 },
      size: fraySize,
      sizeOver: fraySizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: frayColor,
      glow: 0.9,
    });
  }

  // ---- Light, camera feel, and acoustic sound cues
  fx.light({
    name: 'light',
    dur: 0.34,
    color: 'primary',
    intensity: keys([0, 2.1], [0.18, 1.35], [1, 0]),
    radius: (2.2 + ringR) * k,
  });
  fx.feel({ at: 0, shake: 0.16, hitstop: 28, zoom: 0.025 });
  fx.sound('shoot', { pitch: 1.15 });
  fx.sound('whoosh', { at: 0.04, volume: 0.72, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.08, volume: 0.48, pitch: 1.25 });
}

export default defineEffect({
  id: 'energy.broken-string-recoil',
  title: 'Broken String Recoil',
  category: 'energy',
  kind: 'cord',
  objects: [],
  use: 'A taut bowstring, musical cord or arcane tether snaps free and whips forward in undulating ribbons, flinging a curled fan of frayed sparks and an acoustic twang ring. Place it at the snap point, facing along +x.',
  find: {
    en: [
      'broken string',
      'bowstring recoil',
      'string snap',
      'cord whip',
      'twang ring',
      'sound magic',
      'lyre snap',
      'spark fan',
    ],
    zh: ['断弦回弹', '弓弦断裂', '琴弦崩断', '音波震环', '火花扇面', '弦裂反冲'],
  },
  events: ['attack.shoot', 'charge.release', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0.5, 0],
  extentMax: 4.3,
  elemental: true,
  source: 'broken-string-recoil/bowstring-recoil-spark-fan',
  params: {
    sparkCount: {
      default: 22,
      min: 6,
      max: 48,
      about: 'How many frayed sparks are flung outward in the curled recoil fan.',
    },
    recoilSpeed: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'How swiftly the snapped cord whips forward and recoils, and how fast the sparks launch.',
    },
    fanAngle: {
      default: 1.85,
      min: 0.65,
      max: 3.1,
      about: 'Angular span of the curled spark fan and parting whip ribbons, in radians.',
    },
    recoilLength: {
      default: 1.85,
      min: 0.9,
      max: 2.8,
      about: 'Forward reach of the whipping recoil ribbons in units.',
    },
    waveAmp: {
      default: 0.34,
      min: 0.08,
      max: 0.65,
      about: 'Sideways undulation amplitude of the whipping recoil ribbons in units.',
    },
    cordWidth: {
      default: 0.23,
      min: 0.1,
      max: 0.4,
      about: 'Thickness of the luminous recoil ribbons in units: 0.1 a fine bowstring, 0.4 a heavy arcane cable.',
    },
    ringSize: {
      default: 1.45,
      min: 0.7,
      max: 2.4,
      about: 'Maximum radius of the acoustic twang ring in units.',
    },
    frays: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Luminous frayed filament motes drifting off the whipping cord ends; 0 for none.',
    },
  },
  variants: {
    lyre: {
      about: 'A golden lyre chord snapping in a bright harmonic chime: wide acoustic twang ring, flowing waves and shimmering frayed motes.',
      colors: ['#ffd452', '#ff8c2b', '#7ef9ff'],
      params: { ringSize: 2.1, waveAmp: 0.5, fanAngle: 2.4, sparkCount: 16, frays: 20 },
      sounds: { shoot: 'sparkle', whoosh: 'sweep' },
    },
    cable: {
      about: 'A heavy arcane bridge cable snapping with violent recoil: thick ribbons, heavy camera shake and a dense spray of sparks.',
      colors: ['#ff5a36', '#a81c28', '#ffe066'],
      shake: 1.8,
      speed: 0.85,
      params: { cordWidth: 0.36, recoilLength: 2.5, sparkCount: 40, recoilSpeed: 1.35, ringSize: 1.9, frays: 16 },
    },
    silk: {
      about: 'A fine silk snare snapping swiftly: slender turquoise filaments, tight fan angle, quick recoil and no twang ring.',
      colors: ['#56f0d8', '#1a8cff', '#d8b4ff'],
      speed: 1.35,
      params: { cordWidth: 0.12, fanAngle: 1.0, sparkCount: 14, recoilSpeed: 1.45, waveAmp: 0.22, frays: 6 },
      parts: { twangRing: { off: true } },
    },
    voidSnap: {
      about: 'A dark resonance cord severing in violet light: slow undulating whips with lingering echoes and no frayed embers.',
      colors: ['#a855ff', '#3b1578', '#ff4fd8'],
      speed: 0.72,
      params: { waveAmp: 0.56, recoilLength: 2.2, ringSize: 1.85, sparkCount: 12, frays: 0 },
      parts: { echo: { speed: 0.85, brightness: 1.15 } },
    },
    looseTwine: {
      about: 'Loose brown hemp twine uncoiling in soft wavy loops with no flash, sparks or glow.',
      colors: ['#b8824e', '#6b401e', '#d6ad7e'],
      glow: 0,
      blend: 'normal',
      speed: 0.58,
      shake: 0,
      params: { cordWidth: 0.14, waveAmp: 0.65, recoilLength: 2.3, recoilSpeed: 0.55, fanAngle: 0.72, frays: 0 },
      parts: {
        cord: { off: true },
        snap: { off: true },
        twangRing: { off: true },
        sparks: { off: true },
        frays: { off: true },
        light: { off: true },
        recoil: { colors: ['#b8824e', '#6b401e', '#d6ad7e'], blend: 'normal' },
        echo: { colors: ['#8f5b30', '#4f2d12', '#b88858'], blend: 'normal', rotation: 0.28, delay: 0.01 },
      },
      sounds: { shoot: 'whoosh' },
    },
    vineWhip: {
      about: 'A torn green vine snapping back in springy coils: thick wavy stems flinging leaf-shaped petals and sap flecks, with no flash or twang ring.',
      colors: ['#58c43c', '#2d7a2a', '#c9e86a'],
      glow: 0.45,
      blend: 'normal',
      speed: 0.8,
      shake: 0.3,
      particleSize: 2.8,
      params: { cordWidth: 0.3, waveAmp: 0.62, recoilLength: 2.15, recoilSpeed: 0.85, fanAngle: 1.35, sparkCount: 6, ringSize: 0.7, frays: 10 },
      parts: {
        snap: { off: true },
        twangRing: { off: true },
        light: { off: true },
        sparks: { sprite: 'drop' },
        frays: { sprite: 'petal' },
        echo: { rotation: 0.2, delay: 0.015 },
      },
      sounds: { shoot: 'whoosh', sparkle: false },
    },
    uncoilingWire: {
      about: 'A thin copper wire uncoiling in slow helical loops, shedding its spring tension with no flash, sparks or ring.',
      colors: ['#d98a57', '#7a4632', '#f5cfa0'],
      glow: 0.15,
      blend: 'normal',
      speed: 0.62,
      shake: 0,
      params: { cordWidth: 0.1, waveAmp: 0.62, recoilLength: 2.75, recoilSpeed: 0.62, fanAngle: 0.68, sparkCount: 6, ringSize: 0.7, frays: 0 },
      parts: {
        cord: { off: true },
        snap: { off: true },
        twangRing: { off: true },
        sparks: { off: true },
        frays: { off: true },
        light: { off: true },
        recoil: { colors: ['#d98a57', '#7a4632', '#f5cfa0'], blend: 'normal' },
        echo: { colors: ['#9c6a44', '#5a3620', '#e8bb86'], blend: 'normal', rotation: 0.68, offset: [0, 0.24] },
      },
      sounds: { shoot: 'whoosh', whoosh: 'sweep', sparkle: false },
    },
    rustFiber: {
      about: 'A dry rust-orange fiber snapping and curling into brittle coils, flaking dull rust dust with no acoustic ring or light.',
      colors: ['#c25e24', '#6e2f14', '#e8a35c'],
      glow: 0.35,
      blend: 'normal',
      speed: 0.9,
      shake: 0.35,
      particleSize: 1.4,
      params: { cordWidth: 0.13, waveAmp: 0.46, recoilLength: 1.95, recoilSpeed: 0.85, fanAngle: 1.35, sparkCount: 16, ringSize: 0.7, frays: 14 },
      parts: {
        twangRing: { off: true },
        light: { off: true },
        snap: { sprite: 'smoke', size: 0.85, opacity: 0.8 },
        sparks: { sprite: 'triangle', colors: ['#c25e24', '#e8a35c', '#6e2f14'] },
        frays: { sprite: 'smoke', colors: ['#e8a35c', '#9a4a20'] },
        echo: { rotation: 0.32, delay: 0.02, blend: 'normal' },
        recoil: { blend: 'normal' },
      },
      sounds: { shoot: 'slash', whoosh: 'hiss', sparkle: false },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
