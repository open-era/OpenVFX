import { bump, clamp01, defineEffect, ease, fade, fall, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { harmonicBase, harpBeads } from '../../shapes/light-duet-light-braid.ts';

type Params =
  | 'strandWidth'
  | 'stringCount'
  | 'braidHeight'
  | 'braidWidth'
  | 'twists'
  | 'beadSize'
  | 'crossingSparks'
  | 'spinTurns';

const UP = Math.PI / 2;
// Two seconds: exact whole number of frames in stepped themes (30 at 15 fps, 24 at 12 fps) and divisible by 1 s
// spark lives, so the looping light braid repeats seamlessly.
const PERIOD = 2;
const RELEASE = 0.55;

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const wScale = fx.p.strandWidth;
  const totalStrings = Math.round(fx.p.stringCount);
  const H = fx.p.braidHeight;
  const B = fx.p.braidWidth;
  const twists = Math.round(fx.p.twists);
  const beadScale = fx.p.beadSize;
  const sparkRate = fx.p.crossingSparks;
  const spin = calm ? 0 : Math.round(fx.p.spinTurns);

  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const breath = pulse(1);
  const closeShrink = (e: number): number => 1 - ease.in(clamp01(e / 0.5));
  const closeShape = flat
    ? { size: (e: number) => (closeShrink(e) < 0.26 ? 0 : closeShrink(e)) }
    : { size: closeShrink, alpha: keys([0, 1], [0.5, 0]) };
  const closeRib = { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Resonant paired harp-base ring on the floor beneath the rising strands ----
  const baseR = Math.max(0.68, B * 1.48);
  fx.shape(harmonicBase, {
    name: 'anchor', space: 'ground', pos: [0, 0.04], size: baseR,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.65 : 0.06,
    p: {
      radius: 0.72,
      width: (0.086 + 0.022 * wScale) * Math.sqrt(chunk),
      spin,
      pulse: breath,
    },
    close: closeShape,
  });

  // ---- 2. Lead & Echo braided harp-string ribbons turning smoothly around each other ----
  const ribW = 0.095 * wScale * Math.sqrt(chunk);
  const halfH = H * 0.5;
  const leadCount = Math.ceil(totalStrings / 2);
  const echoCount = Math.floor(totalStrings / 2);

  // Voice A (leadStrand): rises from the harp base, trading phrase swells with Voice B.
  for (let i = 0; i < leadCount; i += 1) {
    const phaseOff = i * 0.55;
    const widthMul = i === 0 ? 1.0 : 0.65;
    fx.ribbon({
      name: 'leadStrand',
      path: (s, u) => {
        const env = Math.sin(s * Math.PI);
        const ang = s * twists * TAU - u * spin * TAU + phaseOff;
        return [Math.sin(ang) * B * (0.28 + 0.72 * env), s * H];
      },
      width: (u) => ribW * widthMul * (0.82 + 0.28 * Math.sin(u * TAU + phaseOff)),
      taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.65),
      color: ['primary', 'core', 'primary'],
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.92 : 0.1,
      segments: 28,
      close: closeRib,
    });
  }

  // Voice B (echoStrand): 180 degrees opposite phase, braiding smoothly around Voice A.
  for (let i = 0; i < echoCount; i += 1) {
    const phaseOff = Math.PI + i * 0.55;
    const widthMul = i === 0 ? 1.0 : 0.65;
    fx.ribbon({
      name: 'echoStrand',
      path: (s, u) => {
        const env = Math.sin(s * Math.PI);
        const ang = s * twists * TAU - u * spin * TAU + phaseOff;
        return [Math.sin(ang) * B * (0.28 + 0.72 * env), s * H];
      },
      width: (u) => ribW * widthMul * (0.82 + 0.28 * Math.sin(u * TAU + Math.PI + i * 0.55)),
      taper: (s) => Math.pow(Math.sin(s * Math.PI), 0.65),
      color: ['secondary', 'accent', 'core'],
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.92 : 0.1,
      segments: 28,
      close: closeRib,
    });
  }

  // ---- 3. Plucked note beads climbing the twin strands & glowing crossing-node stars ----
  const beadQuadX = Math.max(1.45, B * 2.45);
  const beadQuadY = halfH / 0.80;
  fx.shape(harpBeads, {
    name: 'beads', pos: [0, halfH], size: [beadQuadX, beadQuadY],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: soft ? 0.95 : 0.15,
    p: {
      strings: totalStrings,
      twists,
      swing: clamp01(B / Math.max(beadQuadX, 0.2)),
      bead: 0.076 * beadScale * Math.sqrt(chunk),
      spin,
      cycles: calm ? 1 : 2,
    },
    close: closeShape,
  });

  // ---- 4. Crossing sparks & buoyant harmonic motes released where the strands meet ----
  if (sparkRate > 0) {
    // Buoyant harmonic motes drifting upward along the braided column (real negative gravity).
    fx.sprites({
      name: 'sparks', sprite: 'mote', rate: sparkRate * 0.55 * n, life: [0.55, 1],
      from: { shape: 'box', w: B * 1.5, h: H * 0.75, at: [0, halfH] },
      dir: UP, spread: 0.9, speed: [0.25, 0.7], gravity: -1.15, drag: 1.4,
      wobble: { amp: calm ? 0.03 : 0.14, freq: 2.0 },
      size: [0.052 * Math.sqrt(beadScale), 0.095 * Math.sqrt(beadScale)],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.75, 0.72], [1, 0]) : bump(0.35),
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      color: ['core', 'accent', 'secondary'], glow: 1, close: shrinkOut,
    });
    // Crisp plucked crossing sparks arcing gently outward and falling under real positive gravity.
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: sparkRate * 0.45 * n, life: [0.32, 0.5],
      from: { shape: 'box', w: B * 0.55, h: H * 0.65, at: [0, halfH] },
      dir: UP, spread: 2.2, speed: [0.75, 1.65], gravity: 2.6, drag: 1.8,
      size: [0.048 * Math.sqrt(beadScale), 0.082 * Math.sqrt(beadScale)], aspect: [2.0, 3.4],
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.74, 0.7], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: ['core', 'primary', 'accent'], glow: 1, close: shrinkOut,
    });
  }

  // ---- 5. Warm harmonic duet light floating at the braid heart ----
  fx.light({
    name: 'light', pos: [0, halfH], color: 'accent',
    intensity: (u) => (0.6 + 0.25 * breath(u)) * Math.min(1.4, 0.65 + 0.35 * beadScale),
    radius: H * 1.15,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- Gentle bardic harp chime & resonant hum ----
  fx.sound('portal', { loop: true, pitch: 1.45, volume: 0.24 });
  fx.sound('sparkle', { at: 0.05, pitch: 1.35, volume: 0.38 });
  fx.sound('sweep', { when: 'stop', pitch: 1.2, volume: 0.32 });
}

export default defineEffect({
  id: 'light.duet-light-braid',
  title: 'Duet Light Braid',
  category: 'light',
  kind: 'cord',
  objects: [],
  source: 'duet-light-braid/vell-harp-twin-strings',
  use: 'Paired threads of light rise and braid around each other in harmony, carrying plucked light-beads and crossing sparks until stopped.',
  find: {
    en: ['light braid', 'twin strings', 'harp light', 'duet ribbons', 'braided light', 'harmonic threads', 'music light', 'bardic magic'],
    zh: ['双丝光辫', '竖琴光弦', '二重奏光带', '交织光丝', '吟游光效'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.15,
  center: [0, 1.35],
  extentMax: 4.1,
  elemental: true,
  params: {
    strandWidth: { default: 1, min: 0.45, max: 2.2, about: 'Thickness of the rising braided light-threads: 0.45 gossamer harp strings, 2.2 bold ribbons.' },
    stringCount: { default: 2, min: 2, max: 6, about: 'Total paired light-threads braiding upward across both duet voices; rounded to a whole number.' },
    braidHeight: { default: 2.8, min: 1.6, max: 4.2, about: 'Height the braided light-threads climb above the performers, in units.' },
    braidWidth: { default: 0.52, min: 0.25, max: 1.0, about: 'Horizontal swing width of the helix as the two threads turn around each other.' },
    twists: { default: 2, min: 1, max: 4, about: 'Number of full helical braid twists along the rising column; rounded to a whole number.' },
    beadSize: { default: 1, min: 0.45, max: 2, about: 'Size and glow of the plucked note beads climbing each string and crossing flares.' },
    crossingSparks: { default: 16, min: 0, max: 36, about: 'Harmonic sparks and buoyant motes released where the braided strands cross per second; 0 for none.' },
    spinTurns: { default: 1, min: -2, max: 2, about: 'Full turns the braid rotates per 2 s loop; negative turns the other way, 0 holds the weave still. Rounded to a whole number.' },
  },
  variants: {
    vellHarp: {
      about: 'A warm stone-hall bardic duet of pale gold and amber harp threads rising with luminous pearl beads.',
      colors: ['#f5d27a', '#8c5e2a', '#fff6d6'],
      params: { stringCount: 2, strandWidth: 0.9, beadSize: 1.35, crossingSparks: 20 },
    },
    starChoir: {
      about: 'A grand six-string celestial choir braiding sapphire, violet and starlight ribbons high into the air.',
      colors: ['#5cb8ff', '#5e35b1', '#fff2a6'],
      params: { stringCount: 6, braidHeight: 3.8, twists: 3, crossingSparks: 32 },
    },
    emeraldDuette: {
      about: 'A brisk forest-flute duet weaving crisp emerald and mint ribbons in tight counter-spinning twists.',
      colors: ['#4ce890', '#186342', '#d4ff66'],
      params: { twists: 4, spinTurns: -2, strandWidth: 1.4, braidWidth: 0.72 },
      speed: 1.25,
    },
    whisper: {
      about: 'A hushed chamber solo-echo of two fine calm threads rising slowly with no crossing sparks or floor ring.',
      params: { strandWidth: 0.78, braidHeight: 2.2, beadSize: 1.25, crossingSparks: 0, spinTurns: 0 },
      parts: { sparks: { off: true }, anchor: { off: true } },
      speed: 0.7,
      volume: 0.4,
    },
    kiteStrings: {
      about: 'Two fine red and blue kite strings twist together as the wind pulls them taut.',
      params: { strandWidth: 1.55, stringCount: 2, braidHeight: 3.8, braidWidth: 0.25, twists: 2, crossingSparks: 0 },
      parts: {
        anchor: { off: true }, beads: { off: true }, sparks: { off: true }, light: { off: true },
        leadStrand: { colors: ['#f45b3e', '#f45b3e', '#f45b3e'], stretch: [0.72, 1], rotation: -0.46 },
        echoStrand: { colors: ['#499fd4', '#499fd4', '#499fd4'], stretch: [0.72, 1], rotation: -0.46 },
      },
      speed: 0.65,
      glow: 0,
      volume: 0,
    },
    twoPlyCord: {
      about: 'Two thick strands of flax and rust twist together into a tight two-ply cord.',
      params: { stringCount: 2, strandWidth: 2.2, braidWidth: 0.25, braidHeight: 3.4, twists: 4, crossingSparks: 0 },
      parts: {
        anchor: { off: true }, beads: { off: true }, sparks: { off: true }, light: { off: true },
        leadStrand: { colors: ['#efbf73', '#efbf73', '#efbf73'], size: 1.85, stretch: [0.24, 1] },
        echoStrand: { colors: ['#ad4827', '#ad4827', '#ad4827'], size: 1.5, stretch: [0.24, 1] },
      },
      speed: 0.55,
      glow: 0,
      volume: 0,
    },
    ribbonBanner: {
      about: 'Broad theatrical light ribbons swinging wide in slow dramatic turns with oversized crossing pearls.',
      params: { strandWidth: 2.0, braidWidth: 0.92, beadSize: 1.8, twists: 1 },
      speed: 0.8,
    },
    dewChorus: {
      about: 'Cool glassy dewdrops swell and brighten in pearl-white and aqua along fine misty threads, lighting up on a gentle musical drip above a shimmering dew pool.',
      colors: ['#7fe3ff', '#2f6fd0', '#f2ffff'],
      params: { stringCount: 4, strandWidth: 0.68, braidHeight: 2.5, braidWidth: 0.62, beadSize: 1.55, crossingSparks: 12 },
      parts: {
        anchor: { colors: ['#2a78d4', '#6fe0ff', '#f4ffff'], size: 1.12 },
        beads: { colors: ['#a9eeff', '#ffffff', '#4fc4f2'], size: 1.08 },
        leadStrand: { colors: ['#86e2ff', '#e6fcff', '#86e2ff'] },
        echoStrand: { colors: ['#3a97e2', '#a4ecff', '#3a97e2'] },
        sparks: { colors: ['#ffffff', '#8ae6ff', '#4fc0f5'], density: 0.75 },
        light: { colors: ['#9fe8ff'] },
      },
      speed: 0.85,
      glow: 1.15,
      pitch: 1.25,
    },
    maypoleStreamers: {
      about: 'Six broad, colorful festival streamers weave a lasting, non-spinning braid upward above a multicolored ground ring for a festive maypole look.',
      colors: ['#ff4d8d', '#39c8ff', '#8cff5a', '#ffe14d'],
      params: {
        stringCount: 6,
        strandWidth: 2.2,
        braidHeight: 3.6,
        braidWidth: 0.42,
        twists: 4,
        beadSize: 0.6,
        crossingSparks: 0,
        spinTurns: 0,
      },
      parts: {
        anchor: { colors: ['#ffe14d', '#ff4d8d', '#39c8ff'], size: 1.08 },
        beads: { off: true },
        sparks: { off: true },
        light: { off: true },
        leadStrand: { colors: ['#ff4d8d', '#ffe14d'], size: 1.2 },
        echoStrand: { colors: ['#39c8ff', '#8cff5a', '#ffe14d'], size: 1.2 },
      },
      speed: 0.5,
      glow: 0.2,
      volume: 0.55,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
