import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { armourShell } from '../../shapes/armour.ts';

type Params = 'plates' | 'radius' | 'plateSize' | 'taper' | 'seam' | 'shine' | 'snap' | 'sparks';

// Two seconds between upward metallic shine sweeps: a whole number of drawings in toon (30 at 15 fps) and pixel
// (24 at 12 fps), so stepped themes loop cleanly without stutter.
const PERIOD = 2;
// Seconds for all armour plates to snap in and lock onto the body shell.
const OPEN = 0.25;
// Seconds for the plates to unlock, drop away and fade/shrink out after stop().
const RELEASE = 0.58;

/** Shared builder for normal and reduced-motion (`calm`) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(fx.p.plates);
  const plateSize = fx.p.plateSize;
  const taper = fx.p.taper;
  const chunk = fx.look.chunk;
  // Flat themes (toon, pixel) turn fades into shrinking and dither translucent fills into a checkerboard; there we
  // draw opaque bevel seams with clear interiors and shrink the dropping plates cleanly to zero on stop.
  const flat = fx.look.solid > 0;
  const gravDir = Math.max(-1, Math.min(1, fx.look.gravity));

  // World-space plate reach and seam width, kept identical across opening, standing and stop quads so every hand-off
  // sits on the exact same pixel.
  const plateReach = R * 0.24 * plateSize * (1 + 0.55 * taper);
  const margin = R * 0.16;
  const snapWorld = R * (calm ? 0.22 : fx.p.snap * 0.58);
  const unlockWorld = R * (calm ? 0.15 : fx.p.snap * 0.36);

  const quadOpen = R * 1.02 + snapWorld + plateReach + margin;
  const quadStand = R * 1.02 + plateReach + margin;
  const quadDrop = R * 1.02 + unlockWorld + plateReach + R * 0.26 + margin;

  // Seam thickness in world units; flat themes use a bolder bevel band so primary colour reads vividly inside toon ink.
  const seamWorld = R * 0.024 * fx.p.seam * (flat ? Math.sqrt(chunk) * 1.48 : 1);

  // Standing layers hand off immediately on stop to the `when: 'stop'` dropping plates (starting at 0.001 s).
  const handOff = {
    size: (e: number): number => (e > 0 ? 0 : 1),
    alpha: (e: number): number => (e > 0 ? 0 : 1),
  };

  // ---- Opening (0..0.25 s): plates snap in from around the character and lock onto the invisible body shell,
  // each flashing bright along its bevel with metallic clink sparks and lock glints.
  fx.shape(armourShell, {
    name: 'plates', loop: false, dur: OPEN, size: quadOpen, facing: 'upright', pos: [0, 0, 0],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: flat ? 0.25 : 0.72,
    p: {
      count,
      shell: R / quadOpen,
      plateSize,
      taper,
      seam: seamWorld / quadOpen,
      fillAlpha: ramp(0.36, 0.16, ease.out),
      seamAlpha: 0.94,
      open: ramp(0, 1),
      spread: snapWorld / quadOpen,
      drop: 0,
      shrink: 1,
      sweep: 0,
      body: 1,
      solid: flat ? 1 : 0,
      flash: keys([0, 0], [0.76, 0.14], [0.93, 0.62], [1, 0.22]),
      grav: gravDir,
    },
  });

  // Lock-in glints: bright metallic flares popping along the 3D shell seams as plates snap shut.
  fx.sprites({
    name: 'glints', loop: false, at: 0.1, emit: 0.14, sprite: 'flare',
    count: Math.max(4, count) * k, life: [0.16, 0.24],
    from: { shape: 'ring', r: R * 0.88 }, speed: [0.05, 0.25], drag: 3,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * 0.88,
    size: [0.09, 0.15], sizeOver: bump(0.28), alphaOver: bump(0.28),
    spin: calm ? 0 : [-2.5, 2.5], color: ['core', 'accent', 'primary'], glow: 1,
  });

  // Lock-in clink sparks: crisp metallic streaks flicked off the 3D seams as the plates engage.
  fx.sprites({
    name: 'sparks', loop: false, at: 0.11, emit: 0.13, sprite: 'spark',
    count: fx.p.sparks * k, life: [0.15, 0.3],
    from: { shape: 'ring', r: R * 0.9 }, speed: calm ? [0.8, 1.8] : [2.0, 4.2],
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.9 + 0.5 * p.u),
    drag: 5.5, gravity: 1.8, size: [0.045, 0.075], aspect: [2.4, 4.2],
    sizeOver: fall(0.25), alphaOver: fall(0.35), color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.light({
    name: 'light', loop: false, at: 0.12, dur: 0.26, color: 'primary',
    intensity: keys([0, 0], [0.35, 1.15], [1, 0]), radius: R * 3.2,
  });

  // ---- Standing (0.25 s onward, 2 s seamless cycle): the shell is almost invisible with faint plate seams,
  // and every 2 s a bright metallic shine sweeps upward across the fitted plates.
  const standingSeamAlpha = Math.min(0.78, 0.28 + 0.15 * fx.p.seam);
  const standingFillAlpha = Math.min(0.14, 0.035 + 0.022 * fx.p.seam);

  fx.shape(armourShell, {
    name: 'plates', at: OPEN, dur: PERIOD, size: quadStand, facing: 'upright', pos: [0, 0, 0],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: flat ? 0.15 : 0.42,
    p: {
      count,
      shell: R / quadStand,
      plateSize,
      taper,
      seam: seamWorld / quadStand,
      fillAlpha: standingFillAlpha,
      seamAlpha: standingSeamAlpha,
      open: 1,
      spread: 0,
      drop: 0,
      shrink: 1,
      sweep: 0,
      body: 1,
      solid: flat ? 1 : 0,
      flash: 0,
      grav: gravDir,
    },
    close: handOff,
  });

  // Separate upward metallic shine layer so games can recolour or disable the sheen independently.
  fx.shape(armourShell, {
    name: 'shine', at: OPEN, dur: PERIOD, size: quadStand, facing: 'upright', pos: [0, 0, 0.04 * R],
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0.35 : 0.98,
    p: {
      count,
      shell: R / quadStand,
      plateSize,
      taper,
      seam: seamWorld / quadStand,
      fillAlpha: 0,
      seamAlpha: 0,
      open: 1,
      spread: 0,
      drop: 0,
      shrink: 1,
      sweep: calm ? -fx.p.shine : fx.p.shine,
      body: 0,
      solid: flat ? 1 : 0,
      flash: 0,
      grav: gravDir,
    },
    close: handOff,
  });

  // Brief seam glints catching the light in 3D during each 2 s upward shine sweep (finishes well before the period ends).
  const glintCount = Math.round(Math.max(3, count * 0.85) * k);
  fx.sprites({
    name: 'glints', at: OPEN + 0.14, dur: PERIOD, emit: 0.94, sprite: 'flare',
    count: glintCount, life: [0.22, 0.34],
    from: { shape: 'box', w: R * 1.38, h: R * 1.65 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.7 * R,
    dir: Math.PI / 2, spread: 0.5, speed: [0.1, 0.3], gravity: -0.35, drag: 1.5,
    size: [0.065, 0.11], sizeOver: bump(0.35), alphaOver: bump(0.35),
    spin: calm ? 0 : [-1.8, 1.8], color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: keys([0, 1], [0.25, 0]) },
  });

  // Subtle light pulsing gently as each upward shine sweeps across the armour shell.
  fx.light({
    name: 'light', at: OPEN, dur: PERIOD, color: 'accent',
    intensity: (u) => {
      const sw = (u - 0.05) / 0.58;
      const wave = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;
      return 0.18 + 0.6 * Math.min(fx.p.shine, 2) * wave;
    },
    radius: R * 2.8,
    close: { alpha: fall(0, ease.out) },
  });

  // ---- Stop (when: 'stop'): the plates unlock, kick outward slightly, tumble and drop away under real gravity
  // and wind, fading smoothly in soft themes and shrinking cleanly in flat themes so nothing ghosts.
  const dropDur = RELEASE - 0.04;
  const dropG = (calm ? 2.6 : 6.0) * (0.65 + 0.35 * R);
  const dropAlpha = flat ? 1 : keys([0, 0.88], [0.14, 0.78], [0.84, 0], [1, 0]);
  const dropShrink = flat ? keys([0, 1], [0.42, 1], [0.82, 0], [1, 0]) : 1;

  fx.shape(armourShell, {
    name: 'plates', when: 'stop', at: 0.001, dur: dropDur, size: quadDrop,
    pos: (u) => {
      const t = u * dropDur;
      return [0.5 * fx.look.wind * t * t, -0.5 * dropG * fx.look.gravity * t * t];
    },
    color: 'primary', color2: 'accent', color3: 'secondary', glow: flat ? 0.2 : 0.48,
    alpha: dropAlpha,
    p: {
      count,
      shell: R / quadDrop,
      plateSize,
      taper,
      seam: seamWorld / quadDrop,
      fillAlpha: standingFillAlpha * 1.4,
      seamAlpha: Math.min(0.82, standingSeamAlpha + 0.22),
      open: 1,
      spread: unlockWorld / quadDrop,
      drop: ramp(0, 1, ease.in),
      shrink: dropShrink,
      sweep: 0,
      body: 1,
      solid: flat ? 1 : 0,
      flash: keys([0, 0.32], [0.16, 0], [1, 0]),
      grav: gravDir,
    },
  });

  // Unlock glints at the seams as the latches release.
  fx.sprites({
    name: 'glints', when: 'stop', at: 0.01, emit: 0.06, sprite: 'flare',
    count: Math.max(3, Math.round(count * 0.7)) * k, life: [0.14, 0.22],
    from: { shape: 'ring', r: R * 0.88 }, speed: [0.2, 0.6], drag: 3,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * 0.88,
    size: [0.07, 0.12], sizeOver: bump(0.25), alphaOver: fall(0.3),
    color: ['core', 'primary'], glow: 1,
  });

  // Unlock debris sparks/shards dropping away with real gravity in 3D alongside the plates.
  fx.sprites({
    name: 'sparks', when: 'stop', at: 0.01, emit: 0.08, sprite: 'shard',
    count: fx.p.sparks * 0.75 * k, life: [0.26, 0.44],
    from: { shape: 'ring', r: R * 0.86 }, speed: calm ? [0.4, 1.0] : [1.0, 2.2],
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.86 + 0.6 * p.u),
    drag: 2.0, gravity: 5.0, size: [0.055, 0.09], aspect: [1.3, 2.1],
    rot: [0, TAU], spin: calm ? 0 : [-6, 6],
    sizeOver: keys([0, 0.85], [0.18, 1], [0.75, 0.65], [1, 0]),
    alphaOver: fall(0.55), color: ['core', 'primary', 'secondary'], glow: 0.7,
  });

  // ---- Audio & camera feel: staggered metallic clinks as plates snap in, a lock chord, and an unlock drop.
  fx.sound('coin', { at: 0.08, volume: 0.34, pitch: 1.38 });
  fx.sound('coin', { at: 0.15, volume: 0.38, pitch: 1.54 });
  fx.sound('coin', { at: 0.21, volume: 0.42, pitch: 1.7 });
  fx.sound('shield', { at: 0.22, volume: 0.62, pitch: 1.08 });
  fx.sound('pop', { when: 'stop', at: 0.01, volume: 0.48, pitch: 0.86 });
  fx.sound('whoosh', { when: 'stop', at: 0.06, volume: 0.36, pitch: 0.92 });

  if (!calm) {
    fx.feel({ at: 0.2, shake: 0.05, zoom: 0.014 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'buff.defense-up',
  title: 'Defense up',
  category: 'buff',
  kind: 'rim', objects: [],
  use: 'A character has reinforced armour while a defence buff lasts: fitted hexagonal plates snap onto an invisible shell around the body, shimmer upward every two seconds, and unlock and drop away when stopped.',
  find: {
    en: ['defense up', 'defense buff', 'defence buff', 'armor buff', 'armour buff', 'armor plates', 'iron skin', 'fortify', 'defence boost', 'plated shell', 'reinforce'],
    zh: ['防御提升', '护甲强化', '铁壁', '防具护板', '防御增益', '钢甲'],
  },
  events: ['buff.defense'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.4,
  extentMax: 5.2,
  elemental: true,
  params: {
    plates: { default: 6, min: 4, max: 8, about: 'Number of fitted armour plates locked around the body; rounded to a whole number.' },
    radius: { default: 1, min: 0.55, max: 2, about: 'Radius of the invisible body shell the plates fit onto, in units; 1 suits a character one unit wide.' },
    plateSize: { default: 1, min: 0.6, max: 1.45, about: 'Size of each armour plate relative to the shell; larger plates leave narrower seams.' },
    taper: { default: 0.35, min: 0, max: 1, about: 'Profile of each plate: 0 is a balanced hexagon, 1 is a pointed heraldic shield plate.' },
    seam: { default: 1, min: 0.4, max: 2.2, about: 'Visibility and thickness of the standing plate seams while the buff holds.' },
    shine: { default: 1, min: 0.2, max: 2.5, about: 'Strength and band width of the metallic shine that sweeps up across the plates every 2 s.' },
    snap: { default: 0.6, min: 0.2, max: 1.2, about: 'How far outward the plates begin before snapping onto the shell, as a share of radius.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Metallic clink sparks thrown off the seams on lock-in and unlock; 0 for none.' },
  },
  variants: {
    ironclad: {
      about: 'Heavy steel paladin armour: eight broad hexagonal plates with bold seams, bright shine and strong clink sparks.',
      colors: ['#9ec4e8', '#445e78', '#eef6ff'],
      params: { plates: 8, plateSize: 1.3, taper: 0, seam: 1.7, shine: 1.5, sparks: 24 },
      shake: 1.8, pitch: 0.8,
    },
    aegis: {
      about: 'Golden heraldic ward: five pointed shield plates with a radiant upward sheen and crisp seam glints.',
      colors: ['#ffd54a', '#b56e18', '#fff8d6'],
      params: { plates: 5, taper: 1, plateSize: 1.15, shine: 2.1, seam: 1.3 },
      pitch: 1.15,
    },
    stealth: {
      about: 'Quiet reinforced ward: four compact, faint-seamed plates with no sparks or glints for a subtle passive buff.',
      colors: ['#63d2c6', '#215c63', '#c4fff7'],
      params: { plates: 4, plateSize: 0.75, seam: 0.55, shine: 0.7, snap: 0.3, sparks: 0 },
      parts: { sparks: { off: true }, glints: { off: true } },
      volume: 0.5, shake: 0,
    },
    juggernaut: {
      about: 'Colossal siege plating: a wide shell of seven heavy plates snapping in from afar at a slower, imposing pace.',
      colors: ['#ff8c38', '#7d2a08', '#ffe49e'],
      speed: 0.75,
      params: { radius: 1.75, plates: 7, plateSize: 1.25, snap: 1, seam: 1.6, sparks: 28 },
      shake: 2.2, pitch: 0.7,
    },
    arcane: {
      about: 'Crystalline rune plating: six sharp violet shield plates with a brilliant upward sweep and diamond glints.',
      colors: ['#b066ff', '#4b1a99', '#f0dcff'],
      shapes: { flare: 'diamond' },
      params: { plates: 6, taper: 0.85, plateSize: 0.9, seam: 1.2, shine: 1.9, sparks: 18 },
      pitch: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
